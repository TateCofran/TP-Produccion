using System;
using UnityEngine;
using UnityEngine.EventSystems;

/// <summary>Bar of cubes that is set by clicking or dragging, in steps of 10%.</summary>
public class UiSlider : MonoBehaviour, IPointerDownHandler, IDragHandler
{
    public const int Steps = 10;

    private UiCubes cubes;
    private Action<float> onChange;
    private float value;

    public static UiSlider Create(RectTransform holder, Action<float> onChange)
    {
        var slider = holder.gameObject.AddComponent<UiSlider>();
        slider.cubes = UiKit.Bar(holder, "CubeGold");
        holder.GetComponent<UnityEngine.UI.Image>().raycastTarget = true;
        slider.onChange = onChange;
        return slider;
    }

    public void Show(float amount)
    {
        value = amount;
        cubes.Set(amount);
    }

    public void OnPointerDown(PointerEventData e) => MoveTo(e);
    public void OnDrag(PointerEventData e) => MoveTo(e);

    private void MoveTo(PointerEventData e)
    {
        var rt = (RectTransform)transform;
        if (!RectTransformUtility.ScreenPointToLocalPointInRectangle(rt, e.position, e.pressEventCamera, out var point)) return;
        float to = Mathf.Round(Mathf.InverseLerp(rt.rect.xMin, rt.rect.xMax, point.x) * Steps) / Steps;
        if (Mathf.Approximately(to, value)) return;
        Show(to);
        onChange(to);
    }
}
