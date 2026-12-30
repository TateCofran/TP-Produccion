using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

/// <summary>
/// Draws the voxel fog designed in Enemy Studio (fogOfWar.js): one mesh of columns per cell, two translucent veils,
/// drifting wisps, loose cubes and the reward icons. FogOfWarSystem decides which cells are part of the board;
/// everything else the camera sees is covered too, so the fog never ends at any zoom.
/// </summary>
[DisallowMultipleComponent]
public class FogVoxelRenderer : MonoBehaviour
{
    private const float ClearTime = 1.15f;
    public const float CoverTime = 1.6f;
    private const float SweepSpeed = 26f;
    private const float ClaimTime = 0.9f;
    private const int MaxBatch = 500;
    private const int BitCount = 220;
    private const int WispCells = 15;
    private const float MaxViewDistance = 320f;
    // Cells farther than this from the camera use half the columns per side
    private const float FarDistance = 85f;

    [Header("Materials")]
    [SerializeField] private Material solid;
    [SerializeField] private Material veilLow;
    [SerializeField] private Material veilHigh;
    [SerializeField] private Material wispMaterial;
    [SerializeField] private Material bitMaterial;
    [SerializeField] private Material beamMaterial;

    [Header("Size")]
    [Tooltip("Columns per side of each fog cell.")]
    [SerializeField, Range(4, 16)] private int columns = 10;
    [Tooltip("Meters of the game per meter of Enemy Studio: scales heights, clouds and speeds.")]
    [SerializeField, Min(0.1f)] private float unit = 1.5f;
    [Tooltip("Offset of the base of the fog from the fog plane.")]
    [SerializeField] private float baseOffset = -0.5f;

    [Header("Colors, dark to light")]
    [SerializeField] private Color[] normalWorld = { Hex(0x26323f), Hex(0x4d6070), Hex(0x8496a3), Hex(0xbccad2) };
    [SerializeField] private Color[] otherWorld = { Hex(0x271c30), Hex(0x523f5c), Hex(0x8d7590), Hex(0xc9b2c8) };
    [SerializeField] private Color gold = Hex(0xffc23d);
    [SerializeField] private Color curse = Hex(0xff2f3d);

    private static readonly Color GoldLight = Hex(0xffd45c);
    private static readonly Color CurseLight = Hex(0xff3b47);
    private static readonly Color PlateDark = Hex(0x120a12);
    private static readonly Color PlateBorder = Hex(0xf6ead6);

    private static readonly Dictionary<RewardType, (Color color, string[] art)> Icons = new()
    {
        [RewardType.FreeCopy] = (GoldLight, new[] { ".#####.", ".#...#.", "ooooo#.", "o+++o#.", "o+++o#.", "o+++o..", "ooooo.." }),
        [RewardType.BarSurge] = (GoldLight, new[] { "...##..", "..##...", ".##....", ".#####.", "...##..", "..##...", "..#...." }),
        [RewardType.ExtraModifierPick] = (GoldLight, new[] { "...#...", "..#+#..", ".#+++#.", "#+++++#", ".#+++#.", "..#+#..", "...#..." }),
        [RewardType.BlueEssence] = (Hex(0x4ab4ff), new[] { "...#...", "..#+#..", "..#+#..", ".#+oo#.", ".#ooo#.", ".#ooo#.", "..###.." }),
        [RewardType.RedEssence] = (Hex(0xff5a5a), new[] { "...#...", "..#+#..", "..#+#..", ".#+oo#.", ".#ooo#.", ".#ooo#.", "..###.." }),
    };

    private class Cell
    {
        public Vector2Int index;
        public float clear, hover, zone;
        public bool clearing, closing, hovered;
        public float delay;
        public Zone reward;
    }

    private class Zone
    {
        public Vector3 center;
        public bool cursed, visible;
        public Mesh icon;
        public Color color;
        public float phase, spark, claimed;
    }

    private struct Bit
    {
        public Vector3 pos, vel;
        public Color color;
        public float life, max, size, drag, lift;
    }

