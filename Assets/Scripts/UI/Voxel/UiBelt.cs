using UnityEngine;
using UnityEngine.UI;

/// <summary>Conveyor belt of the crafting halls: the rubber moves in whole blocks, the base with the rollers stays.</summary>
[DisallowMultipleComponent]
public class UiBelt : MonoBehaviour
{
    private const int Period = 24; // blocks

    [SerializeField] private RawImage top;
    [SerializeField] private RawImage bottom;
    [Tooltip("Blocks per second. Negative goes left.")]
    [SerializeField] private float speed = 10f;
    [Tooltip("Seconds it moves after being shown. Zero never stops.")]
    [SerializeField, Min(0f)] private float runTime;

    private float shownAt;

    public static UiBelt Create(RectTransform area, float speed, float runTime = 0f)
    {
        var belt = area.gameObject.AddComponent<UiBelt>();
        belt.speed = speed;
        belt.runTime = runTime;
        belt.bottom = Strip(area, "BeltBase", 0f, 0.625f);
        belt.top = Strip(area, "BeltTop", 0.625f, 1f);
        return belt;
    }

    private static RawImage Strip(RectTransform area, string sprite, float from, float to)
    {
        var rt = UiKit.Rect(area, sprite, new Vector2(0f, from), new Vector2(1f, to), Vector2.zero, Vector2.zero);
        var image = rt.gameObject.AddComponent<RawImage>();
        image.texture = UiKit.Sprite(sprite).texture;
        image.raycastTarget = false;
        return image;
    }

    private void OnEnable() => shownAt = Time.unscaledTime;

    private void Update()
    {
        float width = top.rectTransform.rect.width / (Period * VoxelArt.Block);
        float time = runTime > 0f ? Mathf.Min(Time.unscaledTime - shownAt, runTime) : Time.time;
        float offset = Mathf.Repeat(-Mathf.Floor(time * speed) / Period, 1f);
        var rect = new Rect(offset, 0f, width, 1f);
        if (top.uvRect == rect) return;
        top.uvRect = rect;
        bottom.uvRect = new Rect(0f, 0f, width, 1f);
    }
}
