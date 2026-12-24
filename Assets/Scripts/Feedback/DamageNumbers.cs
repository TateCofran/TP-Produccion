using System.Collections.Generic;
using System.Globalization;
using TMPro;
using UnityEngine;
using UnityEngine.Rendering;

/// <summary>Numbers over the enemies. Hits close in time to the same enemy add up in one.</summary>
[DisallowMultipleComponent]
[DefaultExecutionOrder(100)]
public class DamageNumbers : MonoBehaviour
{
    public static DamageNumbers Instance { get; private set; }

    [Header("Pool")]
    [SerializeField, Min(1)] private int maxActive = 40;

    [Header("Look")]
    [SerializeField, Min(0.1f)] private float textSize = 5f;
    [SerializeField] private Color turretColor = new Color32(0xff, 0xf4, 0xdc, 255);
    [SerializeField] private Color strongColor = new Color32(0xff, 0xc8, 0x33, 255);
    [SerializeField] private Color blockedColor = new Color32(0x7a, 0xd8, 0xff, 255);
    [Tooltip("A single hit is strong when it removes more than this fraction of the max health.")]
    [SerializeField, Range(0f, 1f)] private float strongHit = 0.4f;
    [SerializeField] private Vector3 spawnOffset = new Vector3(0f, 1.8f, 0f);

    [Header("Merge")]
    [Tooltip("Damage to the same enemy within this window adds to the number already shown.")]
    [SerializeField, Min(0f)] private float mergeWindow = 0.25f;
    [SerializeField, Min(0f)] private float blockedInterval = 0.8f;
    [Tooltip("The path hits all the time: the name of the realm where the enemy can be hurt is shown less often.")]
    [SerializeField, Min(0f)] private float outOfRealmInterval = 2.4f;

    private class Merge
    {
        public DamageTextPopup popup;
        public float total, lastTime;
        public bool strong, tile;
    }

    private readonly Dictionary<EnemyHealth, Merge> merges = new();
    private readonly Dictionary<DamageTextPopup, EnemyHealth> owners = new();
    private readonly Dictionary<EnemyHealth, float> blockedAt = new();
    private readonly Stack<DamageTextPopup> free = new();
    private readonly List<DamageTextPopup> active = new();
    private Camera cam;

    public int MergedHits { get; private set; }
    public int ActiveCount => active.Count;

    private void Awake()
    {
        if (Instance != null && Instance != this)
        {
            Destroy(this);
            return;
        }
        Instance = this;
    }

    private void OnEnable()
    {
        EnemyHealth.OnAnyDamageTaken += HandleDamage;
        EnemyHealth.OnAnyBlocked += HandleBlocked;
        EnemyHealth.OnAnyOutOfRealm += HandleOutOfRealm;
    }

    private void OnDisable()
    {
        EnemyHealth.OnAnyDamageTaken -= HandleDamage;
        EnemyHealth.OnAnyBlocked -= HandleBlocked;
        EnemyHealth.OnAnyOutOfRealm -= HandleOutOfRealm;
    }

    private void OnDestroy()
    {
        if (Instance == this) Instance = null;
    }

    private void LateUpdate()
    {
        if (cam == null || !cam.isActiveAndEnabled) cam = Camera.main;
        if (cam == null) return;
        for (int i = active.Count - 1; i >= 0; i--) active[i].Tick(Time.deltaTime, cam);
    }

    private void HandleDamage(EnemyHealth health, float damage, Component source)
    {
        if (health == null || damage <= 0f) return;
        bool tile = source is PathCellEffect;
        float window = mergeWindow;
        if (tile) window += PathEffectManager.Instance != null ? PathEffectManager.Instance.DamageTickInterval : 0.5f;

        float share = damage / Mathf.Max(1f, health.GetMaxHealth());
        bool strong = share > strongHit;
        bool open = merges.TryGetValue(health, out var merge) && Time.time - merge.lastTime <= window;
        // A strong hit deserves its own number, and the damage of the path is not mixed with the one of the turrets
        if (open && merge.tile == tile && (merge.strong || !strong))
        {
            merge.total += damage;
            merge.lastTime = Time.time;
            merge.popup.Add(Format(merge.total));
            MergedHits++;
            return;
        }

        var color = strong ? strongColor : tile ? EffectPaletteSO.Current.dps : turretColor;
        float size = strong ? 1.5f : Mathf.Lerp(0.85f, 1.2f, share / Mathf.Max(0.01f, strongHit));
        var popup = Spawn(health.transform, Over(health), Format(damage), color, size, strong ? 1f : 0f);
        merges[health] = new Merge { popup = popup, total = damage, lastTime = Time.time, strong = strong, tile = tile };
        owners[popup] = health;
    }

