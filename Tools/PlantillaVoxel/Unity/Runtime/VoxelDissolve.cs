using System.Collections.Generic;
using UnityEngine;

/// <summary>Order in which the voxels go away.</summary>
public enum VoxelDissolveOrder { Up, Down, Outwards, Inwards }

/// <summary>Makes a voxel model go away voxel by voxel: call Play() and, before reusing the object, Restore().</summary>
[DisallowMultipleComponent, DefaultExecutionOrder(200)]
public sealed class VoxelDissolve : MonoBehaviour
{
    private static readonly int BaseColorFactor = Shader.PropertyToID("baseColorFactor"), BaseColorTexture = Shader.PropertyToID("baseColorTexture");
    private static readonly int EmissiveFactor = Shader.PropertyToID("emissiveFactor"), Metallic = Shader.PropertyToID("metallicFactor"), Roughness = Shader.PropertyToID("roughnessFactor");
    private static readonly int BaseMapId = Shader.PropertyToID("_BaseMap"), BaseColorId = Shader.PropertyToID("_BaseColor"), GlowId = Shader.PropertyToID("_Glow"), SurfaceId = Shader.PropertyToID("_Surface2");
    private static readonly int BodyId = Shader.PropertyToID("_Body"), CellId = Shader.PropertyToID("_Cell"), AxisId = Shader.PropertyToID("_Axis"), PointId = Shader.PropertyToID("_Point");
    private static readonly int ShapeId = Shader.PropertyToID("_Shape"), WidthId = Shader.PropertyToID("_Width");
    private static readonly int EdgeId = Shader.PropertyToID("_Edge"), HotId = Shader.PropertyToID("_Hot"), CharId = Shader.PropertyToID("_Char"), InnerId = Shader.PropertyToID("_Inner");

    [SerializeField] private Material material;
    [SerializeField] private VoxelDissolveOrder order = VoxelDissolveOrder.Up;
    [SerializeField, Min(0.05f)] private float seconds = 1f;
    [SerializeField, Range(0f, 1f), Tooltip("0 = exact order, 1 = random.")] private float noise = 0.3f;
    [SerializeField, Tooltip("Size of the pieces that go away, in metres.")] private float pieceSize = 0.08f;
    [SerializeField] private Color edge = new Color32(0x1f, 0x9f, 0xd0, 255);
    [SerializeField] private Color hot = new Color32(0xc8, 0xf6, 0xff, 255);
    [SerializeField] private Color burnt = new Color32(0x1c, 0x2c, 0x3c, 255);
    [SerializeField] private Color inner = new Color32(0x17, 0x40, 0x5a, 255);
    [SerializeField, Range(0f, 1f)] private float edgeWidth = 0.09f;
    [SerializeField, Range(0f, 1f)] private float burntWidth = 0.35f;

    private sealed class Part
    {
        public MeshRenderer renderer;
        public Material original;
        public Mesh mesh;
        public readonly MaterialPropertyBlock block = new();
    }

    private static readonly Dictionary<Mesh, (float side, Vector3 offset)> Voxels = new();

    private readonly List<Part> parts = new();
    private float time, shape;

    public bool Playing { get; private set; }
    /// <summary>Nothing of the model is left.</summary>
    public bool Done { get; private set; }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetStatics() => Voxels.Clear();

    public void Play()
    {
        if (Playing) return;
        if (material == null)
        {
            Debug.LogError("[VoxelDissolve] Material is missing. Run Voxel Pipeline > Instalar modelos.", this);
            return;
        }
        Collect();
        if (parts.Count == 0)
        {
            Debug.LogWarning("[VoxelDissolve] There is no glTF model under this object.", this);
            return;
        }
        time = 0f;
        Done = false;
        Playing = true;
        Prepare();
        Write(0f);
        foreach (var part in parts) part.renderer.sharedMaterial = material;
    }

    /// <summary>Leaves the model as it was.</summary>
    public void Restore()
    {
        if (!Playing) return;
        Playing = Done = false;
        foreach (var part in parts)
        {
            if (part.renderer == null) continue;
            part.renderer.sharedMaterial = part.original;
            part.renderer.SetPropertyBlock(null);
            part.renderer.forceRenderingOff = false;
        }
        parts.Clear();
    }

    private void OnDisable() => Restore();

    private void LateUpdate()
    {
        if (!Playing || Done) return;
        time += Time.deltaTime;
        Write(Mathf.Clamp01(time / seconds));
        if (time < seconds) return;
        Done = true;
        foreach (var part in parts) part.renderer.forceRenderingOff = true;
    }

