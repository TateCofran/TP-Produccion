using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.Rendering;

/// <summary>
/// Places on the map worth building towards. A path tile beside a shrine turns it on for the rest of the run, and it helps
/// everything close to it. The lair of the boss works once: reached in time, the next boss comes out weaker.
/// With each new zone, what nobody used falls and others appear.
/// </summary>
[DisallowMultipleComponent]
[DefaultExecutionOrder(-50)] // before the reward zones, that look for a free place, and the boss bar
public class ShrineSystem : MonoBehaviour
{
    [Serializable]
    public class Entry
    {
        public ShrineKind kind;
        public GameObject prefab;
        public string displayName;
        [TextArea] public string effect;
        [Tooltip("Message when it turns on.")]
        public string activated;
        public Color color = Color.white;
    }

    public class Placed
    {
        public Entry entry;
        public Shrine shrine;
        public ShrineProps props;
        /// <summary>Its place on the grid, to give it back.</summary>
        public int area;
        public Vector3 center, min, max;
        public Vector2Int index;
        public bool active;
        /// <summary>A lair that already gave its help.</summary>
        public bool spent;
        /// <summary>Coming down: it cannot be turned on any more.</summary>
        public bool falling;
    }

    public static ShrineSystem Instance { get; private set; }

    [Header("Refs")]
    [SerializeField] private GridGenerator grid;
    [SerializeField] private FogOfWarSystem fog;
    [SerializeField] private TurretPlacer turretPlacer;
    [SerializeField] private RewardZoneSystem rewards;
    [SerializeField] private List<Entry> entries = new();
    [Tooltip("Cubes on the ground that show how far it reaches.")]
    [SerializeField] private Material markMaterial;

    [Header("Place (in tiles from the first one)")]
    [SerializeField, Min(1f)] private float minDistance = 3f;
    [SerializeField, Min(1f)] private float maxDistance = 4.6f;
    [SerializeField, Min(1f)] private float lairMinDistance = 4.6f;
    [SerializeField, Min(1f)] private float lairMaxDistance = 6f;
    [SerializeField, Min(1f)] private float apart = 2.9f;
    [Tooltip("Later zones: distance from the open ends of the road.")]
    [SerializeField, Min(1f)] private float renewedMinDistance = 2f;

    [Header("Effects")]
    [Tooltip("Metres from the centre of the shrine.")]
    [SerializeField, Min(0f)] private float reach = 4.5f;
    [SerializeField, Min(1f)] private float forgeDamage = 1.5f;
    [SerializeField, Min(1f)] private float watchtowerRange = 1.3f;
    [SerializeField, Min(0f)] private float watchtowerFogTiles = 2f;
    [SerializeField, Min(1f)] private float graveyardEssence = 2f;
    [SerializeField, Range(0.1f, 1f)] private float lairBossHealth = 0.75f;

    private const float GroundY = 0.5f;
    private const float ShrineHeight = 4.5f;
    private const float NewAfter = 0.6f; // seconds between the last one that sinks and the new ones

    private readonly List<Placed> placed = new();
    private readonly List<ShrineLabel> labels = new();
    private AudioSource audioSource;
    private AudioClip tone, rumble;
    private Placed lair;
    private float nextRefresh;
    private int seed;

    public IReadOnlyList<Placed> All => placed;
    /// <summary>The lair waiting for the next boss.</summary>
    public Placed Lair => lair;
    public float Reach => reach;

    public event Action<Placed> OnActivated;

    private void Awake()
    {
        Instance = this;
        if (grid == null) grid = FindFirstObjectByType<GridGenerator>();
        if (fog == null) fog = FindFirstObjectByType<FogOfWarSystem>();
        if (rewards == null) rewards = FindFirstObjectByType<RewardZoneSystem>();
        if (turretPlacer == null) turretPlacer = FindFirstObjectByType<TurretPlacer>();
        cube = Resources.GetBuiltinResource<Mesh>("Cube.fbx");
        markBlock = new MaterialPropertyBlock();
    }

