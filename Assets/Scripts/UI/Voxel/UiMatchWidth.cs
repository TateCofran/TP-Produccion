using UnityEngine;
using UnityEngine.UI;

/// <summary>Asks its layout for the width another row wants. Used by the belts under the cards.</summary>
[RequireComponent(typeof(LayoutElement))]
public class UiMatchWidth : MonoBehaviour
{
    public RectTransform target;

    private LayoutElement element;

    private void LateUpdate()
    {
        if (element == null) element = GetComponent<LayoutElement>();
        float width = LayoutUtility.GetPreferredWidth(target);
        if (!Mathf.Approximately(element.preferredWidth, width)) element.preferredWidth = element.minWidth = width;
    }
}
