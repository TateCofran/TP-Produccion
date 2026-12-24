using System.Collections.Generic;
using UnityEngine;

/// <summary>What the border between two effects does to the enemies. The numbers are in the synergy table.</summary>
[DisallowMultipleComponent]
public sealed class ClashEffects : MonoBehaviour
{
    private const int BoltPoints = 7;
    private const float BoltSeconds = 0.22f;

    private struct Burst
    {
        public Vector3 position;
        public float damage;
    }

    private class Bolt
    {
        public LineRenderer line;
        public float until;
    }

    private static readonly List<Enemy> Near = new();
    private static ClashEffects instance;

    // An explosion can kill another one that also explodes: they wait for their turn
    private readonly Queue<Burst> bursts = new();
    private readonly List<Bolt> bolts = new();
    private readonly List<ParticleSystem> blasts = new();
    private Material lineMaterial;

    public int BurstCount { get; private set; }
    public int ChainCount { get; private set; }

    private static ClashSettings Settings => SynergyService.Instance != null && SynergyService.Instance.Table != null ? SynergyService.Instance.Table.clashes : null;

    private void OnEnable()
    {
        instance = this;
        EnemyHealth.OnAnyDying += HandleDying;
    }

    private void OnDisable()
    {
        if (instance == this) instance = null;
        EnemyHealth.OnAnyDying -= HandleDying;
    }

    private void OnDestroy()
    {
        if (lineMaterial != null) Destroy(lineMaterial);
    }

    /// <summary>An enemy is on a cell with clashes. Called several times per second by the cell.</summary>
    public static void Touch(Enemy enemy, EnemyEffects effects, TileClash clashes)
    {
        var s = Settings;
        if (s == null || effects == null) return;

        if ((clashes & TileClash.Steam) != 0) effects.ApplySteam(s.steamDamageTaken, s.steamSeconds);
        if ((clashes & TileClash.Burst) != 0) effects.ReadyBurst(s.burstSeconds);
        if ((clashes & TileClash.Cut) != 0)
        {
            EnemyTracker.GetEnemiesInRangeNonAlloc(enemy.transform.position, s.cutRadius, Near);
            foreach (var other in Near)
                if (other.TryGetComponent<EnemyEffects>(out var fx)) fx.ApplyHealBlock(s.cutSeconds);
        }
        if ((clashes & TileClash.Chain) != 0 && effects.CanChain) Chain(enemy, effects, s);
    }

    private static void Chain(Enemy from, EnemyEffects effects, ClashSettings s)
    {
        Vector3 center = from.transform.position;
        EnemyTracker.GetEnemiesInRangeNonAlloc(center, s.chainRadius, Near);
        EnemyEffects target = null;
        float best = float.MaxValue;
        foreach (var other in Near)
        {
            if (other == from || !other.TryGetComponent<EnemyEffects>(out var fx) || !fx.CanChain) continue;
            float d = (other.transform.position - center).sqrMagnitude;
            if (d >= best) continue;
            best = d;
            target = fx;
        }
        if (target == null) return;

        effects.TryConsumeChain(s.chainCooldown);
        target.TryConsumeChain(s.chainCooldown);
        target.ApplyStun(s.chainStunSeconds);
        if (instance != null) instance.ShowBolt(center, target.transform.position);
    }

    private void HandleDying(EnemyHealth health)
    {
        var s = Settings;
        if (s == null || !health.TryGetComponent<EnemyEffects>(out var fx) || !fx.IsBurstReady) return;
        bursts.Enqueue(new Burst { position = health.transform.position, damage = health.GetMaxHealth() * s.burstHealthShare });
    }

    private void Update()
    {
        // Only the ones that were waiting: the next ones explode in the next frame, and the chain can be seen
        for (int left = bursts.Count; left > 0; left--) Explode(bursts.Dequeue());

        float now = Time.time;
        foreach (var bolt in bolts)
            if (bolt.line.enabled && now >= bolt.until) bolt.line.enabled = false;
    }

