using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

/// <summary>
/// Look of the current zone: ground, light, sky and what floats in the air. When the boss of a zone dies,
/// the next one spreads from the place where it fell.
/// </summary>
[DisallowMultipleComponent]
[DefaultExecutionOrder(-60)] // the shrines ask for the zone when they appear
public class ZoneController : MonoBehaviour
{
    public static ZoneController Instance { get; private set; }

    [SerializeField] private ZoneLookSO looks;
    [SerializeField] private Light sun;
    [Tooltip("Intensity of the sun in the first zone. The others keep their proportion.")]
    [SerializeField, Min(0f)] private float sunIntensity = 1.2f;
    [SerializeField] private Material moteMaterial;
    [SerializeField, Range(0, 400)] private int moteCount = 110;
    [Tooltip("Seconds that the light takes to change.")]
    [SerializeField, Min(0.1f)] private float lightSeconds = 2.4f;

    private const float Everywhere = 9999f;
    private const float FrontGlow = 1.6f;
    private const float GroundY = 0.5f;
    private const float ShadowSky = 0.6f;

    private static readonly int RampId = Shader.PropertyToID("_ZoneRamp");
    private static readonly int StoneId = Shader.PropertyToID("_ZoneStone");
    private static readonly int VeilId = Shader.PropertyToID("_ZoneVeil");
    private static readonly int DeepId = Shader.PropertyToID("_ZoneDeep");
    private static readonly int FlagsId = Shader.PropertyToID("_ZoneFlags");
    private static readonly int WaveId = Shader.PropertyToID("_ZoneWave");
    private static readonly int GlowId = Shader.PropertyToID("_ZoneGlow");
    private static readonly int MoteColorId = Shader.PropertyToID("_BaseColor");

    // Arrays of a shader keep the size of the first push: always complete
    private readonly Vector4[] ramp = new Vector4[6];
    private readonly Vector4[] stone = new Vector4[2], veil = new Vector4[2], deep = new Vector4[2];

    private ZoneLook from, to;
    private Vector3 waveOrigin;
    private float radius = Everywhere;
    private float blend = 1f; // light, sky and air
    private Color skyBase, sideBase, groundBase; // ambient of the scene, that is the one of the first zone
    private Camera cam;

    private Vector4[] motes;
    private Matrix4x4[] moteMatrices;
    private MaterialPropertyBlock moteBlock;
    private Mesh cube;

    /// <summary>Zone from 1.</summary>
    public int Zone { get; private set; } = 1;
    public ZoneLook Look => to;
    public bool Spreading => radius < Everywhere;

    /// <summary>The new zone started to spread.</summary>
    public event Action<int> OnZoneChanged;

    /// <summary>The wave of the current zone already went over this point.</summary>
    public bool Reached(Vector3 point)
    {
        float dx = point.x - waveOrigin.x, dz = point.z - waveOrigin.z;
        return dx * dx + dz * dz <= radius * radius;
    }

    private void Awake()
    {
        Instance = this;
        if (sun == null) sun = RenderSettings.sun;
        if (looks == null || looks.zones.Length == 0)
        {
            Debug.LogError("[ZoneController] ZoneLooks is not assigned");
            enabled = false;
            return;
        }
        ReadAmbient();
        from = to = looks.Of(1);
        BuildMotes();
    }

    private void OnEnable()
    {
        EnemyHealth.OnAnyDying += HandleDying;
        PushColors();
        PushWave();
        ApplyLight();
    }

    private void Start()
    {
        cam = Camera.main;
        if (WaveManager.Instance != null) WaveManager.Instance.OnWaveStarted += HandleWaveStarted;
    }

    // The globals outlive the scene: the hub uses the same models
    private void OnDisable()
    {
        EnemyHealth.OnAnyDying -= HandleDying;
        Shader.SetGlobalVector(WaveId, Vector4.zero);
        Shader.SetGlobalVector(FlagsId, Vector4.zero);
        Shader.SetGlobalVector(GlowId, Vector4.zero);
    }

    private void OnDestroy()
    {
        if (WaveManager.Instance != null) WaveManager.Instance.OnWaveStarted -= HandleWaveStarted;
        if (Instance == this) Instance = null;
    }

