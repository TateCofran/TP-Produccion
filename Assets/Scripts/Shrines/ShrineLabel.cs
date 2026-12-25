using TMPro;
using UnityEngine;
using UnityEngine.UI;

/// <summary>Sign over a shrine: what it is, what it gives and how to turn it on.</summary>
public class ShrineLabel
{
    private const float Height = 4.4f;
    private const float Width = 330f;

    private readonly ShrineSystem.Placed target;
    private RectTransform root;
    private CanvasGroup group;
    private TextMeshProUGUI effect, state;
    private float alpha;

    public ShrineLabel(ShrineSystem.Placed target) => this.target = target;

    public void Remove()
    {
        if (root != null) Object.Destroy(root.gameObject);
    }

    public void Show(Camera cam, bool on, bool full)
    {
        if (!on && alpha <= 0f) return;
        if (root == null && !Build()) return;
        alpha = Mathf.MoveTowards(alpha, on ? 1f : 0f, Time.unscaledDeltaTime * 7f);
        var screen = cam.WorldToScreenPoint(target.center + Vector3.up * Height);
        bool visible = alpha > 0f && screen.z > 0f;
        if (root.gameObject.activeSelf != visible) root.gameObject.SetActive(visible);
        if (!visible) return;

        group.alpha = alpha;
        effect.gameObject.SetActive(full || !target.active);
        string text = target.spent ? "Empty" : target.active ? "Active" : "Place a path beside it";
        if (state.text != text)
        {
            state.text = text;
            state.color = target.active && !target.spent ? UiKit.Good : UiKit.Ink2;
        }
        var parent = (RectTransform)root.parent;
        var canvas = parent.GetComponentInParent<Canvas>().rootCanvas;
        RectTransformUtility.ScreenPointToLocalPointInRectangle(parent, screen, canvas.renderMode == RenderMode.ScreenSpaceOverlay ? null : canvas.worldCamera, out var local);
        root.localPosition = new Vector3(local.x, local.y, 0f);
    }

    private bool Build()
    {
        if (GameHud.Instance == null) return false;
        root = UiKit.Sized(GameHud.Instance.transform, "ShrineLabel", new Vector2(Width, 100f));
        root.SetAsFirstSibling(); // behind the rest of the HUD
        root.pivot = new Vector2(0.5f, 0f);
        UiKit.Slab(root, "Slab");
        group = root.gameObject.AddComponent<CanvasGroup>();
        group.blocksRaycasts = false;
        UiKit.Column(root, 2f, 16, 12, true);
        UiKit.Title(root, "Name", target.entry.displayName, 28f, TextAlignmentOptions.Center, target.entry.color);
        effect = UiKit.Text(root, "Effect", target.entry.effect, 20f, TextAlignmentOptions.Center, UiKit.Ink);
        state = UiKit.Text(root, "State", "", 18f, TextAlignmentOptions.Center, UiKit.Ink2);
        return true;
    }
}
