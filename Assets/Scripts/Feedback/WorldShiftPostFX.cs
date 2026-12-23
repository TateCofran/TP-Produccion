using System.Collections;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.UI;

[DisallowMultipleComponent]
public class WorldShiftPostFX : MonoBehaviour
{
    public static WorldShiftPostFX Instance { get; private set; }

    [Header("Volume")]
    [Tooltip("Optional. A global volume with Chromatic Aberration and Lens Distortion is created at runtime when empty.")]
    [SerializeField] private Volume volume;
    [SerializeField] private float volumePriority = 50f;

    [Header("Pulse")]
    [SerializeField, Min(0.01f)] private float duration = 0.2f;
    [SerializeField, Range(0f, 1f)] private float chromaticIntensity = 1f;
    [SerializeField, Range(-1f, 1f)] private float distortionIntensity = -0.25f;

    [Header("Ripple (MD15)")]
    [Tooltip("Unscaled seconds for the ripple to cover the whole screen.")]
    [SerializeField, Min(0.05f)] private float rippleDuration = 0.45f;
    [SerializeField, Range(0f, 1f)] private float rippleAlpha = 0.45f;
    [Tooltip("Ring thickness relative to the ripple radius.")]
    [SerializeField, Range(0.02f, 0.5f)] private float rippleThickness = 0.12f;
    [Tooltip("Used instead of the ripple when camera shake is off or flashes are reduced in the options.")]
    [SerializeField, Min(0.05f)] private float reducedFadeDuration = 0.2f;
    [SerializeField, Range(0f, 1f)] private float reducedFadeAlpha = 0.25f;
    [SerializeField] private int rippleSortingOrder = 900;

    private Coroutine routine;
    private Coroutine rippleRoutine;
    private VolumeProfile runtimeProfile;
    private Canvas rippleCanvas;
    private RawImage rippleImage;
    private Image fadeImage;
    private Texture2D ringTexture;

    public int RipplesPlayed { get; private set; }
    public bool LastRippleWasReduced { get; private set; }

    public float CurrentWeight => volume != null ? volume.weight : 0f;

    private void Awake()
    {
        if (Instance != null && Instance != this)
        {
            Destroy(this);
            return;
        }
        Instance = this;
        EnsureVolume();
    }

    private void OnDestroy()
    {
        if (Instance == this) Instance = null;
        if (runtimeProfile != null) Destroy(runtimeProfile);
        if (ringTexture != null) Destroy(ringTexture);
    }

    public static void Pulse()
    {
        if (Instance != null) Instance.Play();
    }

    public void Play()
    {
        if (volume == null) return;
        float mult = FeedbackSettings.Current.FlashMultiplier;
        if (mult <= 0f) return;
        if (routine != null) StopCoroutine(routine);
        volume.weight = 0f;
        routine = FeedbackSettings.ReduceFlashesOption ? null : StartCoroutine(PulseRoutine(mult));
        PlayRipple(EffectPaletteSO.Current.Realm(WorldState.Current), mult);
    }

    private void PlayRipple(Color color, float mult)
    {
        EnsureRippleCanvas();
        if (rippleCanvas == null) return;
        bool reduced = CameraShake.OptionMultiplier <= 0f || FeedbackSettings.ReduceFlashesOption;
        LastRippleWasReduced = reduced;
        RipplesPlayed++;
        if (rippleRoutine != null) StopCoroutine(rippleRoutine);
        rippleRoutine = StartCoroutine(reduced ? FadeRoutine(color, mult) : RippleRoutine(color, mult));
    }

    private IEnumerator RippleRoutine(Color color, float mult)
    {
        fadeImage.enabled = false;
        var rt = rippleImage.rectTransform;
        Vector2 origin = CoreScreenPoint();
        float w = Screen.width;
        float h = Screen.height;
        float maxRadius = Mathf.Max(
            Vector2.Distance(origin, Vector2.zero),
            Vector2.Distance(origin, new Vector2(w, 0f)),
            Vector2.Distance(origin, new Vector2(0f, h)),
            Vector2.Distance(origin, new Vector2(w, h)));
        float scale = rippleCanvas.scaleFactor > 0f ? rippleCanvas.scaleFactor : 1f;

        rt.anchoredPosition = origin / scale;
        rippleImage.enabled = true;
        float t = 0f;
        while (t < rippleDuration)
        {
            t += Time.unscaledDeltaTime;
            float k = Mathf.Clamp01(t / rippleDuration);
            float eased = 1f - (1f - k) * (1f - k);
            float diameter = 2f * maxRadius * eased / scale;
            rt.sizeDelta = new Vector2(diameter, diameter);
            var c = color;
            c.a = rippleAlpha * mult * (1f - k * k);
            rippleImage.color = c;
            yield return null;
        }
        rippleImage.enabled = false;
        rippleRoutine = null;
    }

