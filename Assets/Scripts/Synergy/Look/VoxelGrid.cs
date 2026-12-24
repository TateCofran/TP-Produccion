using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// Voxels of one ground cell or ornament, and the mesh they make. Port of voxelBuilder.js and voxelDetail.js
/// from Enemy Studio: same faces, same tones, so it joins with the models that came from there.
/// </summary>
public sealed class VoxelGrid
{
    public const float Unit = 0.0625f;
    private const int Half = 20, Size = Half * 2, Height = 36;
    private const byte Empty = 0, Hidden = 255; // Hidden: solid for its neighbours, but makes no faces
    private const int BaseTone = 3, Tones = 6;

    private readonly byte[] cells = new byte[Size * Size * Height];

    private static int Index(int x, int y, int z) => ((x + Half) * Size + z + Half) * Height + y;
    private static bool Inside(int x, int y, int z) => x >= -Half && x < Half && z >= -Half && z < Half && y >= 0 && y < Height;

    public void Reset() => System.Array.Clear(cells, 0, cells.Length);

    public void Set(int x, int y, int z, int color)
    {
        if (Inside(x, y, z)) cells[Index(x, y, z)] = (byte)(color + 1);
    }

    public void Hide(int x, int y, int z)
    {
        if (Inside(x, y, z)) cells[Index(x, y, z)] = Hidden;
    }

    public void Clear(int x, int y, int z)
    {
        if (Inside(x, y, z)) cells[Index(x, y, z)] = Empty;
    }

    public void Fill(int x0, int y0, int z0, int x1, int y1, int z1, int color)
    {
        if (x0 > x1) (x0, x1) = (x1, x0);
        if (z0 > z1) (z0, z1) = (z1, z0);
        for (int x = x0; x <= x1; x++)
            for (int y = y0; y <= y1; y++)
                for (int z = z0; z <= z1; z++) Set(x, y, z, color);
    }

    private byte Get(int x, int y, int z) => Inside(x, y, z) ? cells[Index(x, y, z)] : Empty;
    private bool Solid(int x, int y, int z) { byte c = Get(x, y, z); return c != Empty && c != Hidden; }

    /// <summary>hash() of voxelDetail.js, bit by bit.</summary>
    public static float Hash(int x, int y = 0, int z = 0)
    {
        unchecked
        {
            int h = x * 374761393 ^ y * 668265263 ^ z * 1274126177;
            h = (h ^ (int)((uint)h >> 13)) * 1103515245;
            return (float)((uint)(h ^ (int)((uint)h >> 16)) / 4294967296.0);
        }
    }

    // Reused: the game makes these one at a time, in the main thread
    private static readonly List<Vector3> Positions = new();
    private static readonly List<Vector3> Normals = new();
    private static readonly List<Vector2> Uvs = new();
    private static readonly List<int>[] Triangles = { new(), new() };
    private static readonly int[] Mask = new int[Size * Size];

    /// <param name="ground">The ground has no light edge, so the grid of cells does not show, and no faces below.</param>
    /// <param name="second">Colours that go to the second submesh, or null for a single one.</param>
    public Mesh Build(string name, bool ground, bool[] second = null)
    {
        Positions.Clear();
        Normals.Clear();
        Uvs.Clear();
        foreach (var list in Triangles) list.Clear();

        for (int axis = 0; axis < 3; axis++)
        {
            int u = axis == 0 ? 1 : 0;
            int v = axis == 2 ? 1 : 2;
            for (int sign = -1; sign <= 1; sign += 2)
            {
                if (ground && axis == 1 && sign < 0) continue;
                int depth = axis == 1 ? Height : Size;
                for (int d = 0; d < depth; d++)
                    if (FillMask(axis, sign, u, v, d, ground)) Merge(axis, sign, u, v, d, second);
            }
        }

        var mesh = new Mesh { name = name, hideFlags = HideFlags.DontSave };
        if (Positions.Count > 65000) mesh.indexFormat = UnityEngine.Rendering.IndexFormat.UInt32;
        mesh.SetVertices(Positions);
        mesh.SetNormals(Normals);
        mesh.SetUVs(0, Uvs);
        mesh.subMeshCount = second != null ? 2 : 1;
        for (int i = 0; i < mesh.subMeshCount; i++) mesh.SetTriangles(Triangles[i], i);
        mesh.RecalculateBounds();
        mesh.UploadMeshData(true);
        return mesh;
    }

    private static int Start(int axis) => axis == 1 ? 0 : -Half;
    private static int Length(int axis) => axis == 1 ? Height : Size;

