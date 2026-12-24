using UnityEngine;

/// <summary>
/// Picks the look of a grass cell. All the meshes share the same border, so any of them joins with any other
/// in any quarter turn, and all use the material of the plain one.
/// </summary>
[DisallowMultipleComponent]
public sealed class GrassCellVariant : MonoBehaviour
{
    [SerializeField] private MeshFilter filter;
    [Tooltip("What turns: only the visual, never the collider or the anchors.")]
    [SerializeField] private Transform visual;
    [SerializeField] private Mesh plain;
    [SerializeField] private Mesh[] variants;
    [Tooltip("Share of cells that keep the plain grass.")]
    [SerializeField, Range(0f, 1f)] private float plainShare = 0.6f;

    private Mesh picked;

    public Mesh Plain => plain;
    public Mesh[] Variants => variants;

    /// <summary>Same place, same look. Cells come from a pool, so this always sets everything.</summary>
    public void Pick(Vector3 position, float cellSize)
    {
        if (filter == null || visual == null || plain == null) return;
        int x = Mathf.RoundToInt(position.x / cellSize);
        int z = Mathf.RoundToInt(position.z / cellSize);

        int index = Choose(x, z, variants != null ? variants.Length : 0, plainShare, out int turns);
        var mesh = index >= 0 ? variants[index] : plain;
        picked = mesh != null ? mesh : plain;
        filter.sharedMesh = picked;
        visual.localRotation = Quaternion.Euler(0f, turns * 90f, 0f);
    }

    /// <summary>Plain grass under a turret: rocks and mushrooms would come through its base.</summary>
    public void SetCovered(bool covered)
    {
        if (filter != null && picked != null) filter.sharedMesh = covered ? plain : picked;
    }

    /// <summary>Index of the variant, or -1 for plain. With five or more, the eight neighbours never repeat it.</summary>
    public static int Choose(int x, int z, int count, float plainShare, out int turns)
    {
        turns = (int)(Hash(x, z, 78) * 4f) & 3;
        if (count <= 0 || Hash(x, z, 77) < plainShare) return -1;
        return ((x + 2 * z) % count + count) % count;
    }

    private static float Hash(int x, int z, int seed)
    {
        unchecked
        {
            uint h = (uint)(x * 374761393) ^ (uint)(z * 668265263) ^ (uint)(seed * 1274126177);
            h = (h ^ (h >> 13)) * 1103515245u;
            h ^= h >> 16;
            return (h & 0xFFFFFF) / 16777216f;
        }
    }

#if UNITY_EDITOR
    public void EditorSetup(MeshFilter meshFilter, Transform visualRoot, Mesh plainMesh, Mesh[] variantMeshes)
    {
        filter = meshFilter; visual = visualRoot; plain = plainMesh; variants = variantMeshes;
    }
#endif
}
