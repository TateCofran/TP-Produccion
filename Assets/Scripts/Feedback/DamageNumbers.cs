using System.Collections.Generic;
using TMPro;
using UnityEngine;

[DisallowMultipleComponent]
public class DamageNumbers : MonoBehaviour
{
    public static DamageNumbers Instance { get; private set; }

    [Header("Pool")]
    [SerializeField, Min(1)] private int maxActive = 40;
    [SerializeField] private TMP_FontAsset font;

    [Header("Look")]
    [SerializeField, Min(0.1f)] private float fontSize = 4f;
    [SerializeField] private Color normalColor = new Color(1f, 0.95f, 0.85f, 1f);
    [SerializeField] private Color bigHitColor = new Color(1f, 0.55f, 0.1f, 1f);
    [SerializeField, Min(1f)] private float bigHitScale = 1.6f;
    [Tooltip("A hit counts as big when it removes more than this fraction of the max health.")]
    [SerializeField, Range(0f, 1f)] private float bigHitThreshold = 0.3f;
    [SerializeField] private Vector3 spawnOffset = new Vector3(0f, 1.8f, 0f);
    [SerializeField, Min(0f)] private float randomSpread = 0.35f;

    [Header("Merge")]
    [Tooltip("Damage to the same enemy within this window adds to the number already shown.")]
    [SerializeField, Min(0f)] private float mergeWindow = 0.25f;
    [SerializeField, Min(1f)] private float mergePunchScale = 1.1f;

    private class Merge
    {
        public DamageTextPopup popup;
        public float total;
        public float lastTime;
        public bool big;
    }

    private readonly Dictionary<EnemyHealth, Merge> merges = new();
    private readonly Dictionary<DamageTextPopup, EnemyHealth> popupOwner = new();
    private readonly Stack<Merge> mergePool = new();

    public int MergedHits { get; private set; }

    private readonly List<DamageTextPopup> all = new();
    private readonly Queue<DamageTextPopup> free = new();
    private readonly List<DamageTextPopup> active = new();
    private Camera cam;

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
    }

    private void OnDisable()
    {
        EnemyHealth.OnAnyDamageTaken -= HandleDamage;
    }

    private void OnDestroy()
    {
        if (Instance == this) Instance = null;
    }

    private void HandleDamage(EnemyHealth health, float damage, Component source)
    {
        if (health == null || damage <= 0f) return;
        float now = Time.time;
        float window = mergeWindow;
        if (source is PathCellEffect)
        {
            var man = PathEffectManager.Instance;
            window += man != null ? man.DamageTickInterval : 0.5f;
        }

        float threshold = health.GetMaxHealth() * bigHitThreshold;
        if (merges.TryGetValue(health, out var merge) && merge.popup != null && merge.popup.gameObject.activeSelf && now - merge.lastTime <= window)
        {
            merge.total += damage;
            merge.lastTime = now;
            merge.popup.SetText(Format(merge.total));
            if (!merge.big && merge.total > threshold)
            {
                merge.big = true;
                merge.popup.SetStyle(bigHitColor, bigHitScale);
            }
            merge.popup.KeepAlive();
            merge.popup.Punch(mergePunchScale);
            MergedHits++;
            return;
        }

        bool big = damage > threshold;
        var popup = Show(health.transform.position, damage, big);
        if (popup == null) return;
        if (merge == null)
        {
            merge = mergePool.Count > 0 ? mergePool.Pop() : new Merge();
            merges[health] = merge;
        }
        merge.popup = popup;
        merge.total = damage;
        merge.lastTime = now;
        merge.big = big;
        popupOwner[popup] = health;
    }

    private static string Format(float value)
    {
        return Mathf.Max(1, Mathf.RoundToInt(value)).ToString();
    }

    public DamageTextPopup Show(Vector3 worldPosition, float damage, bool big)
    {
        int value = Mathf.Max(1, Mathf.RoundToInt(damage));
        if (active.Count >= maxActive)
        {
            var oldest = active[0];
            oldest.Finish();
        }

        var popup = Get();
        if (cam == null) cam = Camera.main;

        Vector2 spread = Random.insideUnitCircle * randomSpread;
        Vector3 pos = worldPosition + spawnOffset + new Vector3(spread.x, 0f, spread.y);
        popup.transform.position = pos;
        if (cam != null) popup.transform.rotation = cam.transform.rotation;

        popup.SetText(value.ToString());
        popup.SetStyle(big ? bigHitColor : normalColor, big ? bigHitScale : 1f);
        popup.gameObject.SetActive(true);
        popup.Play();
        active.Add(popup);
        return popup;
    }

    public void ShowCoreHit(Vector3 worldPosition, int lost)
    {
        var popup = Show(worldPosition + Vector3.up, lost, true);
        if (popup == null) return;
        popup.SetText($"-{lost}");
        popup.SetStyle(EffectPaletteSO.Current.threat, bigHitScale * 1.8f);
    }

    private DamageTextPopup Get()
    {
        while (free.Count > 0)
        {
            var p = free.Dequeue();
            if (p != null) return p;
        }

        var go = new GameObject("DamageNumber");
        go.transform.SetParent(transform, false);
        go.SetActive(false);
        var tmp = go.AddComponent<TextMeshPro>();
        if (font != null) tmp.font = font;
        tmp.fontSize = fontSize;
        tmp.alignment = TextAlignmentOptions.Center;
        tmp.fontStyle = FontStyles.Bold;
        tmp.outlineWidth = 0.2f;
        tmp.rectTransform.sizeDelta = new Vector2(4f, 1.5f);
        var popup = go.AddComponent<DamageTextPopup>();
        popup.ConfigureWorldSpace(1.2f);
        popup.Finished += HandleFinished;
        all.Add(popup);
        return popup;
    }

    private void HandleFinished(DamageTextPopup popup)
    {
        active.Remove(popup);
        free.Enqueue(popup);
        if (popupOwner.TryGetValue(popup, out var owner))
        {
            popupOwner.Remove(popup);
            if (owner != null && merges.TryGetValue(owner, out var merge) && merge.popup == popup)
            {
                merges.Remove(owner);
                merge.popup = null;
                mergePool.Push(merge);
            }
            else if (owner == null)
            {
                PruneDestroyed();
            }
        }
    }

    private readonly List<EnemyHealth> pruneBuffer = new();

    private void PruneDestroyed()
    {
        pruneBuffer.Clear();
        foreach (var kv in merges) if (kv.Key == null) pruneBuffer.Add(kv.Key);
        foreach (var k in pruneBuffer) merges.Remove(k);
    }
}
