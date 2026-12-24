using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

/// <summary>Killed enemies leave a few blocks on the path. They sink into the ground a couple of waves later.</summary>
[DisallowMultipleComponent]
public class BattleRemains : MonoBehaviour
{
    [SerializeField] private Material material;
    [Tooltip("Colours per zone: goblins, skeletons and vampires.")]
    [SerializeField] private Color[] zoneColors = { new Color32(0x5f, 0x6e, 0x3a, 255), new Color32(0xc9, 0xc2, 0xac, 255), new Color32(0x5a, 0x3b, 0x52, 255) };
    [SerializeField, Range(1, 8)] private int blocksPerEnemy = 3;
    [Tooltip("Oldest blocks leave when there are more.")]
    [SerializeField, Range(16, 1000)] private int maxBlocks = 240;
    [Tooltip("Waves that the blocks stay after the one that left them.")]
    [SerializeField, Min(0)] private int wavesToStay = 2;
    [SerializeField] private Vector2 size = new(0.045f, 0.09f);
    [Tooltip("Top of the path over the origin of the core.")]
    [SerializeField] private float pathHeight = 0.5f;

    private const float FlySeconds = 0.4f;
    private const float SinkSeconds = 1.5f;

    private struct Block
    {
        public Vector3 from, to;
        public float yaw, size, age, sink;
        public int zone, wave;
    }

    private readonly List<Block> blocks = new();
    private Matrix4x4[] matrices;
    private Material[] zoneMaterials;
    private Mesh cube;

    public int Count => blocks.Count;

    private void Awake()
    {
        matrices = new Matrix4x4[maxBlocks];
        cube = Resources.GetBuiltinResource<Mesh>("Cube.fbx");
        zoneMaterials = new Material[zoneColors.Length];
        for (int i = 0; material != null && i < zoneColors.Length; i++)
        {
            zoneMaterials[i] = new Material(material) { hideFlags = HideFlags.DontSave, enableInstancing = true };
            zoneMaterials[i].SetColor("_BaseColor", zoneColors[i]);
        }
    }

    private void OnEnable() => Enemy.OnAnyEnemyKilled += HandleKilled;
    private void OnDisable() => Enemy.OnAnyEnemyKilled -= HandleKilled;

    private void OnDestroy()
    {
        foreach (var m in zoneMaterials) if (m != null) Destroy(m);
    }

    private void HandleKilled(Enemy enemy)
    {
        if (enemy == null || enemy.ReachedCore || Core.Active == null || zoneColors.Length == 0) return;
        int wave = CurrentWave();
        int zone = Mathf.Clamp(WaveManager.GetZone(wave) - 1, 0, zoneColors.Length - 1);
        Vector3 at = enemy.transform.position;
        float ground = Core.Active.transform.position.y + pathHeight;
        for (int i = 0; i < blocksPerEnemy; i++)
        {
            float s = Random.Range(size.x, size.y);
            Vector2 spread = Random.insideUnitCircle * 0.3f;
            if (blocks.Count >= maxBlocks) blocks.RemoveAt(0);
            blocks.Add(new Block
            {
                from = new Vector3(at.x, ground + 0.35f, at.z),
                to = new Vector3(at.x + spread.x, ground + s * 0.4f, at.z + spread.y),
                yaw = Random.Range(0, 4) * 22.5f,
                size = s,
                zone = zone,
                wave = wave,
            });
        }
    }

    private static int CurrentWave() => WaveManager.Instance != null ? WaveManager.Instance.GetCurrentWave() : 1;

    private void Update()
    {
        if (blocks.Count == 0) return;
        float dt = Time.deltaTime;
        int wave = CurrentWave();
        for (int i = blocks.Count - 1; i >= 0; i--)
        {
            var b = blocks[i];
            b.age += dt;
            if (wave - b.wave > wavesToStay) b.sink += dt / SinkSeconds;
            if (b.sink >= 1f) blocks.RemoveAt(i);
            else blocks[i] = b;
        }
        for (int zone = 0; zone < zoneMaterials.Length; zone++) Draw(zone);
    }

    private void Draw(int zone)
    {
        if (zoneMaterials[zone] == null) return;
        int n = 0;
        var bounds = new Bounds();
        foreach (var b in blocks)
        {
            if (b.zone != zone) continue;
            float k = Mathf.Clamp01(b.age / FlySeconds);
            Vector3 p = Vector3.Lerp(b.from, b.to, k);
            p.y = Mathf.Lerp(b.from.y, b.to.y, k * k) + Mathf.Sin(k * Mathf.PI) * 0.15f - b.sink * b.size * 1.2f;
            matrices[n++] = Matrix4x4.TRS(p, Quaternion.Euler((1f - k) * 270f, b.yaw, 0f), Vector3.one * b.size);
            if (n == 1) bounds = new Bounds(p, Vector3.one);
            else bounds.Encapsulate(p);
        }
        if (n == 0) return;
        bounds.Expand(1f);
        var rp = new RenderParams(zoneMaterials[zone]) { worldBounds = bounds, layer = gameObject.layer, shadowCastingMode = ShadowCastingMode.Off, receiveShadows = true };
        Graphics.RenderMeshInstanced(rp, cube, 0, matrices, n);
    }
}
