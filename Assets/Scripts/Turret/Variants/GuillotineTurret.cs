using UnityEngine;

[RequireComponent(typeof(TurretDataHolder))]
public class GuillotineTurret : MonoBehaviour, IShootingBehavior, ITurretInfoProvider
{
    [Header("Percent Damage")]
    [Tooltip("Percent of max health per hit against bosses and mini bosses. The normal percent is the turret data damage.")]
    [SerializeField, Min(0f)] private float bossPercent = 4f;
    [Tooltip("Percent added per turret level.")]
    [SerializeField, Min(0f)] private float percentPerLevel = 0.5f;
    [Tooltip("Multiplier applied to the percent damage against final bosses. Mini bosses are not affected.")]
    [SerializeField, Range(0f, 1f)] private float bossPercentMultiplier = 0.25f;

    [Header("Blade")]
    [SerializeField] private Color bladeColor = new Color(0.85f, 0.9f, 1f, 1f);
    [SerializeField, Min(0.1f)] private float bladeHeight = 3f;

    private TurretDataHolder holder;
    private TurretStats stats;
    private TurretAttackSync attackSync;
    private TurretImpactVfx impactFx;
    private float percentMultiplier = 1f;

    public float PercentMultiplier { get => percentMultiplier; set => percentMultiplier = Mathf.Max(0f, value); }
    public float LastDamage { get; private set; }

    private void Awake()
    {
        holder = GetComponent<TurretDataHolder>();
        stats = GetComponent<TurretStats>();
        attackSync = GetComponent<TurretAttackSync>();
        impactFx = GetComponent<TurretImpactVfx>();
    }

    private int Level => stats != null ? Mathf.Max(1, stats.UpgradeLevel) : 1;

    public float NormalPercent => ((holder != null && holder.turretDataSO != null ? holder.turretDataSO.damage : 8f) + percentPerLevel * (Level - 1)) * percentMultiplier;
    public float BossPercent => (bossPercent + percentPerLevel * (Level - 1)) * percentMultiplier;
    public float FinalBossPercent => BossPercent * bossPercentMultiplier;

    private float PercentFor(EnemyType type)
    {
        if (IsFinalBoss(type)) return FinalBossPercent;
        return TurretDamageCalculator.IsBossType(type) ? BossPercent : NormalPercent;
    }

    private static bool IsFinalBoss(EnemyType type) => type == EnemyType.Boss || type == EnemyType.Boss2 || type == EnemyType.Boss3;

    public void Shoot(Transform firePoint, Transform target, ITurretStats turretStats)
    {
        if (target == null) return;
        var enemy = target.GetComponentInParent<Enemy>();
        if (enemy == null || enemy.Health == null || enemy.Health.IsDead()) return;

        Vector3 p = target.position;
        if (attackSync != null && attackSync.HasShotVisual && firePoint != null)
        {
            // Voxel slash wave of the Fire clip, sent at the target; the cut lands when it arrives.
            Vector3 end = p + Vector3.up * 0.4f;
            attackSync.LaunchVisual(firePoint.position, end);
            int spawnId = enemy.SpawnId;
            attackSync.AfterFlight(attackSync.FlightTime(firePoint.position, end), () =>
            {
                if (TurretAttackSync.StillAlive(enemy, spawnId)) Cut(enemy);
            });
        }
        else
        {
            Cut(enemy);
            FeedbackFxPool.Tracer(p + Vector3.up * bladeHeight, p + Vector3.up * 0.2f, bladeColor, 0.35f, 0.12f);
            FeedbackFxPool.MuzzleFlash(p + Vector3.up * 0.5f, bladeColor, 1.2f, 0.12f);
        }
        if (firePoint != null) TurretShotFeedback.For(this)?.OnShot(firePoint.position);
    }

    private void Cut(Enemy enemy)
    {
        if (impactFx != null)
            impactFx.PlayBody(enemy, enemy.transform.position - transform.position,
                TurretDamageCalculator.IsBossType(enemy.Type) ? TurretImpactVfx.Kind.Strong : TurretImpactVfx.Kind.Hit);
        float percent = PercentFor(enemy.Type);
        float raw = enemy.Health.GetMaxHealth() * percent / 100f;
        LastDamage = TurretDamageCalculator.Compute(raw, enemy);
        enemy.Health.TakeDamage(LastDamage, this);
    }

    public string GetInfoLine()
    {
        return $"Cut: {NormalPercent:0.#}% max health ({BossPercent:0.#}% vs mini bosses, {FinalBossPercent:0.##}% vs bosses)";
    }
}