    private void Explode(Burst burst)
    {
        BurstCount++;
        ShowBlast(burst.position);
        float radius = Settings != null ? Settings.burstRadius : 0f;
        EnemyTracker.GetEnemiesInRangeNonAlloc(burst.position, radius, Near);
        // The ones of the other realm take nothing, and their sign would only be noise here
        for (int i = Near.Count - 1; i >= 0; i--)
            if (Near[i].IsTargetable()) Near[i].Health.TakeDamage(burst.damage);
    }

    // --- Look -------------------------------------------------------------
    private void ShowBolt(Vector3 a, Vector3 b)
    {
        ChainCount++;
        Bolt bolt = bolts.Find(x => !x.line.enabled);
        if (bolt == null)
        {
            var go = new GameObject("ClashBolt");
            go.transform.SetParent(transform, false);
            var line = go.AddComponent<LineRenderer>();
            line.positionCount = BoltPoints;
            line.widthMultiplier = 0.09f;
            line.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            if (lineMaterial == null) lineMaterial = new Material(Shader.Find("Sprites/Default")) { hideFlags = HideFlags.DontSave };
            line.sharedMaterial = lineMaterial;
            line.startColor = line.endColor = EffectPaletteSO.Current.stun;
            bolt = new Bolt { line = line };
            bolts.Add(bolt);
        }
        a.y += 0.6f;
        b.y += 0.6f;
        for (int i = 0; i < BoltPoints; i++)
        {
            float k = i / (BoltPoints - 1f);
            Vector3 jitter = i == 0 || i == BoltPoints - 1 ? Vector3.zero : new Vector3(Random.Range(-1f, 1f), Random.Range(-0.4f, 1f), Random.Range(-1f, 1f)) * 0.18f;
            bolt.line.SetPosition(i, Vector3.Lerp(a, b, k) + jitter);
        }
        bolt.line.enabled = true;
        bolt.until = Time.time + BoltSeconds;
    }

    private void ShowBlast(Vector3 position)
    {
        var fx = blasts.Find(x => !x.IsAlive());
        if (fx == null)
        {
            fx = CreateBlast();
            blasts.Add(fx);
        }
        fx.transform.position = position + Vector3.up * 0.4f;
        fx.Play();
    }

    /// <summary>Cubes of fire and poison that fly away.</summary>
    private ParticleSystem CreateBlast()
    {
        var go = new GameObject("ClashBlast");
        go.transform.SetParent(transform, false);
        var fx = go.AddComponent<ParticleSystem>();
        fx.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
        var palette = EffectPaletteSO.Current;
        var main = fx.main;
        main.playOnAwake = false;
        main.loop = false;
        main.duration = 0.5f;
        main.startLifetime = new ParticleSystem.MinMaxCurve(0.3f, 0.6f);
        main.startSpeed = new ParticleSystem.MinMaxCurve(2f, 4.5f);
        main.startSize = new ParticleSystem.MinMaxCurve(0.1f, 0.26f);
        main.startColor = new ParticleSystem.MinMaxGradient(palette.dps, palette.antiHeal);
        main.gravityModifier = 0.9f;
        main.simulationSpace = ParticleSystemSimulationSpace.World;
        var emission = fx.emission;
        emission.rateOverTime = 0f;
        emission.SetBursts(new[] { new ParticleSystem.Burst(0f, 22) });
        var shape = fx.shape;
        shape.shapeType = ParticleSystemShapeType.Hemisphere;
        shape.radius = 0.25f;
        go.transform.rotation = Quaternion.Euler(-90f, 0f, 0f);
        var size = fx.sizeOverLifetime;
        size.enabled = true;
        size.size = new ParticleSystem.MinMaxCurve(1f, AnimationCurve.Linear(0f, 1f, 1f, 0f));

        var r = go.GetComponent<ParticleSystemRenderer>();
        r.renderMode = ParticleSystemRenderMode.Mesh;
        r.mesh = Resources.GetBuiltinResource<Mesh>("Cube.fbx");
        var service = SynergyService.Instance;
        r.sharedMaterial = service != null && service.Table != null && service.Table.sparkMaterial != null ? service.Table.sparkMaterial : new Material(Shader.Find("Sprites/Default"));
        return fx;
    }
}
