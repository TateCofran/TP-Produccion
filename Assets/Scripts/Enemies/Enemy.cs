using System.Collections.Generic;
using System.Linq;
using UnityEngine;

[DisallowMultipleComponent]
public class Enemy : MonoBehaviour, IEnemyDeathHandler, IWorldAware
{
    [SerializeField] private EnemyData data;
    public EnemyData Data => data;
    internal int TrackerIndex = -1;
    public EnemyEffects Effects => _effects;
    public EnemyType Type => data != null ? data.type : EnemyType.Minion;

    private bool hasHitCore = false;

    public bool ReachedCore => hasHitCore;

    public bool IsSummoned { get; private set; }
    public void MarkAsSummoned() => IsSummoned = true;

    private static int _nextSpawnId;
    public int SpawnId { get; private set; }
    public bool IsSameSpawn(int spawnId) => isActiveAndEnabled && !_removedFromWave && SpawnId == spawnId;

    public static event System.Action<Enemy> OnAnyEnemyKilled;
    public static event System.Action<Enemy> OnAnyEnemySpawned;

    public Component LastHitSource { get; set; }
    /// <summary>What dealt the last hit, or null when nobody in particular did.</summary>
    public Component KilledBy { get; set; }
    public EnemyDissolve Dissolve { get; private set; }

    public List<Vector3> RemainingRoute()
    {
        var result = new List<Vector3>();
        for (int i = Mathf.Clamp(_idx, 0, _route.Count); i < _route.Count; i++) result.Add(_route[i]);
        return result;
    }

    public EliteController Elite { get; private set; }
    public EnemyStatusVfx StatusVfx { get; private set; }
    public bool IsElite => Elite != null && Elite.IsElite;

    public float RouteProgress
    {
        get
        {
            if (_route.Count == 0) return 0f;
            if (_idx >= _route.Count) return _route.Count * 1000f;
            return _idx * 1000f - Vector3.Distance(transform.position, _route[_idx]);
        }
    }

    /// <summary>False when it belongs to the other realm.</summary>
    public bool IsInRealm() => data == null || WorldState.Matches(data.vulnerableIn) || (_effects != null && _effects.IsExposed);

    public bool IsTargetable() => !IsUntouchable && IsInRealm();

    private float _knockbackImmuneUntil;
    private int _knockbackCount;

    [Header("Settings")]
    [SerializeField] private float waypointTolerance = 0.03f;
    [SerializeField] private bool faceDirection = true;
    [SerializeField] private Vector3 facingOffsetEuler = Vector3.zero;
    [Tooltip("How fast the enemy turns toward its movement direction. Frame rate independent.")]
    [SerializeField, Min(0f)] private float turnSharpness = 12f;

    private readonly List<Vector3> _route = new List<Vector3>();
    private int _idx;

    public EnemyHealth Health { get; private set; }
    public EnemyHealthBar HealthBar { get; private set; }

    private EnemyEffects _effects;
    private List<IEnemyAbility> _abilities;

    private bool _removedFromWave;
    private bool _isPlayingExit;
    private Coroutine _exitCoroutine;
    private Collider _cachedCollider;
    private EnemyVisualAnimator _visualAnimator;

    private void Awake()
    {
        Health = GetComponent<EnemyHealth>();
        HealthBar = GetComponent<EnemyHealthBar>();
        _effects = GetComponent<EnemyEffects>();
        _visualAnimator = GetComponent<EnemyVisualAnimator>();
        Elite = GetComponent<EliteController>();
        if (Elite == null) Elite = gameObject.AddComponent<EliteController>();
        StatusVfx = gameObject.AddComponent<EnemyStatusVfx>();
        Dissolve = gameObject.AddComponent<EnemyDissolve>();

        if (data == null)
            Debug.LogError($"[Enemy] {name} has no EnemyData assigned");

        // Any enemy of a single realm turns into a ghost in the other one
        if (data != null && data.vulnerableIn != WorldAffinity.Neutral && !TryGetComponent<EnemyPhaseVisual>(out _)) gameObject.AddComponent<EnemyPhaseVisual>();
        EnemyMarkers.Ensure();

        _abilities = GetComponents<IEnemyAbility>().ToList();
    }

