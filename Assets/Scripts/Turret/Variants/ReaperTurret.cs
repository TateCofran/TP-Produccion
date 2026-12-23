using UnityEngine;

[RequireComponent(typeof(TurretDataHolder))]
public class ReaperTurret : MonoBehaviour, IShootingBehavior, ITurretInfoProvider
{
    [Header("Essence Bonus")]
    [Tooltip("Extra essences for kills made by this turret (1 = +100%).")]
    [SerializeField, Min(0f)] private float essenceBonus = 1f;
    [SerializeField, Min(0f)] private float essenceBonusPerLevel = 0.1f;

    [Header("Visual")]
    [SerializeField] private Color shotColor = new Color(0.55f, 0.35f, 0.75f, 1f);
    [SerializeField] private Color scytheColor = new Color(0.75f, 0.6f, 1f, 1f);
    [SerializeField] private Vector3 targetOffset = new Vector3(0f, 0.6f, 0f);

    private TurretStats stats;
    private TurretAttackSync attackSync;
    private TurretImpactVfx impactFx;
    private float bonusMultiplier = 1f;

    public float BonusMultiplier { get => bonusMultiplier; set => bonusMultiplier = Mathf.Max(0f, value); }
    public int Kills { get; private set; }

    private int Level => stats != null ? Mathf.Max(1, stats.UpgradeLevel) : 1;
    public float EssenceMultiplier => 1f + (essenceBonus + essenceBonusPerLevel * (Level - 1)) * bonusMultiplier;

    private void Awake()
    {
        stats = GetComponent<TurretStats>();
        attackSync = GetComponent<TurretAttackSync>();
        impactFx = GetComponent<TurretImpactVfx>();
    }

    private bool HasVoxelShot => attackSync != null && attackSync.HasShotVisual;

    public void Shoot(Transform firePoint, Transform target, ITurretStats turretStats)
    {
        if (target == null || turretStats == null) return;
        var enemy = target.GetComponentInParent<Enemy>();
        if (enemy == null || enemy.Health == null || enemy.Health.IsDead()) return;

        Vector3 hitPoint = target.position + targetOffset;
        if (firePoint != null)
        {
            var feedback = TurretShotFeedback.For(this);
            feedback?.OnShot(firePoint.position);
            if (HasVoxelShot) attackSync.LaunchVisual(firePoint.position, hitPoint);
            else FeedbackFxPool.Tracer(firePoint.position, hitPoint, shotColor, 0.04f, 0.06f);
        }

        float damage = turretStats.Damage;
        if (HasVoxelShot && firePoint != null)
        {
            // The soul crescent reaps when it reaches the enemy.
            int spawnId = enemy.SpawnId;
            attackSync.AfterFlight(attackSync.FlightTime(firePoint.position, hitPoint), () =>
            {
                if (TurretAttackSync.StillAlive(enemy, spawnId)) Reap(enemy, damage, enemy.transform.position + targetOffset);
            });
            return;
        }
        Reap(enemy, damage, hitPoint);
    }

    private void Reap(Enemy enemy, float damage, Vector3 hitPoint)
    {
        enemy.LastHitSource = this;
        Vector3 dir = enemy.transform.position - transform.position;
        if (impactFx != null) impactFx.PlayHit(enemy, hitPoint, dir);
        enemy.Health.TakeDamage(TurretDamageCalculator.Compute(damage, enemy), this);
        if (enemy.Health.IsDead())
        {
            Kills++;
            if (impactFx == null || !impactFx.HasStrong || !impactFx.PlayBody(enemy, dir, TurretImpactVfx.Kind.Strong)) PlayScythe(hitPoint);
        }
        else if (enemy.LastHitSource == this)
        {
            enemy.LastHitSource = null;
        }
    }

    private void PlayScythe(Vector3 center)
    {
        if (HasVoxelShot) { attackSync.Burst(center, 2f, 0.35f); return; }
        const int segments = 6;
        float radius = 0.9f;
        Vector3 prev = center + new Vector3(-radius, 0.6f, 0f);
        for (int i = 1; i <= segments; i++)
        {
            float a = Mathf.Lerp(Mathf.PI, 0f, i / (float)segments);
            Vector3 next = center + new Vector3(Mathf.Cos(a) * radius, 0.6f + Mathf.Sin(a) * radius * 0.8f, 0f);
            FeedbackFxPool.Tracer(prev, next, scytheColor, 0.09f, 0.25f);
            prev = next;
        }
    }

    public string GetInfoLine()
    {
        return $"Kills give +{(EssenceMultiplier - 1f) * 100f:0}% essences";
    }
}
