using UnityEngine;

/// <summary>Circle on the ground that shows a range. The owner calls Draw every frame.</summary>
public class RangeDisc
{
    private const float Height = 0.06f;
    private static readonly int ColorId = Shader.PropertyToID("_RangeColor");
    private static readonly int CenterId = Shader.PropertyToID("_RangeCenter");
    private static readonly int ShapeId = Shader.PropertyToID("_RangeShape");
    private static Mesh quad;

    private MaterialPropertyBlock block;
    private float target, radius, speed, alpha;

    public bool IsVisible { get; private set; }
    /// <summary>Also true while it fades out after Hide.</summary>
    public bool IsDrawn => IsVisible || alpha > 0f;

    /// <summary>It opens from the center, and slides to the new radius when it was already open.</summary>
    public void Show(float range)
    {
        if (!IsVisible) (radius, speed) = (range * 0.35f, 0f);
        target = range;
        IsVisible = true;
    }

    public void Hide() => IsVisible = false;

    public void Draw(Vector3 center, Color color, float fill)
    {
        // Real time: it also moves while the game is paused to choose
        float dt = Mathf.Min(Time.unscaledDeltaTime, 0.03f);
        alpha = Mathf.MoveTowards(alpha, IsVisible ? 1f : 0f, dt * 8f);
        var material = FeedbackSettings.Current.rangeMaterial;
        if (alpha <= 0f || material == null) return;

        // Spring with a small bounce
        speed += ((target - radius) * 420f - speed * 26f) * dt;
        radius = Mathf.Max(0.05f, radius + speed * dt);
        // Exact once it rests: the edge is the real range
        if (Mathf.Abs(target - radius) < 0.005f && Mathf.Abs(speed) < 0.05f) (radius, speed) = (target, 0f);

        var cam = Camera.main;
        float distance = cam != null ? Vector3.Distance(cam.transform.position, center) : 15f;
        float pixel = 0.0625f * Mathf.Pow(2f, Mathf.Clamp(Mathf.Round(Mathf.Log(distance / 11f, 2f)), 0f, 3f));

        block ??= new MaterialPropertyBlock();
        block.SetVector(ColorId, color.linear);
        block.SetVector(CenterId, new Vector4(center.x, center.z, pixel, Time.unscaledTime));
        block.SetVector(ShapeId, new Vector4(radius, fill, alpha * color.a));
        var at = new Vector3(center.x, center.y + Height, center.z);
        float side = (radius + pixel * 2f) * 2f;
        var rp = new RenderParams(material) { matProps = block, worldBounds = new Bounds(at, new Vector3(side, 1f, side)) };
        Graphics.RenderMesh(rp, Quad, 0, Matrix4x4.TRS(at, Quaternion.identity, new Vector3(side, 1f, side)));
    }

    private static Mesh Quad
    {
        get
        {
            if (quad != null) return quad;
            quad = new Mesh { name = "RangeQuad", hideFlags = HideFlags.DontSave };
            quad.vertices = new[] { new Vector3(-0.5f, 0f, -0.5f), new Vector3(-0.5f, 0f, 0.5f), new Vector3(0.5f, 0f, 0.5f), new Vector3(0.5f, 0f, -0.5f) };
            quad.triangles = new[] { 0, 1, 2, 0, 2, 3 };
            return quad;
        }
    }
}
