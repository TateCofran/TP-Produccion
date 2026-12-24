using System.Collections.Generic;
using UnityEngine;

[DisallowMultipleComponent]
[RequireComponent(typeof(Collider))]
public class PathCellEffect : MonoBehaviour
{
    [Header("Tile Values (set by GridGenerator)")]
    [Min(0)] public int damagePerHit;
    [Range(0, 1)] public float slow;
    [Min(0)] public float stun;

    [Header("Slow/Stun Application (slow has no cooldown)")]
    [Min(0.05f)] public float applyInterval = 0.25f;

    [Header("Special Effects")]
    public bool exposure;
    public bool antiHeal;
    [Min(0.05f)] public float exposureSeconds = 0.5f;
    [Min(0.05f)] public float healBlockSeconds = 4f;

    [Header("World Lock")]
    public WorldAffinity activeIn = WorldAffinity.Neutral;
    [Min(0f)] public float lockedStrengthMultiplier = 2f;
    [Range(0f, 1f)] public float inactiveDesaturation = 0.75f;

    private static readonly int BaseColorId = Shader.PropertyToID("_BaseColor");
    private Renderer[] cellRenderers;
    private Color[] baseColors;
    private MaterialPropertyBlock visualBlock;
    private bool subscribedWorld;
    private bool shownInactive;

    private TileEffectKind[] kinds = new TileEffectKind[0];
    public TileEffectKind[] Kinds => kinds;
    /// <summary>Clashes with the cells at its sides. Set by SynergyService.</summary>
    public TileClash Clashes { get; set; }
    public WorldAffinity ActiveIn => activeIn;

    public bool IsWorldLocked => activeIn != WorldAffinity.Neutral;
    public bool IsActiveNow => !IsWorldLocked || WorldState.Matches(activeIn);
    private float WorldStrength => IsWorldLocked ? (WorldState.Matches(activeIn) ? lockedStrengthMultiplier : 0f) : 1f;

    private struct CachedTarget
    {
        public IPathAffectable affectable;
        public Component component;
        public EnemyEffects effects;
        public Enemy enemy;
        public int id;
    }

    private const int PruneThreshold = 32;

    private readonly Dictionary<int, float> _nextDamageAllowed = new Dictionary<int, float>();
    private readonly Dictionary<int, float> _nextStunAllowed = new Dictionary<int, float>();
    private readonly Dictionary<int, float> _nextSlowRefresh = new Dictionary<int, float>();
    private readonly Dictionary<int, float> _nextFlipSlow = new Dictionary<int, float>();
    private readonly Dictionary<int, float> _nextSpecial = new Dictionary<int, float>();
    private readonly Dictionary<int, float> _nextAnyReady = new Dictionary<int, float>();
    private readonly Dictionary<Collider, CachedTarget> targets = new Dictionary<Collider, CachedTarget>();
    private readonly HashSet<Collider> ignored = new HashSet<Collider>();
    private readonly List<int> pruneBuffer = new List<int>();
    private PathEffectManager manager;

    private float _baseDamage;
    private float _baseSlow;
    private float _baseStun;
    private float _damageMultiplier = 1f;
    private float _slowMultiplier = 1f;
    private float _stunMultiplier = 1f;

    public float Dps => _baseDamage * _damageMultiplier;
    public TileLayout SourceLayout
    {
        get
        {
            if (!layoutResolved)
            {
                layoutResolved = true;
                var applier = GetComponentInParent<TileLevelApplier>();
                sourceLayout = applier != null ? applier.Layout : null;
            }
            return sourceLayout;
        }
    }

    private TileLayout sourceLayout;
    private bool layoutResolved;

    public int CachedTargetCount => targets.Count;
    public int CooldownEntryCount => _nextAnyReady.Count + _nextDamageAllowed.Count + _nextSlowRefresh.Count + _nextFlipSlow.Count + _nextStunAllowed.Count + _nextSpecial.Count;

    private PathEffectManager Manager
    {
        get
        {
            if (manager == null) manager = PathEffectManager.Instance;
            return manager;
        }
    }