    private void Collect()
    {
        parts.Clear();
        foreach (var r in GetComponentsInChildren<MeshRenderer>())
        {
            var source = r.sharedMaterial;
            if (source == null || !source.HasProperty(BaseColorFactor)) continue;
            if (!r.TryGetComponent<MeshFilter>(out var filter) || filter.sharedMesh == null || !filter.sharedMesh.isReadable) continue;
            var part = new Part { renderer = r, original = source, mesh = filter.sharedMesh };
            var palette = source.GetTexture(BaseColorTexture);
            if (palette != null) part.block.SetTexture(BaseMapId, palette);
            part.block.SetColor(BaseColorId, source.GetColor(BaseColorFactor));
            part.block.SetColor(GlowId, source.GetColor(EmissiveFactor));
            part.block.SetVector(SurfaceId, new Vector4(source.GetFloat(Metallic), 1f - source.GetFloat(Roughness)));
            parts.Add(part);
        }
    }

    private void Prepare()
    {
        // The order is measured in the pose of this moment, so an animation that goes on does not change it
        var toBody = Matrix4x4.TRS(transform.position, transform.rotation, Vector3.one).inverse;
        var min = Vector3.positiveInfinity;
        var max = Vector3.negativeInfinity;
        foreach (var part in parts)
        {
            var world = part.renderer.localToWorldMatrix;
            var body = toBody * world;
            var (side, offset) = VoxelOf(part.mesh);
            float scale = Mathf.Max(0.0001f, world.GetColumn(0).magnitude);
            // Whole voxels, or a big one split in whole parts
            float wanted = Mathf.Max(0.01f, pieceSize) / scale / side;
            float cell = side * (wanted >= 1f ? Mathf.Round(wanted) : 1f / Mathf.Round(1f / wanted));
            part.block.SetMatrix(BodyId, body);
            part.block.SetVector(CellId, new Vector4(offset.x, offset.y, offset.z, cell));
            var b = part.mesh.bounds;
            for (int i = 0; i < 8; i++)
            {
                var corner = body.MultiplyPoint3x4(b.center + Vector3.Scale(b.extents, new Vector3((i & 1) * 2 - 1, (i & 2) - 1, (i & 4) / 2 - 1)));
                min = Vector3.Min(min, corner);
                max = Vector3.Max(max, corner);
            }
        }

        var extent = Vector3.Max(max - min, Vector3.one * 0.001f);
        var middle = (min + max) * 0.5f;
        float up = (order == VoxelDissolveOrder.Down ? -1f : 1f) / extent.y;
        var axis = new Vector4(0f, up, 0f, 0.5f - middle.y * up);
        var point = new Vector4(middle.x, middle.y, middle.z, 2f / extent.magnitude);
        shape = order == VoxelDissolveOrder.Outwards ? 1f : order == VoxelDissolveOrder.Inwards ? 2f : 0f;
        foreach (var part in parts)
        {
            part.block.SetVector(AxisId, axis);
            part.block.SetVector(PointId, point);
            part.block.SetColor(EdgeId, edge);
            part.block.SetColor(HotId, hot);
            part.block.SetColor(CharId, burnt);
            part.block.SetColor(InnerId, inner);
        }
    }

    private void Write(float k)
    {
        // It starts before 0 so that the edge and the burnt part come in from outside
        float progress = Mathf.Lerp(-Mathf.Max(edgeWidth, burntWidth), 1f, k);
        foreach (var part in parts)
        {
            if (part.renderer == null) continue;
            part.block.SetVector(ShapeId, new Vector4(shape, noise, 0f, progress));
            part.block.SetVector(WidthId, new Vector4(edgeWidth, Mathf.Max(burntWidth, 0.0001f), 0f));
            part.renderer.SetPropertyBlock(part.block);
        }
    }

    /// <summary>Side of the voxels of a mesh and where its grid starts: the shortest edge that follows an axis.</summary>
    private static (float side, Vector3 offset) VoxelOf(Mesh mesh)
    {
        if (Voxels.TryGetValue(mesh, out var voxel)) return voxel;
        var vertices = mesh.vertices;
        var triangles = mesh.triangles;
        float side = float.MaxValue;
        for (int i = 0; i < triangles.Length; i++)
        {
            var e = vertices[triangles[i]] - vertices[triangles[i % 3 == 2 ? i - 2 : i + 1]];
            int axes = (Mathf.Abs(e.x) > 0.0005f ? 1 : 0) + (Mathf.Abs(e.y) > 0.0005f ? 1 : 0) + (Mathf.Abs(e.z) > 0.0005f ? 1 : 0);
            if (axes == 1 && e.magnitude > 0.004f) side = Mathf.Min(side, e.magnitude);
        }
        if (side == float.MaxValue) side = 0.05f;
        var offset = vertices.Length > 0 ? vertices[0] : Vector3.zero;
        for (int axis = 0; axis < 3; axis++) offset[axis] = Mathf.Repeat(offset[axis], side);
        return Voxels[mesh] = (side, offset);
    }
}