    /// <summary>Over the bar, and over the name of the elites.</summary>
    private Vector3 Over(EnemyHealth health)
    {
        if (cam == null) cam = Camera.main;
        if (cam == null || !health.TryGetComponent<Enemy>(out var enemy) || enemy.HealthBar == null) return health.transform.position + spawnOffset;
        var at = enemy.HealthBar.Above(cam);
        return at + cam.transform.up * ((enemy.IsElite ? 0.55f : 0.12f) * HealthBarBillboarder.ZoomScale(cam, at));
    }

    private void HandleBlocked(EnemyHealth health)
    {
        if (blockedAt.TryGetValue(health, out float last) && Time.time - last < blockedInterval) return;
        blockedAt[health] = Time.time;
        Spawn(health.transform, Over(health), "Blocked", blockedColor, 0.8f, 0f);
    }

    private void HandleOutOfRealm(Enemy enemy)
    {
        var health = enemy.Health;
        if (blockedAt.TryGetValue(health, out float last) && Time.time - last < outOfRealmInterval) return;
        blockedAt[health] = Time.time;
        bool mortal = enemy.Data.vulnerableIn == WorldAffinity.Normal;
        Spawn(health.transform, Over(health), mortal ? "Mortal only" : "Shadow only", EffectPaletteSO.Current.Realm(enemy.Data.vulnerableIn), 0.8f, 0f);
    }

    public void ShowCoreHit(Vector3 worldPosition, int lost) =>
        Spawn(null, worldPosition + spawnOffset + Vector3.up, $"-{lost}", EffectPaletteSO.Current.threat, 2.9f, 1f);

    /// <summary>1250 is shown as 1.2k.</summary>
    public static string Format(float value)
    {
        int whole = Mathf.Max(1, Mathf.RoundToInt(value));
        return whole < 1000 ? whole.ToString(CultureInfo.InvariantCulture) : (Mathf.Floor(whole / 100f) / 10f).ToString("0.#", CultureInfo.InvariantCulture) + "k";
    }

    private DamageTextPopup Spawn(Transform target, Vector3 at, string text, Color color, float size, float strength)
    {
        if (active.Count >= maxActive) active[0].Finish();
        var popup = free.Count > 0 ? free.Pop() : Create();
        popup.gameObject.SetActive(true);
        popup.Play(target, at, text, color, size, strength);
        active.Add(popup);
        if (cam == null) cam = Camera.main;
        if (cam != null) popup.Tick(0f, cam);
        return popup;
    }

    private DamageTextPopup Create()
    {
        var go = new GameObject("DamageNumber");
        go.transform.SetParent(transform, false);
        var text = go.AddComponent<TextMeshPro>();
        if (UiKit.TitleFont != null) text.font = UiKit.TitleFont;
        var material = FeedbackSettings.Current.damageTextMaterial;
        if (material != null) text.fontSharedMaterial = material;
        text.fontSize = textSize;
        text.alignment = TextAlignmentOptions.Center;
        text.textWrappingMode = TextWrappingModes.NoWrap;
        text.rectTransform.sizeDelta = new Vector2(4f, 1.5f);
        text.renderer.shadowCastingMode = ShadowCastingMode.Off;
        var popup = go.AddComponent<DamageTextPopup>();
        popup.Finished += HandleFinished;
        return popup;
    }

    private void HandleFinished(DamageTextPopup popup)
    {
        active.Remove(popup);
        free.Push(popup);
        if (!owners.Remove(popup, out var health)) return;
        if (merges.TryGetValue(health, out var merge) && merge.popup == popup) merges.Remove(health);
    }
}
