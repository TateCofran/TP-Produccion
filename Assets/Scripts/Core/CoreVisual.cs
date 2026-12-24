using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// What the model of the core shows: a shard of the crystal and part of the pillars come off with the health,
/// and each tank fills with the bar of its realm. Same rules as setCoreState in Enemy Studio (coreVoxel.js).
/// </summary>
[DisallowMultipleComponent]
public class CoreVisual : MonoBehaviour
{
    private class Falling
    {
        public Transform piece;
        public Vector3 rest, push;
        public float time;
    }

    [Tooltip("Model of the core. It sinks with every hit.")]
    [SerializeField] private Transform body;
    [Tooltip("Where the enemies go in: the foot of the stairs, from the last cell of the path.")]
    [SerializeField] private Vector3 entrance = new(0f, 0f, -1.5f);

    private const float Voxel = 0.0625f; // of the model
    private const float FallSeconds = 0.7f;

    private Transform[] shards, pillars, rubble, mortalFill, shadowFill, mortalFlow, shadowFlow;
    private Vector3[] shardRest;
    private readonly List<Falling> falling = new();
    private ShiftingWorldMechanic realms;
    private float damage = -1f;

    public Transform Body => body != null ? body : transform;
    public Vector3 Entrance => transform.TransformPoint(entrance);

    /// <summary>0 with full health, 1 when only one point is left.</summary>
    public static float DamageOf(int health, int max) => max <= 1 ? 0f : Mathf.Clamp01((max - health) / (float)(max - 1));

    /// <summary>With 10 points of health, each hit takes one shard.</summary>
    public static int LostShards(float damage, int count) => Mathf.Clamp(Mathf.FloorToInt(damage * (count + 1) + 0.01f), 0, count);

    public static int LostPillars(float damage, int count) => Mathf.Clamp(Mathf.FloorToInt(damage * (count + 1) + 0.001f), 0, count);

    /// <summary>How much of a level of the tank is full.</summary>
    public static float LevelFill(float fill, int level, int levels) => Mathf.Clamp01(fill * levels - level);

    private void Awake()
    {
        var nodes = new Dictionary<string, Transform>();
        foreach (var t in Body.GetComponentsInChildren<Transform>(true)) nodes[t.name] = t;

        shards = Find(nodes, "Shard_");
        pillars = Find(nodes, "Pillar_");
        rubble = Find(nodes, "Rubble_");
        mortalFill = Find(nodes, "Fill_Mortal_");
        shadowFill = Find(nodes, "Fill_Shadow_");
        mortalFlow = Find(nodes, "Flow_Mortal_");
        shadowFlow = Find(nodes, "Flow_Shadow_");
        shardRest = System.Array.ConvertAll(shards, s => s.localPosition);
        foreach (var r in rubble) r.localScale = Vector3.one; // tiny in the model
        SetDamage(0f);
        SetFill(mortalFill, mortalFlow, 0f);
        SetFill(shadowFill, shadowFlow, 0f);
    }

    private static Transform[] Find(Dictionary<string, Transform> nodes, string prefix)
    {
        var found = new List<Transform>();
        while (nodes.TryGetValue(prefix + found.Count, out var t)) found.Add(t);
        return found.ToArray();
    }

    private void Update()
    {
        var core = Core.Active;
        // Zero is both "not started yet" and "game over": nothing to change in either
        if (core != null && core.CurrentHealth > 0) SetDamage(DamageOf(core.CurrentHealth, core.MaxHealth));
        Fall(Time.deltaTime);

        if (realms == null) realms = FindFirstObjectByType<ShiftingWorldMechanic>();
        if (realms == null) return;
        SetFill(mortalFill, mortalFlow, realms.GetNormalInt() / 100f);
        SetFill(shadowFill, shadowFlow, realms.GetOtherInt() / 100f);
    }

    public void SetDamage(float value)
    {
        if (Mathf.Approximately(value, damage)) return;
        bool first = damage < 0f;
        damage = value;

        int lost = LostShards(damage, shards.Length);
        // The crystal opens a whole voxel at a time: those gaps are its cracks
        float gap = Mathf.Ceil(damage * 3f - 0.001f) * Voxel;
        for (int i = 0; i < shards.Length; i++)
        {
            var rest = shardRest[i];
            var open = rest + new Vector3(Mathf.Sign(rest.x), Mathf.Sign(rest.y), Mathf.Sign(rest.z)) * gap;
            Show(shards[i], open, i >= lost, first);
        }

        int broken = LostPillars(damage, pillars.Length);
        for (int i = 0; i < pillars.Length; i++)
        {
            Show(pillars[i], pillars[i].localPosition, i >= broken, first);
            if (i < rubble.Length) rubble[i].gameObject.SetActive(i < broken);
        }
    }

    private void Show(Transform piece, Vector3 rest, bool visible, bool instant)
    {
        int at = falling.FindIndex(f => f.piece == piece);
        if (visible)
        {
            if (at >= 0)
            {
                if (piece.name.StartsWith("Pillar_")) rest = falling[at].rest;
                falling.RemoveAt(at);
            }
            piece.localPosition = rest;
            piece.localRotation = Quaternion.identity;
            piece.gameObject.SetActive(true);
            return;
        }
        if (at >= 0 || !piece.gameObject.activeSelf) return;
        if (instant)
        {
            piece.gameObject.SetActive(false);
            return;
        }
        var push = piece.name.StartsWith("Shard_") ? new Vector3(Mathf.Sign(rest.x), 0.6f, Mathf.Sign(rest.z)) : new Vector3(Mathf.Sign(rest.x) * 0.4f, 0.2f, Mathf.Sign(rest.z) * 0.4f);
        falling.Add(new Falling { piece = piece, rest = rest, push = push });
    }

    private void Fall(float dt)
    {
        for (int i = falling.Count - 1; i >= 0; i--)
        {
            var f = falling[i];
            f.time += dt;
            float t = Mathf.Floor(f.time * 24f) / 24f; // in steps, like the voxel animations
            if (f.time >= FallSeconds)
            {
                f.piece.localPosition = f.rest;
                f.piece.localRotation = Quaternion.identity;
                f.piece.gameObject.SetActive(false);
                falling.RemoveAt(i);
                continue;
            }
            f.piece.localPosition = f.rest + f.push * (t * 2.6f) + Vector3.down * (t * t * 7f);
            f.piece.localRotation = Quaternion.Euler(f.push.z * t * 160f, 0f, -f.push.x * t * 160f);
        }
    }

    private static void SetFill(Transform[] levels, Transform[] flow, float fill)
    {
        for (int i = 0; i < levels.Length; i++)
        {
            float k = LevelFill(fill, i, levels.Length);
            if (levels[i].gameObject.activeSelf != k > 0.02f) levels[i].gameObject.SetActive(k > 0.02f);
            levels[i].localScale = new Vector3(1f, Mathf.Max(0.05f, k), 1f);
        }
        // An empty tank sends nothing through its pipe
        foreach (var f in flow)
            if (f.gameObject.activeSelf != fill > 0.02f) f.gameObject.SetActive(fill > 0.02f);
    }

#if UNITY_EDITOR
    public void EditorSetup(Transform model) => body = model;
#endif
}