    public void Init(IList<Vector3> worldRoute)
    {
        _route.Clear();
        if (worldRoute != null) _route.AddRange(worldRoute);
        _idx = 0;
        if (_route.Count > 0) transform.position = _route[0];

        SpawnId = ++_nextSpawnId;

        _removedFromWave = false;
        hasHitCore = false;
        IsSummoned = false;
        LastHitSource = KilledBy = null;
        if (_exitCoroutine != null)
        {
            StopCoroutine(_exitCoroutine);
            _exitCoroutine = null;
        }
        _isPlayingExit = false;
        if (_cachedCollider == null) _cachedCollider = GetComponent<Collider>();
        if (_cachedCollider != null) _cachedCollider.enabled = true;
        if (_visualAnimator != null) _visualAnimator.ResetForPool();

        if (_effects != null) _effects.ClearStatus();
        Elite.Clear();
        StatusVfx.Clear();
        var bountyMarker = GetComponent<BountyMarker>();
        if (bountyMarker != null) bountyMarker.Clear();
        _knockbackImmuneUntil = 0f;
        _knockbackCount = 0;
        EndCast();
        EndRise();

        if (Health != null && data != null)
            Health.Initialize(data.maxHealth * GameModifiersManager.Multiplier(ModifierStat.EnemyHealth), data.defense);

        HealthBar?.Initialize(transform, Health != null ? Health.GetMaxHealth() : 1f);

        var ctx = new AbilityContext
        {
            Enemy = this,
            Health = Health,
            Effects = _effects,
            Transform = transform,
            GetRoute = () => _route,
            GetWaypointIndex = () => _idx
        };

        foreach (var ab in _abilities)
        {
            ab.ResetRuntime();
            ab.Initialize(ctx);
        }

        OnAnyEnemySpawned?.Invoke(this);
    }

    public bool IsBoss => data != null && EnemyTypes.IsBoss(data.type);

    // --- Abilities that stop to cast ---

    /// <summary>It stands still while an ability moves its body.</summary>
    public bool IsCasting { get; private set; }
    /// <summary>In the air or inside a rift: shots miss it.</summary>
    public bool IsUntouchable { get; private set; }
    /// <summary>Speed of the body during a cast. 0 holds the pose.</summary>
    public float CastSpeed { get; private set; } = 1f;

    private Renderer[] _bodyRenderers;
    private bool _bodyHidden;
    private Vector3 _castFacing;

    public void BeginCast()
    {
        IsCasting = true;
        CastSpeed = 1f;
        _castFacing = Vector3.zero;
        PlayAbilityVisual();
    }

    public void EndCast()
    {
        IsCasting = false;
        CastSpeed = 1f;
        IsUntouchable = false;
        _castFacing = Vector3.zero;
        SetBodyHidden(false);
    }

    public void SetCastSpeed(float speed) => CastSpeed = speed;
    public void SetUntouchable(bool value) => IsUntouchable = value;
    public void FaceWhileCasting(Vector3 direction) => _castFacing = new Vector3(direction.x, 0f, direction.z);

    public void SetBodyHidden(bool hidden)
    {
        if (_bodyHidden == hidden) return;
        _bodyHidden = hidden;
        if (_bodyRenderers == null) _bodyRenderers = GetComponentsInChildren<Renderer>(true);
        foreach (var r in _bodyRenderers) if (r != null) r.forceRenderingOff = hidden;
        HealthBar?.SetHidden(hidden);
    }

    /// <summary>What is left to walk to the core.</summary>
    public float RemainingDistance
    {
        get
        {
            float sum = 0f;
            var from = transform.position;
            for (int i = _idx; i < _route.Count; i++)
            {
                sum += Vector3.Distance(from, _route[i]);
                from = _route[i];
            }
            return sum;
        }
    }

    /// <summary>Moves along the route without walking.</summary>
    public void AdvanceAlongRoute(float distance)
    {
        var pos = transform.position;
        while (distance > 0f && _idx < _route.Count)
        {
            float step = Vector3.Distance(pos, _route[_idx]);
            if (step > distance)
            {
                pos = Vector3.MoveTowards(pos, _route[_idx], distance);
                break;
            }
            distance -= step;
            pos = _route[_idx];
            if (_idx == _route.Count - 1) break; // walking takes care of the arrival
            _idx++;
        }
        transform.position = pos;
    }

    // --- Climbing out of the ground ---

    private Transform _body;
    private float _bodyY, _riseTime, _riseSeconds;

