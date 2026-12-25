using UnityEngine;
using UnityEngine.Serialization;

/// <summary>State and animation of the bar over an enemy. HealthBarBillboarder draws it.</summary>
public class EnemyHealthBar : MonoBehaviour, IHealthDisplay
{
    private const float TrailDelay = 0.28f;
    private const float DeathTime = 0.32f;

    private static readonly Color Healthy = new Color32(0x62, 0xd8, 0x4e, 255);
    private static readonly Color Hurt = new Color32(0xff, 0xb8, 0x2e, 255);
    private static readonly Color Critical = new Color32(0xff, 0x3d, 0x45, 255);
    private static readonly Color PlainFrame = new Color32(0x4a, 0x46, 0x5e, 255);
    private static readonly Color BoneFrame = new Color32(0xd9, 0xcf, 0xb4, 255);
    private static readonly Color ShieldFrame = new Color32(0x4a, 0xc8, 0xff, 255);

    [Header("Height")]
    [SerializeField] private float healthBarHeight = 1.5f;
    [FormerlySerializedAs("usarAlturaDesdeCollider")]
    [SerializeField] private bool useColliderHeight = true;
    [FormerlySerializedAs("extraAltura")]
    [SerializeField] private float extraHeight = 0.5f;

    [Header("Visibility")]
    [Tooltip("Seconds after the last hit before a full health bar hides again.")]
    [SerializeField, Min(0f)] private float hideDelayWhenFull = 3f;

    private Enemy enemy;
    private EnemyHealth health;
    private float offset;
    private bool suppressed, hidden;
    private float target = 1f, fill = 1f, trail = 1f, shield;
    private float trailWait, flash, shake, pop, dying, hideAt;
    private float width = 16f, height = 4f;
    private bool studs;
    private Color frame;

    public int BillboardIndex { get; set; } = -1;
    public bool IsShown => BillboardIndex >= 0;
    public float Fill => target;
    public float Trail => trail;

    /// <summary>Point over the bar, for the texts that go with it.</summary>
    public Vector3 Above(Camera cam)
    {
        var at = transform.position + Vector3.up * offset;
        return at + cam.transform.up * (0.3f * HealthBarBillboarder.ZoomScale(cam, at));
    }

    /// <summary>What the shader needs to draw one bar.</summary>
    public struct Look
    {
        public Vector3 position;
        public Vector2 scale;
        public float shift; // sideways, in bar pixels
        public Vector4 value, shape, color, frame;
    }

    public void Initialize(Transform parent, float maxHealth)
    {
        enemy = GetComponent<Enemy>();
        health = GetComponent<EnemyHealth>();
        offset = (useColliderHeight && parent.TryGetComponent<Collider>(out var body) ? body.bounds.extents.y : healthBarHeight) + extraHeight;
        suppressed = enemy != null && enemy.IsBoss; // bosses have theirs in the HUD
        hidden = false;
        Remove();
        target = fill = trail = 1f;
    }

    /// <summary>Bigger enemies have wider bars.</summary>
    private void Dress()
    {
        int kind = enemy != null && !EnemyTypes.IsFinal(enemy.Type) ? (int)enemy.Type % 5 : 0; // Minion, Sprint, Big, MiniBoss and Boss repeat in each zone
        (width, height) = kind switch { 1 => (13f, 3f), 2 => (22f, 4f), 3 => (31f, 5f), _ => (16f, 3f) };
        bool elite = enemy != null && enemy.IsElite;
        studs = kind == 3 || elite;
        frame = elite ? EliteController.ColorFor(enemy.Elite.Affix) : kind == 3 ? BoneFrame : PlainFrame;
    }

    public void UpdateHealthBar(float currentHealth, float maxHealth)
    {
        float value = Mathf.Clamp01(currentHealth / Mathf.Max(0.01f, maxHealth));
        float change = value - target;
        target = value;
        shield = health != null ? Mathf.Clamp01(health.ShieldExtra / Mathf.Max(0.01f, maxHealth)) : 0f;

        if (change < -0.0001f)
        {
            if (!IsShown) trail = fill;
            trailWait = TrailDelay;
            // A hit that takes more of the bar is felt more
            float strength = Mathf.Clamp01(-change * 3f);
            flash = Mathf.Max(flash, 0.45f + 0.55f * strength);
            shake = Mathf.Max(shake, 0.3f + 0.7f * strength);
        }
        if (value < 0.999f) Show(-1f);
        else if (IsShown && hideAt < 0f) hideAt = Time.time + hideDelayWhenFull;
    }

