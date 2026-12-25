using System;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

/// <summary>
/// Card at the side of the run with a title, a text and a goal, and a marker that points at one thing of the HUD or the map.
/// The tutorial and the first time tips share it. It steps aside while the player is choosing a card.
/// </summary>
public class TutorialCard : MonoBehaviour
{
    private const float Width = 470f, HiddenX = -520f, ShownX = 18f;

    private RectTransform box, marker, arrow;
    private CanvasGroup group;
    private TMP_Text title, body, goal, counter;
    private GameObject goalRow;
    private Image check;
    private Button next, close;
    private readonly List<Image> cubes = new();
    private RectTransform cubeRow;

    private Action onNext, onClose;
    private bool wanted;
    private float doneAt = -1f;
    private RectTransform hudTarget;
    private Vector3? worldTarget;
    private Camera cam;
    private RectTransform canvasRect;

    public bool Visible => wanted;

    public static TutorialCard Create(string name)
    {
        var canvas = GameHud.Instance != null ? UiKit.RootCanvasOf(GameHud.Instance) : null;
        if (canvas == null)
        {
            Debug.LogWarning("[TutorialCard] There is no HUD to put the card on");
            return null;
        }
        var root = UiKit.Fill(canvas.transform, name);
        // Right over the HUD: pause, options and results cover it
        root.SetSiblingIndex(GameHud.Instance.transform.parent.GetSiblingIndex() + 1);
        var card = root.gameObject.AddComponent<TutorialCard>();
        card.canvasRect = (RectTransform)canvas.transform;
        card.Build(root);
        return card;
    }

    private void Build(RectTransform root)
    {
        marker = UiKit.Sized(root, "Marker", Vector2.one * 100f);
        UiKit.Frame(marker, UiKit.Gold);
        arrow = UiKit.Sized(root, "Arrow", new Vector2(54f, 54f));
        var img = UiKit.Image(arrow, UiKit.Gold);
        img.sprite = ExitArrowSprite.Get();
        arrow.localRotation = Quaternion.Euler(0f, 0f, 180f);
        marker.gameObject.SetActive(false);
        arrow.gameObject.SetActive(false);

        box = UiKit.Rect(root, "Card", new Vector2(0f, 1f), new Vector2(0f, 1f), Vector2.zero, Vector2.zero);
        box.pivot = new Vector2(0f, 1f);
        box.sizeDelta = new Vector2(Width, 0f);
        box.anchoredPosition = new Vector2(HiddenX, -112f);
        group = box.gameObject.AddComponent<CanvasGroup>();
        UiKit.Slab(box, "SlabGold", true);
        UiKit.Column(box, 12f, 28, 22, true).padding.bottom = 30;

        var top = Row(box, "Progress");
        cubeRow = Row(top, "Cubes", 3f);
        UiKit.Size(cubeRow, -1f, 14f, 1f);
        counter = UiKit.Text(top, "Count", "", 19f, TextAlignmentOptions.Right, UiKit.Ink2);

        title = UiKit.Title(box, "Title", "", 42f, TextAlignmentOptions.Left, UiKit.Gold);
        body = UiKit.Text(box, "Text", "", 23f, TextAlignmentOptions.TopLeft, UiKit.Ink);
        body.lineSpacing = 6f;

        var goalBox = UiKit.Fill(box, "Goal");
        UiKit.Box(goalBox, UiKit.Well);
        UiKit.Row(goalBox, 12f, TextAnchor.MiddleLeft, 14, 12);
        var well = UiKit.Sized(goalBox, "Tick", new Vector2(30f, 30f));
        UiKit.Size(well, 30f, 30f);
        UiKit.Box(well, UiKit.CardColor);
        check = UiKit.Glyph(well, "Check", UiKit.Good, 22f);
        goal = UiKit.Text(goalBox, "Text", "", 22f, TextAlignmentOptions.Left, UiKit.Ink, true);
        UiKit.Size(goal, -1f, -1f, 1f);
        goalRow = goalBox.gameObject;

        var buttons = Row(box, "Buttons", 12f);
        buttons.GetComponent<HorizontalLayoutGroup>().padding.top = 10;
        close = UiKit.Button(buttons, "Close", "", new Vector2(170f, 54f), () => onClose?.Invoke());
        UiKit.Size(close, 170f, 54f);
        UiKit.Size(UiKit.Fill(buttons, "Gap"), 0f, 1f, 1f);
        next = UiKit.Button(buttons, "Next", "", new Vector2(170f, 54f), () => onNext?.Invoke(), true);
        UiKit.Size(next, 170f, 54f);
    }

    private static RectTransform Row(Transform parent, string name, float spacing = 9f)
    {
        var rt = UiKit.Fill(parent, name);
        UiKit.Row(rt, spacing);
        return rt;
    }

