using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using Random = UnityEngine.Random;

/// <summary>
/// A killed enemy falls apart voxel by voxel, in a different way for each attack (<see cref="DeathLook"/>).
/// It runs after the animation and after whatever else writes to the renderers.
/// </summary>
[DisallowMultipleComponent, DefaultExecutionOrder(200)]
public sealed class EnemyDissolve : MonoBehaviour
{
    private static readonly int BaseColorFactor = Shader.PropertyToID("baseColorFactor"), BaseColorTexture = Shader.PropertyToID("baseColorTexture");
    private static readonly int EmissiveFactor = Shader.PropertyToID("emissiveFactor"), Metallic = Shader.PropertyToID("metallicFactor"), Roughness = Shader.PropertyToID("roughnessFactor");
    private static readonly int BaseMapId = Shader.PropertyToID("_BaseMap"), BaseColorId = Shader.PropertyToID("_BaseColor"), GlowId = Shader.PropertyToID("_Glow"), SurfaceId = Shader.PropertyToID("_Surface2");
    private static readonly int BodyId = Shader.PropertyToID("_Body"), CellId = Shader.PropertyToID("_Cell"), AxisId = Shader.PropertyToID("_Axis"), PointId = Shader.PropertyToID("_Point");
    private static readonly int ShapeId = Shader.PropertyToID("_Shape"), WidthId = Shader.PropertyToID("_Width");
    private static readonly int EdgeId = Shader.PropertyToID("_Edge"), HotId = Shader.PropertyToID("_Hot"), CharId = Shader.PropertyToID("_Char"), InnerId = Shader.PropertyToID("_Inner");

    private static Material material;

    private sealed class Part
    {
        public MeshRenderer renderer;
        public Mesh mesh;
        public VoxelMeshInfo info;
        public Material original;
        public Color color;
        public Texture palette;
        public readonly MaterialPropertyBlock block = new();
        public Matrix4x4 body; // from the mesh to the enemy
        public float cell, share;
        public bool on;
    }

    private struct Leaving
    {
        public float order;
        public Part part;
        public Vector3 at;
        public Color color;
        public float side;
    }

    private readonly List<Part> parts = new();
    private readonly List<Renderer> others = new(); // auras and the like: they go out when the body starts to go away
    private readonly List<Leaving> leaving = new();
    private EnemyVisualAnimator visual;
    private Enemy enemy;
    private float deathSeconds = -1f;

    private DeathLook look;
    private float time, start, height, size;
    private int next;
    private bool begun;
    private Vector3 home, away, target, center, middle;
    private Vector4 axis, point;
    private float shape, low;
    private Matrix4x4 rootWorld;

    public bool Playing { get; private set; }
    /// <summary>Nothing of the body is left. The pieces go on by themselves.</summary>
    public bool Done { get; private set; }
    public float Seconds => start + look.wait + look.time;

    private void Awake()
    {
        enemy = GetComponent<Enemy>();
        visual = GetComponent<EnemyVisualAnimator>();
        foreach (var r in GetComponentsInChildren<MeshRenderer>(true))
        {
            var filter = r.GetComponent<MeshFilter>();
            var source = r.sharedMaterial;
            if (filter == null || filter.sharedMesh == null || source == null || r.GetComponent<TMPro.TMP_Text>() != null) continue;
            var info = source.HasProperty(BaseColorFactor) ? VoxelMeshInfo.Of(filter.sharedMesh) : null;
            if (info == null)
            {
                others.Add(r);
                continue;
            }
            var part = new Part { renderer = r, mesh = filter.sharedMesh, info = info, palette = source.GetTexture(BaseColorTexture), color = source.GetColor(BaseColorFactor) };
            var glow = source.GetColor(EmissiveFactor);
            if (part.palette != null) part.block.SetTexture(BaseMapId, part.palette);
            VoxelMeshInfo.ColorAt(part.palette, Vector2.zero); // read now, not in the middle of a fight
            part.block.SetColor(BaseColorId, part.color);
            part.block.SetColor(GlowId, glow);
            part.block.SetVector(SurfaceId, new Vector4(source.GetFloat(Metallic), 1f - source.GetFloat(Roughness)));
            if (part.palette == null && glow.maxColorComponent > 0.5f) part.color = glow;
            parts.Add(part);
        }
    }