    private IEnumerator FadeRoutine(Color color, float mult)
    {
        rippleImage.enabled = false;
        fadeImage.enabled = true;
        float t = 0f;
        while (t < reducedFadeDuration)
        {
            t += Time.unscaledDeltaTime;
            float k = Mathf.Clamp01(t / reducedFadeDuration);
            var c = color;
            c.a = reducedFadeAlpha * mult * (1f - k);
            fadeImage.color = c;
            yield return null;
        }
        fadeImage.enabled = false;
        rippleRoutine = null;
    }

    private static Vector2 CoreScreenPoint()
    {
        var cam = Camera.main;
        Vector2 center = new Vector2(Screen.width * 0.5f, Screen.height * 0.5f);
        if (cam == null || Core.Active == null) return center;
        Vector3 p = cam.WorldToScreenPoint(Core.Active.transform.position);
        if (p.z <= 0f) return center;
        return new Vector2(p.x, p.y);
    }

    private void EnsureRippleCanvas()
    {
        if (rippleCanvas != null) return;

        var go = new GameObject("WorldShiftRipple", typeof(RectTransform));
        go.transform.SetParent(transform, false);
        rippleCanvas = go.AddComponent<Canvas>();
        rippleCanvas.renderMode = RenderMode.ScreenSpaceOverlay;
        rippleCanvas.sortingOrder = rippleSortingOrder;

        var fadeGo = new GameObject("Fade", typeof(RectTransform));
        fadeGo.transform.SetParent(go.transform, false);
        var frt = (RectTransform)fadeGo.transform;
        frt.anchorMin = Vector2.zero;
        frt.anchorMax = Vector2.one;
        frt.offsetMin = Vector2.zero;
        frt.offsetMax = Vector2.zero;
        fadeImage = fadeGo.AddComponent<Image>();
        fadeImage.raycastTarget = false;
        fadeImage.enabled = false;

        var ringGo = new GameObject("Ring", typeof(RectTransform));
        ringGo.transform.SetParent(go.transform, false);
        var rrt = (RectTransform)ringGo.transform;
        rrt.anchorMin = Vector2.zero;
        rrt.anchorMax = Vector2.zero;
        rrt.pivot = new Vector2(0.5f, 0.5f);
        rippleImage = ringGo.AddComponent<RawImage>();
        rippleImage.raycastTarget = false;
        rippleImage.texture = BuildRingTexture();
        rippleImage.enabled = false;
    }

    private Texture2D BuildRingTexture()
    {
        const int size = 256;
        ringTexture = new Texture2D(size, size, TextureFormat.RGBA32, false) { name = "WorldShiftRing", wrapMode = TextureWrapMode.Clamp, hideFlags = HideFlags.DontSave };
        var pixels = new Color32[size * size];
        float half = size * 0.5f;
        float inner = 1f - rippleThickness;
        for (int y = 0; y < size; y++)
        {
            for (int x = 0; x < size; x++)
            {
                float dx = (x + 0.5f - half) / half;
                float dy = (y + 0.5f - half) / half;
                float r = Mathf.Sqrt(dx * dx + dy * dy);
                float a = 0f;
                if (r <= 1f)
                {
                    float ring = r >= inner ? Mathf.Sin(Mathf.InverseLerp(inner, 1f, r) * Mathf.PI) : 0f;
                    float fill = Mathf.Clamp01(r / inner) * 0.25f;
                    a = Mathf.Max(ring, r < inner ? fill : 0f);
                }
                pixels[y * size + x] = new Color32(255, 255, 255, (byte)(Mathf.Clamp01(a) * 255f));
            }
        }
        ringTexture.SetPixels32(pixels);
        ringTexture.Apply(false, true);
        return ringTexture;
    }

    private IEnumerator PulseRoutine(float mult)
    {
        float t = 0f;
        while (t < duration)
        {
            t += Time.unscaledDeltaTime;
            float k = Mathf.Clamp01(t / duration);
            volume.weight = Mathf.Sin(k * Mathf.PI) * mult;
            yield return null;
        }
        volume.weight = 0f;
        routine = null;
    }

    private void EnsureVolume()
    {
        if (volume == null)
        {
            var go = new GameObject("WorldShiftVolume");
            go.transform.SetParent(transform, false);
            volume = go.AddComponent<Volume>();
            volume.isGlobal = true;
            volume.priority = volumePriority;
        }

        if (volume.sharedProfile == null)
        {
            runtimeProfile = ScriptableObject.CreateInstance<VolumeProfile>();
            runtimeProfile.name = "WorldShiftProfile";
            var ca = runtimeProfile.Add<ChromaticAberration>(true);
            ca.intensity.Override(chromaticIntensity);
            var ld = runtimeProfile.Add<LensDistortion>(true);
            ld.intensity.Override(distortionIntensity);
            volume.sharedProfile = runtimeProfile;
        }

        volume.weight = 0f;
    }
}
