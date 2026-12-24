using System;
using System.Collections.Generic;
using System.Diagnostics;
using UnityEngine;

/// <summary>
/// Joins the effect tiles of the board, spreads them over the grass and dresses the turrets with synergy.
/// Each different cell is built once and kept: a few per frame, so placing a tile never stops the game.
/// </summary>
[DisallowMultipleComponent]
public sealed class SynergyTerrain : MonoBehaviour
{
    private const double BudgetMs = 3.0;

    private const float SeamSeconds = 0.25f;
    // Height and size of the models over the cells
    private static readonly Vector3 SeamOffset = new(0f, 0.3125f, 0f);
    private const float ModelScale = 0.5f;

    private struct Job
    {
        public ulong key;
        public Func<SynergyModel> build;
        public Material[] materials;
        public Action after;
    }

    private sealed class Seam
    {
        public TileClash clash;
        public GameObject go;
        public float born;
    }

    private readonly Dictionary<ulong, SynergyModel> models = new();
    private readonly Dictionary<GameObject, Job> jobs = new();
    private readonly Queue<GameObject> order = new();
    private readonly Dictionary<(Vector2Int, Vector2Int), Seam> seams = new();
    private readonly TurretDye dye = new();
    private List<EffectZones.Border> borders = new();
    private SynergyService service;

    public int ModelCount => models.Count;
    public int SeamCount => seams.Count;
    public bool IsBusy => order.Count > 0 || seams.Count < borders.Count;

    private void OnDestroy()
    {
        foreach (var model in models.Values)
        {
            Destroy(model.solid);
            if (model.glow != null) Destroy(model.glow);
        }
        dye.Dispose();
    }

    public static bool HasLook(TileEffectKind kind) => kind is TileEffectKind.Dps or TileEffectKind.Slow or TileEffectKind.Stun or TileEffectKind.AntiHeal;

    /// <summary>Compares the whole board with what it shows and leaves the changes in the queue.</summary>
    public void Refresh(SynergyService from)
    {
        service = from;
        var table = service.Table;
        if (table == null || table.groundMaterial == null || table.glowMaterial == null) return;
        var path = new[] { table.groundMaterial };
        var ground = new[] { table.grassMaterial, table.groundMaterial };

        foreach (var pair in service.Paths)
            if (service.Kinds.TryGetValue(pair.Key, out var kind) && HasLook(kind)) RefreshPath(pair.Key, kind, pair.Value.gameObject, path);
        foreach (var pair in service.Slots)
            if (pair.Value != null) RefreshGround(pair.Key, pair.Value, ground, path);
        borders = service.Zones.Borders();
    }

    private void RefreshPath(Vector2Int cell, TileEffectKind kind, GameObject target, Material[] materials)
    {
        var zones = service.Zones;
        int same = 0, clash = 0;
        for (int k = 0; k < 4; k++)
        {
            var next = cell + EffectZones.Sides[k];
            if (zones.At(next) == zones.At(cell)) same |= 1 << k;
            else if (zones.ClashBetween(cell, next) != TileClash.None) clash |= 1 << k;
        }
        int tier = zones.At(cell).LookTier;
        ulong key = 1UL << 62 | (ulong)(uint)(GlowMesh.IndexOf(kind) | tier << 2 | same << 4 | clash << 8);
        Enqueue(target, key, () => SynergyModels.Path(kind, same, clash, tier), materials);
    }

    private void RefreshGround(Vector2Int cell, CellSlot slot, Material[] materials, Material[] ornaments)
    {
        var around = new EffectZones.Zone[8];
        var near = new SynergyModels.Neighbour[8];
        ulong key = 0;
        for (int k = 0; k < 8; k++)
        {
            var zone = service.Zones.At(cell + EffectZones.Around[k]);
            if (zone == null || !HasLook(zone.kind)) continue;
            around[k] = zone;
            near[k] = new SynergyModels.Neighbour { exists = true, effect = zone.kind, tier = zone.LookTier };
            key |= (ulong)(uint)(16 | GlowMesh.IndexOf(zone.kind) | zone.LookTier << 2) << k * 5;
        }
        if (key == 0) return;

        int links = 0;
        var turret = slot.IsOccupied ? slot.GetCurrentTurret() : null;
        if (turret != null && turret.TryGetComponent<TurretSynergy>(out var synergy) && synergy.HasAny)
        {
            links = LinksOf(around, synergy);
            if (links != 0) RefreshTurret(turret, synergy, around, links, ornaments);
        }
        key |= (ulong)(uint)links << 40 | 2UL << 62;
        Enqueue(slot.gameObject, key, () => SynergyModels.Ground(near, links), materials);
    }

    /// <summary>If an effect is at a side, it is not drawn in the diagonal too.</summary>
    private static int LinksOf(EffectZones.Zone[] around, TurretSynergy synergy)
    {
        int links = 0;
        var atSide = new HashSet<TileEffectKind>();
        for (int k = 0; k < 8; k++)
        {
            if (around[k] == null || !Gives(synergy, around[k].kind) || k >= 4 && atSide.Contains(around[k].kind)) continue;
            if (k < 4) atSide.Add(around[k].kind);
            links |= 1 << k;
        }
        return links;
    }

