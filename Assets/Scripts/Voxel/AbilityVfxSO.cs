using UnityEngine;

/// <summary>Voxel effects of the enemy abilities. The names are the ids of EnemyStudio.</summary>
public enum AbilityVfx
{
    EMPBlast,
    TurretDisabled,
    TurretDestroyed,
    HealAuraPulse,
    HealReceived,
    SelfHeal,
    SoulDrain,
    ShieldAuraPulse,
    ShieldActive,
    ShieldUp,
    ShieldBreak,
    LinkedShieldSpawn,
    LinkedShieldActive,
    ShieldLink,
    Revive,
    SummonPortal,
    DeathSpawn,
    Sprint,
    SpeedAuraPulse,
    SpeedBuff,

    // Zones 4 and 5 and the final boss
    EmberLeap,
    PackHowl,
    MagmaShell,
    ExecutionerWhirl,
    AnvilQuake,
    RiftStep,
    VoidBloom,
    CrystalBulwark,
    RiftGate,
    VoidMaw,
    RangeDrained,
    SunderedCrown,
}

/// <summary>One prefab per ability effect (Assets/Resources/AbilityVfx.asset, filled by VoxelImpactInstaller).</summary>
public sealed class AbilityVfxSO : ScriptableObject
{
    /// <summary>EnemyStudio draws the area pulses with this radius, in world units.</summary>
    private const float AuraAuthoredRadius = 5f;
    private const float EmpAuthoredRadius = 20f;

    [Tooltip("Same order as the AbilityVfx enum.")]
    [SerializeField] private GameObject[] prefabs = new GameObject[0];

    private static AbilityVfxSO current;

    private static GameObject PrefabOf(AbilityVfx id)
    {
        if (current == null) current = Resources.Load<AbilityVfxSO>("AbilityVfx");
        return current != null && (int)id < current.prefabs.Length ? current.prefabs[(int)id] : null;
    }

    /// <summary>Plays once around the whole body and follows the enemy.</summary>
    public static void PlayBody(AbilityVfx id, Enemy enemy)
    {
        var prefab = PrefabOf(id);
        if (prefab != null && enemy != null)
            VoxelVfx.Spawn(prefab, VoxelVfx.Feet(enemy), enemy.transform.forward, VoxelVfx.BodyHeight(enemy), VoxelVfx.DurationOf(prefab), enemy.transform);
    }

    /// <summary>Loop around the whole body. The caller releases it with VfxPool.Release.</summary>
    public static GameObject HoldBody(AbilityVfx id, Enemy enemy)
    {
        var prefab = PrefabOf(id);
        return prefab != null ? VoxelVfx.Spawn(prefab, VoxelVfx.Feet(enemy), enemy.transform.forward, VoxelVfx.BodyHeight(enemy), 0f, enemy.transform) : null;
    }

    /// <summary>Plays once on the road, at a point of the enemies' route.</summary>
    public static void PlayOnRoad(AbilityVfx id, Vector3 routePoint)
    {
        var prefab = PrefabOf(id);
        if (prefab != null) VoxelVfx.Spawn(prefab, routePoint + Vector3.up * VoxelVfx.RoadSurface, Vector3.forward, 1f, VoxelVfx.DurationOf(prefab), null);
    }

    /// <summary>Effect of a cast, with the scale of the body that makes it. It stays until <see cref="EndCast"/> or, without a loop, until it ends.</summary>
    public static GameObject PlayCast(AbilityVfx id, Vector3 feet, Vector3 forward, float scale, bool keep, Transform follow)
    {
        var prefab = PrefabOf(id);
        return prefab != null ? VoxelVfx.Spawn(prefab, feet, forward, scale, keep ? 0f : VoxelVfx.DurationOf(prefab), follow) : null;
    }

    /// <summary>First clip of a kept effect, before its loop.</summary>
    public static float PlaySeconds(GameObject vfx) => vfx != null ? VoxelVfx.DurationOf(vfx.GetComponent<PooledVfx>().Prefab) : 0f;

    /// <summary>Plays the last clip of an effect that was kept, and gives it back.</summary>
    public static void EndCast(GameObject vfx)
    {
        if (vfx == null || !vfx.activeSelf) return;
        var animator = vfx.GetComponentInChildren<Animator>();
        if (animator == null || !animator.HasState(0, EndState))
        {
            VfxPool.Release(vfx);
            return;
        }
        animator.CrossFadeInFixedTime(EndState, 0.1f, 0);
        vfx.GetComponent<PooledVfx>().ReleaseIn(VoxelVfx.ClipSeconds(animator, "End"));
    }

    private static readonly int EndState = Animator.StringToHash("End");

    /// <summary>Pulse whose outer ring ends exactly at the radius of the ability.</summary>
    public static void PlayArea(AbilityVfx id, Vector3 routePoint, float radius)
    {
        var prefab = PrefabOf(id);
        if (prefab == null) return;
        float authored = id == AbilityVfx.EMPBlast ? EmpAuthoredRadius : AuraAuthoredRadius;
        VoxelVfx.Spawn(prefab, routePoint + Vector3.up * VoxelVfx.RoadSurface, Vector3.forward, radius / authored, VoxelVfx.DurationOf(prefab), null);
    }

    /// <summary>On a turret. Seconds 0 plays it once; otherwise it loops that long.</summary>
    public static GameObject PlayTurret(AbilityVfx id, Transform turret, float seconds = 0f)
    {
        var prefab = PrefabOf(id);
        if (prefab == null) return null;
        return VoxelVfx.Spawn(prefab, turret.position, Vector3.forward, 1f, seconds > 0f ? seconds : VoxelVfx.DurationOf(prefab), seconds > 0f ? turret : null);
    }

    /// <summary>Effect one unit long, stretched between the bodies of two enemies. Without lifetime the caller releases it.</summary>
    public static GameObject PlayBetween(AbilityVfx id, Vector3 from, Vector3 to, bool loop)
    {
        var prefab = PrefabOf(id);
        if (prefab == null) return null;
        var go = VfxPool.Spawn(prefab, from, Quaternion.identity, loop ? 0f : VoxelVfx.DurationOf(prefab));
        Stretch(go, from, to);
        return go;
    }

    public static void Stretch(GameObject vfx, Vector3 from, Vector3 to)
    {
        var dir = to - from;
        float length = Mathf.Max(0.05f, dir.magnitude);
        vfx.transform.SetPositionAndRotation(from, dir.sqrMagnitude > 0.0001f ? Quaternion.LookRotation(dir) : Quaternion.identity);
        vfx.transform.localScale = new Vector3(1f, 1f, length);
    }

    public static Vector3 Chest(Enemy enemy) => VoxelVfx.Feet(enemy) + Vector3.up * (VoxelVfx.BodyHeight(enemy) * 0.5f);
}
