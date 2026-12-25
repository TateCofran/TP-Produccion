using TMPro;
using UnityEngine;
using UnityEngine.UI;

[DisallowMultipleComponent]
public class OptionTooltip : MonoBehaviour
{
    public static OptionTooltip Instance { get; private set; }

    [Header("Refs")]
    [SerializeField] private RectTransform panel;
    [SerializeField] private TMP_Text label;

    [Header("Layout")]
    [SerializeField] private Vector2 offset = new Vector2(0f, 12f);
    [SerializeField] private Vector2 padding = new Vector2(12f, 8f);
    [SerializeField, Min(50f)] private float maxWidth = 260f;
    [SerializeField] private Color background = new Color(0.043f, 0.043f, 0.078f, 0.96f);
    [SerializeField, Min(8f)] private float fontSize = 18f;

    private const float HeadWidth = 315f;

    private Canvas canvas;
    private TMP_Text headLabel;
    private RectTransform rows;

    private void Awake()
    {
        if (Instance != null && Instance != this)
        {
            Destroy(this);
            return;
        }
        Instance = this;
        EnsureBuilt();
        Hide();
    }

    private void OnDestroy()
    {
        if (Instance == this) Instance = null;
    }

    public static void Show(string text, RectTransform anchor, string head = null)
    {
        if (string.IsNullOrEmpty(text) || anchor == null) return;
        var tooltip = GetOrCreate(anchor);
        if (tooltip != null) tooltip.ShowInternal(text, anchor, head);
    }

    /// <summary>Same box with icons in place of text. build fills a column.</summary>
    public static void Show(System.Action<RectTransform> build, RectTransform anchor, string head)
    {
        if (build == null || anchor == null) return;
        var tooltip = GetOrCreate(anchor);
        if (tooltip != null) tooltip.ShowRows(build, anchor, head);
    }

    public static void HideTooltip()
    {
        if (Instance != null) Instance.Hide();
    }

    private static OptionTooltip GetOrCreate(RectTransform anchor)
    {
        if (Instance != null) return Instance;

        var rootCanvas = anchor.GetComponentInParent<Canvas>();
        if (rootCanvas == null) return null;
        rootCanvas = rootCanvas.rootCanvas;

        var go = new GameObject("OptionTooltip", typeof(RectTransform));
        go.transform.SetParent(rootCanvas.transform, false);
        return go.AddComponent<OptionTooltip>();
    }

    private void EnsureBuilt()
    {
        canvas = GetComponentInParent<Canvas>();
        if (canvas != null) canvas = canvas.rootCanvas;

        if (panel == null)
        {
            var panelGo = new GameObject("Panel", typeof(RectTransform), typeof(Image));
            panelGo.transform.SetParent(transform, false);
            panel = (RectTransform)panelGo.transform;
            panel.pivot = new Vector2(0.5f, 0f);
            var img = panelGo.GetComponent<Image>();
            UiKit.Round(img).color = background;
            img.raycastTarget = false;
        }

        if (label == null)
        {
            var textGo = new GameObject("Text", typeof(RectTransform));
            textGo.transform.SetParent(panel, false);
            label = textGo.AddComponent<TextMeshProUGUI>();
            if (UiKit.Font != null) label.font = UiKit.Font;
            label.color = UiKit.Ink;
            label.fontSize = fontSize;
            label.alignment = TextAlignmentOptions.Center;
            label.raycastTarget = false;
            var rt = (RectTransform)textGo.transform;
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.offsetMin = padding;
            rt.offsetMax = -padding;
        }

        var group = panel.GetComponent<CanvasGroup>();
        if (group == null) group = panel.gameObject.AddComponent<CanvasGroup>();
        group.blocksRaycasts = false;
        group.interactable = false;

        transform.SetAsLastSibling();
    }

