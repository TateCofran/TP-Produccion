using UnityEngine;

[DisallowMultipleComponent]
public class EnemyStatusVisuals : MonoBehaviour
{
    private static readonly int BaseColorId = Shader.PropertyToID("_BaseColor");
    private static Material particleMaterial;

    [Header("Slow")]
    [SerializeField, Range(0f, 1f)] private float maxSlowTint = 0.9f;

    [Header("Stun")]
    [SerializeField] private float stunHeight = 2.1f;

    [Header("Exposed")]
    [SerializeField, Range(0f, 1f)] private float exposedAlpha = 0.9f;
    [SerializeField, Min(0.1f)] private float exposedRadius = 0.9f;
    [SerializeField] private float exposedHeight = 0.6f;

    private EnemyEffects effects;
    private BountyMarker bounty;
    private HitFlash hitFlash;
    private Renderer[] renderers;
    private Color[] baseColors;
    private MaterialPropertyBlock block;
    private Animator animator;
    private ParticleSystem stunFx;
    private LineRenderer exposedRing;
    private float appliedTint = -1f;
    private bool appliedBounty;
    private bool stunShown;
    private bool exposedShown;

    public float AppliedTint => appliedTint;
    public bool StunShown => stunShown;
    public bool ExposedShown => exposedShown;
    public float AnimatorSpeed => animator != null ? animator.speed : -1f;

    private Color slowColor;
    private Color stunColor;
    private Color normalWorldColor;
    private Color otherWorldColor;
    private EnemyVisualAnimator visualAnimator;
    private Enemy enemy;

    private void Awake()
    {
        var palette = EffectPaletteSO.Current;
        slowColor = palette.slow;
        stunColor = palette.stun;
        normalWorldColor = palette.mortal;
        normalWorldColor.a = exposedAlpha;
        otherWorldColor = palette.shadow;
        otherWorldColor.a = exposedAlpha;
        effects = GetComponent<EnemyEffects>();
        enemy = GetComponent<Enemy>();
        bounty = GetComponent<BountyMarker>();
        hitFlash = GetComponent<HitFlash>();
        visualAnimator = GetComponent<EnemyVisualAnimator>();
        animator = GetComponentInChildren<Animator>(true);
        block = new MaterialPropertyBlock();
        CacheRenderers();
    }

    private void CacheRenderers()
    {
        var all = GetComponentsInChildren<Renderer>(true);
        int count = 0;
        foreach (var r in all) if (IsBodyRenderer(r)) count++;
        renderers = new Renderer[count];
        baseColors = new Color[count];
        int i = 0;
        foreach (var r in all)
        {
            if (!IsBodyRenderer(r)) continue;
            renderers[i] = r;
            var m = r.sharedMaterial;
            baseColors[i] = m != null && m.HasProperty(BaseColorId) ? m.GetColor(BaseColorId) : Color.white;
            i++;
        }
    }

    private static bool IsBodyRenderer(Renderer r)
    {
        if (r == null || r is ParticleSystemRenderer || r is LineRenderer || r is TrailRenderer || r is SpriteRenderer) return false;
        if (r.GetComponentInParent<Canvas>() != null || r.GetComponent<TMPro.TMP_Text>() != null) return false;
        string n = r.name;
        if (n.IndexOf("Aura", System.StringComparison.OrdinalIgnoreCase) >= 0 || n.IndexOf("Shield", System.StringComparison.OrdinalIgnoreCase) >= 0) return false;
        return true;
    }

    private void OnDisable()
    {
        ResetVisuals();
    }

    public void ResetVisuals()
    {
        if (appliedTint > 0f) ApplyTint(0f);
        appliedTint = -1f;
        if (stunFx != null) stunFx.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
        stunShown = false;
        if (exposedRing != null) exposedRing.enabled = false;
        exposedShown = false;
        if (animator != null) animator.speed = 1f;
    }