    public void Setup(float damageOrPrevDps, float slow, float stun)
    {
        var mods = new TileLayout.PathModifiers { dps = damageOrPrevDps, slow = slow, stun = stun };
        Setup(mods, WorldAffinity.Neutral, lockedStrengthMultiplier);
    }

    public void Setup(TileLayout.PathModifiers mods, WorldAffinity worldLock, float lockedMultiplier)
    {
        _baseDamage = Mathf.Max(0f, mods.dps);
        _baseSlow = Mathf.Clamp01(mods.slow);
        _baseStun = Mathf.Max(0f, mods.stun);
        exposure = mods.exposure;
        antiHeal = mods.antiHeal;
        activeIn = worldLock;
        lockedStrengthMultiplier = Mathf.Max(0f, lockedMultiplier);
        _damageMultiplier = 1f;
        _slowMultiplier = 1f;
        _stunMultiplier = 1f;
        RecalculateEffective();
        RebuildKinds();
        Clashes = TileClash.None;
        RefreshWorldVisual();
    }

    /// <summary>The effect it shows. False for the plain road.</summary>
    public bool TryGetKind(out TileEffectKind kind)
        => EffectZones.TryKind(new TileLayout.PathModifiers { dps = _baseDamage, slow = _baseSlow, stun = _baseStun, exposure = exposure, antiHeal = antiHeal }, out kind);

    private void RebuildKinds()
    {
        var list = new List<TileEffectKind>(4);
        if (_baseDamage > 0f) list.Add(TileEffectKind.Dps);
        if (_baseSlow > 0f) list.Add(TileEffectKind.Slow);
        if (_baseStun > 0f) list.Add(TileEffectKind.Stun);
        if (exposure) list.Add(TileEffectKind.Exposure);
        if (antiHeal) list.Add(TileEffectKind.AntiHeal);
        if (activeIn != WorldAffinity.Neutral) list.Add(TileEffectKind.WorldLockedSameWorld);
        kinds = list.ToArray();
    }

    private void OnEnable()
    {
        manager = PathEffectManager.Instance;
        if (!subscribedWorld)
        {
            WorldState.OnWorldChanged += HandleWorldChanged;
            subscribedWorld = true;
        }
        RefreshWorldVisual();
    }

    private void OnDisable()
    {
        if (subscribedWorld)
        {
            WorldState.OnWorldChanged -= HandleWorldChanged;
            subscribedWorld = false;
        }
        targets.Clear();
        ignored.Clear();
        _nextAnyReady.Clear();
        _nextDamageAllowed.Clear();
        _nextStunAllowed.Clear();
        _nextSlowRefresh.Clear();
        _nextFlipSlow.Clear();
        _nextSpecial.Clear();
    }

    private void HandleWorldChanged(ShiftingWorldMechanic.World world)
    {
        RefreshWorldVisual();
    }

    /// <summary>The cell has other renderers now: a tile locked to a realm has to turn them off too.</summary>
    public void VisualChanged()
    {
        if (!IsWorldLocked) return;
        cellRenderers = null;
        shownInactive = true;
        RefreshWorldVisual();
    }

    private void RefreshWorldVisual()
    {
        bool inactive = IsWorldLocked && !WorldState.Matches(activeIn);
        if (!inactive && !shownInactive) return;

        if (cellRenderers == null)
        {
            cellRenderers = GetComponentsInChildren<Renderer>(true);
            baseColors = new Color[cellRenderers.Length];
            for (int i = 0; i < cellRenderers.Length; i++)
            {
                var m = cellRenderers[i] != null ? cellRenderers[i].sharedMaterial : null;
                baseColors[i] = m != null && m.HasProperty(BaseColorId) ? m.GetColor(BaseColorId) : Color.white;
            }
        }
        visualBlock ??= new MaterialPropertyBlock();

        for (int i = 0; i < cellRenderers.Length; i++)
        {
            var r = cellRenderers[i];
            if (r == null) continue;
            if (!inactive)
            {
                r.SetPropertyBlock(null);
                continue;
            }
            r.GetPropertyBlock(visualBlock);
            {
                Color c = baseColors[i];
                float g = c.grayscale * 0.7f;
                visualBlock.SetColor(BaseColorId, Color.Lerp(c, new Color(g, g, g, c.a), inactiveDesaturation));
            }
            r.SetPropertyBlock(visualBlock);
        }
        shownInactive = inactive;
    }