    private void ShowInternal(string text, RectTransform anchor, string head)
    {
        EnsureBuilt();
        // Texts that were never active measure almost zero
        panel.gameObject.SetActive(true);
        ClearRows();
        label.gameObject.SetActive(true);
        label.text = text;

        bool hasHead = !string.IsNullOrEmpty(head);
        float limit = hasHead ? HeadWidth : maxWidth, headHeight = 0f;
        float width = Mathf.Min(limit, label.GetPreferredValues(Loc.Get(text), limit, 0f).x);
        SetHead(head);
        if (hasHead)
        {
            width = Mathf.Max(width, Mathf.Min(limit, headLabel.GetPreferredValues(Loc.Get(head), limit, 0f).x));
            headHeight = headLabel.GetPreferredValues(Loc.Get(head), width, 0f).y + padding.y;
        }
        label.rectTransform.offsetMax = -padding - new Vector2(0f, headHeight);
        width += padding.x * 2f;
        float height = headHeight + label.GetPreferredValues(Loc.Get(text), width - padding.x * 2f, 0f).y + padding.y * 2f;
        Place(width, height, anchor);
    }

    private void ShowRows(System.Action<RectTransform> build, RectTransform anchor, string head)
    {
        EnsureBuilt();
        panel.gameObject.SetActive(true);
        ClearRows();
        label.gameObject.SetActive(false);
        SetHead(head);

        float headHeight = string.IsNullOrEmpty(head) ? 0f : headLabel.GetPreferredValues(Loc.Get(head), HeadWidth, 0f).y + padding.y;
        rows = UiKit.Rect(panel, "Rows", new Vector2(0f, 1f), Vector2.one, Vector2.zero, Vector2.zero);
        rows.pivot = new Vector2(0.5f, 1f);
        rows.sizeDelta = new Vector2(-padding.x * 2f, 0f);
        rows.anchoredPosition = new Vector2(0f, -padding.y - headHeight);
        UiKit.Column(rows, 6f, 0, 0, true);
        panel.sizeDelta = new Vector2(HeadWidth + padding.x * 2f, 100f);
        build(rows);
        LayoutRebuilder.ForceRebuildLayoutImmediate(rows);
        Place(HeadWidth + padding.x * 2f, headHeight + rows.rect.height + padding.y * 2f, anchor);
    }

    private void ClearRows()
    {
        if (rows == null) return;
        rows.gameObject.SetActive(false);
        Destroy(rows.gameObject);
        rows = null;
    }

    private void SetHead(string head)
    {
        bool hasHead = !string.IsNullOrEmpty(head);
        if (hasHead && headLabel == null)
        {
            headLabel = UiKit.Title(panel, "Head", string.Empty, 32f, TextAlignmentOptions.Top, UiKit.Ink);
            headLabel.lineSpacing = -20f;
            headLabel.rectTransform.offsetMin = padding;
            headLabel.rectTransform.offsetMax = -padding;
        }
        if (headLabel == null) return;
        headLabel.gameObject.SetActive(hasHead);
        if (hasHead) headLabel.text = head;
    }

    private void Place(float width, float height, RectTransform anchor)
    {
        panel.sizeDelta = new Vector2(width, height);

        var corners = new Vector3[4];
        anchor.GetWorldCorners(corners);
        Vector3 topCenter = (corners[1] + corners[2]) * 0.5f;
        panel.position = topCenter;
        panel.anchoredPosition += offset;
        KeepOnScreen(corners);

        transform.SetAsLastSibling();
    }

    private void KeepOnScreen(Vector3[] anchorCorners)
    {
        if (canvas == null) return;
        var area = (RectTransform)canvas.transform;
        Vector2 size = panel.sizeDelta, half = area.rect.size * 0.5f;
        Vector2 p = area.InverseTransformPoint(panel.position);
        // No room above: below the element
        if (p.y + size.y > half.y) p.y = area.InverseTransformPoint(anchorCorners[0]).y - offset.y - size.y;
        p.x = Mathf.Clamp(p.x, -half.x + size.x * 0.5f + 8f, half.x - size.x * 0.5f - 8f);
        p.y = Mathf.Clamp(p.y, -half.y + 8f, half.y - size.y - 8f);
        panel.position = area.TransformPoint(p);
    }

    public void Hide()
    {
        if (panel != null) panel.gameObject.SetActive(false);
    }
}