    private static readonly int MapId = Shader.PropertyToID("_FogMap");
    private static readonly int WindowId = Shader.PropertyToID("_FogWindow");
    private static readonly int GridId = Shader.PropertyToID("_FogGrid");
    private static readonly int WorldId = Shader.PropertyToID("_FogWorld");
    private static readonly int OriginId = Shader.PropertyToID("_FogOrigin");
    private static readonly int PulseId = Shader.PropertyToID("_FogPulse");
    private static readonly int MortalId = Shader.PropertyToID("_FogMortal");
    private static readonly int ShadowId = Shader.PropertyToID("_FogShadow");
    private static readonly int WispSizeId = Shader.PropertyToID("_FogWispSize");
    private static readonly int GoldId = Shader.PropertyToID("_FogGold");
    private static readonly int CurseId = Shader.PropertyToID("_FogCurse");
    private static readonly int BitColorId = Shader.PropertyToID("_BitColor");

    // Every cell the fog ever had. Cleared ones stay so their neighbours know where to go down
    private readonly Dictionary<Vector2Int, Cell> cells = new();
    private readonly List<Matrix4x4> near = new();
    private readonly List<Matrix4x4> far = new();
    private readonly Plane[] frustum = new Plane[6];
    private Vector3 viewMin, viewMax;
    private Matrix4x4 lastView;
    private readonly List<Zone> claimed = new();
    private readonly Vector4[] pulses = new Vector4[4];
    private readonly Bit[] bits = new Bit[BitCount];
    private readonly Matrix4x4[] bitMatrices = new Matrix4x4[BitCount];
    private readonly Vector4[] bitColors = new Vector4[BitCount];
    private readonly Dictionary<(RewardType, bool), Mesh> iconMeshes = new();

    private MaterialPropertyBlock block, bitBlock, itemBlock;
    private Mesh columnMesh, topMesh, farColumnMesh, farTopMesh, wispMesh, cubeMesh, beamMesh;
    private Texture2D map;
    private Color32[] mapPixels;
    private Vector2Int windowMin, windowSize;
    private Vector3 origin;
    private float step, time, sweep = 999f;
    private float worldFrom, worldTo;
    private int nextPulse, nextBit;
    private bool windowDirty, cellsDirty;
    private Camera cam;

    public int ClearingCount { get; private set; }

    private static Color Hex(uint c) => new Color32((byte)(c >> 16), (byte)(c >> 8), (byte)c, 255);

    /// <summary>Radius of the wave that changes the realm. Faster and faster, to reach what is far in time.</summary>
    public static float NextSweep(float radius, float dt, float unit = 1.5f) => radius + dt * (SweepSpeed * unit + radius * 1.5f);

    /// <summary>Where the wave starts: the ground uses the same point.</summary>
    public Vector3 Origin => origin;
    public float Unit => unit;

    // ---- Used by FogOfWarSystem ----

    public void Configure(Vector3 gridOrigin, float cellStep)
    {
        origin = gridOrigin + Vector3.up * baseOffset;
        step = cellStep;
        block = new MaterialPropertyBlock();
        bitBlock = new MaterialPropertyBlock();
        itemBlock = new MaterialPropertyBlock();
        block.SetVectorArray(MortalId, Linear(normalWorld));
        block.SetVectorArray(ShadowId, Linear(otherWorld));
        block.SetVector(GoldId, gold.linear);
        block.SetVector(CurseId, curse.linear);
        block.SetVector(OriginId, new Vector4(origin.x, origin.z, origin.y));
        for (int i = 0; i < pulses.Length; i++) pulses[i] = new Vector4(0f, 0f, 99f, 0f);
        block.SetFloat(WispSizeId, WispCells * step);
        columnMesh = BuildColumns(columns, false);
        topMesh = BuildColumns(columns, true);
        farColumnMesh = BuildColumns(columns / 2, false);
        farTopMesh = BuildColumns(columns / 2, true);
        wispMesh = BuildWisps();
        cubeMesh = BuildBoxes("FogBit", new List<(Vector3, Vector3, Color)> { (Vector3.zero, Vector3.one, Color.white) });
        beamMesh = BuildBoxes("FogBeam", new List<(Vector3, Vector3, Color)> { (Vector3.up * 0.5f, new Vector3(0.5f, 1f, 0.5f), Color.white) });
    }

