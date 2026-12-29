using System.Collections;
using System.Collections.Generic;
using UnityEngine;

[RequireComponent(typeof(TurretStats))]
public class FireTurret : MonoBehaviour, IShootingBehavior
{
    [Header("Refs")]
    [SerializeField] private Transform firePoint;

    [Header("Raycast")]
    [SerializeField] private LayerMask hittableLayers = ~0;
    [SerializeField] private LayerMask losBlockers = 0;
    [SerializeField] private float sphereCastRadius = 0.12f;
    [SerializeField] private Vector3 targetOffset = new Vector3(0f, 0.35f, 0f);
    [SerializeField] private bool debugDraw;

    [Header("Impact VFX")]
    [SerializeField] private GameObject impactVfxPrefab;
    [SerializeField] private float impactVfxOffsetAlongNormal = 0.03f;
    [SerializeField] private bool parentVfxToHit = true;
    [SerializeField] private float impactVfxLifetime = 1.5f;

    [Header("Fireball")]
    [SerializeField] private GameObject fireballPrefab;
    [SerializeField] private float fireballSpeed = 20f;
    [Tooltip("Maximum fireball lifetime as a safety net.")]
    [SerializeField] private float fireballHardLifetime = 3f;
    [Tooltip("Scale applied to the fireball when spawned.")]
    [SerializeField] private Vector3 fireballSpawnScale = Vector3.one;

    [Header("Burn Damage")]
    [SerializeField] private float tickRate = 1f;
    [SerializeField] private float damageFractionPerSecond = 1f / 2f;
    [Tooltip("Spawn the impact VFX on every burn tick.")]
    [SerializeField] private bool vfxOnEachTick = false;
    [Tooltip("Radius used to spread the burn to the closest enemy when the burning enemy dies (Wildfire modifier).")]
    [SerializeField, Min(0f)] private float spreadRadius = 2.5f;

    [Header("Impact Sound")]
    [SerializeField] private AudioClip impactClip;
    [Range(0f, 1f)]
    [SerializeField] private float impactVolume = 1f;
    [SerializeField] private bool ensureAudioSource = true;

    private ITurretStats stats;
    private Turret hostTurret;
    private AudioSource audioSource;
    private readonly List<GameObject> activeFireballs = new();

    /// <summary>One enemy on fire. Each hit adds a whole burn to what is left.</summary>
    private class Burn
    {
        public Enemy enemy;
        public int spawnId;
        public float left;
        public float nextTick;
        public GameObject flames;
    }
    private readonly List<Burn> burns = new();
    public int BurningCount => burns.Count;

    private TurretAttackSync attackSync;
    private TurretImpactVfx impactFx;
    private bool HasVoxelShot => attackSync != null && attackSync.HasShotVisual;

    private void Awake()
    {
        stats = GetComponent<ITurretStats>();
        hostTurret = GetComponent<Turret>();
        attackSync = GetComponent<TurretAttackSync>();
        impactFx = GetComponent<TurretImpactVfx>();
        if (!firePoint) Debug.LogWarning("[FireTurret] firePoint is not assigned");

        if (ensureAudioSource)
        {
            audioSource = GetComponent<AudioSource>();
            if (audioSource == null)
            {
                audioSource = gameObject.AddComponent<AudioSource>();
                audioSource.playOnAwake = false;
                audioSource.spatialBlend = 1f;
                audioSource.rolloffMode = AudioRolloffMode.Linear;
                audioSource.minDistance = 1f;
                audioSource.maxDistance = 20f;
                audioSource.dopplerLevel = 0f;
            }
        }
    }

    private void OnDisable()
    {
        StopAllCoroutines();
        for (int i = 0; i < activeFireballs.Count; i++)
            VfxPool.Release(activeFireballs[i]);
        activeFireballs.Clear();
        while (burns.Count > 0) End(burns[burns.Count - 1]);
    }

    private void Update()
    {
        for (int i = burns.Count - 1; i >= 0; i--)
        {
            var burn = burns[i];
            if (!TurretAttackSync.StillAlive(burn.enemy, burn.spawnId)) { End(burn); continue; }
            burn.nextTick -= Time.deltaTime;
            if (burn.nextTick > 0f) continue;
            burn.nextTick += 1f / Mathf.Max(0.01f, tickRate);
            Tick(burn);
        }
    }

