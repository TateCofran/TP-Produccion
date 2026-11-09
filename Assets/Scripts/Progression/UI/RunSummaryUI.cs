using TMPro;
using UnityEngine;
using UnityEngine.UI;

[DisallowMultipleComponent]
public class RunSummaryUI : MonoBehaviour
{
    [Header("Layout")]
    [SerializeField] private Vector2 anchorMin = new Vector2(0.81f, 0.57f);
    [SerializeField] private Vector2 anchorMax = new Vector2(0.99f, 0.9f);
    [SerializeField] private int sortingOrder = 50;

    public string Summary { get; private set; }

    private void Start()
    {
        var canvasGo = new GameObject("RunSummaryCanvas", typeof(RectTransform));
        canvasGo.transform.SetParent(transform, false);
        var canvas = canvasGo.AddComponent<Canvas>();
        canvas.renderMode = RenderMode.ScreenSpaceOverlay;
        canvas.sortingOrder = sortingOrder;
        var scaler = canvasGo.AddComponent<CanvasScaler>();
        scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
        scaler.referenceResolution = new Vector2(1920f, 1080f);
        scaler.matchWidthOrHeight = 0.5f;

        var root = UiKit.Rect(canvasGo.transform, "RunSummary", anchorMin, anchorMax, Vector2.zero, Vector2.zero);
        UiKit.Image(root, new Color(0f, 0f, 0f, 0.8f));

        int wave = RunStats.WaveReached;
        int max = Mathf.Max(1, RunStats.MaxWaves);
        float pct = Mathf.Clamp01((float)wave / max) * 100f;
        var title = UiKit.Text(root, "Wave", $"Wave {wave} / {max}  ({pct:0}%)", 22f, TextAlignmentOptions.Top, Color.white);
        title.rectTransform.offsetMax = new Vector2(0f, -8f);

        var turret = RunStats.TurretMvp;
        var tile = RunStats.TileMvp;
        BuildMvp(root, "MVP turret", turret, new Vector2(0f, 0.36f), new Vector2(1f, 0.72f), UiKit.OtherColor);
        BuildMvp(root, "MVP tile", tile, new Vector2(0f, 0.02f), new Vector2(1f, 0.38f), UiKit.NormalColor);

        Summary = $"wave {wave}/{max} ({pct:0}%) | turret {(turret != null ? $"{turret.displayName} {turret.damage:0} dmg Lv {turret.maxLevel}" : "none")} | tile {(tile != null ? $"{tile.displayName} {tile.damage:0} dmg Lv {tile.maxLevel}" : "none")}";
        Log.Info(nameof(RunSummaryUI), Summary);
    }

    private void BuildMvp(RectTransform root, string label, RunStats.Entry entry, Vector2 min, Vector2 max, Color color)
    {
        var area = UiKit.Rect(root, label, min, max, new Vector2(8f, 0f), new Vector2(-8f, 0f));
        var iconArea = UiKit.Rect(area, "Icon", new Vector2(0f, 0.05f), new Vector2(0.32f, 0.95f), Vector2.zero, Vector2.zero);
        if (entry != null) UiKit.Icon(iconArea, "Icon", entry.tile, entry.turret, false);

        var text = UiKit.Text(area, "Text", string.Empty, 17f, TextAlignmentOptions.Left, Color.white);
        text.rectTransform.anchorMin = new Vector2(0.36f, 0f);
        string colorHex = ColorUtility.ToHtmlStringRGB(color);
        text.text = entry == null
            ? $"<color=#{colorHex}>{label}</color>\nNo damage dealt"
            : $"<color=#{colorHex}>{label}</color>\n{entry.displayName}\n{entry.damage:0} damage  Lv {entry.maxLevel}\n{entry.kills} kills";
    }
}