    private void OnEnable()
    {
        if (fog != null) fog.OnGridInitialized += HandleFogReady;
        if (grid != null) grid.OnTilePlaced += HandleTilePlaced;
        Enemy.OnAnyEnemySpawned += HandleSpawned;
        if (ZoneController.Instance != null) ZoneController.Instance.OnZoneChanged += HandleZone;
    }

    private void OnDisable()
    {
        if (fog != null) fog.OnGridInitialized -= HandleFogReady;
        if (grid != null) grid.OnTilePlaced -= HandleTilePlaced;
        Enemy.OnAnyEnemySpawned -= HandleSpawned;
        if (ZoneController.Instance != null) ZoneController.Instance.OnZoneChanged -= HandleZone;
    }

    private void OnDestroy()
    {
        if (Instance == this) Instance = null;
    }

    // --- Place ---

    private void HandleFogReady()
    {
        if (placed.Count > 0) return;
        seed = UnityEngine.Random.Range(0, 1000);
        var first = new List<Vector2Int> { Vector2Int.zero };
        Scatter(first, minDistance);
        PlaceLair(first, lairMinDistance);
    }

    /// <summary>One of each, in a different quarter around the given tiles, in any order.</summary>
    private void Scatter(List<Vector2Int> from, float min)
    {
        var kinds = new List<Entry>();
        foreach (var e in entries) if (e.kind != ShrineKind.BossLair) kinds.Insert(UnityEngine.Random.Range(0, kinds.Count + 1), e);
        float turn = UnityEngine.Random.value * 360f;
        for (int i = 0; i < kinds.Count; i++)
            TryPlace(kinds[i], from, min, maxDistance, turn + i * 360f / kinds.Count, 360f / kinds.Count);
    }

    private void PlaceLair(List<Vector2Int> from, float min)
    {
        var entry = entries.Find(e => e.kind == ShrineKind.BossLair);
        lair = entry != null ? TryPlace(entry, from, min, lairMaxDistance, 0f, 360f) : null;
    }

    private Placed TryPlace(Entry entry, List<Vector2Int> from, float min, float max, float angle, float width)
    {
        if (entry.prefab == null) return null;
        var options = new List<Vector2Int>();
        var middle = Vector2.zero;
        foreach (var f in from) middle += (Vector2)f / from.Count;
        // Its quarter first, then anywhere
        for (int pass = 0; pass < 2 && options.Count == 0; pass++)
            foreach (var index in fog.FoggedIndices)
            {
                float d = float.MaxValue;
                foreach (var f in from) d = Mathf.Min(d, (index - f).magnitude);
                if (d < min || d > max) continue;
                float side = Mathf.Abs(Mathf.DeltaAngle(angle, Mathf.Atan2(index.y - middle.y, index.x - middle.x) * Mathf.Rad2Deg));
                if (pass == 0 && side > width * 0.4f) continue;
                if (IsFree(index)) options.Add(index);
            }
        if (options.Count == 0)
        {
            Log.Info(nameof(ShrineSystem), $"No place for {entry.displayName}");
            return null;
        }
        return Place(entry, options[UnityEngine.Random.Range(0, options.Count)]);
    }

    private bool IsFree(Vector2Int index)
    {
        foreach (var p in placed)
            if ((p.index - index).magnitude < apart) return false;
        if (rewards != null)
            foreach (var zone in rewards.ActiveZones)
                if (zone != null && (zone.GridIndex - index).sqrMagnitude <= 1) return false;

        Bounds(index, out _, out var min, out var max);
        if (!grid.IsAreaFree(min, max)) return false;
        // Room for one tile between it and every open path
        float room = fog.Step + 0.6f;
        foreach (var (_, exit) in grid.GetAvailableExits())
            if (exit.x > min.x - room && exit.x < max.x + room && exit.z > min.z - room && exit.z < max.z + room) return false;
        return true;
    }

