using UnityEngine;
using UnityEngine.UI;

/// <summary>Fill made of whole cubes. The cubes are as big as the free side of the parent.</summary>
[RequireComponent(typeof(Image))]
public class UiCubes : MonoBehaviour
{
    public enum From { Left, Right, Bottom }

    [SerializeField] private Image image;
    [SerializeField] private From from;
    [Tooltip("Shows a cube as soon as it starts to fill.")]
    [SerializeField] private bool roundUp = true;
    [Tooltip("Free space at both ends, and at both sides.")]
    [SerializeField] private Vector2 inset;
    [SerializeField, Range(0f, 1f)] private float value;

    private Vector2 drawnFor;

    public float Value => value;
    public Color Color { set => image.color = value; }

    public static UiCubes Create(RectTransform parent, string sprite, float ends, float sides, From from = From.Left, bool roundUp = true)
    {
        var rt = UiKit.Rect(parent, "Cubes", Vector2.zero, Vector2.zero, Vector2.zero, Vector2.zero);
        rt.gameObject.AddComponent<LayoutElement>().ignoreLayout = true;
        var cubes = rt.gameObject.AddComponent<UiCubes>();
        cubes.image = rt.GetComponent<Image>();
        cubes.image.raycastTarget = false;
        cubes.image.sprite = UiKit.Sprite(sprite);
        cubes.image.type = Image.Type.Tiled;
        cubes.from = from;
        cubes.roundUp = roundUp;
        cubes.inset = new Vector2(ends, sides);
        return cubes;
    }

    /// <summary>One cube of the given size on an image.</summary>
    public static void Dress(Image image, string sprite, float size)
    {
        image.sprite = UiKit.Sprite(sprite);
        image.type = Image.Type.Tiled;
        image.pixelsPerUnitMultiplier = 4f / size;
    }

    public void Set(float fill)
    {
        fill = Mathf.Clamp01(fill);
        if (Mathf.Approximately(fill, value)) return;
        value = fill;
        Draw();
    }

    public void SetCubes(string sprite) => image.sprite = UiKit.Sprite(sprite);

    private void OnEnable() => Draw();

    // The parent gets its size from a layout, which can change later
    private void LateUpdate()
    {
        if (((RectTransform)transform.parent).rect.size != drawnFor) Draw();
    }

    private void Draw()
    {
        if (image == null) return; // Create has not finished
        Vector2 area = ((RectTransform)transform.parent).rect.size;
        drawnFor = area;
        bool up = from == From.Bottom;
        float side = (up ? area.x : area.y) - inset.y * 2f;
        float length = (up ? area.y : area.x) - inset.x * 2f;
        if (side <= 0f || length <= 0f) return;
        int max = Mathf.FloorToInt(length / side + 0.01f);
        // The last cube is cut when the length is not exact, so a full bar looks full
        float count = value >= 1f ? length / side : roundUp ? Mathf.Ceil(value * max) : Mathf.Floor(value * max);
        image.enabled = count > 0f;
        image.pixelsPerUnitMultiplier = 4f / side;
        var rt = (RectTransform)transform;
        rt.anchorMin = rt.anchorMax = rt.pivot = from == From.Right ? new Vector2(1f, 0f) : Vector2.zero;
        rt.sizeDelta = up ? new Vector2(side, count * side) : new Vector2(count * side, side);
        rt.anchoredPosition = up ? new Vector2(inset.y, inset.x) : new Vector2(from == From.Right ? -inset.x : inset.x, inset.y);
    }
}
