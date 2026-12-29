using System.Collections.Generic;
using UnityEngine;

/// <summary>What the death effect needs from a voxel mesh: the side of its voxels and points of its surface. Read once per mesh.</summary>
public sealed class VoxelMeshInfo
{
    public const int PointCount = 96;

    public float voxel;
    public Vector3 offset;
    public float area;
    /// <summary>Random points just under the surface, spread by area.</summary>
    public readonly Vector3[] points = new Vector3[PointCount];
    public readonly Vector2[] uvs = new Vector2[PointCount];

    private static readonly Dictionary<Mesh, VoxelMeshInfo> Meshes = new();
    private static readonly Dictionary<Texture, (Color[] pixels, int width, int height)> Palettes = new();

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetStatics()
    {
        Meshes.Clear();
        Palettes.Clear();
    }

    /// <summary>Null when the mesh cannot be read.</summary>
    public static VoxelMeshInfo Of(Mesh mesh)
    {
        if (Meshes.TryGetValue(mesh, out var info)) return info;
        return Meshes[mesh] = mesh.isReadable && mesh.vertexCount > 0 ? new VoxelMeshInfo(mesh) : null;
    }

    private VoxelMeshInfo(Mesh mesh)
    {
        var vertices = mesh.vertices;
        var uv = mesh.uv;
        var triangles = mesh.triangles;
        var sums = new float[triangles.Length / 3];
        voxel = float.MaxValue;
        for (int i = 0; i < sums.Length; i++)
        {
            Vector3 a = vertices[triangles[i * 3]], b = vertices[triangles[i * 3 + 1]], c = vertices[triangles[i * 3 + 2]];
            area += Vector3.Cross(b - a, c - a).magnitude * 0.5f;
            sums[i] = area;
            voxel = Mathf.Min(voxel, Side(b - a), Mathf.Min(Side(c - b), Side(a - c)));
        }
        if (voxel == float.MaxValue) voxel = 0.05f;
        for (int axis = 0; axis < 3; axis++) offset[axis] = Mathf.Repeat(vertices[0][axis], voxel);

        var random = new System.Random(7);
        for (int i = 0; i < PointCount; i++)
        {
            int t = System.Array.BinarySearch(sums, (float)random.NextDouble() * area);
            if (t < 0) t = ~t;
            t = Mathf.Min(t, sums.Length - 1) * 3;
            float u = (float)random.NextDouble(), v = (float)random.NextDouble();
            if (u + v > 1f) (u, v) = (1f - u, 1f - v);
            int ia = triangles[t], ib = triangles[t + 1], ic = triangles[t + 2];
            Vector3 a = vertices[ia], ab = vertices[ib] - a, ac = vertices[ic] - a;
            points[i] = a + ab * u + ac * v - Vector3.Cross(ab, ac).normalized * (voxel * 0.05f);
            if (uv.Length > 0) uvs[i] = uv[ia]; // the whole face has one colour
        }
    }

    /// <summary>Length of an edge that follows an axis. The others are diagonals.</summary>
    private static float Side(Vector3 edge)
    {
        const float none = 0.0005f;
        int axes = (Mathf.Abs(edge.x) > none ? 1 : 0) + (Mathf.Abs(edge.y) > none ? 1 : 0) + (Mathf.Abs(edge.z) > none ? 1 : 0);
        return axes == 1 && edge.magnitude > 0.004f ? edge.magnitude : float.MaxValue;
    }

    /// <summary>Linear colour of a palette, which is not readable: it goes through the GPU once.</summary>
    public static Color ColorAt(Texture palette, Vector2 uv)
    {
        if (palette == null) return Color.white;
        if (!Palettes.TryGetValue(palette, out var p))
        {
            var target = RenderTexture.GetTemporary(palette.width, palette.height, 0, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB);
            var before = RenderTexture.active;
            Graphics.Blit(palette, target);
            RenderTexture.active = target;
            var copy = new Texture2D(palette.width, palette.height, TextureFormat.RGBA32, false);
            copy.ReadPixels(new Rect(0, 0, palette.width, palette.height), 0, 0);
            var pixels = copy.GetPixels();
            for (int i = 0; i < pixels.Length; i++) pixels[i] = pixels[i].linear;
            Palettes[palette] = p = (pixels, palette.width, palette.height);
            RenderTexture.active = before;
            RenderTexture.ReleaseTemporary(target);
            if (Application.isPlaying) Object.Destroy(copy);
            else Object.DestroyImmediate(copy);
        }
        int x = Mathf.Clamp(Mathf.FloorToInt(uv.x * p.width), 0, p.width - 1), y = Mathf.Clamp(Mathf.FloorToInt(uv.y * p.height), 0, p.height - 1);
        return p.pixels[y * p.width + x];
    }
}
