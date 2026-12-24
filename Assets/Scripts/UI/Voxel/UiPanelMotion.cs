using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

/// <summary>
/// Entrance and exit of a whole panel. Its pieces arrive one after the other from the closest edge of the screen,
/// and leave together. It is added to the panel the first time it is used.
/// </summary>
[DisallowMultipleComponent]
public class UiPanelMotion : MonoBehaviour
{
    public const float LeaveSeconds = 0.16f;
    private const float EnterSeconds = 0.36f, Stagger = 0.045f, MaxDelay = 0.24f, Distance = 46f;
    private const int MaxDepth = 3;

    private struct Piece
    {
        public RectTransform rect;
        public CanvasGroup group;
        public Vector2 rest, from;
        public float delay;
    }

    private readonly List<Piece> pieces = new();
    private CanvasGroup whole;
    private float time;
    private bool entering, leaving, gather;

    private static UiPanelMotion Of(GameObject panel) => panel.TryGetComponent<UiPanelMotion>(out var motion) ? motion : panel.AddComponent<UiPanelMotion>();

    public static void Show(GameObject panel)
    {
        if (panel == null) return;
        var motion = Of(panel);
        if (panel.activeSelf && !motion.leaving) return;
        motion.Finish();
        if (motion.whole == null && !motion.TryGetComponent(out motion.whole)) motion.whole = motion.gameObject.AddComponent<CanvasGroup>();
        panel.SetActive(true);
        // The panel may build itself when it is enabled: its pieces are looked for in the next frame
        motion.whole.alpha = 0f;
        motion.whole.interactable = true;
        motion.entering = motion.gather = true;
        motion.time = 0f;
    }

    public static void Hide(GameObject panel)
    {
        if (panel == null || !panel.activeSelf) return;
        var motion = Of(panel);
        if (motion.leaving) return;
        if (motion.whole == null && !motion.TryGetComponent(out motion.whole)) motion.whole = motion.gameObject.AddComponent<CanvasGroup>();
        motion.entering = false;
        motion.leaving = true;
        motion.whole.interactable = false;
        motion.time = 0f;
    }

    private void Update()
    {
        float dt = Mathf.Min(Time.unscaledDeltaTime, 0.05f);
        if (leaving)
        {
            time += dt;
            whole.alpha = Mathf.Min(whole.alpha, 1f - time / LeaveSeconds);
            if (time < LeaveSeconds) return;
            Finish();
            gameObject.SetActive(false);
            return;
        }
        if (!entering) return;
        if (gather)
        {
            gather = false;
            Collect();
            whole.alpha = 1f;
        }
        time += dt;
        bool all = true;
        foreach (var p in pieces)
        {
            if (p.rect == null) continue;
            float k = Mathf.Clamp01((time - p.delay) / EnterSeconds), left = 1f - k;
            all &= k >= 1f;
            p.rect.anchoredPosition = p.rest + p.from * (left * left * left);
            p.group.alpha = Mathf.Clamp01(k * 2.2f);
        }
        if (all) Finish();
    }

    private void OnDisable()
    {
        Finish();
    }

    /// <summary>Everything in its place, also when it is interrupted.</summary>
    private void Finish()
    {
        foreach (var p in pieces)
        {
            if (p.rect != null) p.rect.anchoredPosition = p.rest;
            if (p.group != null) p.group.alpha = 1f;
        }
        pieces.Clear();
        entering = leaving = gather = false;
    }

    private void Collect()
    {
        pieces.Clear();
        Find(transform, 0);
        var screen = (RectTransform)GetComponentInParent<Canvas>().rootCanvas.transform;
        var at = new Dictionary<RectTransform, Vector2>();
        foreach (var p in pieces) at[p.rect] = Rect.PointToNormalized(screen.rect, screen.InverseTransformPoint(p.rect.TransformPoint(p.rect.rect.center)));
        // From left to right, and from the outside to the inside
        pieces.Sort((a, b) => (at[a.rect].x - at[a.rect].y * 0.25f).CompareTo(at[b.rect].x - at[b.rect].y * 0.25f));
        for (int i = 0; i < pieces.Count; i++)
        {
            var p = pieces[i];
            p.delay = Mathf.Min(MaxDelay, i * Stagger);
            p.from = new Vector2(0f, at[p.rect].y > 0.72f ? Distance : -Distance);
            p.group.alpha = 0f;
            pieces[i] = p;
        }
    }

    /// <summary>A container without graphics is opened to move what it has inside. A layout group can't: it places its children.</summary>
    private void Find(Transform parent, int depth)
    {
        foreach (Transform child in parent)
        {
            if (!child.gameObject.activeSelf || child is not RectTransform rect) continue;
            bool container = !child.TryGetComponent<Graphic>(out _) && !child.TryGetComponent<LayoutGroup>(out _) && child.childCount > 0;
            if (container && depth < MaxDepth)
            {
                Find(child, depth + 1);
                continue;
            }
            if (!child.TryGetComponent<CanvasGroup>(out var group)) group = child.gameObject.AddComponent<CanvasGroup>();
            pieces.Add(new Piece { rect = rect, group = group, rest = rect.anchoredPosition });
        }
    }
}
