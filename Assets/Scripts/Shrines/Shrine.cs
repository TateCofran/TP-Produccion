using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

public enum ShrineKind { Forge, Watchtower, Graveyard, Obelisk, BossLair }

/// <summary>
/// Model of a shrine or of the lair of the boss: asleep, lighting up, working and closing. The clips move
/// nodes called Light_*; the distance of each one to its rest is the strength of the material with its name.
/// </summary>
[DisallowMultipleComponent]
public class Shrine : MonoBehaviour
{
    /// <summary>What a light looks like when it is off.</summary>
    [Serializable]
    public class ColdLight
    {
        public string light;
        public Color color;
        public bool fade;
    }

    private class Glow
    {
        public Transform node;
        public Material material;
        public Color on, off, emission;
        public bool fade;
        public float shown = -1f;
    }

    [SerializeField] private ShrineKind kind;
    [SerializeField] private Animator animator;
    [Tooltip("Name of the model: its materials are Mat_<model><light>.")]
    [SerializeField] private string modelId;
    [SerializeField] private Color defaultCold = new Color32(0x2b, 0x28, 0x30, 255);
    [SerializeField] private ColdLight[] coldLights = new ColdLight[0];

    private static readonly int OnId = Animator.StringToHash("On");
    private static readonly int BaseId = Shader.PropertyToID("baseColorFactor");
    private static readonly int EmissionId = Shader.PropertyToID("emissiveFactor");

    /// <summary>From Collapse until the last block lies still.</summary>
    public const float CollapseSeconds = Settle + 3.2f;
    private const float Settle = 0.25f;

    private readonly List<Glow> glows = new();
    private GameObject ruins; // the blocks of the clip Destroy: hidden until then

    public ShrineKind Kind => kind;
    public bool IsActive { get; private set; }

    private void Awake()
    {
        var nodes = new Dictionary<string, Transform>();
        foreach (var t in GetComponentsInChildren<Transform>(true))
        {
            if (t.name.StartsWith("Light_")) nodes[t.name.Substring(6)] = t;
            else if (t.name == "Ruins") ruins = t.gameObject;
        }

        if (ruins != null) ruins.SetActive(false);

        var found = new Dictionary<Material, Glow>();
        foreach (var r in GetComponentsInChildren<Renderer>(true))
        {
            var shared = r.sharedMaterial;
            if (shared == null || !shared.HasProperty(EmissionId)) continue;
            if (!found.TryGetValue(shared, out var glow))
            {
                glow = Build(shared, nodes);
                found[shared] = glow;
                if (glow != null) glows.Add(glow);
            }
            if (glow != null) r.sharedMaterial = glow.material;
        }
    }

    private Glow Build(Material shared, Dictionary<string, Transform> nodes)
    {
        foreach (var (light, node) in nodes)
        {
            if (shared.name != $"Mat_{modelId}{light}") continue; // "Mat_ShrineForge" + "Runes0"
            var cold = Array.Find(coldLights, c => c.light == light);
            return new Glow
            {
                node = node,
                material = new Material(shared),
                on = shared.GetColor(BaseId),
                off = cold != null ? cold.color : defaultCold,
                emission = shared.GetColor(EmissionId),
                fade = cold != null && cold.fade
            };
        }
        return null;
    }

    private void OnDestroy()
    {
        foreach (var g in glows) if (g.material != null) Destroy(g.material);
    }

    public void SetActive(bool on)
    {
        IsActive = on;
        animator.SetBool(OnId, on);
    }

    /// <summary>Everyone leaves and it comes down. The clip starts where Idle does, so it goes there first.</summary>
    public IEnumerator Collapse()
    {
        animator.CrossFadeInFixedTime("Idle", Settle, 0, 0f);
        yield return new WaitForSeconds(Settle);
        if (ruins != null) ruins.SetActive(true);
        animator.Play("Destroy", 0, 0f);
        yield return new WaitForSeconds(CollapseSeconds - Settle);
    }

    /// <summary>The rubble goes into the ground.</summary>
    public IEnumerator Sink(float seconds)
    {
        const float depth = 2.6f;
        var model = animator.transform;
        var home = model.localPosition;
        for (float t = 0f; t < 1f;)
        {
            t = Mathf.Min(1f, t + Time.deltaTime / seconds);
            model.localPosition = home + Vector3.down * (depth * t * t);
            yield return null;
        }
    }

    // After the animator
    private void LateUpdate()
    {
        foreach (var g in glows)
        {
            float power = Mathf.Abs(g.node.localPosition.x);
            if (Mathf.Abs(power - g.shown) < 0.004f) continue;
            g.shown = power;
            float t = Mathf.Min(1f, power);
            var color = Color.Lerp(g.off, g.on, t);
            if (g.fade) color.a = g.on.a * t;
            g.material.SetColor(BaseId, color);
            g.material.SetColor(EmissionId, g.emission * power);
        }
    }
}
