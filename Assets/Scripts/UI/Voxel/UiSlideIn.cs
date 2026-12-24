using UnityEngine;

/// <summary>Arrives from the side and slows down at its place. Works with the run paused.</summary>
[RequireComponent(typeof(CanvasGroup))]
public class UiSlideIn : MonoBehaviour
{
    [SerializeField] private float distance = -780f;

    private const float Duration = 0.3f;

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
        if (group.alpha < 1f) Apply(Mathf.Clamp01((Time.unscaledTime - startedAt) / Duration));
    }

    private void Apply(float t)
    {
        float left = 1f - t;
        float k = 1f - left * left * left * left;
        var rt = (RectTransform)transform;
        rt.anchoredPosition = new Vector2(restX + distance * (1f - k), rt.anchoredPosition.y);
        group.alpha = t >= 1f ? 1f : k * 0.99f;
    }
}
