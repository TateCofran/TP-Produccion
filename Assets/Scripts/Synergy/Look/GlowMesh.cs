using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// The bright and moving part of a cell or an ornament. Everything moves in Shadow Realms/Voxel Synergy:
/// a cube is eight numbers, not a GameObject.
/// </summary>
public sealed class GlowMesh
{
    // Same numbers in the shader
    public enum Mode { Flow, Pull, Mote, Puff, BoltAlong, BoltAcross, Bubble, Spark, Ring, Flame, Crystal, Arc, Bulb, Orbit }

    public const int Steam = 4;

    private readonly List<Vector3> positions = new();
    private readonly List<Vector3> normals = new();
    private readonly List<Vector2> kinds = new();
    private readonly List<Vector4> a = new();
    private readonly List<Vector4> b = new();
    private readonly List<int> triangles = new();
    private readonly int[] floor = new int[32 * 32]; // effect * 2 + mode + 1

    public bool IsEmpty => positions.Count == 0;

    /// <summary>Index of the colours in the shader.</summary>
    public static int IndexOf(TileEffectKind kind) => kind switch
    {
        TileEffectKind.Slow => 1,
        TileEffectKind.Stun => 2,
        TileEffectKind.AntiHeal => 3,
        _ => 0
    };

    public void Floor(int x, int z, TileEffectKind effect, Mode mode)
    {
        if (x < -16 || x > 15 || z < -16 || z > 15) return;
        floor[(z + 16) * 32 + x + 16] = IndexOf(effect) * 2 + (int)mode + 1;
    }

    public void CloseFloor(int y)
    {
        for (int z = 0; z < 32; z++)
            for (int x = 0; x < 32; x++)
            {
                int id = floor[z * 32 + x];
                if (id == 0) continue;
                int w = 1, h = 1;
                while (x + w < 32 && floor[z * 32 + x + w] == id) w++;
                while (z + h < 32 && Row(x, z + h, w, id)) h++;
                for (int k = 0; k < h; k++) System.Array.Clear(floor, (z + k) * 32 + x, w);
                Vector3 from = new Vector3(x - 16, y, z - 16) * VoxelGrid.Unit;
                Quad(from, new Vector3(0f, 0f, h * VoxelGrid.Unit), new Vector3(w * VoxelGrid.Unit, 0f, 0f), Vector3.up, new Vector2((id - 1) / 2, (id - 1) % 2), default, default);
            }
    }

    private bool Row(int x, int z, int w, int id)
    {
        for (int k = 0; k < w; k++) if (floor[z * 32 + x + k] != id) return false;
        return true;
    }

    /// <summary>A cube of side 1 that the shader moves and scales.</summary>
    public void Cube(int color, Mode mode, Vector4 first, Vector4 second)
    {
        var kind = new Vector2(color, (int)mode);
        for (int axis = 0; axis < 3; axis++)
            for (int sign = -1; sign <= 1; sign += 2)
            {
                Vector3 n = default, u = default, v = default;
                n[axis] = sign;
                u[(axis + 1) % 3] = 1f;
                v[(axis + 2) % 3] = sign;
                Quad(n * 0.5f - u * 0.5f - v * 0.5f, u, v, n, kind, first, second);
            }
    }

    private void Quad(Vector3 from, Vector3 du, Vector3 dv, Vector3 normal, Vector2 kind, Vector4 first, Vector4 second)
    {
        int k = positions.Count;
        positions.Add(from);
        positions.Add(from + du);
        positions.Add(from + du + dv);
        positions.Add(from + dv);
        for (int i = 0; i < 4; i++)
        {
            normals.Add(normal);
            kinds.Add(kind);
            a.Add(first);
            b.Add(second);
        }
        triangles.Add(k); triangles.Add(k + 1); triangles.Add(k + 2);
        triangles.Add(k); triangles.Add(k + 2); triangles.Add(k + 3);
    }

    public Mesh Build(string name)
    {
        var mesh = new Mesh { name = name, hideFlags = HideFlags.DontSave };
        mesh.SetVertices(positions);
        mesh.SetNormals(normals);
        mesh.SetUVs(0, kinds);
        mesh.SetUVs(1, a);
        mesh.SetUVs(2, b);
        mesh.SetTriangles(triangles, 0);
        // The cubes travel: the box of the vertices would be too small
        mesh.bounds = new Bounds(new Vector3(0f, 1f, 0f), new Vector3(2.8f, 2.6f, 2.8f));
        mesh.UploadMeshData(true);
        return mesh;
    }
}