    /// <summary>Shows a page. Without <paramref name="nextLabel"/> only the goal can move it forward.</summary>
    public void Show(string titleText, string text, string goalText, string nextLabel, Action next, string closeLabel, Action close, int step = 0, int steps = 0)
    {
        onNext = next;
        onClose = close;
        title.text = titleText;
        body.text = text;
        goal.text = goalText;
        goalRow.SetActive(!string.IsNullOrEmpty(goalText));
        check.enabled = false;
        doneAt = -1f;
        SetButton(this.next, nextLabel);
        SetButton(this.close, closeLabel);

        cubeRow.parent.gameObject.SetActive(steps > 0);
        while (cubes.Count < steps) cubes.Add(UiKit.Image(UiKit.Size(UiKit.Fill(cubeRow, "Cube"), 13f, 13f).GetComponent<RectTransform>(), UiKit.CardColor));
        for (int i = 0; i < cubes.Count; i++) cubes[i].color = i <= step ? UiKit.Gold : UiKit.CardColor;
        counter.text = steps > 0 ? $"{step + 1} / {steps}" : "";
        wanted = true;
        LayoutRebuilder.ForceRebuildLayoutImmediate(box);
    }

    private static void SetButton(Button button, string label)
    {
        button.gameObject.SetActive(!string.IsNullOrEmpty(label));
        button.GetComponentInChildren<TMP_Text>(true).text = label;
    }

    public void MarkDone()
    {
        check.enabled = true;
        doneAt = Time.unscaledTime;
        PointAt(null, null);
    }

    public void Hide()
    {
        wanted = false;
        PointAt(null, null);
    }

    public void PointAt(RectTransform hud, Vector3? world)
    {
        hudTarget = hud;
        worldTarget = world;
    }

    /// <summary>Cards of tiles, turrets or modifiers are on the screen and need the room.</summary>
    private static bool ChoiceOpen =>
        (ModifierPanelSelection.Instance != null && ModifierPanelSelection.Instance.IsOpen)
        || (GameHud.Choices != null && GameHud.Choices.PlacementHint == null && (GameHud.Choices.IsTileChoiceActive || GameHud.Choices.IsTurretChoiceActive));

    private void LateUpdate()
    {
        bool show = wanted && !ChoiceOpen;
        float target = show ? ShownX : HiddenX;
        float x = Mathf.Lerp(box.anchoredPosition.x, target, 1f - Mathf.Exp(-12f * Time.unscaledDeltaTime));
        if (Mathf.Abs(x - target) < 0.5f) x = target;
        box.anchoredPosition = new Vector2(x, box.anchoredPosition.y);
        group.interactable = group.blocksRaycasts = show;

        PlaceMarker(show || (wanted && hudTarget != null && !ChoiceOpen));
    }

    private void PlaceMarker(bool show)
    {
        bool onHud = show && hudTarget != null && hudTarget.gameObject.activeInHierarchy;
        bool onMap = show && !onHud && worldTarget.HasValue;
        // Two steps, like the bars
        float hop = Time.unscaledTime % 0.9f > 0.45f ? 9f : 0f;
        Vector2 tip = default;

        if (onHud)
        {
            var corners = new Vector3[4];
            hudTarget.GetWorldCorners(corners);
            Vector2 min = canvasRect.InverseTransformPoint(corners[0]), max = canvasRect.InverseTransformPoint(corners[2]);
            marker.anchoredPosition = (min + max) * 0.5f;
            marker.sizeDelta = max - min + Vector2.one * 14f;
            tip = new Vector2((min.x + max.x) * 0.5f, max.y + 12f);
            // Near the top there is no room above
            bool below = max.y > canvasRect.rect.yMax - 110f;
            if (below) tip.y = min.y - 12f;
            Point(tip, below, hop);
        }
        else if (onMap)
        {
            if (cam == null) cam = Camera.main;
            var screen = cam != null ? cam.WorldToScreenPoint(worldTarget.Value) : Vector3.back;
            onMap = screen.z > 0f && RectTransformUtility.ScreenPointToLocalPointInRectangle(canvasRect, screen, null, out tip) && canvasRect.rect.Contains(tip);
            if (onMap) Point(tip, false, hop);
        }
        if (marker.gameObject.activeSelf != onHud) marker.gameObject.SetActive(onHud);
        if (arrow.gameObject.activeSelf != (onHud || onMap)) arrow.gameObject.SetActive(onHud || onMap);
    }

    private void Point(Vector2 tip, bool fromBelow, float hop)
    {
        float side = fromBelow ? -1f : 1f;
        arrow.anchoredPosition = tip + new Vector2(0f, side * (27f + hop));
        arrow.localRotation = Quaternion.Euler(0f, 0f, fromBelow ? 0f : 180f);
    }
}
