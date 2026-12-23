using UnityEngine;

[RequireComponent(typeof(TurretDataHolder))]
public class PurifierTurret : MonoBehaviour, IShootingBehavior
{
    [Header("Damage")]
    [Tooltip("Damage multiplier against enemies with a health shield (ShieldAura, ShieldOnLowHP).")]
    [SerializeField, Min(1f)] private float shieldMultiplier = 3f;

    [Header("Beam")]
    [SerializeField] private Color beamColor = new Color(1f, 0.95f, 0.6f, 0.9f);
    [SerializeField, Min(0.005f)] private float beamWidth = 0.08f;
    [SerializeField] private Vector3 targetOffset = new Vector3(0f, 0.6f, 0f);

    private LineRenderer beam;
    private TurretAttackSync attackSync;
    private TurretImpactVfx impactFx;
    private Enemy touchedEnemy;
    private int touchedSpawnId;
    private VoxelShotMotion voxelBeam;
    private Transform beamTarget;
    private Transform beamOrigin;
    private float lastTick = -999f;
    private float tickInterval = 0.2f;

    public int ShieldedHits { get; private set; }
    public int InvulnerableHits { get; private set; }

    private void Awake()
    {
        attackSync = GetComponent<TurretAttackSync>();
        impactFx = GetComponent<TurretImpactVfx>();
    }

    public void Shoot(Transform firePoint, Transform target, ITurretStats stats)
    {
        if (firePoint == null || target == null || stats == null) return;
        var enemy = target.GetComponentInParent<Enemy>();
        if (enemy == null || enemy.Health == null || enemy.Health.IsDead()) return;

        tickInterval = 1f / Mathf.Max(0.01f, stats.FireRate);
        float tickDamage = stats.Damage * tickInterval;

        var health = enemy.Health;
        DamageFlags flags = DamageFlags.None;
        float multiplier = 1f;
        if (health.IsInvulnerable())
        {
            flags = DamageFlags.IgnoreInvulnerable;
            InvulnerableHits++;
        }
        else if (health.HasHealthShield)
        {
            multiplier = shieldMultiplier;
            ShieldedHits++;
        }

        bool hadShield = health.HasHealthShield;
        health.TakeDamage(TurretDamageCalculator.Compute(tickDamage * multiplier, enemy), flags, this);
        PlayImpact(enemy, target, hadShield && !health.HasHealthShield);

        beamOrigin = firePoint;
        beamTarget = target;
        lastTick = Time.time;
        if (attackSync != null && attackSync.HasShotVisual)
        {
            // Voxel beam of the Fire clip, from the prism to the target.
            Transform from = attackSync.Muzzle != null ? attackSync.Muzzle : firePoint;
            voxelBeam = attackSync.HoldBeam(voxelBeam, from, target, targetOffset, tickInterval * 1.6f);
            return;
        }
        EnsureBeam();
        beam.enabled = true;
        UpdateBeam();
    }

    private void PlayImpact(Enemy enemy, Transform target, bool shieldBroke)
    {
        if (impactFx == null) return;
        Vector3 dir = target.position - transform.position;
        // The beam ticks many times per second: the hit plays only when it touches a new enemy or after a pause.
        bool newContact = touchedEnemy != enemy || !enemy.IsSameSpawn(touchedSpawnId) || Time.time - lastTick > tickInterval * 1.6f;
        touchedEnemy = enemy;
        touchedSpawnId = enemy.SpawnId;
        if (shieldBroke) impactFx.PlayHit(enemy, target.position + targetOffset, dir, TurretImpactVfx.Kind.Strong);
        else if (newContact) impactFx.PlayHit(enemy, target.position + targetOffset, dir);
        if (!enemy.Health.IsDead()) impactFx.HoldLoop(enemy, tickInterval * 1.6f);
    }

    private void Update()
    {
        if (beam == null || !beam.enabled) return;
        bool stale = Time.time - lastTick > tickInterval * 1.6f;
        if (stale || beamTarget == null || !beamTarget.gameObject.activeInHierarchy || beamOrigin == null)
        {
            beam.enabled = false;
            return;
        }
        UpdateBeam();
    }

    private void UpdateBeam()
    {
        beam.SetPosition(0, beamOrigin.position);
        beam.SetPosition(1, beamTarget.position + targetOffset);
        float flicker = 0.85f + Mathf.PerlinNoise(Time.time * 12f, 0f) * 0.3f;
        beam.widthMultiplier = beamWidth * flicker;
    }

    private void EnsureBeam()
    {
        if (beam != null) return;
        var go = new GameObject("PurifierBeam");
        go.transform.SetParent(transform, false);
        beam = go.AddComponent<LineRenderer>();
        beam.useWorldSpace = true;
        beam.positionCount = 2;
        beam.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        beam.receiveShadows = false;
        beam.numCapVertices = 3;
        beam.sharedMaterial = new Material(Shader.Find("Sprites/Default")) { hideFlags = HideFlags.DontSave };
        beam.startColor = beamColor;
        beam.endColor = new Color(beamColor.r, beamColor.g, beamColor.b, beamColor.a * 0.6f);
    }

    private void OnDisable()
    {
        if (beam != null) beam.enabled = false;
        if (voxelBeam != null && voxelBeam.isActiveAndEnabled && voxelBeam.Owner == attackSync)
            VfxPool.Release(voxelBeam.gameObject);
        voxelBeam = null;
    }
}
