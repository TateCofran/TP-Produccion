using UnityEngine;
using UnityEngine.EventSystems;

public class TooltipArea : MonoBehaviour, IPointerEnterHandler, IPointerExitHandler
{
    public string text;
    [Tooltip("Optional. Shown over the text with the title font.")]
    public string head;

    public void OnPointerEnter(PointerEventData eventData)
    {
        if (!string.IsNullOrEmpty(text)) OptionTooltip.Show(text, transform as RectTransform, head);
    }

    public void OnPointerExit(PointerEventData eventData)
    {
        OptionTooltip.HideTooltip();
    }

    private void OnDisable()
    {
        OptionTooltip.HideTooltip();
    }
}
