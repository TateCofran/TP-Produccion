using System;
using UnityEngine;
using UnityEngine.EventSystems;

public class HoverArea : MonoBehaviour, IPointerEnterHandler, IPointerExitHandler
{
    public Action onEnter, onExit;

    public void OnPointerEnter(PointerEventData eventData) => onEnter?.Invoke();
    public void OnPointerExit(PointerEventData eventData) => onExit?.Invoke();
}