    /// <summary>The body went somewhere else for a moment.</summary>
    public void SetHidden(bool value) => hidden = value;

    /// <summary>A hit that did nothing because of a shield.</summary>
    public void ShowBlocked()
    {
        shake = Mathf.Max(shake, 0.35f);
        if (!IsShown || hideAt >= 0f) Show(Time.time + hideDelayWhenFull);
    }

    /// <summary>The bar empties and closes while the enemy plays its death.</summary>
    public void DestroyBar()
    {
        if (!IsShown || dying > 0f) return;
        target = 0f;
        trailWait = 0f;
        dying = 0.0001f;
        flash = 1f;
    }

    private void Show(float until)
    {
        if (suppressed || !isActiveAndEnabled) return;
        hideAt = until;
        if (IsShown) return;
        Dress();
        pop = 0f;
        dying = 0f;
        HealthBarBillboarder.Instance?.Register(this);
    }

    private void Remove()
    {
        dying = 0f;
        flash = shake = 0f;
        hideAt = -1f;
        var drawer = HealthBarBillboarder.Existing;
        if (drawer != null) drawer.Unregister(this);
        BillboardIndex = -1;
    }

    private void OnDisable() => Remove();

    /// <summary>Moves the animation forward. False when the bar has to disappear.</summary>
    public bool Tick(float dt, float now, out Look look)
    {
        look = default;
        if (hideAt >= 0f && now >= hideAt) return Close();

        // The health drops at once and what was lost stays for a moment before draining
        fill = target < fill ? Mathf.MoveTowards(fill, target, dt * 9f) : Mathf.Lerp(fill, target, 1f - Mathf.Exp(-8f * dt));
        if (trailWait > 0f) trailWait -= dt;
        else trail = Mathf.MoveTowards(trail, fill, dt * (0.35f + 3.5f * Mathf.Max(0f, trail - fill)) * (dying > 0f ? 5f : 1f));
        trail = Mathf.Max(trail, fill);
        flash = Mathf.MoveTowards(flash, 0f, dt * 7f);
        shake = Mathf.MoveTowards(shake, 0f, dt * 3.6f);
        pop = Mathf.MoveTowards(pop, 1f, dt * 6f);

        float alpha = 1f;
        var scale = Vector2.one * (Overshoot(pop) + 0.16f * flash);
        if (dying > 0f)
        {
            dying += dt / DeathTime;
            if (dying >= 1f) return Close();
            float end = Mathf.InverseLerp(0.45f, 1f, dying);
            scale = new Vector2(scale.x + 0.25f * end, scale.y * (1f - end * end)); // it closes like an old screen
        }

        bool blocked = health != null && health.IsInvulnerable();
        bool safe = blocked || enemy != null && !enemy.IsInRealm();
        if (safe && !blocked) alpha = 0.6f; // it belongs to the other realm
        var color = target > 0.5f ? Healthy : target > 0.25f ? Hurt : Critical;
        if (target <= 0.25f && dying <= 0f) color = Color.Lerp(color, Color.white, 0.18f + 0.18f * Mathf.Sin(now * 11f));

        look.position = transform.position + Vector3.up * offset;
        look.scale = scale;
        look.shift = Mathf.Round(Mathf.Sin(now * 75f) * shake * shake * 2.6f);
        look.value = new Vector4(fill, trail, shield, flash * Mathf.Lerp(0.5f, 1f, FeedbackSettings.Current.FlashMultiplier));
        look.shape = new Vector4(width, height, 4f, hidden ? 0f : alpha);
        look.color = color.linear;
        look.color.w = safe ? 1f : 0f;
        look.frame = (blocked ? ShieldFrame : frame).linear;
        look.frame.w = studs ? 1f : 0f;
        return true;
    }

    private bool Close()
    {
        flash = shake = dying = 0f;
        hideAt = -1f;
        return false;
    }

    private static float Overshoot(float k) => 1f + 2.7f * Mathf.Pow(k - 1f, 3f) + 1.7f * Mathf.Pow(k - 1f, 2f);
}
