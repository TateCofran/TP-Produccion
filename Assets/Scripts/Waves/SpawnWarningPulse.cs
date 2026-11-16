using UnityEngine;

[DisallowMultipleComponent]
public class SpawnWarningPulse : MonoBehaviour
{
    private static GameObject template;
    private static Material particleMaterial;

    private Light pulseLight;
    private ParticleSystem particles;
    private float started;
    private float duration = 1f;
    private float peakIntensity = 6f;

    public static int ActiveCount { get; private set; }

    public static GameObject Show(Vector3 position, bool big, float duration)
    {
        var go = VfxPool.Spawn(Template, position, Quaternion.identity, duration + 0.1f);
        if (go == null) return null;
        var pulse = go.GetComponent<SpawnWarningPulse>();
        if (pulse != null) pulse.Begin(big, duration);
        return go;
    }

    private static GameObject Template
    {
        get
        {
            if (template != null) return template;
            template = new GameObject("SpawnWarningPulse");
            template.SetActive(false);
            Object.DontDestroyOnLoad(template);

            var lightGo = new GameObject("Light");
            lightGo.transform.SetParent(template.transform, false);
            lightGo.transform.localPosition = new Vector3(0f, 1.2f, 0f);
            var light = lightGo.AddComponent<Light>();
            light.type = LightType.Point;
            light.range = 4f;
            light.intensity = 0f;
            light.shadows = LightShadows.None;

            var psGo = new GameObject("Particles");
            psGo.transform.SetParent(template.transform, false);
            var ps = psGo.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.loop = false;
            main.playOnAwake = false;
            main.duration = 0.8f;
            main.startLifetime = 0.9f;
            main.startSpeed = 1.6f;
            main.startSize = new ParticleSystem.MinMaxCurve(0.12f, 0.22f);
            main.maxParticles = 60;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            var emission = ps.emission;
            emission.rateOverTime = 0f;
            emission.SetBursts(new[] { new ParticleSystem.Burst(0f, 24), new ParticleSystem.Burst(0.45f, 18) });
            var shape = ps.shape;
            shape.shapeType = ParticleSystemShapeType.Circle;
            shape.radius = 0.6f;
            shape.rotation = new Vector3(-90f, 0f, 0f);
            psGo.GetComponent<ParticleSystemRenderer>().sharedMaterial = ParticleMaterial;

            template.AddComponent<SpawnWarningPulse>();
            return template;
        }
    }

    private static Material ParticleMaterial
    {
        get
        {
            if (particleMaterial == null)
            {
                var shader = Shader.Find("Universal Render Pipeline/Particles/Unlit");
                particleMaterial = new Material(shader != null ? shader : Shader.Find("Sprites/Default")) { hideFlags = HideFlags.DontSave };
            }
            return particleMaterial;
        }
    }

    private void Awake()
    {
        pulseLight = GetComponentInChildren<Light>(true);
        particles = GetComponentInChildren<ParticleSystem>(true);
    }

    private void OnEnable()
    {
        ActiveCount++;
    }

    private void OnDisable()
    {
        ActiveCount = Mathf.Max(0, ActiveCount - 1);
        if (pulseLight != null) pulseLight.intensity = 0f;
    }

    public void Begin(bool big, float seconds)
    {
        duration = Mathf.Max(0.1f, seconds);
        started = Time.time;
        Color threat = EffectPaletteSO.Current.threat;
        Color color = big ? threat : Color.Lerp(threat, Color.white, 0.35f);
        float scale = big ? 1.8f : 1f;
        peakIntensity = big ? 10f : 6f;
        transform.localScale = Vector3.one * scale;
        if (pulseLight != null)
        {
            pulseLight.color = color;
            pulseLight.range = 4f * scale;
        }
        if (particles != null)
        {
            var main = particles.main;
            main.startColor = color;
            particles.Clear(true);
            particles.Play(true);
        }
    }

    private void Update()
    {
        if (pulseLight == null) return;
        float k = Mathf.Clamp01((Time.time - started) / duration);
        pulseLight.intensity = peakIntensity * Mathf.Sin(k * Mathf.PI) * (0.75f + 0.25f * Mathf.Sin(k * Mathf.PI * 6f));
    }
}
