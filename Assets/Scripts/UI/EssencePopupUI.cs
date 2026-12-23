using System.Collections;
using TMPro;
using UnityEngine;

/// <summary>Both essence counters. The gain pops next to the counter of the active realm.</summary>
public class EssencePopupUI : MonoBehaviour
{
    [Header("Refs")]
    [SerializeField] private TextMeshProUGUI mortalLabel;
    [SerializeField] private TextMeshProUGUI shadowLabel;
    [SerializeField] private TextMeshProUGUI popupLabel;

    [Header("Popup Animation (unscaled)")]
    [SerializeField, Min(0.01f)] private float popInTime = 0.10f;
    [SerializeField, Min(0f)] private float holdTime = 0.80f;
    [SerializeField, Min(0.01f)] private float outTime = 0.20f;

    [Header("Batching")]
    [Tooltip("Unscaled seconds during which gained essences are accumulated into a single popup.")]
    [Min(0f)][SerializeField] private float batchWindow = 0.5f;

    private int totalBlue;
    private int totalRed;
    private int inFlightBlue;
    private int inFlightRed;
    private bool mortalWorld = true;

    private int pendingDelta;
    private int pendingTotal;
    private float pendingFlushAt;

    private Coroutine popupRoutine;
    private readonly Coroutine[] punches = new Coroutine[2];

    private void Awake()
    {
        popupLabel.alpha = 0f;
        UpdateCounters();
    }

    private void Update()
    {
        if (pendingDelta > 0 && Time.unscaledTime >= pendingFlushAt) FlushPending();
    }

    private void OnDisable()
    {
        pendingDelta = 0;
    }

    public void QueueEssence(int delta, int newTotal)
    {
        if (delta <= 0) return;
        if (pendingDelta == 0) pendingFlushAt = Time.unscaledTime + batchWindow;
        pendingDelta += delta;
        pendingTotal = newTotal;
    }

    public void SetTotals(int blue, int red)
    {
        totalBlue = Mathf.Max(0, blue - inFlightBlue);
        totalRed = Mathf.Max(0, red - inFlightRed);
        UpdateCounters();
    }

    public void ResetTotals()
    {
        pendingDelta = totalBlue = totalRed = inFlightBlue = inFlightRed = 0;
        UpdateCounters();
    }

    public void RegisterInFlight(int amount, bool blue)
    {
        if (amount <= 0) return;
        if (blue) inFlightBlue += amount;
        else inFlightRed += amount;
    }

    public void AddArrived(int amount, bool blue)
    {
        if (amount <= 0) return;
        if (blue)
        {
            inFlightBlue = Mathf.Max(0, inFlightBlue - amount);
            totalBlue += amount;
        }
        else
        {
            inFlightRed = Mathf.Max(0, inFlightRed - amount);
            totalRed += amount;
        }

        UpdateCounters();
        Punch(blue);
    }

    public void SetWorld(bool isNormalWorld)
    {
        if (isNormalWorld != mortalWorld) FlushPending();
        mortalWorld = isNormalWorld;
    }

    private void FlushPending()
    {
        if (pendingDelta <= 0) return;
        int delta = pendingDelta;
        pendingDelta = 0;
        if (mortalWorld) totalBlue = pendingTotal;
        else totalRed = pendingTotal;
        UpdateCounters();
        if (!isActiveAndEnabled) return;

        popupLabel.text = $"+{delta}";
        popupLabel.color = mortalWorld ? UiKit.NormalColor : UiKit.OtherColor;
        popupLabel.rectTransform.position = LabelOf(mortalWorld).rectTransform.position;
        if (popupRoutine != null) StopCoroutine(popupRoutine);
        popupRoutine = StartCoroutine(PopupRoutine());
    }

    private TextMeshProUGUI LabelOf(bool blue) => blue ? mortalLabel : shadowLabel;

    private void UpdateCounters()
    {
        mortalLabel.text = totalBlue.ToString();
        shadowLabel.text = totalRed.ToString();
    }

    private void Punch(bool blue)
    {
        if (!isActiveAndEnabled) return;
        int i = blue ? 0 : 1;
        if (punches[i] != null) StopCoroutine(punches[i]);
        punches[i] = StartCoroutine(PunchRoutine(LabelOf(blue).rectTransform));
    }

    private static IEnumerator PunchRoutine(RectTransform rt)
    {
        var settings = FeedbackSettings.Current;
        float duration = settings.counterPunchDuration;
        for (float t = 0f; t < duration; t += Time.unscaledDeltaTime)
        {
            rt.localScale = Vector3.one * Mathf.Lerp(1f, settings.counterPunchScale, Mathf.Sin(t / duration * Mathf.PI));
            yield return null;
        }
        rt.localScale = Vector3.one;
    }

    private IEnumerator PopupRoutine()
    {
        for (float t = 0f; t < popInTime; t += Time.unscaledDeltaTime)
        {
            popupLabel.alpha = t / popInTime;
            yield return null;
        }
        popupLabel.alpha = 1f;
        yield return new WaitForSecondsRealtime(holdTime);
        for (float t = 0f; t < outTime; t += Time.unscaledDeltaTime)
        {
            popupLabel.alpha = 1f - t / outTime;
            yield return null;
        }
        popupLabel.alpha = 0f;
        popupRoutine = null;
    }
}
