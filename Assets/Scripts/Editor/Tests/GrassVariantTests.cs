using System.Collections.Generic;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;

// The grass variants must join with each other and with the rest of the cells without a visible seam.
public class GrassVariantTests
{
    private const int Side = 32;    // voxels per side of the cell
    private const int Border = 3;   // rows that every variant shares
    private const int Surface = 6;  // height of the ground, in voxels

    private static GrassCellVariant Prefab() =>
        AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Prefabs/CellPrefab.prefab").GetComponent<GrassCellVariant>();

    /// <summary>Highest face of each column: height and palette coordinates.</summary>
    private static Dictionary<Vector2Int, (int y, Vector2 uv)> Top(Mesh mesh)
    {
        var map = new Dictionary<Vector2Int, (int y, Vector2 uv)>();
        Vector3[] v = mesh.vertices, n = mesh.normals;
        Vector2[] uv = mesh.uv;
        int[] t = mesh.triangles;
        for (int i = 0; i < t.Length; i += 6)
        {
            if (n[t[i]].y < 0.5f) continue;
            Vector3 min = v[t[i]], max = min;
            for (int k = 1; k < 6; k++) { min = Vector3.Min(min, v[t[i + k]]); max = Vector3.Max(max, v[t[i + k]]); }
            int y = Mathf.RoundToInt(min.y * 16f);
            for (int x = Mathf.RoundToInt(min.x * 16f); x < Mathf.RoundToInt(max.x * 16f); x++)
                for (int z = Mathf.RoundToInt(min.z * 16f); z < Mathf.RoundToInt(max.z * 16f); z++)
                {
                    var cell = new Vector2Int(x, z);
                    if (!map.TryGetValue(cell, out var old) || old.y < y) map[cell] = (y, uv[t[i]]);
                }
        }
        return map;
    }

    [Test]
    public void Prefab_HasTheVariants()
    {
        var cell = Prefab();
        Assert.IsNotNull(cell);
        Assert.IsNotNull(cell.Plain);
        Assert.GreaterOrEqual(cell.Variants.Length, 5, "fewer than five could repeat side by side");
        foreach (var mesh in cell.Variants) Assert.IsNotNull(mesh);
    }

    [Test]
    public void EveryVariant_SharesTheBorderOfThePlainCell()
    {
        var cell = Prefab();
        var plain = Top(cell.Plain);
        Assert.AreEqual(Side * Side, plain.Count);
        foreach (var mesh in cell.Variants)
        {
            var top = Top(mesh);
            Assert.AreEqual(Side * Side, top.Count, $"{AssetDatabase.GetAssetPath(mesh)} has holes");
            foreach (var pair in plain)
            {
                int edge = Mathf.Min(Mathf.Min(pair.Key.x + 16, 15 - pair.Key.x), Mathf.Min(pair.Key.y + 16, 15 - pair.Key.y));
                if (edge >= Border) continue;
                Assert.AreEqual(pair.Value.y, top[pair.Key].y, $"{AssetDatabase.GetAssetPath(mesh)} {pair.Key} height");
                Assert.Less(Vector2.Distance(pair.Value.uv, top[pair.Key].uv), 0.001f, $"{AssetDatabase.GetAssetPath(mesh)} {pair.Key} color");
                if (edge == 0) Assert.AreEqual(Surface, top[pair.Key].y, $"{AssetDatabase.GetAssetPath(mesh)} {pair.Key} is not flat at the edge");
            }
            Assert.Less(Vector3.Distance(cell.Plain.bounds.min, mesh.bounds.min), 0.001f, $"{AssetDatabase.GetAssetPath(mesh)} bounds");
            Assert.AreEqual(cell.Plain.bounds.max.x, mesh.bounds.max.x, 0.001f);
            Assert.AreEqual(cell.Plain.bounds.max.z, mesh.bounds.max.z, 0.001f);
        }
    }

    [Test]
    public void Neighbours_NeverRepeatAVariant()
    {
        int count = Prefab().Variants.Length;
        int decorated = 0;
        var seen = new HashSet<int>();
        for (int x = -30; x < 30; x++)
            for (int z = -30; z < 30; z++)
            {
                int own = GrassCellVariant.Choose(x, z, count, 0.6f, out _);
                Assert.AreEqual(own, GrassCellVariant.Choose(x, z, count, 0.6f, out _));
                if (own < 0) continue;
                decorated++;
                seen.Add(own);
                for (int i = -1; i <= 1; i++)
                    for (int k = -1; k <= 1; k++)
                        if (i != 0 || k != 0) Assert.AreNotEqual(own, GrassCellVariant.Choose(x + i, z + k, count, 0.6f, out _));
            }
        Assert.AreEqual(count, seen.Count, "all of them show up");
        Assert.That(decorated / 3600f, Is.InRange(0.3f, 0.5f));
    }

    [Test]
    public void Turret_CoversTheDecoration_AndGivesItBack()
    {
        var go = Object.Instantiate(Prefab().gameObject);
        try
        {
            var cell = go.GetComponent<GrassCellVariant>();
            Mesh Shown() => go.transform.Find("Visual_Voxel").GetComponentInChildren<MeshFilter>().sharedMesh;
            int x = 0;
            while (GrassCellVariant.Choose(x, 0, cell.Variants.Length, 0.6f, out _) < 0) x++;
            cell.Pick(new Vector3(x, 0f, 0f), 1f);
            var look = Shown();
            Assert.AreNotEqual(cell.Plain, look);
            cell.SetCovered(true);
            Assert.AreEqual(cell.Plain, Shown());
            cell.SetCovered(false);
            Assert.AreEqual(look, Shown());
        }
        finally { Object.DestroyImmediate(go); }
    }
}
