using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

/// <summary>The pieces of the enemies that fall apart: all of them in one list, drawn together.</summary>
[DisallowMultipleComponent]
public sealed class DeathBits : MonoBehaviour
{
    public struct Bit
    {
        public DeathMotion motion;
        public Vector3 at, from, speed, goal;
        public Vector2 turn; // radians around x and z
        public float yaw, spin, size, age, life, seed, glow, angle, radius, floor;
        public Color color; // linear
        public int step;
        public bool landed;
    }

    private struct Rift
    {
        public Vector3 at;
        public float unit, angle, left;
    }

    /// <summary>With many deaths at once each one leaves fewer.</summary>
    public const int Max = 1500;
    public const int PerDeath = 120;
    private const int BatchSize = 400;
    private const float Gravity = 11f;
    private static readonly int ColorId = Shader.PropertyToID("_BitColor");

    private static readonly Color Ember = Lin(0xffb02e), Cinder = Lin(0xd8360a), Ash = Lin(0x3a3535);
    private static readonly Color SparkBlue = Lin(0x35dcff), LightWhite = Lin(0xfff4c8), LightGold = Lin(0xffc83c);
    private static readonly Color RiftPink = Lin(0xc22cf0), RiftDark = Lin(0x0a0310), RiftLight = Lin(0xe066ff);
    private static readonly Color SoulLight = Lin(0xc8ffe4), SoulGreen = Lin(0x32d882);

    private static DeathBits instance;
    private readonly List<Bit> bits = new(Max);
    private readonly List<Rift> rifts = new();
    private readonly Matrix4x4[] matrices = new Matrix4x4[BatchSize];
    private readonly Vector4[] colors = new Vector4[BatchSize];
    private int filled;
    private Bounds bounds;
    private MaterialPropertyBlock block;
    private Material material;
    private Mesh cube;

    public static int Count => instance != null ? instance.bits.Count : 0;

    public static Color Lin(int rgb) => ((Color)new Color32((byte)(rgb >> 16), (byte)(rgb >> 8), (byte)rgb, 255)).linear;

    public static int Allowance() => Mathf.Clamp((Max - Count) / 4, 0, PerDeath);

    private static DeathBits Instance
    {
        get
        {
            if (instance == null) instance = new GameObject("~DeathBits").AddComponent<DeathBits>();
            return instance;
        }
    }

    public static void Add(in Bit bit)
    {
        if (Count < Max) Instance.bits.Add(bit);
    }

    public static void OpenRift(Vector3 at, float unit, float seconds) => Instance.rifts.Add(new Rift { at = at, unit = unit, left = seconds });

    private void Awake()
    {
        material = Resources.Load<Material>("Vfx/M_VoxelDeathBits");
        cube = Resources.GetBuiltinResource<Mesh>("Cube.fbx");
        block = new MaterialPropertyBlock();
    }

    private void LateUpdate()
    {
        float dt = Time.deltaTime;
        for (int i = bits.Count - 1; i >= 0; i--)
        {
            var b = bits[i];
            b.age += dt;
            if (dt <= 0f || Move(ref b, dt)) bits[i] = b;
            else
            {
                bits[i] = bits[^1];
                bits.RemoveAt(bits.Count - 1);
            }
        }
        if (material == null) return;
        foreach (var b in bits)
            Draw(b.at, Quaternion.Euler(b.turn.x * Mathf.Rad2Deg, b.yaw * Mathf.Rad2Deg, b.turn.y * Mathf.Rad2Deg), Vector3.one * b.size, b.color, b.glow);
        for (int i = rifts.Count - 1; i >= 0; i--)
        {
            var r = rifts[i];
            r.left -= dt;
            r.angle += dt * 400f;
            if (r.left <= 0f)
            {
                rifts.RemoveAt(i);
                continue;
            }
            rifts[i] = r;
            DrawRift(r);
        }
        Flush();
    }