    public void Shoot(Transform firePointIgnored, Transform target, ITurretStats statsParam)
    {
        if (!firePoint || target == null) return;

        ITurretStats effectiveStats = statsParam ?? stats;
        if (effectiveStats == null) return;

        Vector3 origin = firePoint.position;
        Vector3 aim = target.position + targetOffset;
        Vector3 dir = aim - origin;
        float dist = dir.magnitude;
        if (dist <= 0.001f) return;

        float maxRange = effectiveStats.Range;
        Vector3 ndir = dir / dist;

        if (dist > maxRange)
        {
            if (debugDraw) Debug.DrawLine(origin, origin + ndir * maxRange, Color.yellow, 0.1f);
            return;
        }

        if (losBlockers != 0 &&
            Physics.Raycast(origin, ndir, dist, losBlockers, QueryTriggerInteraction.Ignore))
        {
            if (debugDraw) Debug.DrawLine(origin, aim, Color.gray, 0.1f);
            return;
        }

        float maxRayDist = Mathf.Min(dist + 0.25f, maxRange);
        TurretShotFeedback.For(this)?.OnShot(origin);

        // Cast from behind the nozzle: rays miss a close enemy's collider when they start inside it.
        const float castBackoff = 0.75f;
        Vector3 castOrigin = origin - ndir * castBackoff;

        if (Physics.Raycast(castOrigin, ndir, out RaycastHit hit, maxRayDist + castBackoff, hittableLayers, QueryTriggerInteraction.Ignore))
        {
            HandleAcquiredHit(origin, ndir, hit);
            return;
        }

        if (sphereCastRadius > 0f &&
            Physics.SphereCast(castOrigin, sphereCastRadius, ndir, out RaycastHit sphereHit, maxRayDist + castBackoff, hittableLayers, QueryTriggerInteraction.Ignore))
        {
            HandleAcquiredHit(origin, ndir, sphereHit);
        }
    }

    private void HandleAcquiredHit(Vector3 origin, Vector3 shotDir, RaycastHit hit)
    {
        TryGetEnemy(hit.collider.transform, out Enemy enemy);
        int spawnId = enemy != null ? enemy.SpawnId : 0;

        if (fireballPrefab != null || HasVoxelShot)
        {
            StartCoroutine(FireballTravel(origin, hit, enemy, spawnId));
        }
        else
        {
            SpawnImpactVfx(hit, shotDir, shotDir, enemy);
            if (enemy != null) AddBurn(enemy, spawnId);
        }

        if (debugDraw) Debug.DrawLine(origin, hit.point, Color.red, 0.15f);
    }

    private IEnumerator FireballTravel(Vector3 start, RaycastHit hit, Enemy enemyAtShot, int spawnIdAtShot)
    {
        Vector3 toTarget = hit.point - start;
        float totalDist = toTarget.magnitude;

        if (totalDist <= 0.0001f)
        {
            ResolveImpact(hit, enemyAtShot, spawnIdAtShot, Vector3.forward);
            yield break;
        }

        Vector3 dir = toTarget / totalDist;
        Quaternion rot = Quaternion.LookRotation(dir, Vector3.up);
        GameObject fireball = HasVoxelShot ? attackSync.SpawnShot(start, rot) : null;
        if (fireball == null)
        {
            fireball = VfxPool.Spawn(fireballPrefab, start, rot, fireballHardLifetime + 0.5f);
            if (fireball == null) { ResolveImpact(hit, enemyAtShot, spawnIdAtShot, -dir); yield break; }
            fireball.transform.localScale = fireballSpawnScale;
        }
        activeFireballs.Add(fireball);

        float killAt = fireballHardLifetime > 0f ? Time.time + fireballHardLifetime : float.PositiveInfinity;
        float remaining = totalDist;

        while (remaining > 0f)
        {
            float step = fireballSpeed * Time.deltaTime;
            if (step > 0f)
            {
                float advance = Mathf.Min(step, remaining);
                fireball.transform.position += dir * advance;
                remaining -= advance;
            }

            if (Time.time >= killAt) break;
            yield return null;
        }

        activeFireballs.Remove(fireball);
        VfxPool.Release(fireball);
        ResolveImpact(hit, enemyAtShot, spawnIdAtShot, -dir);
    }

    private void ResolveImpact(RaycastHit hit, Enemy enemyAtShot, int spawnIdAtShot, Vector3 fallbackDir)
    {
        SpawnImpactVfx(hit, fallbackDir, -fallbackDir, enemyAtShot != null && enemyAtShot.IsSameSpawn(spawnIdAtShot) ? enemyAtShot : null);

        if (enemyAtShot != null && enemyAtShot.IsSameSpawn(spawnIdAtShot))
            AddBurn(enemyAtShot, spawnIdAtShot);
    }