    /// <summary>False when this enemy has nothing that can fall apart.</summary>
    public bool Play(DeathStyle style, Component source)
    {
        if (material == null) material = Resources.Load<Material>("Vfx/M_VoxelDeath");
        if (material == null || parts.Count == 0 || Playing) return false;
        var animator = GetComponentInChildren<Animator>();
        if (deathSeconds < 0f) deathSeconds = animator != null && animator.runtimeAnimatorController != null ? VoxelVfx.ClipSeconds(animator, "Death") : 0f;

        look = DeathLook.Of(style);
        start = look.at * deathSeconds;
        time = 0f;
        next = 0;
        begun = Done = false;
        Playing = true;
        home = transform.position;
        height = VoxelVfx.BodyHeight(enemy);
        away = source != null ? home - source.transform.position : -transform.forward;
        away.y = 0f;
        away = away.sqrMagnitude > 0.0001f ? away.normalized : -transform.forward;
        target = source != null ? source.transform.position + Vector3.up * 1.1f : home + Vector3.up * 3f;
        foreach (var part in parts) part.original = part.renderer.sharedMaterial;
        return true;
    }

    /// <summary>Leaves the enemy as it was, for the next one that comes out of the pool.</summary>
    public void Stop()
    {
        if (!Playing) return;
        Playing = false;
        leaving.Clear();
        foreach (var part in parts)
        {
            if (part.renderer == null) continue;
            part.renderer.sharedMaterial = part.original;
            part.renderer.SetPropertyBlock(null);
            part.renderer.forceRenderingOff = false;
        }
        foreach (var r in others) if (r != null) r.forceRenderingOff = false;
        if (visual != null) visual.ExitSpeed = 1f;
    }

    private void OnDisable() => Stop();

    private void LateUpdate()
    {
        if (!Playing || Done) return;
        time += Time.deltaTime;
        if (look.push > 0f)
        {
            float left = 1f - Mathf.Min(1f, time / 0.3f);
            transform.position = home + away * (look.push * (1f - left * left * left));
        }
        if (time < start) return;
        if (!begun) Begin();

        float since = time - start;
        float k = Mathf.Clamp01((since - look.wait) / look.time);
        float lead = look.charWidth > 0f ? look.charWidth : look.edgeWidth;
        float progress = since < look.wait ? -lead : Mathf.Lerp(-lead, 1f, k);
        if (look.shake > 0f)
        {
            float s = k < 1f && Time.deltaTime > 0f ? look.shake : 0f;
            transform.position = home + new Vector3(Random.Range(-s, s), 0f, Random.Range(-s, s));
        }
        float flash = look.flash && !FeedbackSettings.ReduceFlashesOption && since < 0.26f && Mathf.FloorToInt(since / 0.05f) % 2 == 0 ? 0.85f : 0f;

        if (look.split)
        {
            DrawHalf(1f, since, progress, flash);
            DrawHalf(-1f, since, progress, flash);
        }
        else
        {
            foreach (var part in parts)
            {
                if (!part.on) continue;
                Write(part, 0f, progress, flash);
                part.renderer.SetPropertyBlock(part.block);
            }
        }
        for (; next < leaving.Count && leaving[next].order <= progress; next++) Release(leaving[next], since);
        if (k < 1f) return;
        Done = true;
        foreach (var part in parts) part.renderer.forceRenderingOff = true;
    }

    private void Write(Part part, float half, float progress, float flash)
    {
        part.block.SetVector(ShapeId, new Vector4(shape, look.noise, half, progress));
        part.block.SetVector(WidthId, new Vector4(look.edgeWidth, Mathf.Max(look.charWidth, 0.0001f), flash));
    }

    // --- The two halves ---

    private Matrix4x4 HalfAt(float side, float since)
    {
        // They come apart at once and then they fall, faster and faster
        float open = 1f - Mathf.Min(1f, since / 0.16f);
        open = 1f - open * open;
        float fall = Mathf.Min(1f, Mathf.Max(0f, since - 0.12f) / 0.75f);
        var turn = Quaternion.Euler(0f, 0f, -side * (0.05f * open + 1.25f * fall * fall) * Mathf.Rad2Deg);
        var foot = new Vector3(middle.x + side * 0.12f, low, 0f);
        return rootWorld * Matrix4x4.TRS(foot + new Vector3(side * 0.09f * open, 0f, 0f), turn, Vector3.one) * Matrix4x4.Translate(-foot);
    }

    private void DrawHalf(float side, float since, float progress, float flash)
    {
        var half = HalfAt(side, since);
        foreach (var part in parts)
        {
            if (!part.on) continue;
            Write(part, side, progress, flash);
            var rp = new RenderParams(material)
            {
                matProps = part.block, layer = part.renderer.gameObject.layer, worldBounds = new Bounds(center, Vector3.one * (size * 3f)),
                shadowCastingMode = ShadowCastingMode.On, receiveShadows = true,
            };
            Graphics.RenderMesh(rp, part.mesh, 0, half * part.body);
        }
    }

    // --- Start ---

