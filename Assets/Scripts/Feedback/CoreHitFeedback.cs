using UnityEngine;
using UnityEngine.UI;

[DisallowMultipleComponent]
public class CoreHitFeedback : MonoBehaviour
{
    public static CoreHitFeedback Instance { get; private set; }

    [Header("Refs")]
    [Tooltip("HUD canvas. The flash is built inside it when not assigned.")]
    [SerializeField] private Canvas hudCanvas;
    [SerializeField] private RawImage flash;

    [Header("Hit")]
    [Tooltip("Red blocks come in from the edges and leave.")]
    [SerializeField, Min(0.05f)] private float hitDuration = 0.9f;
    [SerializeField, Range(0f, 1f)] private float hitTrauma = 0.35f;
    [Tooltip("How much the core sinks before it bounces back.")]
    [SerializeField, Range(0f, 0.6f)] private float squash = 0.3f;

    [Header("Low Health")]
    [SerializeField, Min(0)] private int lowHealthThreshold = 3;

    private const int Height = 90;
    private const int Reach = 13;

    private Texture2D texture;
    private Color32[] pixels;
    private float pain;
    private int drawn = -1;
    private bool lowHealth;
    private int lastHealth = int.MaxValue;
    private Coroutine sink;
    private Transform sinking;
    private Vector3 sinkRest;

    public float CurrentAlpha => flash != null && flash.enabled ? pain : 0f;
    public bool LowHealth => lowHealth;

    private void Awake()
    {
        if (Instance != null && Instance != this)
        {
            Destroy(this);
            return;
        }
        Instance = this;
        BuildOverlay();
    }

    private void OnDestroy()
    {
        if (Instance == this) Instance = null;
        if (texture != null) Destroy(texture);
    }

    public static void NotifyHit(int currentHealth, int maxHealth)
    {
        if (Instance != null) Instance.OnHit(currentHealth, maxHealth);
    }

    public static void NotifyHealth(int currentHealth, int maxHealth)
    {
        if (Instance == null) return;
        Instance.lowHealth = currentHealth > 0 && currentHealth <= Instance.lowHealthThreshold;
        Instance.lastHealth = currentHealth;
    }

    private void OnHit(int currentHealth, int maxHealth)
    {
        int lost = Mathf.Max(1, Mathf.Min(lastHealth, maxHealth) - currentHealth);
        bool wasLow = lowHealth;
        lowHealth = currentHealth > 0 && currentHealth <= lowHealthThreshold;
        lastHealth = currentHealth;

        float mult = FeedbackSettings.Current.FlashMultiplier;
        pain = Mathf.Max(pain, Mathf.Min(1f, 0.65f + lost * 0.12f) * (mult <= 0f ? 0.35f : mult));
        CameraShake.AddTrauma(hitTrauma);
        if (lowHealth && !wasLow) GameHud.Note("The core is about to break");

        var core = Core.Active;
        if (core == null) return;
        // Only the model sinks: the core itself stays on the path
        var body = core.TryGetComponent<CoreVisual>(out var visual) ? visual.Body : core.transform;
        if (DamageNumbers.Instance != null) DamageNumbers.Instance.ShowCoreHit(body.position + Vector3.up, lost);
        if (sink != null)
        {
            StopCoroutine(sink);
            sinking.localScale = sinkRest;
        }
        sinking = body;
        sinkRest = sinking.localScale;
        sink = StartCoroutine(Sink());
    }

    private System.Collections.IEnumerator Sink()
    {
        const float duration = 0.5f;
        for (float t = 0f; t < duration; t += Time.unscaledDeltaTime)
        {
            if (sinking == null) yield break;
            float k = 1f - t / duration;
            sinking.localScale = Vector3.Scale(sinkRest, new Vector3(1f + k * squash * 0.4f, 1f - k * squash, 1f + k * squash * 0.4f));
            yield return null;
        }
        if (sinking != null) sinking.localScale = sinkRest;
        sink = null;
    }

    private void Update()
    {
        if (flash == null || (pain <= 0f && drawn == 0)) return;
        pain = Mathf.Max(0f, pain - Time.unscaledDeltaTime / hitDuration);
        int step = Mathf.RoundToInt(pain * 12f);
        if (step == drawn) return;
        drawn = step;
        flash.enabled = step > 0;
        if (step > 0) Draw(step / 12f);
    }

    /// <summary>Same blocks as Enemy Studio: only the border is drawn, and it disappears in less than a second.</summary>
    private void Draw(float k)
    {
        int width = Mathf.Clamp(Mathf.CeilToInt((float)Screen.width / Mathf.Max(1, Screen.height) * Height), 40, 400);
        if (texture == null || texture.width != width)
        {
            if (texture != null) Destroy(texture);
            texture = new Texture2D(width, Height, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point, wrapMode = TextureWrapMode.Clamp, hideFlags = HideFlags.DontSave };
            pixels = new Color32[width * Height];
            flash.texture = texture;
        }
        System.Array.Clear(pixels, 0, pixels.Length);
        Color threat = EffectPaletteSO.Current.threat;
        float reach = 2f + k * (Reach - 2);
        for (int y = 0; y < Height; y++)
            for (int x = 0; x < width; x++)
            {
                int d = Mathf.Min(Mathf.Min(x, y), Mathf.Min(width - 1 - x, Height - 1 - y));
                if (d >= Reach)
                {
                    x = width - Reach - 1; // skips the middle
                    continue;
                }
                if (d >= reach || VoxelArt.Hash(x, y, 51) < d / reach) continue;
                Color color = VoxelArt.Shade(threat, (VoxelArt.Hash(x, y, 52) - 0.5f) * 0.6f);
                color.a = Mathf.Min(1f, k * 1.2f) * (1f - d / reach * 0.7f);
                pixels[y * width + x] = color;
            }
        texture.SetPixels32(pixels);
        texture.Apply(false);
    }

    private void BuildOverlay()
    {
        if (flash != null) return;
        if (hudCanvas == null)
        {
            var ui = FindFirstObjectByType<UIController>();
            if (ui != null) hudCanvas = ui.HudCanvas != null ? ui.HudCanvas : ui.GetComponentInParent<Canvas>();
            if (hudCanvas == null) hudCanvas = FindFirstObjectByType<Canvas>();
        }
        if (hudCanvas == null) return;

        var rt = UiKit.Fill(hudCanvas.rootCanvas.transform, "CoreHitFlash");
        rt.SetAsFirstSibling();
        flash = rt.gameObject.AddComponent<RawImage>();
        flash.raycastTarget = false;
        flash.enabled = false;
    }
}
