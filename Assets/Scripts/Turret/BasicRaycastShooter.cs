using UnityEngine;

[RequireComponent(typeof(TurretDataHolder))]
public class BasicRaycastShooter : MonoBehaviour, IShootingBehavior
{
    [Header("Raycast")]
    [SerializeField] private LayerMask hittableLayers = ~0;
    [SerializeField] private float sphereCastRadius = 0.18f;
    [SerializeField] private Vector3 targetOffset = new Vector3(0f, 0.35f, 0f);
    [SerializeField] private bool debugDraw = false;

    [Header("Impact VFX")]
    [Tooltip("Prefab spawned at the impact point.")]
    [SerializeField] private GameObject impactVfxPrefab;
    [Tooltip("Offset along the hit normal so the VFX does not clip into the enemy.")]
    [SerializeField] private float impactVfxOffsetAlongNormal = 0.03f;
    [Tooltip("If enabled, the VFX follows the enemy that was hit.")]
    [SerializeField] private bool parentVfxToHit = true;
    [Tooltip("Seconds before the VFX is returned to the pool.")]
    [SerializeField] private float impactVfxLifetime = 1.5f;

    [Header("Impact Sound")]
    [SerializeField] private AudioClip impactClip;
    [Range(0f, 1f)]
    [SerializeField] private float impactVolume = 1f;
    [SerializeField] private bool ensureAudioSource = true;

    private AudioSource audioSource;
    private TurretDataHolder dataHolder;
    private Turret hostTurret;
    private IDamageMultiplierProvider damageMultiplier;
    private int shotCount;
    private float flightDelay;
    private TurretAttackSync flightSync;
    private TurretImpactVfx impactFx;
    private RiftCannonTurret rift;