    public void AddCell(Vector2Int index, bool cleared)
    {
        if (cells.ContainsKey(index)) return;
        cells[index] = new Cell { index = index, clear = cleared ? 1f : 0f };
        windowDirty = cellsDirty = true;
    }

    public void Reveal(Vector2Int index, float delay)
    {
        if (!cells.TryGetValue(index, out var c) || c.clearing || c.clear >= 1f) return;
        c.clearing = true;
        c.closing = false;
        c.delay = delay;
    }

    /// <summary>The fog comes back over a cell that was clear.</summary>
    public void Cover(Vector2Int index)
    {
        if (!cells.TryGetValue(index, out var c)) return;
        c.clearing = false;
        c.closing = true;
        cellsDirty = true;
    }

    public void SetWorld(bool other, bool instant)
    {
        float to = other ? 1f : 0f;
        worldFrom = instant ? to : worldTo;
        worldTo = to;
        sweep = instant ? 9999f : 0f;
    }

    public void SetHover(Vector2Int index, bool on)
    {
        if (cells.TryGetValue(index, out var c)) c.hovered = on;
    }

    public void ClearHover()
    {
        foreach (var c in cells.Values) c.hovered = false;
    }

    public void AddZone(Vector2Int index, RewardType type, bool cursed)
    {
        if (!cells.TryGetValue(index, out var c)) return;
        c.zone = 0f;
        c.reward = new Zone { center = Center(index), cursed = cursed, icon = IconMesh(type, cursed), color = cursed ? CurseLight : IconOf(type).color, phase = index.x };
    }

    public void SetZoneVisible(Vector2Int index, bool visible)
    {
        if (!cells.TryGetValue(index, out var c) || c.reward == null || c.reward.visible == visible) return;
        c.reward.visible = visible;
        if (visible) Pulse(c.reward.center, 0.5f);
    }

    /// <summary>The icon jumps and shrinks while its beam shoots up.</summary>
    public void ClaimZone(Vector2Int index)
    {
        if (!cells.TryGetValue(index, out var c) || c.reward == null) return;
        var r = c.reward;
        c.reward = null;
        c.zone = 0f;
        r.claimed = 0.0001f;
        claimed.Add(r);
        for (int i = 0; i < 42; i++)
        {
            float a = Random.value * Mathf.PI * 2f;
            float s = Random.Range(1.2f, 4f);
            Emit(i % 4 != 0 ? r.color : Color.white, r.center + Vector3.up * (1.5f * unit),
                new Vector3(Mathf.Cos(a) * s, Random.Range(1.5f, 5f), Mathf.Sin(a) * s), Random.Range(0.07f, 0.17f), Random.Range(0.7f, 1.4f), 1.2f, -6f);
        }
    }

    // ---- Frame ----

    private void Update()
    {
        if (block == null) return;
        // Always in real time: picking a modifier or pausing does not freeze the fog halfway
        float dt = Mathf.Min(Time.unscaledDeltaTime, 0.05f);
        time += dt;
        sweep = NextSweep(sweep, dt, unit);
        for (int i = 0; i < pulses.Length; i++) pulses[i].z += dt;

        if (windowDirty) RebuildWindow();
        UpdateCells(dt);
        if (cam == null) cam = Camera.main;
        CollectCells();

        block.SetTexture(MapId, map);
        block.SetVector(GridId, new Vector4(step, unit, columns, time));
        block.SetVector(WorldId, new Vector4(worldFrom, worldTo, sweep));
        block.SetVectorArray(PulseId, pulses);

        var bounds = new Bounds();
        bounds.SetMinMax(viewMin + Vector3.down * 10f, viewMax + Vector3.up * 20f);
        DrawCells(solid, columnMesh, farColumnMesh, bounds);
        DrawCells(veilLow, topMesh, farTopMesh, bounds);
        DrawCells(veilHigh, topMesh, farTopMesh, bounds);
        DrawWisps(bounds);
        DrawZones(dt, bounds);
        DrawBits(dt, bounds);
    }

