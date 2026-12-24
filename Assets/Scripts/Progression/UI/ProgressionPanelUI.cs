using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;
using World = ShiftingWorldMechanic.World;

/// <summary>Two tubes that go up, one for each realm. Every level is a floor with what it unlocks.</summary>
[DisallowMultipleComponent]
public class ProgressionPanelUI : MonoBehaviour
{
    private const float Spine = 189f;
    private const float HeadHeight = 126f;
    private const float RowHeight = 168f; // whole cubes of the tubes
    private static readonly Color LockedInk = new Color32(0x92, 0x8e, 0xa8, 255);

    private RectTransform root;

    private class Realm
    {
        public bool normal;
        public int level, maxLevel;
        public float progress;
        public Color Tone => normal ? UiKit.NormalColor : UiKit.OtherColor;
    }

    public string NormalLabel { get; private set; }
    public string OtherLabel { get; private set; }

    private void OnEnable()
    {
        Rebuild();
    }

    public void Rebuild()
    {
        if (root != null) Destroy(root.gameObject);
        root = UiKit.HubPanel(transform, "ProgressionRoot");

        var mortal = Load(World.Normal);
        var shadow = Load(World.Other);
        BuildHead(mortal);
        BuildHead(shadow);

        var area = UiKit.Fill(root, "Levels");
        area.offsetMin = new Vector2(22f, 31f);
        area.offsetMax = new Vector2(-22f, -22f - HeadHeight);
        UiKit.Image(UiKit.Fill(area, "Back"), new Color32(0x0f, 0x0e, 0x17, 0x8c));
        var list = UiKit.Scroll(area);
        list.offsetMax = new Vector2(-12f, list.offsetMax.y);
        UiKit.Column(list, 0f);

        var portal = UiKit.Rect(root, "Portal", new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(-78f, -169f), new Vector2(66f, -25f));
        UiPortal.Create(portal, true);

        int top = Mathf.Max(mortal.maxLevel, shadow.maxLevel);
        int next = Mathf.Min(top, Mathf.Min(mortal.level < mortal.maxLevel ? mortal.level : top, shadow.level < shadow.maxLevel ? shadow.level : top) + 1);
        // From top to bottom: the last level is the highest floor
        for (int level = top; level >= 2; level--) BuildRow(list, level, mortal, shadow);

        // Starts with the next level in sight
        LayoutRebuilder.ForceRebuildLayoutImmediate(list);
        float hidden = Mathf.Max(0f, list.rect.height - area.rect.height);
        float y = (top - next + 0.5f) * RowHeight - area.rect.height * 0.5f;
        list.anchoredPosition = new Vector2(list.anchoredPosition.x, Mathf.Clamp(y, 0f, hidden));
    }

    private Realm Load(World mode)
    {
        bool normal = mode == World.Normal;
        int level = ProgressionStore.LevelForXp(ProgressionStore.GetXp(mode), out int into, out int needed);
        var table = ProgressionStore.Table;
        int maxLevel = table != null ? (normal ? table.MaxNormalLevel : table.MaxOtherLevel) : 1;
        bool maxed = level >= ProgressionStore.MaxLevel(mode);
        string label = maxed ? $"Lv {level} — MAX" : $"Lv {level} — {into} / {needed}";
        if (normal) NormalLabel = label; else OtherLabel = label;
        return new Realm { normal = normal, level = level, maxLevel = maxLevel, progress = !maxed && needed > 0 ? (float)into / needed : 0f };
    }

    private void BuildHead(Realm realm)
    {
        bool normal = realm.normal;
        var head = UiKit.Rect(root, normal ? "Mortal" : "Shadow", new Vector2(normal ? 0f : 0.5f, 1f), new Vector2(normal ? 0.5f : 1f, 1f),
            new Vector2(normal ? 22f : Spine * 0.5f - 6f, -22f - HeadHeight), new Vector2(normal ? -Spine * 0.5f - 6f : -34f, -22f));
        UiKit.Image(head, UiKit.Half(realm.Tone));
        var align = normal ? TextAlignmentOptions.TopRight : TextAlignmentOptions.TopLeft;
        UiKit.Title(head, "Realm", normal ? WorldNames.Mortal : WorldNames.Shadow, 45f, align, realm.Tone).margin = new Vector4(27f, 18f, 27f, 0f);
        string label = normal ? NormalLabel : OtherLabel;
        int cut = label.IndexOf(" — ", System.StringComparison.Ordinal);
        string text = label.EndsWith("MAX") ? "Max level" : $"<color=#{ColorUtility.ToHtmlStringRGB(UiKit.Ink)}><b><size=23>{label.Substring(0, cut)}</size></b></color>  {label.Substring(cut + 3)} XP";
        UiKit.Text(head, "Xp", text, 20f, normal ? TextAlignmentOptions.BottomRight : TextAlignmentOptions.BottomLeft, UiKit.Ink2).margin = new Vector4(27f, 0f, 27f, 20f);
    }

