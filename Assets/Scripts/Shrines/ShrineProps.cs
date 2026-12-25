using System.Collections.Generic;
using UnityEngine;

/// <summary>Things of the zone around a shrine. When the zone changes, the old ones sink and the new ones come out of the ground.</summary>
[DisallowMultipleComponent]
public class ShrineProps : MonoBehaviour
{
    private struct Spot
    {
        public Vector2 cell;
        public float scale;
        public Spot(float x, float z, float scale) { cell = new Vector2(x, z); this.scale = scale; }
    }

    private class Prop
    {
        public Transform old, now;
        public Vector3 place;
    }

    // Cells from the centre, as in Enemy Studio
    private static readonly Spot[] Around = { new(-2f, 0.55f, 1.15f), new(-0.75f, 1.95f, 1.1f), new(1.35f, 1.75f, 1.05f), new(-1.5f, -1.75f, 1.15f), new(1.35f, -1.8f, 1.05f) };
    private static readonly Spot[] Lair = { new(-2.3f, 0.7f, 1.1f), new(2.3f, 0.7f, 1.1f) };

    private const float ModelScale = 0.5f;
    private const float SinkSeconds = 0.5f, WaitSeconds = 0.44f, RiseSeconds = 0.66f;
    private const float Depth = 2.4f; // more than the tallest one

    private readonly List<Prop> props = new();
    private float started = -1f;
    private bool waiting;
    private int seed;

    /// <summary>The shrine falls with this change of zone: its things sink and nothing takes their place.</summary>
    public bool Leaving { get; set; }

    public void Build(bool lair, bool mirror, int shrineSeed, ZoneLook look)
    {
        seed = shrineSeed;
        foreach (var spot in lair ? Lair : Around)
            props.Add(new Prop { place = new Vector3(mirror ? -spot.cell.x : spot.cell.x, 0.5f, spot.cell.y) });
        for (int i = 0; i < props.Count; i++)
        {
            props[i].now = Create(look, i);
            if (props[i].now != null) props[i].now.localPosition = props[i].place;
        }
        if (ZoneController.Instance != null) ZoneController.Instance.OnZoneChanged += HandleZone;
    }

    private void OnDestroy()
    {
        if (ZoneController.Instance != null) ZoneController.Instance.OnZoneChanged -= HandleZone;
    }

    private void HandleZone(int zone) => waiting = true;

    private Transform Create(ZoneLook look, int i)
    {
        if (look == null || look.props == null || look.props.Length == 0) return null;
        var prefab = look.props[(i + seed) % look.props.Length];
        if (prefab == null) return null;
        var spots = props.Count == Lair.Length ? Lair : Around;
        var go = Instantiate(prefab, transform);
        go.transform.localScale = Vector3.one * (ModelScale * spots[i].scale);
        go.transform.localRotation = Quaternion.Euler(0f, 180f + ((i * 73 + seed * 41) % 5 - 2) * 18f, 0f);
        return go.transform;
    }

    private void Update()
    {
        var zone = ZoneController.Instance;
        if (waiting && zone != null && zone.Reached(transform.position))
        {
            waiting = false;
            Finish();
            started = Time.time;
            for (int i = 0; i < props.Count; i++)
            {
                props[i].old = props[i].now;
                props[i].now = Leaving ? null : Create(zone.Look, i);
                if (props[i].now != null) props[i].now.localPosition = props[i].place + Vector3.down * Depth;
            }
        }
        if (started < 0f) return;

        float t = Time.time - started;
        float sink = Mathf.Clamp01(t / SinkSeconds), rise = Mathf.Clamp01((t - WaitSeconds) / RiseSeconds);
        sink *= sink;
        rise = 1f - (1f - rise) * (1f - rise) * (1f - rise);
        foreach (var p in props)
        {
            if (p.old != null) p.old.localPosition = p.place + Vector3.down * (Depth * sink);
            if (p.now != null) p.now.localPosition = p.place + Vector3.down * (Depth * (1f - rise));
        }
        if (t >= WaitSeconds + RiseSeconds) Finish();
    }

    private void Finish()
    {
        started = -1f;
        foreach (var p in props)
        {
            if (p.old != null) Destroy(p.old.gameObject);
            p.old = null;
            if (p.now != null) p.now.localPosition = p.place;
        }
    }
}