    /// <summary>Damage of the next tick: a single burn is even, and several on the same enemy burn faster, so more hits are more damage.</summary>
    public static float TickDamage(float left, float hitDamage, float fractionPerTick) =>
        Mathf.Min(left, Mathf.Max(left, hitDamage) * fractionPerTick);

    private void AddBurn(Enemy enemy, int spawnId)
    {
        if (!TurretAttackSync.StillAlive(enemy, spawnId)) return;
        var synergy = Turret.SynergyOf(hostTurret);
        float damage = stats.Damage * (1f + (synergy != null ? synergy.Get(SynergyStat.BurnDuration) : 0f));

        var burn = burns.Find(b => b.enemy == enemy && b.spawnId == spawnId);
        if (burn == null)
        {
            burn = new Burn { enemy = enemy, spawnId = spawnId, flames = impactFx != null ? impactFx.SpawnLoop(enemy) : null };
            burns.Add(burn);
        }
        burn.left += damage;
    }

    private void End(Burn burn)
    {
        burns.Remove(burn);
        if (burn.flames != null) VfxPool.Release(burn.flames);
        burn.flames = null;
    }

    private void Tick(Burn burn)
    {
        float damage = TickDamage(burn.left, stats.Damage, damageFractionPerSecond / Mathf.Max(0.01f, tickRate));
        burn.left -= damage;

        var enemy = burn.enemy;
        Vector3 position = enemy.transform.position;
        enemy.Health.TakeDamage(TurretDamageCalculator.Compute(damage, enemy), this);
        if (!TurretAttackSync.StillAlive(enemy, burn.spawnId))
        {
            End(burn);
            TrySpreadBurn(position, enemy);
            return;
        }
        if (burn.left <= 0.01f)
        {
            End(burn);
            return;
        }

        bool voxelBurn = impactFx != null && impactFx.HasLoop;
        if (vfxOnEachTick && impactVfxPrefab && !voxelBurn)
            VfxPool.Spawn(impactVfxPrefab, position + Vector3.up * 0.35f, Quaternion.identity, impactVfxLifetime, parentVfxToHit ? enemy.transform : null);
    }

    private void TrySpreadBurn(Vector3 from, Enemy dead)
    {
        int spreads = Mathf.RoundToInt(GameModifiersManager.Stat(ModifierStat.FireSpreadOnDeath));
        if (spreads <= 0 || spreadRadius <= 0f) return;

        Enemy closest = null;
        float bestSqr = spreadRadius * spreadRadius;
        var tracked = EnemyTracker.Enemies;
        for (int i = 0; i < tracked.Count; i++)
        {
            var enemy = tracked[i];
            if (enemy == null || enemy == dead || !enemy.isActiveAndEnabled) continue;
            if (enemy.Health == null || enemy.Health.IsDead() || !enemy.IsTargetable()) continue;

            float sqr = (enemy.transform.position - from).sqrMagnitude;
            if (sqr <= bestSqr)
            {
                bestSqr = sqr;
                closest = enemy;
            }
        }

        if (closest != null) AddBurn(closest, closest.SpawnId);
    }

    private void SpawnImpactVfx(RaycastHit hit, Vector3 fallbackDir, Vector3 shotDir, Enemy enemy)
    {
        bool voxel = impactFx != null && impactFx.PlayHit(enemy, hit.point, shotDir);
        if (!voxel && impactVfxPrefab)
        {
            Vector3 normal = hit.normal.sqrMagnitude > 0.0001f ? hit.normal : -fallbackDir;
            Vector3 pos = hit.point + normal * impactVfxOffsetAlongNormal;
            Transform follow = parentVfxToHit && hit.collider != null ? hit.collider.transform : null;
            VfxPool.Spawn(impactVfxPrefab, pos, Quaternion.LookRotation(normal), impactVfxLifetime, follow);
        }

        if (impactClip) SfxLimiter.Play(impactClip, transform.position, impactVolume, audioSource);
    }

    private static bool TryGetEnemy(Transform t, out Enemy enemy)
    {
        enemy = null;
        if (!t) return false;

        enemy = t.GetComponentInParent<Enemy>();
        return enemy != null && enemy.Health != null;
    }
}