    private void Awake()
    {
        dataHolder = GetComponent<TurretDataHolder>();
        hostTurret = GetComponent<Turret>();
        damageMultiplier = GetComponent<IDamageMultiplierProvider>();
        impactFx = GetComponent<TurretImpactVfx>();
        rift = damageMultiplier as RiftCannonTurret;
        if (!ensureAudioSource) return;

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

    public void Shoot(Transform firePoint, Transform target, ITurretStats stats)
    {
        if (!firePoint || !target || stats == null) return;

        Vector3 origin = firePoint.position;
        Vector3 toTarget = target.position + targetOffset - origin;
        float distance = toTarget.magnitude;
        if (distance <= 0.001f) return;

        Vector3 dir = toTarget / distance;
        float nthShot = GetNthShotMultiplier();
        float damage = Mathf.Max(1, (int)stats.Damage) * nthShot;
        var impactKind = rift != null ? rift.ImpactKind : nthShot > 1f ? TurretImpactVfx.Kind.Strong : TurretImpactVfx.Kind.Hit;
        if (damageMultiplier != null) damage *= damageMultiplier.GetDamageMultiplier(target.GetComponentInParent<Enemy>());

        var feedback = TurretShotFeedback.For(this);
        feedback?.OnShot(origin);
        if (feedback != null && (IsSniper || feedback.Sync != null)) feedback.Tracer(origin, origin + dir * distance);
        // With a voxel shot the hit lands when the projectile reaches the target.
        flightDelay = feedback != null && feedback.Sync != null ? feedback.Sync.FlightTime(origin, origin + dir * distance) : 0f;
        flightSync = feedback != null ? feedback.Sync : null;

        // Cast from a bit behind the muzzle: a long barrel can end inside a close enemy's collider, and rays miss colliders they start in.
        const float castBackoff = 0.75f;
        Vector3 castOrigin = origin - dir * castBackoff;
        float castDistance = distance + 0.25f + castBackoff;

        if (Physics.Raycast(castOrigin, dir, out RaycastHit hit, castDistance, hittableLayers, QueryTriggerInteraction.Ignore))
        {
            OnHit(hit, dir, damage, impactKind);
            if (debugDraw) Debug.DrawLine(origin, hit.point, Color.cyan, 0.1f);
            return;
        }

        if (sphereCastRadius > 0f &&
            Physics.SphereCast(castOrigin, sphereCastRadius, dir, out RaycastHit sphereHit, castDistance, hittableLayers, QueryTriggerInteraction.Ignore))
        {
            OnHit(sphereHit, dir, damage, impactKind);
            if (debugDraw) Debug.DrawLine(origin, sphereHit.point, Color.yellow, 0.1f);
            return;
        }

        if (debugDraw) Debug.DrawLine(origin, origin + dir * Mathf.Min(distance, 5f), Color.red, 0.1f);
    }

    private void OnHit(RaycastHit hit, Vector3 dir, float damage, TurretImpactVfx.Kind impactKind)
    {
        if (flightSync == null || flightDelay <= 0f)
        {
            SpawnImpactVfx(hit, dir, hit.collider.GetComponentInParent<Enemy>(), impactKind);
            TryApplyDamage(hit.collider.transform, damage);
            return;
        }

        Transform hitTf = hit.collider.transform;
        var enemy = hitTf.GetComponentInParent<Enemy>();
        int spawnId = enemy != null ? enemy.SpawnId : 0;
        flightSync.AfterFlight(flightDelay, () =>
        {
            if (enemy != null ? !TurretAttackSync.StillAlive(enemy, spawnId) : hitTf == null) return;
            SpawnImpactVfx(hit, dir, enemy, impactKind);
            TryApplyDamage(hitTf, damage);
        });
    }

    private void SpawnImpactVfx(RaycastHit hit, Vector3 fallbackDir, Enemy enemy, TurretImpactVfx.Kind impactKind)
    {
        // The shot may land after the enemy moved: draw the impact on the enemy, not where it was.
        Vector3 point = enemy != null ? new Vector3(enemy.transform.position.x, hit.point.y, enemy.transform.position.z) : hit.point;
        bool voxel = impactFx != null && impactFx.PlayHit(enemy, point, fallbackDir, impactKind);
        if (!voxel && impactVfxPrefab)
        {
            Vector3 normal = hit.normal.sqrMagnitude > 0.0001f ? hit.normal : -fallbackDir;
            Vector3 pos = hit.point + normal * impactVfxOffsetAlongNormal;
            Transform follow = parentVfxToHit ? hit.collider.transform : null;
            VfxPool.Spawn(impactVfxPrefab, pos, Quaternion.LookRotation(normal), impactVfxLifetime, follow);
        }

        if (impactClip) SfxLimiter.Play(impactClip, transform.position, impactVolume, audioSource);
    }

    private bool IsSniper => dataHolder != null && dataHolder.turretDataSO != null && dataHolder.turretDataSO.turretType == TurretType.Sniper;

    private float GetNthShotMultiplier()
    {
        if (dataHolder == null || dataHolder.turretDataSO == null || dataHolder.turretDataSO.turretType != TurretType.Sniper)
            return 1f;

        int everyN = Mathf.RoundToInt(GameModifiersManager.Stat(ModifierStat.SniperNthShotDouble));
        if (everyN <= 0) return 1f;

        shotCount++;
        if (shotCount < everyN) return 1f;

        shotCount = 0;
        return 2f;
    }

    private bool TryApplyDamage(Transform hitTf, float damage)
    {
        if (!hitTf) return false;

        var enemy = hitTf.GetComponentInParent<Enemy>();
        int finalDamage = TurretDamageCalculator.ComputeInt(damage, enemy, Turret.SynergyOf(hostTurret));

        var enemyHealth = enemy != null && enemy.Health != null ? enemy.Health : hitTf.GetComponentInParent<EnemyHealth>();
        if (enemyHealth != null) { enemyHealth.TakeDamage(finalDamage, this); return true; }

        var damageable = hitTf.GetComponentInParent<IDamageable>();
        if (damageable != null) { damageable.TakeDamage(finalDamage); return true; }

        return false;
    }
}