    private void Bounds(Vector2Int index, out Vector3 center, out Vector3 min, out Vector3 max)
    {
        center = fog.IndexToWorld(index);
        center.y = 0f;
        var half = new Vector3(fog.Footprint * 0.5f, 0f, fog.Footprint * 0.5f);
        min = center - half;
        max = center + half;
    }

    private Placed Place(Entry entry, Vector2Int index)
    {
        Bounds(index, out var center, out var min, out var max);
        var p = new Placed { entry = entry, index = index, center = center, min = min, max = max };
        p.area = grid.ReserveArea(min, max);
        fog.OpenCell(index);
        var go = Instantiate(entry.prefab, center, Quaternion.identity, transform);
        p.shrine = go.GetComponent<Shrine>();
        p.props = go.AddComponent<ShrineProps>();
        p.props.Build(entry.kind == ShrineKind.BossLair, center.x > 0f, seed + placed.Count, ZoneController.Instance != null ? ZoneController.Instance.Look : null);
        placed.Add(p);
        labels.Add(new ShrineLabel(p));
        return p;
    }

    // --- Turn on ---

    private void HandleTilePlaced(PlacedTile tile)
    {
        foreach (var p in placed)
            if (!p.active && !p.spent && !p.falling && Touches(p.min, p.max, tile.aabbMin, tile.aabbMax, grid.TileGap)) Activate(p);
    }

    /// <summary>Two tiles that share a side, not only a corner.</summary>
    public static bool Touches(Vector3 aMin, Vector3 aMax, Vector3 bMin, Vector3 bMax, float gap)
    {
        const float slack = 0.1f, side = 0.5f;
        float x = Mathf.Min(aMax.x, bMax.x) - Mathf.Max(aMin.x, bMin.x);
        float z = Mathf.Min(aMax.z, bMax.z) - Mathf.Max(aMin.z, bMin.z);
        return (x >= side && z >= -gap - slack) || (z >= side && x >= -gap - slack);
    }

    public void Activate(Placed p)
    {
        if (p == null || p.active || p.spent || p.falling) return;
        p.active = true;
        if (p.shrine != null) p.shrine.SetActive(true);
        if (p.entry.kind == ShrineKind.Watchtower) fog.RevealRadius(p.center, watchtowerFogTiles * fog.Step);
        RewardClaimFX.Beam(p.center + Vector3.up * GroundY, p.entry.color, 8f, 0.9f, 0.7f);
        PlayTone();
        Toast(p.entry.activated);
        nextRefresh = 0f;
        TutorialEventHub.RaiseShrineActivated();
        Log.Info(nameof(ShrineSystem), $"{p.entry.displayName} turned on");
        OnActivated?.Invoke(p);
    }

    private void PlayTone()
    {
        if (tone == null) tone = RewardClaimFX.BuildTone(440f);
        Source.PlayOneShot(tone, 0.6f);
    }

    private AudioSource Source
    {
        get
        {
            if (audioSource != null) return audioSource;
            audioSource = gameObject.AddComponent<AudioSource>();
            audioSource.playOnAwake = false;
            audioSource.spatialBlend = 0f;
            return audioSource;
        }
    }

    private void Toast(string message)
    {
        if (rewards != null && !string.IsNullOrEmpty(message)) rewards.Toast(message);
    }

    // --- The lair and its boss ---

    private void HandleSpawned(Enemy enemy)
    {
        if (enemy == null || !enemy.IsBoss || lair == null || !lair.active || lair.spent) return;
        enemy.Health.MultiplyMaxHealth(lairBossHealth);
        lair.spent = true;
        lair.shrine.SetActive(false);
        Toast($"Raided lair: {enemy.Data.enemyName} has {Mathf.RoundToInt((1f - lairBossHealth) * 100f)}% less health");
        Log.Info(nameof(ShrineSystem), $"{enemy.Data.enemyName} starts with {enemy.Health.GetMaxHealth()} health");
    }

