using System;
using UnityEngine;
using UnityEngine.EventSystems;

public class HoverArea : MonoBehaviour, IPointerEnterHandler
{
    public Action onEnter;

    public void OnPointerEnter(PointerEventData eventData) => onEnter?.Invoke();
}