    private static bool Gives(TurretSynergy synergy, TileEffectKind kind)
    {
        foreach (var s in synergy.Active) if (s.rule.Accepts(kind)) return true;
        return false;
    }

    private void RefreshTurret(GameObject turret, TurretSynergy synergy, EffectZones.Zone[] around, int links, Material[] materials)
    {
        // The zone that gives the bonus goes first: it chooses the colour of the turret
        var best = synergy.Active[0].zone;
        var effects = new List<TileEffectKind>();
        if (HasLook(best.kind)) effects.Add(best.kind);
        for (int k = 0; k < 8; k++)
            if ((links & 1 << k) != 0 && !effects.Contains(around[k].kind)) effects.Add(around[k].kind);

        int tier = best.Tier;
        ulong key = 3UL << 62 | (ulong)(uint)(tier | effects.Count << 2);
        for (int i = 0; i < effects.Count; i++) key |= (ulong)(uint)GlowMesh.IndexOf(effects[i]) << 5 + i * 2;
        Enqueue(turret, key, () => SynergyModels.Turret(effects, tier), materials, () => dye.Apply(turret, effects));
    }

    private void Enqueue(GameObject target, ulong key, Func<SynergyModel> build, Material[] materials, Action after = null)
    {
        bool waiting = jobs.TryGetValue(target, out var job);
        if (waiting ? job.key == key : target.TryGetComponent<SynergySkin>(out var skin) && skin.Key == key) return;
        jobs[target] = new Job { key = key, build = build, materials = materials, after = after };
        if (!waiting) order.Enqueue(target);
    }

    private void Update()
    {
        if (order.Count > 0)
        {
            var clock = Stopwatch.StartNew();
            while (order.Count > 0 && clock.Elapsed.TotalMilliseconds < BudgetMs)
            {
                var target = order.Dequeue();
                jobs.Remove(target, out var job);
                if (target != null) Dress(target, job);
            }
            return;
        }
        if (service != null) UpdateSeams();
    }

    private void Dress(GameObject target, Job job)
    {
        if (!models.TryGetValue(job.key, out var model)) models[job.key] = model = job.build();
        if (!target.TryGetComponent<SynergySkin>(out var skin)) skin = target.AddComponent<SynergySkin>();
        skin.Show(job.key, model, job.materials, service.Table.glowMaterial, ModelScale);
        job.after?.Invoke();
    }

    private void UpdateSeams()
    {
        if (seams.Count < borders.Count)
            foreach (var border in borders)
            {
                var id = (border.cell, border.dir);
                if (seams.ContainsKey(id) || !Landed(border.cell, out var a) || !Landed(border.cell + border.dir, out var b)) continue;
                seams[id] = CreateSeam(border, (a + b) * 0.5f);
            }

        foreach (var seam in seams.Values)
        {
            if (seam.born < 0f) continue;
            float k = Mathf.Clamp01((Time.time - seam.born) / SeamSeconds);
            seam.go.transform.localScale = Vector3.one * (ModelScale * (1f - (1f - k) * (1f - k)));
            if (k >= 1f) seam.born = -1f;
        }
    }

    /// <summary>False while the cell is still falling.</summary>
    private bool Landed(Vector2Int cell, out Vector3 position)
    {
        position = default;
        if (!service.Paths.TryGetValue(cell, out var path) || path == null) return false;
        if (path.TryGetComponent<TilePlacementAnimator>(out var fall) && fall.IsPlaying || path.transform.localScale.x < 0.99f) return false;
        position = path.transform.position;
        return true;
    }

    private Seam CreateSeam(EffectZones.Border border, Vector3 position)
    {
        ulong key = (ulong)border.clash;
        if (!models.TryGetValue(key, out var model)) models[key] = model = SynergyModels.Clash(border.clash);

        var go = new GameObject($"Clash_{border.clash}");
        go.transform.SetParent(transform, false);
        go.transform.SetPositionAndRotation(position + SeamOffset, Quaternion.Euler(0f, border.dir.x != 0 ? 0f : 90f, 0f));
        go.transform.localScale = Vector3.zero;
        Part(go, model.solid, service.Table.groundMaterial, true);
        Part(go, model.glow, service.Table.glowMaterial, false);
        return new Seam { clash = border.clash, go = go, born = Time.time };
    }

    private static void Part(GameObject parent, Mesh mesh, Material material, bool shadows)
    {
        var go = new GameObject(mesh.name);
        go.transform.SetParent(parent.transform, false);
        go.AddComponent<MeshFilter>().sharedMesh = mesh;
        var r = go.AddComponent<MeshRenderer>();
        r.sharedMaterial = material;
        r.shadowCastingMode = shadows ? UnityEngine.Rendering.ShadowCastingMode.On : UnityEngine.Rendering.ShadowCastingMode.Off;
    }
}