    // --- A new zone ---

    private Coroutine renewing;

    private void HandleZone(int zone)
    {
        // A second change of zone takes over from the first: together they would bring down the same shrine twice
        if (renewing != null) StopCoroutine(renewing);
        renewing = StartCoroutine(Renew(zone));
    }

    /// <summary>What nobody used comes down as the new land reaches it, and others appear close to the open ends of the road.</summary>
    private IEnumerator Renew(int zone)
    {
        var old = placed.FindAll(p => !p.active && !p.spent && !p.falling);
        foreach (var p in old) p.props.Leaving = true;
        while (old.Count > 0)
        {
            for (int i = old.Count - 1; i >= 0; i--)
            {
                var p = old[i];
                if (p.active) p.props.Leaving = false; // reached just in time
                else if (ZoneController.Instance.Reached(p.center)) StartCoroutine(Fall(p));
                else continue;
                old.RemoveAt(i);
            }
            yield return null;
        }
        // Their places have to be free again: the new ones often want the same ones
        while (placed.Exists(p => p.falling)) yield return null;
        yield return new WaitForSeconds(NewAfter);

        var from = OpenEnds();
        Scatter(from, renewedMinDistance);
        // The last boss has no lair
        if ((lair == null || lair.spent) && !WaveManager.IsFinalZone(zone)) PlaceLair(from, minDistance);
        Toast("New shrines rose near your road");
        nextRefresh = 0f;
    }

    /// <summary>Tiles where the road can go on. Without any, all the tiles.</summary>
    private List<Vector2Int> OpenEnds()
    {
        var ends = new List<Vector2Int>();
        foreach (var (_, exit) in grid.GetAvailableExits()) ends.Add(fog.WorldToIndex(exit));
        if (ends.Count == 0)
            for (int i = 0; i < grid.PlacedTileCount; i++) ends.Add(fog.CenterOf(grid.GetPlacedTile(i)));
        return ends;
    }

    /// <summary>Everyone leaves, it breaks and the ground swallows the rubble. Then the fog comes back and the place is free.</summary>
    private IEnumerator Fall(Placed p)
    {
        p.falling = true;
        if (lair == p) lair = null;
        Log.Info(nameof(ShrineSystem), $"{p.entry.displayName} falls: nobody used it");
        StartCoroutine(Rumble(p));
        yield return p.shrine.Collapse();
        yield return new WaitForSeconds(0.5f);
        fog.CoverCell(p.index);
        yield return p.shrine.Sink(FogVoxelRenderer.CoverTime);

        int i = placed.IndexOf(p);
        labels[i].Remove();
        labels.RemoveAt(i);
        placed.RemoveAt(i);
        grid.ReleaseArea(p.area);
        Destroy(p.shrine.gameObject);
    }

    private IEnumerator Rumble(Placed p)
    {
        yield return new WaitForSeconds(1.2f);
        CameraShake.AddTrauma(0.25f);
        if (rumble == null) rumble = BuildRumble();
        Source.PlayOneShot(rumble, 0.5f);
    }

    /// <summary>Stones that fall: low noise with a few hits.</summary>
    private static AudioClip BuildRumble()
    {
        const int rate = 22050;
        const float length = 1.5f;
        var data = new float[(int)(rate * length)];
        var random = new System.Random(7);
        float low = 0f;
        for (int i = 0; i < data.Length; i++)
        {
            float t = i / (float)rate;
            low += ((float)random.NextDouble() * 2f - 1f - low) * 0.09f;
            float hits = 0f;
            for (int h = 0; h < 6; h++) { float since = t - h * h * 0.03f - h * 0.05f; if (since >= 0f) hits += Mathf.Exp(-since * 14f); }
            data[i] = Mathf.Clamp(low * (hits * 1.6f + 0.5f) * Mathf.Clamp01((length - t) * 2f), -1f, 1f);
        }
        var clip = AudioClip.Create("ShrineRumble", data.Length, 1, rate, false);
        clip.SetData(data, 0);
        return clip;
    }