    private void Begin()
    {
        begun = true;
        if (look.hold && visual != null) visual.ExitSpeed = 0f;
        if (enemy.Elite != null) enemy.Elite.Clear();
        foreach (var r in others) if (r != null) r.forceRenderingOff = true;

        rootWorld = Matrix4x4.TRS(transform.position, transform.rotation, Vector3.one);
        var toBody = rootWorld.inverse;
        var min = Vector3.positiveInfinity;
        var max = Vector3.negativeInfinity;
        float total = 0f, voxel = Mathf.Clamp(height * 0.055f, 0.065f, 0.13f);
        foreach (var part in parts)
        {
            var world = part.renderer.localToWorldMatrix;
            float scale = Mathf.Max(world.GetColumn(0).magnitude, world.GetColumn(1).magnitude, world.GetColumn(2).magnitude);
            part.on = scale > 0.02f && part.renderer.enabled && part.renderer.gameObject.activeInHierarchy;
            if (!part.on) continue;
            part.body = toBody * world;
            float wanted = voxel / scale / part.info.voxel; // whole voxels, or a big one split in whole parts
            part.cell = part.info.voxel * (wanted >= 1f ? Mathf.Round(wanted) : 1f / Mathf.Round(1f / wanted));
            part.share = part.info.area * scale * scale;
            total += part.share;
            var b = part.mesh.bounds;
            for (int i = 0; i < 8; i++)
            {
                var corner = part.body.MultiplyPoint3x4(b.center + Vector3.Scale(b.extents, new Vector3((i & 1) * 2 - 1, (i & 2) - 1, (i & 4) / 2 - 1)));
                min = Vector3.Min(min, corner);
                max = Vector3.Max(max, corner);
            }
        }
        if (total <= 0f) return;
        SetOrder(min, max, Quaternion.Inverse(transform.rotation) * away);

        foreach (var part in parts)
        {
            if (!part.on)
            {
                part.renderer.forceRenderingOff = true; // it would stay whole
                continue;
            }
            var b = part.block;
            b.SetMatrix(BodyId, part.body);
            b.SetVector(CellId, new Vector4(part.info.offset.x, part.info.offset.y, part.info.offset.z, part.cell));
            b.SetVector(AxisId, axis);
            b.SetVector(PointId, point);
            b.SetColor(EdgeId, look.edge);
            b.SetColor(HotId, look.hot);
            b.SetColor(CharId, look.burnt);
            b.SetColor(InnerId, look.inner);
            if (look.split) part.renderer.forceRenderingOff = true;
            else part.renderer.sharedMaterial = material;
        }
        ChoosePieces(total);
        if (look.core) DeathBits.OpenRift(center, voxel * 1.3f, look.time + 0.45f);
    }

    private void SetOrder(Vector3 min, Vector3 max, Vector3 shot)
    {
        var extent = max - min;
        middle = (min + max) * 0.5f;
        low = min.y;
        size = extent.magnitude;
        center = rootWorld.MultiplyPoint3x4(middle);
        axis = new Vector4(0f, 1f, 0f, 0f);
        point = new Vector4(middle.x, middle.y, middle.z, 2f / size);
        shape = 0f;
        switch (look.order)
        {
            case DeathOrder.Up: Along(Vector3.up, extent); break;
            case DeathOrder.Down: Along(Vector3.down, extent); break;
            case DeathOrder.Shot: Along(shot, extent); break;
            case DeathOrder.Cut:
                shape = 3f;
                axis = new Vector4(1f, 0f, 0f, -middle.x);
                point.w = 2f / extent.x;
                break;
            case DeathOrder.Inwards: shape = 2f; break;
            case DeathOrder.FromHead:
                shape = 1f;
                point.y = min.y + extent.y * 0.8f;
                point.w = 1f / (extent.y * 0.95f);
                break;
            case DeathOrder.FromFeet:
                shape = 1f;
                point.y = min.y;
                point.w = 1f / size;
                break;
        }
    }

    private void Along(Vector3 v, Vector3 extent)
    {
        v /= Mathf.Abs(v.x) * extent.x + Mathf.Abs(v.y) * extent.y + Mathf.Abs(v.z) * extent.z;
        axis = new Vector4(v.x, v.y, v.z, 0.5f - Vector3.Dot(middle, v));
    }

    /// <summary>Same as in the shader, so each piece comes out when its voxel goes away.</summary>
    public static float Hash(int x, int y, int z)
    {
        unchecked
        {
            uint h = ((uint)x * 374761393u) ^ ((uint)y * 668265263u) ^ ((uint)z * 1274126177u);
            h = (h ^ (h >> 13)) * 1103515245u;
            return ((h ^ (h >> 16)) >> 8) / 16777216f;
        }
    }

