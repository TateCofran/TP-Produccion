using System.Collections.Generic;
using UnityEngine;

/// <summary>What every voxel effect exported from EnemyStudio needs: spawn from the pool, size to the enemy and duration.</summary>
public static class VoxelVfx
{
    /// <summary>Height of the road surface above the enemies' route (VoxelUnityInstaller lifts their visuals by this).</summary>
    public const float RoadSurface = 0.45f;

    private static readonly Dictionary<GameObject, float> Durations = new();

    public static Vector3 Feet(Enemy enemy) => enemy.transform.position + Vector3.up * RoadSurface;

    public static float BodyHeight(Enemy enemy)
    {
        return enemy.TryGetComponent<BoxCollider>(out var box) ? Mathf.Clamp(box.size.y - RoadSurface, 0.5f, 3f) : 1f;
    }

    /// <summary>Lifetime 0 keeps it until VfxPool.Release.</summary>
    public static GameObject Spawn(GameObject prefab, Vector3 position, Vector3 forward, float scale, float lifetime, Transform follow)
    {
        // Rings lie on the ground: only turn around the vertical axis.
        forward.y = 0f;
        var rotation = forward.sqrMagnitude > 0.0001f ? Quaternion.LookRotation(forward) : Quaternion.identity;
        var go = VfxPool.Spawn(prefab, position, rotation, lifetime, follow);
        if (go != null) go.transform.localScale = Vector3.one * scale;
        return go;
    }

    public static float DurationOf(GameObject prefab)
    {
        if (Durations.TryGetValue(prefab, out float seconds)) return seconds;
        seconds = 0.6f;
        var animator = prefab.GetComponentInChildren<Animator>(true);
        if (animator != null && animator.runtimeAnimatorController != null)
            foreach (var clip in animator.runtimeAnimatorController.animationClips)
                if (clip != null)
                {
                    seconds = clip.length;
                    if (clip.name.EndsWith("_Play")) break; // the ones with several clips
                }
        Durations[prefab] = seconds;
        return seconds;
    }

    public static float ClipSeconds(Animator animator, string clipName)
    {
        foreach (var clip in animator.runtimeAnimatorController.animationClips)
            if (clip != null && clip.name.EndsWith("_" + clipName)) return clip.length;
        return 0.5f;
    }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetStatics() => Durations.Clear();
}
