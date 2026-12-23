using UnityEngine;

/// <summary>Arrives from the side in steps, as if a belt brought it. Works with the run paused.</summary>
[RequireComponent(typeof(CanvasGroup))]
public class UiSlideIn : MonoBehaviour
{
    [SerializeField] private float distance = -780f;
    [SerializeField, Min(0.05f)] private float duration = 0.45f;
    [SerializeField, Min(1)] private int steps = 12;

    private CanvasGroup group;
    private float restX, startedAt;
    private bool ready;

    private void OnEnable()
    {
        if (!ready)
        {
            ready = true;
            group = GetComponent<CanvasGroup>();
            restX = ((RectTransform)transform).anchoredPosition.x;
        }
        startedAt = Time.unscaledTime;
        Apply(0f);
    }

    private void Update()
    {
        if (group.alpha < 1f) Apply(Mathf.Clamp01((Time.unscaledTime - startedAt) / duration));
    }

    private void Apply(float t)
    {
        float k = Mathf.Ceil((1f - (1f - t) * (1f - t)) * steps) / steps;
        var rt = (RectTransform)transform;
        rt.anchoredPosition = new Vector2(restX + distance * (1f - k), rt.anchoredPosition.y);
        group.alpha = t >= 1f ? 1f : k * 0.99f;
    }
}