    private void LateUpdate()
    {
        if (effects == null) return;

        if (bounty == null && (Time.frameCount & 31) == 0) bounty = GetComponent<BountyMarker>();
        float slowAmount = effects.SlowAmount;
        float tint = Mathf.Round(Mathf.Sqrt(Mathf.Clamp01(slowAmount)) * maxSlowTint * 20f) / 20f;
        bool bountyActive = bounty != null && bounty.IsActive;
        if (!Mathf.Approximately(tint, appliedTint) || bountyActive != appliedBounty)
            ApplyTint(tint);

        if (animator != null)
        {
            bool exiting = visualAnimator != null && visualAnimator.IsPlayingExitAnimation;
            // A cast keeps its own rhythm: its effects do not slow down
            bool casting = enemy != null && enemy.IsCasting && !effects.IsStunned;
            animator.speed = exiting ? visualAnimator.ExitSpeed : casting ? enemy.CastSpeed : effects.CurrentSpeedMultiplier;
        }

        bool stunned = effects.IsStunned;
        if (stunned != stunShown)
        {
            stunShown = stunned;
            if (stunned)
            {
                EnsureStunFx();
                stunFx.Play();
            }
            else if (stunFx != null)
            {
                stunFx.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            }
        }

        bool exposed = effects.IsExposed;
        if (exposed)
        {
            EnsureExposedRing();
            Color c = WorldState.IsOther ? normalWorldColor : otherWorldColor;
            c.a *= 0.55f + 0.45f * Mathf.Sin(Time.time * 8f);
            exposedRing.startColor = c;
            exposedRing.endColor = c;
            if (!exposedShown) exposedRing.enabled = true;
        }
        else if (exposedShown && exposedRing != null)
        {
            exposedRing.enabled = false;
        }
        exposedShown = exposed;
    }

    private void ApplyTint(float tint)
    {
        if (bounty == null) bounty = GetComponent<BountyMarker>();
        bool bountyActive = bounty != null && bounty.IsActive;
        appliedTint = tint;
        appliedBounty = bountyActive;
        bool plain = tint <= 0f && !bountyActive && (hitFlash == null || !hitFlash.Flashing);
        for (int i = 0; i < renderers.Length; i++)
        {
            var r = renderers[i];
            if (r == null) continue;
            if (plain)
            {
                r.SetPropertyBlock(null);
                continue;
            }
            r.GetPropertyBlock(block);
            Color baseColor = bountyActive ? bounty.GoldColor : baseColors[i];
            block.SetColor(BaseColorId, Color.Lerp(baseColor, slowColor, tint));
            r.SetPropertyBlock(block);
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

    private void EnsureStunFx()
    {
        if (stunFx != null) return;
        var go = new GameObject("StunFx");
        go.transform.SetParent(transform, false);
        go.transform.localPosition = new Vector3(0f, stunHeight, 0f);
        stunFx = go.AddComponent<ParticleSystem>();
        stunFx.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
        var main = stunFx.main;
        main.loop = true;
        main.startLifetime = 0.6f;
        main.startSpeed = 0f;
        main.startSize = new ParticleSystem.MinMaxCurve(0.14f, 0.2f);
        main.startColor = stunColor;
        main.simulationSpace = ParticleSystemSimulationSpace.Local;
        main.maxParticles = 12;
        var emission = stunFx.emission;
        emission.rateOverTime = 14f;
        var shape = stunFx.shape;
        shape.shapeType = ParticleSystemShapeType.Circle;
        shape.radius = 0.35f;
        shape.radiusThickness = 0f;
        shape.rotation = new Vector3(90f, 0f, 0f);
        var velocity = stunFx.velocityOverLifetime;
        velocity.enabled = true;
        velocity.space = ParticleSystemSimulationSpace.Local;
        velocity.orbitalY = new ParticleSystem.MinMaxCurve(6f);
        velocity.x = new ParticleSystem.MinMaxCurve(0f);
        velocity.y = new ParticleSystem.MinMaxCurve(0f);
        velocity.z = new ParticleSystem.MinMaxCurve(0f);
        go.GetComponent<ParticleSystemRenderer>().sharedMaterial = ParticleMaterial;
    }

    private void EnsureExposedRing()
    {
        if (exposedRing != null) return;
        var go = new GameObject("ExposedRing");
        go.transform.SetParent(transform, false);
        go.transform.localPosition = new Vector3(0f, exposedHeight, 0f);
        exposedRing = go.AddComponent<LineRenderer>();
        exposedRing.useWorldSpace = false;
        exposedRing.loop = true;
        exposedRing.positionCount = 28;
        exposedRing.widthMultiplier = 0.14f;
        exposedRing.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        exposedRing.sharedMaterial = ParticleMaterial;
        for (int i = 0; i < 28; i++)
        {
            float a = i / 28f * Mathf.PI * 2f;
            exposedRing.SetPosition(i, new Vector3(Mathf.Cos(a) * exposedRadius, 0f, Mathf.Sin(a) * exposedRadius));
        }
        exposedRing.enabled = false;
    }
}