    private void ChoosePieces(float total)
    {
        leaving.Clear();
        int limit = DeathBits.Allowance();
        foreach (var part in parts)
        {
            if (!part.on) continue;
            int count = Mathf.Min(VoxelMeshInfo.PointCount, Mathf.RoundToInt(limit * part.share / total));
            int skip = Random.Range(0, VoxelMeshInfo.PointCount);
            for (int i = 0; i < count; i++)
            {
                int n = (i + skip) % VoxelMeshInfo.PointCount;
                var q = (part.info.points[n] - part.info.offset) / part.cell;
                int x = Mathf.FloorToInt(q.x), y = Mathf.FloorToInt(q.y), z = Mathf.FloorToInt(q.z);
                var at = new Vector3(x + 0.5f, y + 0.5f, z + 0.5f) * part.cell + part.info.offset;
                var p = part.body.MultiplyPoint3x4(at);
                float side = p.x * axis.x + p.y * axis.y + p.z * axis.z + axis.w;
                float far = (p - (Vector3)point).magnitude * point.w;
                float f = shape < 0.5f ? side : shape < 1.5f ? far : shape < 2.5f ? 1f - far : Mathf.Abs(side) * point.w;
                leaving.Add(new Leaving
                {
                    order = Mathf.Min(0.999f, Mathf.Lerp(Mathf.Clamp01(f), Hash(x, y, z), look.noise)),
                    part = part, at = at, side = side < 0f ? -1f : 1f,
                    color = VoxelMeshInfo.ColorAt(part.palette, part.info.uvs[n]) * part.color.linear,
                });
            }
        }
        leaving.Sort(ByOrder);
    }

    private static readonly Comparison<Leaving> ByOrder = (a, b) => a.order.CompareTo(b.order);

    // --- Pieces ---

    private void Release(in Leaving piece, float since)
    {
        var part = piece.part;
        var matrix = look.split ? HalfAt(piece.side, since) * part.body : part.renderer.localToWorldMatrix;
        float seed = Random.value, side = part.cell * matrix.GetColumn(1).magnitude;
        var at = matrix.MultiplyPoint3x4(piece.at);
        var bit = new DeathBits.Bit
        {
            motion = look.motion, at = at, from = at, goal = center, floor = home.y + VoxelVfx.RoadSurface, seed = seed, step = -1,
            size = side, life = 1f, spin = Random.Range(-8f, 8f), color = piece.color, yaw = transform.eulerAngles.y * Mathf.Deg2Rad,
        };
        switch (look.motion)
        {
            case DeathMotion.Debris:
                bit.speed = away * (look.force * (0.5f + seed)) + new Vector3(Random.Range(-0.8f, 0.8f), look.lift * (0.4f + seed), Random.Range(-0.8f, 0.8f));
                bit.life = 0.75f + seed * 0.5f;
                if (seed < 0.16f)
                {
                    bit.color = look.edge.linear;
                    bit.glow = 1.3f;
                }
                break;
            case DeathMotion.Blast:
                var outwards = at - home;
                outwards.y = 0f;
                bit.speed = outwards.normalized * (look.force * (0.3f + seed * 0.9f)) + new Vector3(Random.Range(-0.75f, 0.75f), look.lift * Random.Range(0.35f, 1.1f), Random.Range(-0.75f, 0.75f));
                bit.life = 1f + seed * 0.5f;
                if (seed < 0.3f)
                {
                    bit.color = seed < 0.12f ? DeathBits.Lin(0xffb02e) : DeathBits.Lin(0xff6a1a);
                    bit.glow = 1.8f;
                }
                else if (seed < 0.75f) bit.color *= 0.3f;
                break;
            case DeathMotion.Ash:
                bit.speed = new Vector3(Random.Range(-0.2f, 0.2f), 0f, Random.Range(-0.2f, 0.2f));
                bit.size *= 0.8f;
                bit.life = 0.55f + seed * 0.7f;
                break;
            case DeathMotion.Spark:
                bit.speed = new Vector3(Random.Range(-1.5f, 1.5f), 0f, Random.Range(-1.5f, 1.5f));
                bit.size *= 0.7f;
                bit.life = 0.16f + seed * 0.32f;
                break;
            case DeathMotion.Mote:
                bit.size *= 0.7f;
                bit.life = 0.6f + seed * 0.6f;
                break;
            case DeathMotion.Suck:
                bit.radius = new Vector2(at.x - center.x, at.z - center.z).magnitude;
                bit.angle = Mathf.Atan2(at.z - center.z, at.x - center.x);
                bit.life = 0.3f + seed * 0.2f;
                bit.size *= 0.85f;
                break;
            case DeathMotion.Soul:
                bit.goal = target;
                bit.life = 0.6f + seed * 0.35f;
                bit.size *= 0.75f;
                break;
        }
        DeathBits.Add(bit);
    }
}