    private void HandleDying(EnemyHealth health)
    {
        if (health == null || !health.TryGetComponent<Enemy>(out var enemy) || !enemy.IsBoss) return;
        int next = EnemyTypes.Zone(enemy.Type) + 1;
        if (next <= WaveManager.ZoneCount) SetZone(next, enemy.transform.position);
    }

    /// <summary>The boss may have reached the core, or the wave was skipped.</summary>
    private void HandleWaveStarted(int wave, int enemies)
    {
        int zone = WaveManager.GetZone(wave);
        if (zone != Zone) SetZone(zone, Core.Active != null ? Core.Active.transform.position : transform.position);
    }

    public void SetZone(int zone, Vector3 origin)
    {
        if (zone == Zone || !enabled) return;
        Zone = zone;
        from = to;
        to = looks.Of(zone);
        waveOrigin = origin;
        radius = 0f;
        blend = 0f;
        PushColors();
        PushWave();
        Log.Info(nameof(ZoneController), $"Zone {zone}: {to.name}");
        if (GameHud.Instance != null) GameHud.Instance.ShowZone(zone, to);
        OnZoneChanged?.Invoke(zone);
    }

    private void Update()
    {
        float dt = Mathf.Min(Time.deltaTime, 0.05f);
        if (radius < Everywhere)
        {
            radius += dt * Mathf.Min(16f, 2.5f + radius * 1.4f);
            if (radius > 140f) radius = Everywhere;
            PushWave();
        }
        if (blend < 1f)
        {
            blend = Mathf.Min(1f, blend + dt / lightSeconds);
            ApplyLight();
        }
        ApplySky();
        DrawMotes(dt);
    }

    // --- Ground ---

    private void PushColors()
    {
        Fill(0, from);
        Fill(1, to);
        Shader.SetGlobalVectorArray(RampId, ramp);
        Shader.SetGlobalVectorArray(StoneId, stone);
        Shader.SetGlobalVectorArray(VeilId, veil);
        Shader.SetGlobalVectorArray(DeepId, deep);
        Shader.SetGlobalVector(FlagsId, new Vector4(from.paintGrass ? 1f : 0f, to.paintGrass ? 1f : 0f, from.split ? 1f : 0f, to.split ? 1f : 0f));
    }

    private void Fill(int i, ZoneLook look)
    {
        ramp[i * 3] = look.grassDark.linear;
        ramp[i * 3 + 1] = look.grassMid.linear;
        ramp[i * 3 + 2] = look.grassLight.linear;
        stone[i] = look.stone.linear;
        veil[i] = look.veil.linear;
        deep[i] = look.deep.linear;
    }

    private void PushWave()
    {
        Shader.SetGlobalVector(WaveId, new Vector4(waveOrigin.x, waveOrigin.z, radius, 1f));
        Color glow = to.accent.linear * (FrontGlow * FeedbackSettings.Current.FlashMultiplier);
        Shader.SetGlobalVector(GlowId, new Vector4(glow.r, glow.g, glow.b, Spreading ? 1f : 0f));
    }

    // --- Light ---

    private void ReadAmbient()
    {
        var directions = new[] { Vector3.up, Vector3.forward, Vector3.down };
        var colors = new Color[3];
        RenderSettings.ambientProbe.Evaluate(directions, colors);
        skyBase = colors[0];
        sideBase = colors[1];
        groundBase = colors[2];
        RenderSettings.ambientMode = AmbientMode.Trilight;
    }

    private void ApplyLight()
    {
        var first = looks.Of(1);
        float t = Mathf.SmoothStep(0f, 1f, blend);
        if (sun != null)
        {
            sun.color = Color.Lerp(from.sun, to.sun, t);
            sun.intensity = sunIntensity * Mathf.Lerp(from.sunPower, to.sunPower, t) / Mathf.Max(0.01f, first.sunPower);
        }
        Color sky = Color.Lerp(from.ambientSky.linear * from.ambient, to.ambientSky.linear * to.ambient, t);
        Color ground = Color.Lerp(from.ambientGround.linear * from.ambient, to.ambientGround.linear * to.ambient, t);
        Color skyShare = Ratio(sky, first.ambientSky.linear * first.ambient);
        Color groundShare = Ratio(ground, first.ambientGround.linear * first.ambient);
        // RenderSettings takes gamma colours
        RenderSettings.ambientSkyColor = (skyBase * skyShare).gamma;
        RenderSettings.ambientEquatorColor = (sideBase * Color.Lerp(skyShare, groundShare, 0.35f)).gamma;
        RenderSettings.ambientGroundColor = (groundBase * groundShare).gamma;
    }

