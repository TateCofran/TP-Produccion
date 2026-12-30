using System.Collections.Generic;
using UnityEngine;

public class TurretShooter : MonoBehaviour
{
    [SerializeField] private Transform firePoint;
    private IShootingBehavior shootingBehavior;
    private ITurretStats stats;
    private TurretVisualAnimator visualAnim;
    private TurretAttackSync attackSync;

    private float fireCountdown;
    private Transform currentTarget;

    private bool _combatEnabled = true;

    // Shots waiting for the release frame of the voxel Fire clip.
    private struct PendingShot
    {
        public float ReleaseAt;
        public Enemy Enemy;
        public int SpawnId;
    }
    private readonly List<PendingShot> pending = new();

    public Transform CurrentTarget => currentTarget;
    public int PendingShots => pending.Count;

    void Awake()
    {
        stats = GetComponent<ITurretStats>();
        shootingBehavior = GetComponent<IShootingBehavior>();
        visualAnim = GetComponent<TurretVisualAnimator>();
        attackSync = GetComponent<TurretAttackSync>();

        if (shootingBehavior == null)
        {
            Debug.LogWarning($"[TurretShooter] No IShootingBehavior on {gameObject.name}. This component will not shoot");
            enabled = false;
        }
    }

    void OnDisable()
    {
        pending.Clear();
    }

    void Update()
    {
        if (!_combatEnabled) return;
        ReleasePendingShots();
        if (currentTarget == null) return;

        if (TickFire(ref fireCountdown, Time.deltaTime, stats.FireRate)) Shoot();
    }

    /// <summary>True on the frames that shoot, one shot at most. The time the frame went over counts for the next shot, so the rate does not change with the FPS or the game speed.</summary>
    public static bool TickFire(ref float countdown, float deltaTime, float fireRate)
    {
        countdown -= deltaTime;
        if (countdown > 0f) return false;
        // Never below 0: a long frame must not leave a burst of shots behind
        countdown = Mathf.Max(0f, countdown + 1f / Mathf.Max(0.01f, fireRate));
        return true;
    }

    public void SetTarget(Transform target)
    {
        if (target == currentTarget) return;
        if (target == null) { currentTarget = null; return; }

        var enemy = target.GetComponent<Enemy>();
        currentTarget = enemy ? target : null;
    }

    public void SetCombatEnabled(bool enabledCombat)
    {
        _combatEnabled = enabledCombat;
        if (!enabledCombat) pending.Clear();
    }

    private void Shoot()
    {
        if (shootingBehavior == null || firePoint == null || stats == null) return;

        if (attackSync == null)
        {
            shootingBehavior.Shoot(firePoint, currentTarget, stats);
            if (visualAnim != null) visualAnim.PlayFire();
            return;
        }

        float delay = attackSync.BeginAttack(1f / Mathf.Max(0.01f, stats.FireRate));
        var enemy = currentTarget.GetComponent<Enemy>();
        if (delay <= 0f || enemy == null)
        {
            Release(currentTarget);
            return;
        }
        pending.Add(new PendingShot { ReleaseAt = Time.time + delay, Enemy = enemy, SpawnId = enemy.SpawnId });
    }

    private void ReleasePendingShots()
    {
        for (int i = 0; i < pending.Count; i++)
        {
            var shot = pending[i];
            if (Time.time < shot.ReleaseAt) continue;
            pending.RemoveAt(i--);

            var e = shot.Enemy;
            bool alive = e != null && e.gameObject.activeInHierarchy && e.IsSameSpawn(shot.SpawnId) && e.Health != null && !e.Health.IsDead();
            Transform target = alive ? e.transform : currentTarget;
            if (target != null) Release(target);
        }
    }

    private void Release(Transform target)
    {
        attackSync.PrepareFirePoint(firePoint, target);
        shootingBehavior.Shoot(firePoint, target, stats);
    }
}