    /// <summary>It comes up from below before it starts to walk. Shots miss it meanwhile.</summary>
    public void Rise(float seconds, Quaternion facing)
    {
        if (_body == null)
        {
            _body = GetComponentInChildren<Animator>(true)?.transform;
            if (_body == null) return;
            _bodyY = _body.localPosition.y;
        }
        _riseSeconds = seconds;
        _riseTime = 0f;
        transform.rotation = facing;
        TickRise(0f);
    }

    private void TickRise(float dt)
    {
        _riseTime += dt;
        float k = _riseSeconds > 0f ? Mathf.Clamp01(_riseTime / _riseSeconds) : 1f;
        float depth = 1.6f * (1f - k) * (1f - k);
        _body.localPosition = new Vector3(_body.localPosition.x, _bodyY - depth, _body.localPosition.z);
        IsUntouchable = k < 1f;
        if (k >= 1f) _riseSeconds = 0f;
    }

    private void EndRise()
    {
        if (_riseSeconds <= 0f) return;
        _riseSeconds = 0f;
        TickRise(0f);
    }

    private void TurnTo(Vector3 forward)
    {
        if (!faceDirection || forward.sqrMagnitude < 0.0001f) return;
        var look = Quaternion.LookRotation(forward, Vector3.up) * Quaternion.Euler(facingOffsetEuler);
        transform.rotation = Quaternion.Slerp(transform.rotation, look, 1f - Mathf.Exp(-turnSharpness * Time.deltaTime));
    }

    private void TickAbilities()
    {
        float dt = Time.deltaTime;
        for (int i = 0; i < _abilities.Count; i++) _abilities[i].Tick(dt);
    }

    private void Update()
    {
        if (_isPlayingExit) return;
        if (_riseSeconds > 0f)
        {
            TickRise(Time.deltaTime);
            return;
        }
        if (_route.Count == 0 || _idx >= _route.Count) return;
        if (_effects != null && _effects.IsStunned) return;
        if (IsCasting)
        {
            var ahead = _castFacing.sqrMagnitude > 0f ? _castFacing : _route[_idx] - transform.position;
            TurnTo(new Vector3(ahead.x, 0f, ahead.z));
            TickAbilities();
            return;
        }

        var current = transform.position;
        var target = _route[_idx];
        var to = target - current;

        if (to.sqrMagnitude <= waypointTolerance * waypointTolerance)
        {
            _idx++;
            if (_idx >= _route.Count)
            {
                OnArrived();
                return;
            }
            target = _route[_idx];
            to = target - current;
        }

        var dir = to.normalized;

        float speedMultiplier = 1f;
        if (_effects != null)
            speedMultiplier = Mathf.Clamp(_effects.CurrentSpeedMultiplier, 0f, 3f);

        if (GameModifiersManager.Instance != null)
            speedMultiplier *= GameModifiersManager.Instance.enemySpeedMultiplier;

        float step = data.moveSpeed * speedMultiplier * Time.deltaTime;
        transform.position = Vector3.MoveTowards(current, target, step);
        if (_visualAnimator != null) _visualAnimator.SetMoveSpeed(speedMultiplier);

        TurnTo(new Vector3(dir.x, 0f, dir.z));
        TickAbilities();
    }

    public bool TryKnockBack(float distance, float immunitySeconds, int maxPerLife)
    {
        if (distance <= 0f || _removedFromWave || hasHitCore) return false;
        if (_route.Count == 0 || _idx <= 0 || _idx > _route.Count) return false;
        if (Time.time < _knockbackImmuneUntil || _knockbackCount >= maxPerLife) return false;

        Vector3 pos = transform.position;
        float remaining = distance;
        int idx = Mathf.Min(_idx, _route.Count - 1);

        while (remaining > 0f && idx > 0)
        {
            Vector3 prev = _route[idx - 1];
            float segment = Vector3.Distance(pos, prev);
            if (segment >= remaining)
            {
                pos = Vector3.MoveTowards(pos, prev, remaining);
                remaining = 0f;
            }
            else
            {
                pos = prev;
                remaining -= segment;
                idx--;
            }
        }

        transform.position = pos;
        _idx = idx;
        _knockbackImmuneUntil = Time.time + immunitySeconds;
        _knockbackCount++;
        return true;
    }

    private void OnTriggerEnter(Collider other)
    {
        if (hasHitCore) return;

        if (other.TryGetComponent<Core>(out var core))
            HitCore(core);
    }