    private RenderParams Params(Material m, MaterialPropertyBlock props, Bounds bounds) =>
        new(m) { matProps = props, worldBounds = bounds, layer = gameObject.layer, shadowCastingMode = ShadowCastingMode.Off, receiveShadows = false };

    private void DrawCells(Material m, Mesh nearMesh, Mesh farMesh, Bounds bounds)
    {
        var rp = Params(m, block, bounds);
        for (int i = 0; i < near.Count; i += MaxBatch) Graphics.RenderMeshInstanced(rp, nearMesh, 0, near, Mathf.Min(MaxBatch, near.Count - i), i);
        for (int i = 0; i < far.Count; i += MaxBatch) Graphics.RenderMeshInstanced(rp, farMesh, 0, far, Mathf.Min(MaxBatch, far.Count - i), i);
    }

    /// <summary>The same clouds repeat in big squares fixed to the ground.</summary>
    private void DrawWisps(Bounds bounds)
    {
        if (cam == null) return;
        float size = WispCells * step;
        var rp = Params(wispMaterial, block, bounds);
        for (int x = Mathf.FloorToInt(viewMin.x / size); x * size < viewMax.x; x++)
        {
            for (int z = Mathf.FloorToInt(viewMin.z / size); z * size < viewMax.z; z++)
            {
                var corner = new Vector3(x * size, origin.y, z * size);
                if (GeometryUtility.TestPlanesAABB(frustum, new Bounds(corner + new Vector3(size, 6f, size) * 0.5f, new Vector3(size, 6f, size))))
                    Graphics.RenderMesh(rp, wispMesh, 0, Matrix4x4.Translate(corner));
            }
        }
    }

    private void UpdateCells(float dt)
    {
        ClearingCount = 0;
        bool mapDirty = false;
        foreach (var c in cells.Values)
        {
            float hover = Mathf.MoveTowards(c.hover, c.hovered ? 1f : 0f, dt * 6f);
            float zone = Mathf.MoveTowards(c.zone, c.reward is { visible: true } ? 1f : 0f, dt * 1.6f);
            bool changed = hover != c.hover || zone != c.zone;
            c.hover = hover;
            c.zone = zone;

            if (c.clearing)
            {
                ClearingCount++;
                if (c.delay > 0f)
                {
                    c.delay -= dt;
                    if (c.delay <= 0f) Burst(c);
                }
                else
                {
                    if (c.clear == 0f && c.delay == 0f) Burst(c);
                    c.clear = Mathf.Min(1f, c.clear + dt / ClearTime);
                    if (c.clear >= 1f)
                    {
                        c.clearing = false;
                        cellsDirty = true;
                    }
                }
                changed = true;
            }
            else if (c.closing)
            {
                c.clear = Mathf.Max(0f, c.clear - dt / CoverTime);
                if (c.clear <= 0f) c.closing = false;
                cellsDirty = changed = true;
            }
            if (!changed) continue;
            mapPixels[Pixel(c.index)] = MapColor(c);
            mapDirty = true;
        }
        if (mapDirty) Upload(map, mapPixels);
    }

    private static Color MapColor(Cell c)
    {
        bool cursed = c.reward is { cursed: true };
        return new Color(c.clear, cursed ? 0f : c.zone, cursed ? c.zone : 0f, c.hover);
    }

    private static void Upload(Texture2D t, Color32[] pixels)
    {
        t.SetPixels32(pixels);
        t.Apply(false);
    }

    private Vector3 Center(Vector2Int i) => new(origin.x + i.x * step, origin.y, origin.z + i.y * step);

    private int Pixel(Vector2Int i) => (i.y - windowMin.y) * windowSize.x + i.x - windowMin.x;

