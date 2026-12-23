using System.Collections.Generic;
using UnityEngine;

/// <summary>Draws every enemy bar together, facing the camera and with a similar size at any zoom.</summary>
[DefaultExecutionOrder(100)]
public class HealthBarBillboarder : MonoBehaviour
{
    private const int MaxBatch = 250;
    private const float PixelSize = 0.05f;

    private static readonly int ValueId = Shader.PropertyToID("_BarValue");
    private static readonly int ShapeId = Shader.PropertyToID("_BarShape");
    private static readonly int ColorId = Shader.PropertyToID("_BarColor");
    private static readonly int FrameId = Shader.PropertyToID("_BarFrame");
    private static HealthBarBillboarder instance;

    private readonly List<EnemyHealthBar> bars = new();
    private readonly Matrix4x4[] matrices = new Matrix4x4[MaxBatch];
    private readonly Vector4[] values = new Vector4[MaxBatch];
    private readonly Vector4[] shapes = new Vector4[MaxBatch];
    private readonly Vector4[] colors = new Vector4[MaxBatch];
    private readonly Vector4[] frames = new Vector4[MaxBatch];
    private MaterialPropertyBlock block;
    private Mesh quad;
    private Camera cam;

    public static int VisibleCount => instance != null ? instance.bars.Count : 0;
    public static HealthBarBillboarder Existing => instance;

    public static HealthBarBillboarder Instance
    {
        get
        {
            if (instance == null && Application.isPlaying)
                instance = new GameObject("HealthBarBillboarder").AddComponent<HealthBarBillboarder>();
            return instance;
        }
    }

    /// <summary>How much something has to grow to keep being readable when the camera moves away.</summary>
    public static float ZoomScale(Camera cam, Vector3 at)
    {
        float depth = Vector3.Dot(at - cam.transform.position, cam.transform.forward);
        return Mathf.Clamp(Mathf.Pow(Mathf.Max(1f, depth) / 15f, 0.72f), 0.8f, 3.2f);
    }

    private void Awake()
    {
        if (instance != null && instance != this)
        {
            Destroy(this);
            return;
        }
        instance = this;
        block = new MaterialPropertyBlock();
        quad = new Mesh { name = "HealthBarQuad" };
        quad.vertices = new[] { new Vector3(-0.5f, -0.5f), new Vector3(-0.5f, 0.5f), new Vector3(0.5f, 0.5f), new Vector3(0.5f, -0.5f) };
        quad.triangles = new[] { 0, 1, 2, 0, 2, 3 };
    }

    private void OnDestroy()
    {
        if (quad != null) Destroy(quad);
        if (instance == this) instance = null;
    }

    public void Register(EnemyHealthBar bar)
    {
        if (bar == null || bar.BillboardIndex >= 0) return;
        bar.BillboardIndex = bars.Count;
        bars.Add(bar);
    }

    public void Unregister(EnemyHealthBar bar)
    {
        if (bar == null) return;
        int index = bar.BillboardIndex;
        if (index >= 0 && index < bars.Count && bars[index] == bar) RemoveAt(index);
    }

    private void RemoveAt(int index)
    {
        if (bars[index] != null) bars[index].BillboardIndex = -1;
        int last = bars.Count - 1;
        if (index != last)
        {
            bars[index] = bars[last];
            if (bars[index] != null) bars[index].BillboardIndex = index;
        }
        bars.RemoveAt(last);
    }

    private void LateUpdate()
    {
        if (cam == null || !cam.isActiveAndEnabled) cam = Camera.main;
        var material = FeedbackSettings.Current.healthBarMaterial;
        if (cam == null || material == null) return;

        var facing = cam.transform.rotation;
        var right = cam.transform.right;
        float now = Time.time;
        float dt = Time.deltaTime;
        int n = 0;
        for (int i = bars.Count - 1; i >= 0; i--)
        {
            if (bars[i] == null || !bars[i].Tick(dt, now, out var look))
            {
                RemoveAt(i);
                continue;
            }
            float pixel = PixelSize * ZoomScale(cam, look.position);
            matrices[n] = Matrix4x4.TRS(look.position + right * (look.shift * pixel), facing, new Vector3(look.scale.x * pixel, look.scale.y * pixel, 1f));
            values[n] = look.value;
            shapes[n] = look.shape;
            colors[n] = look.color;
            frames[n] = look.frame;
            if (++n == MaxBatch) Flush(material, ref n);
        }
        Flush(material, ref n);
    }

    private void Flush(Material material, ref int count)
    {
        if (count == 0) return;
        block.SetVectorArray(ValueId, values);
        block.SetVectorArray(ShapeId, shapes);
        block.SetVectorArray(ColorId, colors);
        block.SetVectorArray(FrameId, frames);
        var rp = new RenderParams(material) { matProps = block, worldBounds = new Bounds(cam.transform.position, Vector3.one * 1000f) };
        Graphics.RenderMeshInstanced(rp, quad, 0, matrices, count);
        count = 0;
    }
}