    private bool FillMask(int axis, int sign, int u, int v, int d, bool ground)
    {
        System.Array.Clear(Mask, 0, Mask.Length);
        bool any = false;
        var p = new Vector3Int();
        p[axis] = d + Start(axis);
        for (int j = 0; j < Length(v); j++)
            for (int i = 0; i < Length(u); i++)
            {
                p[u] = i + Start(u);
                p[v] = j + Start(v);
                byte c = Get(p.x, p.y, p.z);
                if (c == Empty || c == Hidden) continue;
                var n = p;
                n[axis] += sign;
                if (Get(n.x, n.y, n.z) != Empty) continue;
                Mask[j * Size + i] = (c - 1) * 8 + Tone(p, n, axis, sign, u, v, c - 1, ground) + 1;
                any = true;
            }
        return any;
    }

    private int Tone(Vector3Int p, Vector3Int n, int axis, int sign, int u, int v, int color, bool ground)
    {
        int walls = 0;
        bool open = false;
        for (int k = 0; k < 4; k++)
        {
            int t = k < 2 ? u : v;
            int step = k % 2 == 0 ? 1 : -1;
            var over = n;
            over[t] += step;
            var beside = p;
            beside[t] += step;
            if (Solid(over.x, over.y, over.z)) walls++;
            else if (!Solid(beside.x, beside.y, beside.z) && (axis == 1 ? sign > 0 : t == 1 && step == 1)) open = true;
        }

        int tone = BaseTone + Grain(p, color);
        bool rim = !ground || p.y > 5 || color == TileColors.RoadLight || color == TileColors.Road;
        if (walls > 0) tone -= TileColors.Glows(color) ? 0 : Mathf.Min(walls, 2);
        else if (open && rim) tone++;
        if (axis == 1 && sign < 0) tone--;
        return Mathf.Clamp(tone, 0, Tones - 1);
    }

    private static int Grain(Vector3Int p, int color)
    {
        float share = TileColors.Speckle(color);
        return share > 0f && Hash(p.x >> 1, p.y >> 1, p.z >> 1) < share ? -1 : 0;
    }

    private static void Merge(int axis, int sign, int u, int v, int d, bool[] second)
    {
        int lu = Length(u), lv = Length(v);
        for (int j = 0; j < lv; j++)
            for (int i = 0; i < lu; i++)
            {
                int id = Mask[j * Size + i];
                if (id == 0) continue;
                int w = 1, h = 1;
                while (i + w < lu && Mask[j * Size + i + w] == id) w++;
                while (j + h < lv && RowIs(i, j + h, w, id)) h++;
                for (int b = 0; b < h; b++) System.Array.Clear(Mask, (j + b) * Size + i, w);

                int color = (id - 1) / 8, tone = (id - 1) % 8;
                var from = new Vector3();
                from[axis] = d + Start(axis) + (sign > 0 ? 1 : 0);
                from[u] = i + Start(u);
                from[v] = j + Start(v);
                var du = new Vector3();
                du[u] = w;
                var dv = new Vector3();
                dv[v] = h;
                var normal = new Vector3();
                normal[axis] = sign;
                Quad(from, du, dv, normal, new Vector2((color + 0.5f) / TileColors.Count, 1f - (tone + 0.5f) / Tones), Triangles[second != null && second[color] ? 1 : 0]);
            }
    }

    private static bool RowIs(int i, int j, int w, int id)
    {
        for (int k = 0; k < w; k++) if (Mask[j * Size + i + k] != id) return false;
        return true;
    }

    private static void Quad(Vector3 from, Vector3 du, Vector3 dv, Vector3 normal, Vector2 uv, List<int> triangles)
    {
        if (Vector3.Dot(Vector3.Cross(du, dv), normal) < 0f) (du, dv) = (dv, du);
        int k = Positions.Count;
        Positions.Add(from * Unit);
        Positions.Add((from + du) * Unit);
        Positions.Add((from + du + dv) * Unit);
        Positions.Add((from + dv) * Unit);
        for (int i = 0; i < 4; i++)
        {
            Normals.Add(normal);
            Uvs.Add(uv);
        }
        triangles.Add(k); triangles.Add(k + 1); triangles.Add(k + 2);
        triangles.Add(k); triangles.Add(k + 2); triangles.Add(k + 3);
    }
}

/// <summary>Columns of the palette of the tiles (TILE_PALETTE in tilesVoxel.js).</summary>
public static class TileColors
{
    public const int Grass = 0, GrassLight = 1, GrassDark = 2, Dirt = 3, Rock = 4, RoadLight = 5, Road = 6, Curb = 7,
        Obsidian = 8, Lava = 9, Ember = 10, IceLight = 11, IceDark = 12, Snow = 13, Bolt = 14, Copper = 15,
        Toxic = 17, ToxicDark = 21, Blade = 22, DirtLight = 23, CurbLight = 24;
    public const int Count = 25;

    /// <summary>Corners do not darken these.</summary>
    public static bool Glows(int color) => color is 9 or 10 or 14 or 17 or 18;

    /// <summary>Share of darker spots: leather and metal of voxelDetail.js.</summary>
    public static float Speckle(int color) => color switch
    {
        3 or 4 or 7 or 20 or 21 or 23 or 24 => 0.09f,
        8 or 15 or 19 => 0.04f,
        _ => 0f
    };
}