    /// <summary>The map covers every cell plus one more on each side; it grows with the board.</summary>
    private void RebuildWindow()
    {
        windowDirty = false;
        var min = new Vector2Int(int.MaxValue, int.MaxValue);
        var max = new Vector2Int(int.MinValue, int.MinValue);
        foreach (var i in cells.Keys)
        {
            min = Vector2Int.Min(min, i);
            max = Vector2Int.Max(max, i);
        }
        windowMin = min - Vector2Int.one;
        windowSize = max - min + Vector2Int.one * 3;
        block.SetVector(WindowId, new Vector4(origin.x + (windowMin.x - 0.5f) * step, origin.z + (windowMin.y - 0.5f) * step, windowSize.x, windowSize.y));

        mapPixels = new Color32[windowSize.x * windowSize.y];
        foreach (var c in cells.Values) mapPixels[Pixel(c.index)] = MapColor(c);
        if (map == null || map.width != windowSize.x || map.height != windowSize.y)
        {
            if (map != null) Destroy(map);
            map = new Texture2D(windowSize.x, windowSize.y, TextureFormat.RGBA32, false, true) { name = "FogMap", wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
        }
        Upload(map, mapPixels);
    }

    /// <summary>Every cell in front of the camera that has not been cleared, inside the board or not.</summary>
    private void CollectCells()
    {
        if (cam == null) return;
        var view = cam.projectionMatrix * cam.worldToCameraMatrix;
        if (!cellsDirty && view == lastView) return;
        cellsDirty = false;
        lastView = view;
        near.Clear();
        far.Clear();
        GeometryUtility.CalculateFrustumPlanes(view, frustum);

        viewMin = viewMax = GroundAt(0f, 0f);
        for (int i = 1; i < 4; i++)
        {
            var p = GroundAt(i & 1, i >> 1);
            viewMin = Vector3.Min(viewMin, p);
            viewMax = Vector3.Max(viewMax, p);
        }
        var eye = cam.transform.position;
        var size = new Vector3(step * 1.2f, 5f * unit, step * 1.2f); // the cubes fly out of the cell while it clears
        int x0 = Mathf.RoundToInt((viewMin.x - origin.x) / step) - 1, x1 = Mathf.RoundToInt((viewMax.x - origin.x) / step) + 1;
        int z0 = Mathf.RoundToInt((viewMin.z - origin.z) / step) - 1, z1 = Mathf.RoundToInt((viewMax.z - origin.z) / step) + 1;
        for (int z = z0; z <= z1; z++)
        {
            for (int x = x0; x <= x1; x++)
            {
                var index = new Vector2Int(x, z);
                var center = Center(index);
                if (!GeometryUtility.TestPlanesAABB(frustum, new Bounds(center + Vector3.up * (size.y * 0.5f), size))) continue;
                if (cells.TryGetValue(index, out var c) && c.clear >= 1f) continue;
                ((center - eye).sqrMagnitude > FarDistance * FarDistance ? far : near).Add(Matrix4x4.Translate(center));
            }
        }
    }

    private Vector3 GroundAt(float x, float y)
    {
        var ray = cam.ViewportPointToRay(new Vector3(x, y, 0f));
        float distance = ray.direction.y < -0.001f ? (origin.y - ray.origin.y) / ray.direction.y : MaxViewDistance;
        var p = ray.GetPoint(Mathf.Clamp(distance, 0f, MaxViewDistance));
        p.y = origin.y;
        return p;
    }

    private void DrawZones(float dt, Bounds bounds)
    {
        foreach (var c in cells.Values)
        {
            var r = c.reward;
            if (r == null || c.zone <= 0f) continue;
            float t = time + r.phase;
            float grow = 1f + 0.3f * c.hover;
            // Swings without ever turning edge-on, leaning towards the camera that looks from above
            float lean = cam != null ? Mathf.DeltaAngle(0f, cam.transform.eulerAngles.x) * 0.75f : 20f;
            var tilt = Quaternion.Euler(lean, Mathf.Sin(t * (r.cursed ? 2.3f : 1.1f)) * 34f, 0f);
            DrawItem(r, 1.5f + Mathf.Sin(t * 1.8f) * 0.1f, tilt, c.zone * grow, grow, 4.2f * c.zone, (0.09f + 0.04f * Mathf.Sin(t * 2f)) * grow, bounds);
            r.spark -= dt;
            if (r.spark > 0f) continue;
            r.spark = r.cursed ? 0.12f : 0.18f;
            float a = Random.value * Mathf.PI * 2f;
            float d = Random.Range(0.3f, 0.85f) * step * 0.5f;
            Emit(r.cursed ? CurseLight : Hex(0xffdf86), r.center + new Vector3(Mathf.Cos(a) * d, 0.35f * unit, Mathf.Sin(a) * d),
                new Vector3(-Mathf.Sin(a) * 0.5f, Random.Range(0.6f, 1.2f), Mathf.Cos(a) * 0.5f), Random.Range(0.05f, 0.1f), Random.Range(1f, 1.7f), 0.3f, 0f);
        }

        for (int i = claimed.Count - 1; i >= 0; i--)
        {
            var r = claimed[i];
            r.claimed += dt / ClaimTime;
            float k = Mathf.Min(1f, r.claimed);
            DrawItem(r, 1.5f + 1.9f * (1f - Mathf.Pow(1f - k, 3f)), Quaternion.Euler(0f, k * ClaimTime * 690f, 0f), 1.35f * (1f - Mathf.Pow(k, 4f)),
                2.2f * (1f - k), 4.2f + 6f * Mathf.Min(1f, k * 3f), 0.6f * (1f - k), bounds);
            if (k >= 1f) claimed.RemoveAt(i);
        }
    }

    private void DrawItem(Zone r, float y, Quaternion rot, float size, float beamWidth, float beamHeight, float alpha, Bounds bounds)
    {
        if (cam != null) rot = Quaternion.Euler(0f, cam.transform.eulerAngles.y, 0f) * rot; // the drawing always faces the player
        itemBlock.SetVector(BitColorId, Vector4.one);
        Graphics.RenderMesh(Params(bitMaterial, itemBlock, bounds), r.icon, 0, Matrix4x4.TRS(r.center + Vector3.up * (y * unit), rot, Vector3.one * (size * unit * 1.25f)));
        Vector4 c = (r.cursed ? CurseLight : r.color).linear;
        c.w = alpha;
        itemBlock.SetVector(BitColorId, c);
        Graphics.RenderMesh(Params(beamMaterial, itemBlock, bounds), beamMesh, 0,
            Matrix4x4.TRS(r.center, Quaternion.identity, new Vector3(beamWidth, beamHeight, beamWidth) * unit));
    }

    // ---- Loose cubes ----

    private void Pulse(Vector3 at, float strength) => pulses[nextPulse++ % pulses.Length] = new Vector4(at.x, at.z, 0f, strength);

    private void Burst(Cell c)
    {
        c.delay = -1f;
        var center = Center(c.index);
        Pulse(center, 0.95f);
        var colors = worldTo > 0.5f ? otherWorld : normalWorld;
        for (int i = 0; i < 34; i++)
        {
            float a = Random.value * Mathf.PI * 2f;
            float r = Random.Range(0.3f, 1f) * step * 0.5f;
            Emit(colors[2 + i % 2], center + new Vector3(Mathf.Cos(a) * r, Random.Range(0.3f, 1f) * unit, Mathf.Sin(a) * r),
                new Vector3(Mathf.Cos(a) * Random.Range(1.4f, 3.4f), Random.Range(0.5f, 1.9f), Mathf.Sin(a) * Random.Range(1.4f, 3.4f)),
                Random.Range(0.09f, 0.24f), Random.Range(0.7f, 1.3f), 2.2f, 0f);
        }
    }

    private void Emit(Color color, Vector3 pos, Vector3 vel, float size, float life, float drag, float lift) =>
        bits[nextBit++ % BitCount] = new Bit { color = color, pos = pos, vel = vel * unit, size = size * unit, life = life, max = life, drag = drag, lift = lift * unit };

    private void DrawBits(float dt, Bounds bounds)
    {
        int n = 0;
        for (int i = 0; i < BitCount; i++)
        {
            ref var b = ref bits[i];
            if (b.life <= 0f) continue;
            b.life -= dt;
            if (b.life <= 0f) continue;
            b.vel *= Mathf.Max(0f, 1f - b.drag * dt);
            b.vel.y += b.lift * dt;
            b.pos += b.vel * dt;
            bitMatrices[n] = Matrix4x4.TRS(b.pos, Quaternion.identity, Vector3.one * (b.size * Mathf.Min(1f, b.life / b.max * 1.8f)));
            bitColors[n++] = b.color.linear;
        }
        if (n == 0) return;
        bitBlock.SetVectorArray(BitColorId, bitColors);
        Graphics.RenderMeshInstanced(Params(bitMaterial, bitBlock, bounds), cubeMesh, 0, bitMatrices, n);
    }

    // ---- Meshes ----

    private static Vector4[] Linear(Color[] list) => System.Array.ConvertAll(list, c => (Vector4)c.linear);

    private static readonly Vector3[] FaceNormals = { Vector3.up, Vector3.right, Vector3.left, Vector3.forward, Vector3.back, Vector3.down };

    private static void AddFace(Vector3 n, Vector3 center, Vector3 size, List<Vector3> verts, List<Vector3> normals, List<Vector2> uvs, List<int> tris)
    {
        var up = Mathf.Abs(n.y) > 0.5f ? Vector3.forward : Vector3.up;
        var right = Vector3.Cross(up, n);
        int start = verts.Count;
        for (int i = 0; i < 4; i++)
        {
            float u = i is 1 or 2 ? 1f : 0f;
            float v = i >= 2 ? 1f : 0f;
            verts.Add(center + Vector3.Scale((n + right * (u * 2f - 1f) + up * (v * 2f - 1f)) * 0.5f, size));
            normals.Add(n);
            uvs.Add(new Vector2(u, v));
        }
        tris.AddRange(new[] { start, start + 1, start + 2, start, start + 2, start + 3 });
    }

    private Mesh BuildColumns(int side, bool onlyTop)
    {
        float w = step / side;
        var verts = new List<Vector3>();
        var normals = new List<Vector3>();
        var uvs = new List<Vector2>();
        var cols = new List<Vector2>();
        var tris = new List<int>();
        for (int x = 0; x < side; x++)
        {
            for (int z = 0; z < side; z++)
            {
                for (int f = 0; f < (onlyTop ? 1 : 5); f++)
                {
                    AddFace(FaceNormals[f], Vector3.up * 0.5f, new Vector3(w, 1f, w), verts, normals, uvs, tris);
                    for (int i = 0; i < 4; i++) cols.Add(new Vector2((x + 0.5f) * w - step * 0.5f, (z + 0.5f) * w - step * 0.5f));
                }
            }
        }
        var mesh = new Mesh { name = onlyTop ? "FogColumnTops" : "FogColumns" };
        mesh.SetVertices(verts);
        mesh.SetNormals(normals);
        mesh.SetUVs(0, uvs);
        mesh.SetUVs(1, cols);
        mesh.SetTriangles(tris, 0);
        return mesh;
    }

    /// <summary>Groups of five slabs, so they read as clouds and not as loose plates.</summary>
    private static Mesh BuildWisps()
    {
        var verts = new List<Vector3>();
        var normals = new List<Vector3>();
        var uvs = new List<Vector2>();
        var tris = new List<int>();
        var data = new List<Vector4>();
        for (int n = 0; n < 34; n++)
        {
            float cx = Random.value;
            float cz = Random.value;
            float h = 1f + Random.value * 0.7f;
            for (int k = 0; k < 5; k++)
            {
                var wisp = new Vector4(cx + (Random.value - 0.5f) * 0.05f, cz + (Random.value - 0.5f) * 0.025f, h + k * 0.07f, 0.6f + Random.value * 1.1f);
                foreach (var face in FaceNormals) AddFace(face, Vector3.zero, Vector3.one, verts, normals, uvs, tris);
                for (int i = 0; i < 24; i++) data.Add(wisp);
            }
        }
        var mesh = new Mesh { name = "FogWisps" };
        mesh.SetVertices(verts);
        mesh.SetUVs(0, data);
        mesh.SetTriangles(tris, 0);
        return mesh;
    }

    private static Mesh BuildBoxes(string id, List<(Vector3 center, Vector3 size, Color color)> boxes)
    {
        var verts = new List<Vector3>();
        var normals = new List<Vector3>();
        var uvs = new List<Vector2>();
        var tris = new List<int>();
        var colors = new List<Color>();
        foreach (var (center, size, color) in boxes)
        {
            foreach (var face in FaceNormals) AddFace(face, center, size, verts, normals, uvs, tris);
            for (int i = 0; i < 24; i++) colors.Add(color);
        }
        var mesh = new Mesh { name = id };
        mesh.SetVertices(verts);
        mesh.SetColors(colors);
        mesh.SetTriangles(tris, 0);
        return mesh;
    }

    private static (Color color, string[] art) IconOf(RewardType type) =>
        Icons.TryGetValue(type, out var i) ? i : Icons[RewardType.FreeCopy]; // the other duplicate rewards are copies too

    /// <summary>
    /// Dark plate with a light border behind the reward: a gold coin, or pale spikes if it is cursed. Color alone is lost in the fog:
    /// these shapes read without it, the plate over the light fog and the border over the dark one.
    /// </summary>
    private static void AddPlate(bool cursed, List<(Vector3 center, Vector3 size, Color color)> boxes, float s)
    {
        for (int y = -7; y <= 7; y++)
        {
            for (int x = -7; x <= 7; x++)
            {
                int ax = Mathf.Abs(x), ay = Mathf.Abs(y), ring = Mathf.Max(ax, ay), along = Mathf.Min(ax, ay);
                bool border = ring >= 5;
                if (cursed)
                {
                    bool spike = ring == 6 ? along <= 1 || along >= 5 : ring == 7 && (along == 0 || along == 7);
                    if (ring > 5 && !spike) continue;
                }
                else
                {
                    int far = x * x + y * y;
                    if (far > 42) continue;
                    border = far > 29;
                }
                boxes.Add((new Vector3(x * s, y * s, s * 1.4f), new Vector3(s, s, s), (!border ? PlateDark : cursed ? PlateBorder : GoldLight).linear));
            }
        }
    }

    private Mesh IconMesh(RewardType type, bool cursed)
    {
        if (iconMeshes.TryGetValue((type, cursed), out var mesh)) return mesh;
        const float s = 0.12f;
        var (color, art) = IconOf(type);
        if (cursed) color = CurseLight;
        var boxes = new List<(Vector3, Vector3, Color)>();
        AddPlate(cursed, boxes, s);
        for (int y = 0; y < 7; y++)
        {
            for (int x = 0; x < 7; x++)
            {
                char c = art[y][x];
                if (c == '.') continue;
                var tone = c == '+' ? Color.Lerp(color, Color.white, 0.7f) : c == 'o' ? Color.Lerp(color, Color.white, 0.25f) : color;
                boxes.Add((new Vector3((x - 3) * s, (3 - y) * s, c == '+' ? -s * 0.2f : 0f), new Vector3(s, s, s * 1.6f), tone.linear));
            }
        }
        return iconMeshes[(type, cursed)] = BuildBoxes($"FogIcon_{type}", boxes);
    }

    private void OnDestroy()
    {
        foreach (var o in new Object[] { columnMesh, topMesh, farColumnMesh, farTopMesh, wispMesh, cubeMesh, beamMesh, map })
            if (o != null) Destroy(o);
        foreach (var m in iconMeshes.Values) Destroy(m);
    }
}
