using UnityEngine;

public class TurretTargeting : MonoBehaviour, ITargetingBehavior
{
    public enum TargetingMode { Closest, Farthest, HighestHealth, LowestHealth }
    public TargetingMode mode = TargetingMode.Closest;

    [Header("Performance")]
    [Tooltip("Seconds between full target searches, also with nobody in range. The current target is kept while it stays valid.")]
    [SerializeField, Min(0.02f)] private float retargetInterval = 0.12f;

    private ITurretStats stats;
    private TurretShooter shooter;
    private Enemy current;
    private float nextRetarget;

    public Enemy CurrentEnemy => current;
    public int SearchCount { get; private set; }

    void Awake()
    {
        stats = GetComponent<ITurretStats>();
        shooter = GetComponent<TurretShooter>();
    }

    void OnEnable()
    {
        current = null;
        nextRetarget = Time.time + Random.Range(0f, retargetInterval);
    }

    void Update()
    {
        if (stats == null || shooter == null) return;

        float range = stats.Range;
        float now = Time.time;
        // A lost target is replaced at once. With nobody in range it waits too: many idle turrets would search every frame
        bool lost = current is not null && !IsStillValid(current, transform.position, range);
        if (now < nextRetarget && !lost) return;
        current = FindBest(transform.position, range);
        nextRetarget = now + retargetInterval;
        SearchCount++;
        shooter.SetTarget(current != null ? current.transform : null);
    }

    private bool IsStillValid(Enemy e, Vector3 turretPosition, float range)
    {
        if (e == null || !e.gameObject.activeInHierarchy || e.Health == null || e.Health.IsDead() || !e.IsTargetable()) return false;
        float d2 = (e.transform.position - turretPosition).sqrMagnitude;
        return d2 <= range * range && IsValidTarget(e, d2);
    }

    public void NextMode()
    {
        mode = (TargetingMode)(((int)mode + 1) % System.Enum.GetValues(typeof(TargetingMode)).Length);
    }

    protected virtual bool IsValidTarget(Enemy enemy, float sqrDistance)
    {
        return true;
    }

    protected virtual float PriorityScore(Enemy enemy)
    {
        return 0f;
    }

    public Transform GetTarget(Vector3 turretPosition, float range)
    {
        var best = FindBest(turretPosition, range);
        return best != null ? best.transform : null;
    }

    private Enemy FindBest(Vector3 turretPosition, float range)
    {
        float r2 = range * range;
        Enemy best = null;
        float bestScore = 0f;

        var list = EnemyTracker.Enemies;
        for (int i = 0; i < list.Count; i++)
        {
            var e = list[i];
            if (e == null || e.Health == null || e.Health.IsDead() || !e.IsTargetable()) continue;

            float d2 = (e.transform.position - turretPosition).sqrMagnitude;
            if (d2 > r2 || !IsValidTarget(e, d2)) continue;

            float score = mode switch
            {
                TargetingMode.Closest => -d2,
                TargetingMode.Farthest => d2,
                TargetingMode.HighestHealth => e.Health.GetCurrentHealth(),
                TargetingMode.LowestHealth => -e.Health.GetCurrentHealth(),
                _ => 0f
            };
            score += PriorityScore(e) * 1000000f;

            if (best == null || score > bestScore)
            {
                best = e;
                bestScore = score;
            }
        }

        return best;
    }
}
