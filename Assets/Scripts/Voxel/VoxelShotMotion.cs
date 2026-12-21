using UnityEngine;

/// <summary>
/// Moves a pooled clone of a turret's voxel projectile (built by TurretAttackSync)
/// and returns it to VfxPool when its motion ends.
/// </summary>
[DisallowMultipleComponent]
public sealed class VoxelShotMotion : MonoBehaviour
{
    private enum Mode { Manual, Fly, Stretch, Arc, Burst }

    private Mode mode;
    private Vector3 from, to;
    private Transform fromFollow, toFollow;
    private Vector3 toOffset;
    private float start, duration, endTime;
    private float arcHeight;
    private float baseScale;
    private float zMin, zLen;

    public Object Owner { get; private set; }

    internal void Init(Object owner, float scale, float templateZMin, float templateZLen)
    {
        Owner = owner;
        baseScale = scale;
        zMin = templateZMin;
        zLen = Mathf.Max(0.0001f, templateZLen);
        start = Time.time;
        endTime = float.PositiveInfinity;
        mode = Mode.Manual;
        fromFollow = toFollow = null;
        transform.localScale = Vector3.one * scale;
    }

    /// <summary>Travels from a to b in a straight line.</summary>
    internal void Fly(Vector3 a, Vector3 b, float speed)
    {
        mode = Mode.Fly;
        from = a;
        to = b;
        duration = Mathf.Max(0.03f, Vector3.Distance(a, b) / Mathf.Max(0.1f, speed));
        endTime = start + duration;
        Apply(0f);
    }

    /// <summary>Stretches the voxel mesh between two points (lightning, beams).</summary>
    internal void Stretch(Vector3 a, Vector3 b, float life)
    {
        mode = Mode.Stretch;
        from = a;
        to = b;
        fromFollow = toFollow = null;
        endTime = Time.time + life;
        Apply(0f);
    }

    /// <summary>Stretches between two moving transforms until Hold stops being called.</summary>
    internal void Hold(Transform a, Transform b, Vector3 bOffset, float life)
    {
        mode = Mode.Stretch;
        fromFollow = a;
        toFollow = b;
        toOffset = bOffset;
        endTime = Time.time + life;
        Apply(0f);
    }

    /// <summary>Lobbed shell: same parabola as MortarProjectile.</summary>
    internal void Arc(Vector3 a, Vector3 b, float flightTime, float height)
    {
        mode = Mode.Arc;
        from = a;
        to = b;
        arcHeight = height;
        duration = Mathf.Max(0.1f, flightTime);
        endTime = start + duration;
        Apply(0f);
    }

    /// <summary>Grows and fades out in place.</summary>
    internal void Burst(Vector3 at, float life)
    {
        mode = Mode.Burst;
        from = at;
        duration = Mathf.Max(0.05f, life);
        endTime = start + duration;
        Apply(0f);
    }

    private void LateUpdate()
    {
        if (mode == Mode.Manual) return;
        float k = duration > 0f ? Mathf.Clamp01((Time.time - start) / duration) : 0f;
        Apply(k);
        if (Time.time >= endTime) VfxPool.Release(gameObject);
    }

    private void Apply(float k)
    {
        switch (mode)
        {
            case Mode.Fly:
            {
                Vector3 dir = to - from;
                if (dir.sqrMagnitude > 0.0001f) transform.rotation = Quaternion.LookRotation(dir);
                transform.position = Vector3.Lerp(from, to, k);
                break;
            }
            case Mode.Arc:
            {
                Vector3 p = Vector3.Lerp(from, to, k);
                p.y += 4f * arcHeight * k * (1f - k);
                Vector3 flat = to - from;
                flat.y = 0f;
                Quaternion facing = flat.sqrMagnitude > 0.0001f ? Quaternion.LookRotation(flat) : Quaternion.identity;
                transform.SetPositionAndRotation(p, facing * Quaternion.Euler(360f * k, 180f * k, 0f));
                break;
            }
            case Mode.Stretch:
            {
                if (fromFollow != null) from = fromFollow.position;
                if (toFollow != null)
                {
                    if (!toFollow.gameObject.activeInHierarchy) { endTime = Time.time; toFollow = null; }
                    else to = toFollow.position + toOffset;
                }
                Vector3 dir = to - from;
                float dist = dir.magnitude;
                if (dist < 0.0001f) return;
                float flicker = 0.85f + Mathf.PerlinNoise(Time.time * 14f, start) * 0.3f;
                float zScale = dist / zLen;
                transform.rotation = Quaternion.LookRotation(dir / dist);
                transform.localScale = new Vector3(baseScale * flicker, baseScale * flicker, zScale);
                transform.position = from - transform.forward * (zMin * zScale);
                break;
            }
            case Mode.Burst:
                transform.position = from + Vector3.up * (0.25f * k);
                transform.localScale = Vector3.one * (baseScale * Mathf.Lerp(0.7f, 1.8f, k) * (1f - k * k * 0.9f));
                break;
        }
    }
}
