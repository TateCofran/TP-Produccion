using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// Sign over every enemy that can't be hurt now: two arrows in the color of the realm where it can, or a shield
/// while something protects it. It does not need a hit to appear, unlike the health bar.
/// </summary>
[DefaultExecutionOrder(101)]
public class EnemyMarkers : MonoBehaviour
{
    private const int MaxBatch = 250;
    private const float Pixels = 17f;
    private const float PixelSize = 0.042f;

    private static readonly int ColorId = Shader.PropertyToID("_MarkerColor");
    private static readonly int TextureId = Shader.PropertyToID("_MainTex");
    private static readonly Color ShieldColor = new Color32(0x4a, 0xc8, 0xff, 255);
    private static EnemyMarkers instance;

    private class Batch
    {
        public string glyph;
        public Matrix4x4[] matrices = new Matrix4x4[MaxBatch];
        public Vector4[] colors = new Vector4[MaxBatch];
        public int count;
    }

    private readonly Batch realm = new() { glyph = "Swap" }, shield = new() { glyph = "Shield" };
    private MaterialPropertyBlock block;
    private Mesh quad;
    private Camera cam;

    public static int VisibleCount => instance != null ? instance.realm.count + instance.shield.count : 0;

    /// <summary>Called by the enemies when they appear.</summary>
    public static void Ensure()
    {
        if (instance == null && Application.isPlaying) instance = new GameObject("EnemyMarkers").AddComponent<EnemyMarkers>();
    }

    private void Awake()
    {
        block = new MaterialPropertyBlock();
        quad = new Mesh
        {
            name = "EnemyMarkerQuad",
            vertices = new[] { new Vector3(-0.5f, -0.5f), new Vector3(-0.5f, 0.5f), new Vector3(0.5f, 0.5f), new Vector3(0.5f, -0.5f) },
            triangles = new[] { 0, 1, 2, 0, 2, 3 }
        };
    }

    private void OnDestroy()
    {
        if (quad != null) Destroy(quad);
        if (instance == this) instance = null;
    }

    private void LateUpdate()
    {
        if (cam == null || !cam.isActiveAndEnabled) cam = Camera.main;
        var material = FeedbackSettings.Current.enemyMarkerMaterial;
        if (cam == null || material == null) return;

        realm.count = shield.count = 0;
        IReadOnlyList<Enemy> enemies = EnemyTracker.Enemies;
        for (int i = 0; i < enemies.Count; i++)
        {
            var enemy = enemies[i];
            if (enemy == null || !enemy.gameObject.activeInHierarchy || enemy.HealthBar == null || enemy.Health == null || enemy.Health.IsDead()) continue;
            // The realm goes first: without changing it, breaking the shield is useless
            if (!enemy.IsTargetable()) Add(realm, enemy, EffectPaletteSO.Current.Realm(enemy.Data.vulnerableIn));
            else if (enemy.Health.IsInvulnerable()) Add(shield, enemy, ShieldColor);
        }
        Draw(realm, material);
        Draw(shield, material);
    }

    private void Add(Batch batch, Enemy enemy, Color color)
    {
        if (batch.count == MaxBatch) return;
        var at = enemy.HealthBar.Above(cam);
        float zoom = HealthBarBillboarder.ZoomScale(cam, at);
        // Two steps, like the voxel animations. Each enemy has its own rhythm
        bool up = Mathf.Repeat(Time.time + enemy.SpawnId * 0.37f, 0.9f) < 0.45f;
        at += cam.transform.up * ((0.32f + (enemy.IsElite ? 0.5f : 0f) + (up ? PixelSize : 0f)) * zoom);
        batch.matrices[batch.count] = Matrix4x4.TRS(at, cam.transform.rotation, Vector3.one * (Pixels * PixelSize * zoom));
        Vector4 tone = color.linear;
        tone.w = up ? 1f : 0f;
        batch.colors[batch.count++] = tone;
    }

    private void Draw(Batch batch, Material material)
    {
        if (batch.count == 0) return;
        block.Clear();
        block.SetVectorArray(ColorId, batch.colors);
        block.SetTexture(TextureId, UiKit.Sprite(batch.glyph).texture);
        var rp = new RenderParams(material) { matProps = block, worldBounds = new Bounds(cam.transform.position, Vector3.one * 1000f) };
        Graphics.RenderMeshInstanced(rp, quad, 0, batch.matrices, batch.count);
    }
}