    public void SetLevelMultipliers(float dmg, float slowMult, float stunMult)
    {
        _damageMultiplier = Mathf.Max(0f, dmg);
        _slowMultiplier = Mathf.Max(0f, slowMult);
        _stunMultiplier = Mathf.Max(0f, stunMult);
        RecalculateEffective();
    }

    private void RecalculateEffective()
    {
        damagePerHit = Mathf.Max(0, Mathf.RoundToInt(_baseDamage * _damageMultiplier));
        slow = Mathf.Min(LevelCurve.MaxSlow, Mathf.Clamp01(_baseSlow * _slowMultiplier));
        stun = Mathf.Max(0f, _baseStun * _stunMultiplier);
    }

    private void Reset()
    {
        var col = GetComponent<Collider>();
        if (col) col.isTrigger = true;
    }

    private bool IsBasicCell => _baseDamage <= 0f && _baseSlow <= 0f && _baseStun <= 0f && !exposure && !antiHeal;

    private static float GetLingerSeconds()
    {
        return Mathf.Max(0f, GameModifiersManager.Stat(ModifierStat.EffectLingerSeconds));
    }

    private float GetStatusInterval()
    {
        var man = Manager;
        float over = man ? man.GetApplyIntervalOverride() : 0f;
        return over > 0f ? over : applyInterval;
    }

    private bool TryGetTarget(Collider other, out CachedTarget target)
    {
        if (targets.TryGetValue(other, out target))
        {
            if (target.component != null) return true;
            targets.Remove(other);
        }
        if (ignored.Contains(other))
        {
            target = default;
            return false;
        }

        var aff = other.GetComponentInParent<IPathAffectable>();
        if (aff == null)
        {
            ignored.Add(other);
            target = default;
            return false;
        }

        var comp = (Component)aff;
        target = new CachedTarget
        {
            affectable = aff,
            component = comp,
            effects = comp.GetComponentInParent<EnemyEffects>(),
            enemy = comp.GetComponentInParent<Enemy>(),
            id = comp.gameObject.GetInstanceID()
        };
        targets[other] = target;
        return true;
    }

