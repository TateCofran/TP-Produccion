using UnityEngine;

/// <summary>
/// Voxel impacts exported from EnemyStudio (Assets/Models/Impacts), one set per turret.
/// Every turret uses the same four slots; TurretImpactInstaller fills them.
/// </summary>
[DisallowMultipleComponent]
public sealed class TurretImpactVfx : MonoBehaviour
{
    public enum Kind { Hit, Strong, Max }

    /// <summary>EnemyStudio draws the area effects with these radii, in world units.</summary>
    public const float MortarAuthoredRadius = 1.5f;
    public const float AuraAuthoredRadius = 2.5f;

    [SerializeField] private GameObject hit;
    [Tooltip("Sniper double shot, half charged Rift, Guillotine on bosses, Reaper kill, Purifier shield break.")]
    [SerializeField] private GameObject strong;
    [Tooltip("Fully charged Rift.")]
    [SerializeField] private GameObject max;
    [Tooltip("Burn, shock, purifier contact and mortar marker.")]
    [SerializeField] private GameObject loop;
    [Tooltip("Size of the impacts drawn at the hit point.")]
    [SerializeField, Min(0.05f)] private float hitScale = 0.65f;
    [Tooltip("Size of the effects around the whole body, for an enemy 1 unit tall.")]
    [SerializeField, Min(0.05f)] private float bodyScale = 1f;
    [SerializeField, Min(0.05f)] private float loopScale = 1.5f;

    private GameObject heldLoop;
    private Enemy heldEnemy;
    private int heldSpawnId;
    private float heldUntil;

    public bool HasHit => hit != null;
    public bool HasStrong => strong != null;
    public bool HasLoop => loop != null;

    private GameObject PrefabFor(Kind kind)
    {
        if (kind == Kind.Max && max != null) return max;
        return kind != Kind.Hit && strong != null ? strong : hit;
    }

    /// <summary>Impact at the hit point. False when there is no voxel impact, so the caller can use its old one.</summary>
    public bool PlayHit(Enemy enemy, Vector3 point, Vector3 shotDir, Kind kind = Kind.Hit)
    {
        var prefab = PrefabFor(kind);
        if (prefab == null) return false;
        if (enemy != null) point.y = Mathf.Max(point.y, enemy.transform.position.y + VoxelVfx.RoadSurface + VoxelVfx.BodyHeight(enemy) * 0.5f);
        VoxelVfx.Spawn(prefab, point, shotDir, hitScale, VoxelVfx.DurationOf(prefab), enemy != null ? enemy.transform : null);
        return true;
    }

    /// <summary>Impact drawn from the feet up and sized to the enemy (guillotine cut, reaped soul).</summary>
    public bool PlayBody(Enemy enemy, Vector3 shotDir, Kind kind = Kind.Hit)
    {
        var prefab = PrefabFor(kind);
        if (prefab == null || enemy == null) return false;
        VoxelVfx.Spawn(prefab, VoxelVfx.Feet(enemy), shotDir, bodyScale * VoxelVfx.BodyHeight(enemy), VoxelVfx.DurationOf(prefab), enemy.transform);
        return true;
    }

    /// <summary>One turn of the loop on an enemy (Tesla shock).</summary>
    public void PlayLoopOnce(Enemy enemy)
    {
        if (loop == null || enemy == null) return;
        VoxelVfx.Spawn(loop, VoxelVfx.Feet(enemy), Vector3.forward, loopScale * VoxelVfx.BodyHeight(enemy), VoxelVfx.DurationOf(loop), enemy.transform);
    }

    /// <summary>A loop on an enemy that the caller releases with VfxPool.Release. For turrets with several enemies at once (fire).</summary>
    public GameObject SpawnLoop(Enemy enemy) =>
        loop != null && enemy != null ? VoxelVfx.Spawn(loop, VoxelVfx.Feet(enemy), Vector3.forward, loopScale * VoxelVfx.BodyHeight(enemy), 0f, enemy.transform) : null;

    /// <summary>Keeps the loop on an enemy for these seconds. Call again to extend it; it ends early if the enemy dies.</summary>
    public void HoldLoop(Enemy enemy, float seconds)
    {
        if (loop == null || enemy == null) return;
        if (heldLoop == null || heldEnemy != enemy || !enemy.IsSameSpawn(heldSpawnId))
        {
            StopLoop();
            heldEnemy = enemy;
            heldSpawnId = enemy.SpawnId;
            heldLoop = VoxelVfx.Spawn(loop, VoxelVfx.Feet(enemy), Vector3.forward, loopScale * VoxelVfx.BodyHeight(enemy), 0f, enemy.transform);
        }
        heldUntil = Time.time + seconds;
    }

    public void StopLoop()
    {
        if (heldLoop != null) VfxPool.Release(heldLoop);
        heldLoop = null;
        heldEnemy = null;
    }

    /// <summary>Area effect whose outer ring ends exactly at the radius.</summary>
    public bool PlayArea(Vector3 center, float radius, float authoredRadius)
    {
        if (hit == null) return false;
        VoxelVfx.Spawn(hit, center, Vector3.forward, radius / authoredRadius, VoxelVfx.DurationOf(hit), null);
        return true;
    }

    /// <summary>Looping ground marker. The caller releases it with VfxPool.Release.</summary>
    public GameObject SpawnMarker(Vector3 center, float radius)
    {
        return loop != null ? VoxelVfx.Spawn(loop, center, Vector3.forward, radius / MortarAuthoredRadius, 0f, null) : null;
    }

    private void Update()
    {
        if (heldLoop == null) return;
        if (Time.time > heldUntil || !TurretAttackSync.StillAlive(heldEnemy, heldSpawnId)) StopLoop();
    }

    private void OnDisable()
    {
        StopLoop();
    }
}
