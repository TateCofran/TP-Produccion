using System.Collections;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

/// <summary>
/// What a button answers to the mouse: it grows and lights up on hover, sinks on press and flashes when it is picked.
/// The cards of a choice also use it to come in and to leave. Works with the run paused.
/// </summary>
[DisallowMultipleComponent]
public class UiMotion : MonoBehaviour, IPointerEnterHandler, IPointerExitHandler, IPointerDownHandler, IPointerUpHandler
{
    public const float PickSeconds = 0.24f;
    private const float EnterSeconds = 0.26f, EnterDelay = 0.045f;
    private const float Stiffness = 720f, Damping = 34f;

    private float hoverScale = 1.05f;
    private bool enters;
    private Selectable selectable;
    private CanvasGroup group;
    private Image sheen;
    private GameObject tag;
    private bool pressed;
    private float scale = 1f, speed, light, flash, enterAt = -99f;

    public bool Hovered { get; private set; }

    /// <summary>Adds it to a button. Round buttons go without the light, which is square.</summary>
    public static UiMotion Add(Component button, float hoverScale = 1.05f, bool lit = true, bool enters = false)
    {
        if (button == null) return null;
        if (!button.TryGetComponent<UiMotion>(out var motion)) motion = button.gameObject.AddComponent<UiMotion>();
        motion.hoverScale = hoverScale;
        motion.enters = enters;
        motion.selectable = button.GetComponent<Selectable>();
        if (lit && motion.sheen == null)
        {
            motion.sheen = UiKit.Box(motion.Loose("Sheen", Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero), Color.clear);
        }
        if (enters && !motion.TryGetComponent(out motion.group)) motion.group = motion.gameObject.AddComponent<CanvasGroup>();
        return motion;
    }

    private RectTransform Loose(string name, Vector2 anchorMin, Vector2 anchorMax, Vector2 offsetMin, Vector2 offsetMax)
    {
        var rt = UiKit.Rect(transform, name, anchorMin, anchorMax, offsetMin, offsetMax);
        rt.gameObject.AddComponent<LayoutElement>().ignoreLayout = true;
        return rt;
    }

    /// <summary>Gold label over the top edge. Empty to take it away.</summary>
    public void SetTag(string text)
    {
        if (tag == null)
        {
            if (string.IsNullOrEmpty(text)) return;
            var rt = Loose("Tag", new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(-72f, -13f), new Vector2(72f, 18f));
            UiKit.Box(rt, UiKit.Gold);
            UiKit.Text(rt, "Text", text, 17f, TMPro.TextAlignmentOptions.Center, UiKit.DarkInk, true);
            tag = rt.gameObject;
        }
        tag.SetActive(!string.IsNullOrEmpty(text));
    }

    private void OnEnable()
    {
        Hovered = pressed = false;
        speed = light = flash = 0f;
        scale = 1f;
        if (enters) enterAt = Time.unscaledTime + EnterDelay * transform.GetSiblingIndex();
        Apply();
    }

    private void OnDisable() => Hovered = pressed = false;

    public void OnPointerEnter(PointerEventData eventData) => Hovered = true;
    public void OnPointerExit(PointerEventData eventData) => Hovered = pressed = false;
    public void OnPointerDown(PointerEventData eventData) => pressed = eventData.button == PointerEventData.InputButton.Left;
    public void OnPointerUp(PointerEventData eventData) => pressed = false;

    private void Update()
    {
        float dt = Mathf.Min(Time.unscaledDeltaTime, 0.033f);
        bool on = selectable == null || selectable.IsInteractable();
        float target = !on ? 1f : pressed ? 0.95f : Hovered ? hoverScale : 1f;
        for (int i = 0; i < 2; i++) // two steps so the spring stays stable at low frame rates
        {
            speed += ((target - scale) * Stiffness - speed * Damping) * dt * 0.5f;
            scale += speed * dt * 0.5f;
        }
        light = Mathf.MoveTowards(light, on && Hovered ? 1f : 0f, dt * 9f);
        flash = Mathf.MoveTowards(flash, 0f, dt * 4.5f);
        Apply();
    }

    private void Apply()
    {
        float enter = enters ? Mathf.Clamp01((Time.unscaledTime - enterAt) / EnterSeconds) : 1f;
        float back = enter - 1f;
        float come = 1f + 2.2f * back * back * back + 1.2f * back * back; // passes its size a bit and settles
        transform.localScale = Vector3.one * (scale * Mathf.LerpUnclamped(0.82f, 1f, come));
        if (enters && group != null && !leaving) group.alpha = Mathf.Clamp01(enter * 2.2f);
        if (sheen != null) sheen.color = new Color(1f, 1f, 1f, Mathf.Max(light * 0.1f, flash * 0.75f));
    }

    private bool leaving;

    /// <summary>The chosen card jumps with a flash while the others go away.</summary>
    public static IEnumerator Pick(Button[] cards, int chosen)
    {
        for (int i = 0; i < cards.Length; i++)
        {
            if (cards[i] == null || !cards[i].TryGetComponent<UiMotion>(out var m)) continue;
            m.leaving = i != chosen;
            if (i != chosen) continue;
            m.flash = 1f;
            m.speed = 3.2f;
        }
        for (float t = 0f; t < PickSeconds; t += Time.unscaledDeltaTime)
        {
            float left = 1f - t / PickSeconds;
            foreach (var card in cards)
                if (card != null && card.TryGetComponent<UiMotion>(out var m) && m.leaving && m.group != null) m.group.alpha = left * left;
            yield return null;
        }
        foreach (var card in cards)
            if (card != null && card.TryGetComponent<UiMotion>(out var m))
            {
                m.leaving = false;
                if (m.group != null) m.group.alpha = 1f;
            }
    }

    /// <summary>Flash for a button that does its job at once.</summary>
    public void Flash()
    {
        flash = 0.6f;
        speed = 1.6f;
    }
}