    private static Color Ratio(Color a, Color b) => new(a.r / Mathf.Max(0.001f, b.r), a.g / Mathf.Max(0.001f, b.g), a.b / Mathf.Max(0.001f, b.b));

    private float shadowSky = 1f;

    private void ApplySky()
    {
        if (cam == null) cam = Camera.main;
        if (cam == null) return;
        shadowSky = Mathf.MoveTowards(shadowSky, WorldState.IsOther ? ShadowSky : 1f, Time.unscaledDeltaTime);
        cam.backgroundColor = Color.Lerp(from.sky, to.sky, blend) * shadowSky;
    }

    // --- Air ---

    private static readonly Vector3 MoteArea = new(34f, 6f, 26f);

    private void BuildMotes()
    {
        cube = Resources.GetBuiltinResource<Mesh>("Cube.fbx");
        motes = new Vector4[moteCount];
        moteMatrices = new Matrix4x4[moteCount];
        moteBlock = new MaterialPropertyBlock();
        for (int i = 0; i < moteCount; i++)
            motes[i] = new Vector4(UnityEngine.Random.value, UnityEngine.Random.value, UnityEngine.Random.value, UnityEngine.Random.value);
    }

    private void DrawMotes(float dt)
    {
        if (moteMaterial == null || moteCount == 0 || cam == null) return;
        float rise = Mathf.Lerp(from.moteRise, to.moteRise, blend);
        float drift = Mathf.Lerp(from.moteDrift, to.moteDrift, blend);
        float size = Mathf.Lerp(from.moteSize, to.moteSize, blend);

        // They live around the point of the ground that the camera looks at, in a box that repeats
        Vector3 eye = cam.transform.position, look = cam.transform.forward;
        Vector3 focus = look.y < -0.05f ? eye + look * ((eye.y - GroundY) / -look.y) : eye;
        float time = Time.time;
        for (int i = 0; i < moteCount; i++)
        {
            var m = motes[i];
            m.x += drift * (0.5f + m.w) * dt / MoteArea.x;
            m.y += rise * (0.6f + m.w * 0.8f) * dt / MoteArea.y;
            m.x -= Mathf.Floor(m.x);
            m.y -= Mathf.Floor(m.y);
            motes[i] = m;
            float x = Wrap(m.x * MoteArea.x + Mathf.Sin(time * 0.6f + m.w * 40f) * 0.3f, focus.x, MoteArea.x);
            float z = Wrap(m.z * MoteArea.z + Mathf.Cos(time * 0.5f + m.w * 23f) * 0.3f, focus.z, MoteArea.z);
            // They come out of the ground and go back to it
            float edge = Mathf.Min(1f, Mathf.Min(m.y, 1f - m.y) * 6f);
            float s = size * (0.6f + m.w * 0.8f) * edge;
            moteMatrices[i] = Matrix4x4.TRS(new Vector3(x, GroundY + m.y * MoteArea.y, z), Quaternion.Euler(time * 40f * m.w, time * 60f * m.w, 0f), new Vector3(s, s, s));
        }
        moteBlock.SetColor(MoteColorId, Color.Lerp(from.mote, to.mote, blend));
        var rp = new RenderParams(moteMaterial)
        {
            matProps = moteBlock,
            shadowCastingMode = ShadowCastingMode.Off,
            receiveShadows = false,
            worldBounds = new Bounds(focus, MoteArea * 2f)
        };
        Graphics.RenderMeshInstanced(rp, cube, 0, moteMatrices);
    }

    private static float Wrap(float value, float center, float size)
    {
        float low = center - size * 0.5f;
        return low + Mathf.Repeat(value - low, size);
    }
}