    private void OnEnable()
    {
        EnemyTracker.RegisterEnemy(this);
        _removedFromWave = false;
        _isPlayingExit = false;
        hasHitCore = false;
        if (_cachedCollider == null) _cachedCollider = GetComponent<Collider>();
        if (_cachedCollider != null) _cachedCollider.enabled = true;
        if (_visualAnimator != null) _visualAnimator.ResetForPool();
        SubscribeHealthEvents();
    }

    private void OnDisable()
    {
        if (_exitCoroutine != null)
        {
            StopCoroutine(_exitCoroutine);
            _exitCoroutine = null;
        }
        _isPlayingExit = false;
        foreach (var ab in _abilities) if (ab is CastAbility cast) cast.Cancel();
        EndCast();
        if (TrackerIndex >= 0) EnemyTracker.UnregisterEnemy(this);
        UnsubscribeHealthEvents();
    }

    private void SubscribeHealthEvents()
    {
        if (Health == null) Health = GetComponent<EnemyHealth>();
        if (Health == null) return;

        Health.OnDamaged += HandleOnDamagedCompat;
    }

    private void UnsubscribeHealthEvents()
    {
        if (Health == null) return;
        Health.OnDamaged -= HandleOnDamagedCompat;
    }

    private void HandleOnDamagedCompat(float current, float max)
    {
        for (int i = 0; i < _abilities.Count; i++)
            _abilities[i].OnDamaged(0f, current, null);
    }

    private void OnArrived()
    {
        if (_removedFromWave) return;
        HitCore(Core.Active);
    }

    private void HitCore(Core core)
    {
        if (hasHitCore || _removedFromWave) return;
        hasHitCore = true;

        foreach (var ab in _abilities)
            ab.OnArrivedToCore();

        var bounty = GetComponent<BountyMarker>();
        bool isBounty = bounty != null && bounty.IsActive;
        if (isBounty) bounty.HandleEscaped();
        else if (core != null && data != null)
        {
            RunStats.AddCoreDamage(data, IsInRealm()); // before the hit: the last one ends the run
            core.TakeDamage(data.damageToCore);
        }

        BeginExitSequence(isCoreAttack: true);
    }

    public void OnEnemyDeath(Enemy e)
    {
        if (e != this || _removedFromWave) return;

        foreach (var ab in _abilities)
            ab.OnDeath();
        Elite.HandleDeath(); // before leaving the wave, so it does not end without the children

        BeginExitSequence(isCoreAttack: false);
    }

    public void NotifyDeath()
    {
        if (_removedFromWave) return;

        _removedFromWave = true;

        OnAnyEnemyKilled?.Invoke(this);

        ReturnToPoolOrDisable();
    }

    public void PlayAbilityVisual()
    {
        if (_visualAnimator != null) _visualAnimator.PlayAbility();
    }

    private void BeginExitSequence(bool isCoreAttack)
    {
        if (_removedFromWave) return;
        _removedFromWave = true;
        _isPlayingExit = true;
        EndCast();

        EnemyTracker.UnregisterEnemy(this);
        if (_cachedCollider == null) _cachedCollider = GetComponent<Collider>();
        if (_cachedCollider != null) _cachedCollider.enabled = false;

        OnAnyEnemyKilled?.Invoke(this);

        if (_visualAnimator != null && isActiveAndEnabled)
        {
            float wait;
            if (isCoreAttack)
            {
                _visualAnimator.PlayAttack();
                wait = _visualAnimator.AttackExitDuration;
            }
            else
            {
                _visualAnimator.PlayDeath();
                wait = Dissolve.Play(DeathLook.StyleOf(KilledBy), KilledBy) ? Dissolve.Seconds : _visualAnimator.DeathExitDuration;
            }

            if (_exitCoroutine != null) StopCoroutine(_exitCoroutine);
            _exitCoroutine = StartCoroutine(DelayedPoolReturn(wait));
        }
        else
        {
            ReturnToPoolOrDisable();
        }
    }

    private System.Collections.IEnumerator DelayedPoolReturn(float seconds)
    {
        yield return new WaitForSeconds(seconds);
        while (Dissolve.Playing && !Dissolve.Done) yield return null;
        _exitCoroutine = null;
        ReturnToPoolOrDisable();
    }

    private void ReturnToPoolOrDisable()
    {
        if (EnemyPool.Instance != null)
            EnemyPool.Instance.ReturnEnemy(gameObject);
        else
            gameObject.SetActive(false);
    }
}
