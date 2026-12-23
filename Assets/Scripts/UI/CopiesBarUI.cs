using TMPro;
using UnityEngine;
using UnityEngine.UI;

/// <summary>One square per copy needed for the next level. On an offer, the copy it would add is gold.</summary>
public class CopiesBarUI : MonoBehaviour
{
    [SerializeField] private RectTransform pips;
    [SerializeField] private TMP_Text label;

    public void Show(int current, int required, int level, bool offer)
    {
        gameObject.SetActive(required > 0);
        if (required <= 0) return;

        SetPips(pips, required, i => i < current ? "CubeInk" : offer && i == current ? "CubeGold" : "CubeDim");
        bool up = offer && required - current == 1;
        label.text = up ? $"Level up to Lv {level + 1}" : $"{current + (offer ? 1 : 0)} / {required} copies";
        label.color = up ? UiKit.Gold : UiKit.Ink2;
    }

    private static void SetPips(RectTransform holder, int count, System.Func<int, string> cubeOf)
    {
        while (holder.childCount < count)
        {
            var pip = UiKit.Fill(holder, "Pip");
            UiKit.Image(pip, Color.white);
            UiKit.Size(pip, PipSize, PipSize);
        }
        for (int i = 0; i < holder.childCount; i++)
        {
            var pip = holder.GetChild(i);
            pip.gameObject.SetActive(i < count);
            if (i < count) UiCubes.Dress(pip.GetComponent<Image>(), cubeOf(i), PipSize);
        }
    }

    private const float PipSize = 20f;
}
