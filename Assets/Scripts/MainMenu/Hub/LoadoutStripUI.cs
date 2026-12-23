using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

/// <summary>What can show up in the run, on two belts over the Play button.</summary>
[DisallowMultipleComponent]
public class LoadoutStripUI : MonoBehaviour
{
    [Tooltip("Tab opened by the Collection button.")]
    [SerializeField] private Button loadoutTab;

    private void OnEnable()
    {
        for (int i = transform.childCount - 1; i >= 0; i--) Destroy(transform.GetChild(i).gameObject);
        LoadoutStore.Load(out var tiles, out var turrets);
        var rt = (RectTransform)transform;
        BuildBelt(rt, tiles, null, 10f);
        var change = UiKit.Button(rt, "Change", "Collection", new Vector2(190f, 63f), () => loadoutTab.onClick.Invoke());
        UiKit.Size(change, 190f, 63f);
        BuildBelt(rt, null, turrets, -10f);
    }

    private static void BuildBelt(RectTransform parent, List<TileLayout> tiles, List<TurretDataSO> turrets, float speed)
    {
        const float cell = 72f;
        const int max = 5;
        var area = UiKit.Fill(parent, tiles != null ? "Tiles" : "Turrets");
        UiKit.Image(area, UiKit.Well);
        UiKit.Size(area, cell * max + 18f, 94f);
        UiBelt.Create(UiKit.Rect(area, "Belt", Vector2.zero, new Vector2(1f, 0f), Vector2.zero, new Vector2(0f, 36f)), speed);
        int count = tiles != null ? tiles.Count : turrets.Count;
        int shown = count > max ? max - 1 : count;
        for (int i = 0; i < shown || i == shown && shown < count; i++)
        {
            // The newest one is the closest to the center
            float x = 9f + (tiles != null ? max - 1 - i : i) * cell;
            var item = UiKit.Rect(area, "Item", Vector2.zero, Vector2.zero, new Vector2(x + 3f, 27f), new Vector2(x + cell - 3f, 91f));
            if (i == shown) UiKit.Title(item, "More", $"+{count - shown}", 34f, TMPro.TextAlignmentOptions.Center, UiKit.Ink2);
            else UiKit.Icon(item, "Icon", tiles?[count - 1 - i], turrets?[count - 1 - i], false);
        }
    }
}