    private static void BuildRow(RectTransform list, int level, Realm mortal, Realm shadow)
    {
        var row = UiKit.Fill(list, "Lv" + level);
        UiKit.Size(row, -1f, RowHeight);
        bool next = false, locked = true;
        foreach (var realm in new[] { mortal, shadow })
        {
            bool normal = realm.normal;
            bool open = level <= realm.level, isNext = level == realm.level + 1 && level <= realm.maxLevel;
            next |= isNext;
            locked &= !open;

            var half = UiKit.Rect(row, normal ? "Mortal" : "Shadow", new Vector2(normal ? 0f : 0.5f, 0f), new Vector2(normal ? 0.5f : 1f, 1f),
                new Vector2(normal ? 0f : Spine * 0.5f, 4.5f), new Vector2(normal ? -Spine * 0.5f : 0f, 0f));
            UiKit.Image(half, isNext ? new Color(realm.Tone.r, realm.Tone.g, realm.Tone.b, 0.1f) : UiKit.Half(realm.Tone));
            var cells = UiKit.Row(half, 6f, normal ? TextAnchor.MiddleRight : TextAnchor.MiddleLeft, 18, 9);
            cells.reverseArrangement = normal;
            var unlock = level <= realm.maxLevel ? ProgressionStore.Table.GetLevel(normal, level) : null;
            if (unlock != null)
            {
                var items = new List<UnlockedItem>();
                ProgressionStore.AppendUnlocks(items, unlock, normal);
                float width = Mathf.Min(117f, 610f / Mathf.Max(1, items.Count)); // up to 5 at full size
                foreach (var item in items) BuildItem(half, item, level, realm.Tone, open || isNext, width);
            }

            float x = normal ? -67.5f : 31.5f;
            var tube = UiKit.Rect(row, "Tube", new Vector2(0.5f, 0f), new Vector2(0.5f, 1f), new Vector2(x, 0f), new Vector2(x + 36f, 0f));
            UiKit.Image(tube, UiKit.Well);
            UiCubes.Create(tube, normal ? "CubeMortal" : "CubeShadow", 0f, 6f, UiCubes.From.Bottom).Set(open ? 1f : isNext ? realm.progress : 0f);
            UiKit.Image(UiKit.Rect(tube, "Shine", Vector2.zero, new Vector2(0f, 1f), Vector2.zero, new Vector2(4.5f, 0f)), new Color(0.7f, 0.89f, 1f, 0.2f));
            UiKit.Image(UiKit.Rect(tube, "Cap", Vector2.zero, new Vector2(1f, 0f), new Vector2(-4.5f, 0f), new Vector2(4.5f, 9f)), new Color32(0xd9, 0x8a, 0x2b, 255));
        }

        var stone = UiKit.Sized(row, "Level", new Vector2(81f, 63f));
        UiKit.Box(stone, next ? UiKit.Gold : locked ? new Color32(0x26, 0x24, 0x3a, 255) : new Color32(0x47, 0x44, 0x5f, 255));
        UiKit.Title(stone, "Text", level.ToString(), 42f, TextAlignmentOptions.Center, next ? UiKit.DarkInk : locked ? LockedInk : UiKit.Ink);
    }

    private static void BuildItem(RectTransform parent, UnlockedItem item, int level, Color tone, bool visible, float width)
    {
        var cell = UiKit.Fill(parent, "Item");
        UiKit.Size(cell, width, 145f);
        UiKit.Image(cell, Color.clear, true);

        var art = UiKit.Rect(cell, "Art", new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(-45f, -90f), new Vector2(45f, -4f));
        if (item.kind == UnlockedItem.Kind.Modifier)
        {
            if (item.IsLegendary) tone = UiKit.Gold;
            var stone = UiKit.Sized(art, "Stone", new Vector2(67.5f, 67.5f));
            UiKit.Box(stone, UiKit.PanelColor);
            UiKit.Image(UiKit.Rect(stone, "Line", Vector2.zero, new Vector2(1f, 0f), new Vector2(4.5f, 0f), new Vector2(-4.5f, 4.5f)), tone);
            var glyph = UiKit.Glyph(stone, "Core", tone, 42f);
            if (item.modifier != null && item.modifier.icon != null) glyph.sprite = item.modifier.icon;
        }
        else UiKit.Icon(art, "Icon", item.tile, item.turret, false);
        if (!visible) art.gameObject.AddComponent<CanvasGroup>().alpha = 0.4f;

        var name = UiKit.Text(cell, "Name", item.DisplayName, 18f, TextAlignmentOptions.Top, !visible ? LockedInk : item.IsLegendary ? UiKit.Gold : UiKit.Ink);
        name.rectTransform.offsetMax = new Vector2(0f, -96f);
        name.overflowMode = TextOverflowModes.Ellipsis;

        string detail = item.kind == UnlockedItem.Kind.Modifier && item.modifier != null ? "\n" + item.modifier.description : string.Empty;
        cell.gameObject.AddComponent<TooltipArea>().text = $"{item.Caption}: {item.DisplayName}\nUnlocks at Lv {level}{detail}";
    }
}