    private void Apply(in CachedTarget t, float now)
    {
        float interval = GetStatusInterval();
        if (!IsActiveNow)
        {
            _nextAnyReady[t.id] = now + interval;
            return;
        }

        if (Clashes != TileClash.None && t.enemy != null) ClashEffects.Touch(t.enemy, t.effects, Clashes);

        var man = Manager;
        float strength = WorldStrength;
        float dps = IsBasicCell
            ? Mathf.Max(0f, GameModifiersManager.Stat(ModifierStat.BasicTileDamage))
            : Dps * strength;

        int _; float effSlow, effStun, dmgCd, stunCd;
        if (man) man.GetEffective(0, Mathf.Clamp01(slow * strength), stun * strength, out _, out effSlow, out effStun, out dmgCd, out stunCd);
        else { effSlow = Mathf.Clamp01(slow * strength); effStun = stun * strength; dmgCd = 0.5f; stunCd = 0.5f; }

        float earliest = now + interval;

        if (dps > 0f && man != null)
        {
            float tickDamage = man.GetTileTickDamage(dps);
            if (tickDamage > 0f)
            {
                if (t.effects != null)
                {
                    if (t.effects.TryConsumeTileTick(now, man.DamageTickInterval)) t.effects.ApplyInstantDamage(tickDamage, this);
                    earliest = Mathf.Min(earliest, t.effects.NextTileTick);
                }
                else
                {
                    if (!_nextDamageAllowed.TryGetValue(t.id, out var tNext) || now >= tNext)
                    {
                        t.affectable.ApplyInstantDamage(tickDamage);
                        tNext = now + man.DamageTickInterval;
                        _nextDamageAllowed[t.id] = tNext;
                    }
                    earliest = Mathf.Min(earliest, tNext);
                }
            }
        }

        if ((exposure || antiHeal) && t.effects != null)
        {
            if (!_nextSpecial.TryGetValue(t.id, out var tNext) || now >= tNext)
            {
                float linger = GetLingerSeconds();
                if (exposure) t.effects.ApplyExposure(exposureSeconds + linger);
                if (antiHeal) t.effects.ApplyHealBlock(healBlockSeconds + linger);
                tNext = now + interval;
                _nextSpecial[t.id] = tNext;
            }
            earliest = Mathf.Min(earliest, tNext);
        }

        bool flipped = man != null && man.IsWorldFlipped;
        bool primal = man != null && man.enableAll && man.enableWorldFlip && GameModifiersManager.Stat(ModifierStat.PrimalGround) > 0f;
        bool doFlip = man != null && (flipped || primal);
        bool doNormal = !flipped || primal;

        if (effSlow > 0f)
        {
            if (doFlip)
            {
                if (!_nextFlipSlow.TryGetValue(t.id, out var tNext) || now >= tNext)
                {
                    float dmg = man.GetFlipSlowDamage(effSlow);
                    if (t.effects != null) t.effects.ApplyInstantDamage(dmg, this);
                    else t.affectable.ApplyInstantDamage(dmg);
                    tNext = now + man.otherWorldSlowDamageInterval;
                    _nextFlipSlow[t.id] = tNext;
                }
                earliest = Mathf.Min(earliest, tNext);
            }
            if (doNormal)
            {
                if (!_nextSlowRefresh.TryGetValue(t.id, out var tNext) || now >= tNext)
                {
                    t.affectable.ApplySlow(effSlow, interval + 0.05f + GetLingerSeconds());
                    tNext = now + interval;
                    _nextSlowRefresh[t.id] = tNext;
                }
                earliest = Mathf.Min(earliest, tNext);
            }
        }

        if (effStun > 0f)
        {
            if (!_nextStunAllowed.TryGetValue(t.id, out var tNext) || now >= tNext)
            {
                if (doFlip && t.enemy != null)
                {
                    float distance = Mathf.Min(man.maxKnockbackDistance, effStun * man.knockbackPerStunSecond);
                    t.enemy.TryKnockBack(distance, man.knockbackImmunity, man.maxKnockbacksPerEnemy);
                }
                if (doNormal) t.affectable.ApplyStun(effStun + GetLingerSeconds());
                tNext = now + stunCd;
                _nextStunAllowed[t.id] = tNext;
            }
            earliest = Mathf.Min(earliest, tNext);
        }

        _nextAnyReady[t.id] = earliest;
        if (_nextAnyReady.Count > PruneThreshold) Prune(now);
    }

    private void Prune(float now)
    {
        pruneBuffer.Clear();
        foreach (var kv in _nextAnyReady)
            if (kv.Value < now - 2f) pruneBuffer.Add(kv.Key);
        for (int i = 0; i < pruneBuffer.Count; i++) ForgetId(pruneBuffer[i]);
    }

    private void ForgetId(int id)
    {
        _nextAnyReady.Remove(id);
        _nextDamageAllowed.Remove(id);
        _nextStunAllowed.Remove(id);
        _nextSlowRefresh.Remove(id);
        _nextFlipSlow.Remove(id);
        _nextSpecial.Remove(id);
    }

    private void OnTriggerEnter(Collider other)
    {
        if (!TryGetTarget(other, out var t)) return;
        Apply(t, Time.time);
    }

    private void OnTriggerStay(Collider other)
    {
        if (!TryGetTarget(other, out var t)) return;
        float now = Time.time;
        if (_nextAnyReady.TryGetValue(t.id, out var ready) && now < ready) return;
        Apply(t, now);
    }

    private void OnTriggerExit(Collider other)
    {
        if (targets.TryGetValue(other, out var t))
        {
            ForgetId(t.id);
            targets.Remove(other);
        }
        ignored.Remove(other);
    }
}
