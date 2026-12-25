using System.Collections.Generic;
using UnityEngine;

/// <summary>Its rings open two pits further ahead on the road and an enemy climbs out of each one.</summary>
public class Ability_RiftGate : CastAbility
{
    [SerializeField] private EnemyType spawnType = EnemyType.Minion5;
    [SerializeField] private float[] aheadMeters = { 2.6f, 4.4f };
    [SerializeField, Min(0f)] private float riseSeconds = 0.8f;

    private static readonly float[] Times = { 1.45f, 1.65f };
    protected override AbilityVfx Effect => AbilityVfx.RiftGate;
    protected override IReadOnlyList<float> Hits => Times;
    protected override bool CanCast() => EnemyPool.Instance != null && Ctx.Enemy.RemainingDistance > Radius(aheadMeters[^1]) + 1.5f;

    protected override void Hit(int index)
    {
        var go = EnemyPool.Instance.GetEnemy(spawnType);
        if (go == null || !go.TryGetComponent<Enemy>(out var enemy)) return;
        enemy.Init(Ability_LinkedShield.RouteFrom(Ctx.Transform.position, Ctx.GetRoute(), Ctx.GetWaypointIndex(), Radius(aheadMeters[index])));
        enemy.MarkAsSummoned();
        enemy.Rise(riseSeconds, Ctx.Transform.rotation);
        WaveManager.Instance?.RegisterExtraEnemies(1);
    }
}