    // --- Effects ---

    private bool InReach(Placed p, Vector3 point)
    {
        float dx = p.center.x - point.x, dz = p.center.z - point.z;
        return dx * dx + dz * dz <= reach * reach;
    }

    private bool IsHelped(ShrineKind kind, Vector3 point)
    {
        foreach (var p in placed)
            if (p.active && p.entry.kind == kind && InReach(p, point)) return true;
        return false;
    }

    /// <summary>What the shrines multiply the essences of an enemy that dies here by.</summary>
    public static float EssenceMultiplier(Vector3 point) =>
        Instance != null && Instance.IsHelped(ShrineKind.Graveyard, point) ? Instance.graveyardEssence : 1f;

    private void RefreshTurrets()
    {
        var manager = TurretManager.Existing;
        if (manager == null) return;
        foreach (var turret in manager.GetAllTurrets())
        {
            if (turret == null || !turret.TryGetComponent<TurretStats>(out var stats)) continue;
            var at = turret.transform.position;
            stats.SetShrineBonus(
                IsHelped(ShrineKind.Forge, at) ? forgeDamage : 1f,
                IsHelped(ShrineKind.Watchtower, at) ? watchtowerRange : 1f,
                IsHelped(ShrineKind.Obelisk, at));
        }
    }

    // --- What the player sees ---

    private const int Marks = 44;
    private Mesh cube;
    private MaterialPropertyBlock markBlock;
    private readonly Matrix4x4[] marks = new Matrix4x4[Marks];
    private static readonly int BaseColorId = Shader.PropertyToID("_BaseColor");

    private void Update()
    {
        if (Time.time >= nextRefresh)
        {
            nextRefresh = Time.time + 0.25f;
            RefreshTurrets();
        }
        var cam = Camera.main;
        if (cam == null) return;
        bool overUi = EventSystem.current != null && EventSystem.current.IsPointerOverGameObject();
        var ray = cam.ScreenPointToRay(Input.mousePosition);
        bool placingTurret = turretPlacer != null && turretPlacer.IsPlacing;
        bool placingTile = GameHud.Choices != null && GameHud.Choices.IsPlacingTile;

        for (int i = 0; i < placed.Count; i++)
        {
            var p = placed[i];
            var box = new Bounds(p.center + Vector3.up * (ShrineHeight * 0.5f), new Vector3(p.max.x - p.min.x, ShrineHeight, p.max.z - p.min.z));
            bool hovered = !overUi && !p.falling && box.IntersectRay(ray);
            labels[i].Show(cam, hovered || (placingTile && !p.active && !p.spent && !p.falling), hovered);
            if (p.entry.kind != ShrineKind.BossLair && (hovered || (placingTurret && p.active))) DrawReach(p);
        }
    }

    private void DrawReach(Placed p)
    {
        if (markMaterial == null) return;
        for (int i = 0; i < Marks; i++)
        {
            float a = i * Mathf.PI * 2f / Marks;
            // On the voxel grid of the ground
            float x = Mathf.Round((p.center.x + Mathf.Cos(a) * reach) * 8f) / 8f, z = Mathf.Round((p.center.z + Mathf.Sin(a) * reach) * 8f) / 8f;
            marks[i] = Matrix4x4.TRS(new Vector3(x, GroundY + 0.05f, z), Quaternion.identity, new Vector3(0.12f, 0.12f, 0.12f));
        }
        markBlock.SetColor(BaseColorId, p.active ? p.entry.color : p.entry.color * 0.45f);
        var rp = new RenderParams(markMaterial) { matProps = markBlock, shadowCastingMode = ShadowCastingMode.Off, worldBounds = new Bounds(p.center, Vector3.one * (reach * 2f + 2f)) };
        Graphics.RenderMeshInstanced(rp, cube, 0, marks);
    }
}
