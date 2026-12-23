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

    private float tickCountdown;
    private Enemy burningTarget;
    private int burningSpawnId;
    private TurretAttackSync attackSync;
    private TurretImpactVfx impactFx;
    private bool HasVoxelShot => attackSync != null && attackSync.HasShotVisual;
    private float totalDamageApplied;

    private void Awake()
    {
        stats = GetComponent<ITurretStats>();
        hostTurret = GetComponent<Turret>();
        attackSync = GetComponent<TurretAttackSync>();
        impactFx = GetComponent<TurretImpactVfx>();
        if (!firePoint) Debug.LogWarning("[FireTurret] firePoint is not assigned");
        tickCountdown = 0f;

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
    }

    private void Update()
    {
        if (burningTarget == null) return;

        tickCountdown -= Time.deltaTime;
        if (tickCountdown <= 0f)
        {
            ApplyBurnDamage();
            tickCountdown = 1f / Mathf.Max(0.01f, tickRate);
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
            if (enemy != null) StartOrRefreshBurn(enemy, spawnId);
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
            StartOrRefreshBurn(enemyAtShot, spawnIdAtShot);
    }

    private void StartOrRefreshBurn(Enemy enemy, int spawnId)
    {
        if (enemy == null || enemy.Health == null || enemy.Health.IsDead()) return;
        if (burningTarget == enemy && burningSpawnId == spawnId) return;

        burningTarget = enemy;
        burningSpawnId = spawnId;
        totalDamageApplied = 0f;
        tickCountdown = 0f;
        if (impactFx != null) impactFx.HoldLoop(enemy, float.PositiveInfinity);
    }

    private void ClearBurn()
    {
        if (impactFx != null) impactFx.StopLoop();
        burningTarget = null;
        totalDamageApplied = 0f;
    }

    private void ApplyBurnDamage()
    {
        if (burningTarget == null || burningTarget.Health == null) return;

        if (burningTarget.Health.IsDead() || !burningTarget.IsSameSpawn(burningSpawnId))
        {
            ClearBurn();
            return;
        }

        var synergy = Turret.SynergyOf(hostTurret);
        float burnCap = stats.Damage * (1f + (synergy != null ? synergy.Get(SynergyStat.BurnDuration) : 0f));
        if (totalDamageApplied >= burnCap)
        {
            ClearBurn();
            return;
        }

        float remaining = burnCap - totalDamageApplied;
        float dps = Mathf.Max(0f, stats.Damage * damageFractionPerSecond);
        float damageThisTick = Mathf.Min(dps, remaining);

        int damage = TurretDamageCalculator.ComputeInt(damageThisTick, burningTarget);
        float before = burningTarget.Health.GetCurrentHealth();
        Vector3 burnPosition = burningTarget.transform.position;
        Enemy burnedEnemy = burningTarget;
        burningTarget.Health.TakeDamage(damage, this);
        float after = burningTarget != null && burningTarget.Health != null ? burningTarget.Health.GetCurrentHealth() : 0f;

        totalDamageApplied += Mathf.Max(0f, before - after);

        if (burnedEnemy.Health == null || burnedEnemy.Health.IsDead() || !burnedEnemy.IsSameSpawn(burningSpawnId))
        {
            ClearBurn();
            TrySpreadBurn(burnPosition, burnedEnemy);
            return;
        }

        bool voxelBurn = impactFx != null && impactFx.HasLoop;
        if (vfxOnEachTick && impactVfxPrefab && !voxelBurn)
        {
            Vector3 pos = burningTarget.transform.position + Vector3.up * 0.35f;
            Transform follow = parentVfxToHit ? burningTarget.transform : null;
            VfxPool.Spawn(impactVfxPrefab, pos, Quaternion.identity, impactVfxLifetime, follow);
        }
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

        if (closest != null) StartOrRefreshBurn(closest, closest.SpawnId);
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