    private static bool Move(ref Bit b, float dt)
    {
        float f = Mathf.Clamp01(b.age / b.life);
        switch (b.motion)
        {
            case DeathMotion.Debris:
            case DeathMotion.Blast:
                if (b.landed && b.age > b.life) // it sinks into the road
                {
                    b.at.y -= dt * b.size * 2.6f;
                    return b.at.y > b.floor - b.size;
                }
                b.speed.y -= Gravity * dt;
                b.at += b.speed * dt;
                float ground = b.floor + b.size * 0.5f;
                if (b.at.y < ground)
                {
                    b.at.y = ground;
                    b.landed = true;
                    b.speed = Vector3.Scale(b.speed, new Vector3(0.5f, -0.32f, 0.5f));
                    b.spin *= 0.35f;
                    if (Mathf.Abs(b.speed.y) < 0.5f)
                    {
                        b.speed = Vector3.zero;
                        b.spin = 0f;
                        b.turn = Vector2.zero;
                    }
                }
                b.turn += new Vector2(b.spin, b.spin * 0.7f) * dt;
                b.glow = Mathf.Max(0f, b.glow - dt * 2.5f);
                return true;

            case DeathMotion.Ash:
                b.at += new Vector3(b.speed.x + Mathf.Sin(b.age * 5f + b.seed * 9f) * 0.35f, 0.45f + b.seed * 0.9f, b.speed.z + Mathf.Cos(b.age * 4f + b.seed * 7f) * 0.3f) * dt;
                b.yaw += dt * 2f;
                b.color = f < 0.3f ? Ember : f < 0.55f ? Cinder : Ash;
                b.glow = f < 0.3f ? 1.6f : f < 0.55f ? 0.9f : 0f;
                break;

            case DeathMotion.Spark:
                int hop = Mathf.FloorToInt(b.age / 0.045f);
                if (hop != b.step) // it jumps from place to place
                {
                    b.step = hop;
                    b.at += new Vector3(b.speed.x * 0.05f + Random.Range(-0.12f, 0.12f), Random.Range(-0.09f, 0.17f), b.speed.z * 0.05f + Random.Range(-0.12f, 0.12f));
                    b.color = hop % 2 == 0 || FeedbackSettings.ReduceFlashesOption ? SparkBlue : Color.white;
                    b.glow = 1.8f;
                }
                break;

            case DeathMotion.Mote:
                b.speed.y += dt * 1.5f;
                b.at += new Vector3(Mathf.Sin(b.age * 3f + b.seed * 9f) * 0.12f, 0.15f + b.speed.y, 0f) * dt;
                b.color = f < 0.5f ? LightWhite : LightGold;
                b.glow = 1.5f;
                break;

            case DeathMotion.Suck:
                float k = 1f - f * f, a = b.angle + f * f * 5.5f;
                b.at = b.goal + new Vector3(Mathf.Cos(a) * b.radius, b.from.y - b.goal.y, Mathf.Sin(a) * b.radius) * k;
                b.yaw = a;
                if (f > 0.35f + b.seed * 0.6f)
                {
                    b.color = RiftPink;
                    b.glow = 1.1f;
                }
                break;

            case DeathMotion.Soul:
                float arc = Mathf.Sin(f * Mathf.PI);
                b.at = Vector3.Lerp(b.from, b.goal, f * f * (3f - 2f * f));
                b.at.y += arc * 0.55f + Mathf.Sin(f * 11f + b.seed * 2f) * 0.07f;
                b.at.x += Mathf.Sin(f * 9f + b.seed * 6.3f) * 0.1f * arc;
                b.color = b.seed < 0.35f ? SoulLight : SoulGreen;
                b.glow = 1.5f;
                break;
        }
        return f < 1f;
    }

    private void DrawRift(in Rift r)
    {
        var turn = Quaternion.Euler(0f, -r.angle, 0f);
        float u = r.unit;
        Draw(r.at, turn, new Vector3(3f, 1f, 1f) * u, RiftDark, 0f);
        Draw(r.at, turn, new Vector3(1f, 3f, 1f) * u, RiftDark, 0f);
        Draw(r.at, turn, new Vector3(1f, 1f, 3f) * u, RiftDark, 0f);
        Draw(r.at, turn, Vector3.one * (2f * u), RiftDark, 0f);
        for (int i = 0; i < 4; i++)
        {
            var side = turn * Quaternion.Euler(0f, i * 90f, 0f);
            Draw(r.at + side * new Vector3(2.2f * u, 0f, 0f), side, Vector3.one * (0.7f * u), RiftLight, 1.5f);
        }
    }

    private void Draw(Vector3 at, Quaternion rotation, Vector3 size, Color color, float glow)
    {
        if (filled == BatchSize) Flush();
        if (filled == 0) bounds = new Bounds(at, Vector3.one);
        else bounds.Encapsulate(at);
        matrices[filled] = Matrix4x4.TRS(at, rotation, size);
        colors[filled++] = new Vector4(color.r, color.g, color.b, glow);
    }

    private void Flush()
    {
        if (filled == 0) return;
        bounds.Expand(1f);
        block.SetVectorArray(ColorId, colors);
        var rp = new RenderParams(material) { worldBounds = bounds, matProps = block, layer = gameObject.layer, shadowCastingMode = ShadowCastingMode.On, receiveShadows = true };
        Graphics.RenderMeshInstanced(rp, cube, 0, matrices, filled);
        filled = 0;
    }
}
