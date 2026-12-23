using System;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

/// <summary>Collection tab: what is on travels on the belts to the portal, and the shelves turn each piece on or off.</summary>
[DisallowMultipleComponent]
public class LoadoutPanelUI : MonoBehaviour
{
    private const string CollapseKey = "Loadout_Collapse";
    private const float SideWidth = 315f;
    private const int BeltSlots = 7;

    [Header("Layout")]
    [SerializeField, Min(1)] private int poolColumns = 4;
    [SerializeField] private bool dimBackground;

    private List<TileLayout> tilesOn = new List<TileLayout>();
    private List<TurretDataSO> turretsOn = new List<TurretDataSO>();

    private RectTransform root;
    private TextMeshProUGUI collapseText;
    private RectTransform detail;
    private readonly RectTransform[] pools = new RectTransform[2];
    private TileLayout focusTile;
    private TurretDataSO focusTurret;
    private string warning;
    private int collapseLevel;

    public int CollapseLevel => collapseLevel;
    public bool CollapseSelectorVisible => collapseText != null;
    private Action onStart;
    private Action onBack;
    private bool built;

    public bool DimBackground { get => dimBackground; set => dimBackground = value; }
    public bool IsOpen => root != null && gameObject.activeInHierarchy;

    private void OnEnable()
    {
        if (!built) Open(null, null);
    }

    public void Open(Action startAction, Action backAction)
    {
        onStart = startAction;
        onBack = backAction;
        warning = null;
        gameObject.SetActive(true);
        Rebuild();
    }

    public void Rebuild()
    {
        built = true;
        LoadoutStore.Load(out tilesOn, out turretsOn);
        if (root != null) Destroy(root.gameObject);

        if (dimBackground)
        {
            root = UiKit.Fill(transform, "LoadoutRoot");
            UiKit.Image(root, new Color(0f, 0f, 0f, 0.7f), true);
        }
        else
        {
            root = UiKit.Fill(transform, "LoadoutRoot");
        }

        var scroll = new[] { ScrollOf(0), ScrollOf(1) };
        var box = UiKit.HubPanel(root, "Box");

        var table = ProgressionStore.Table;
        var tiles = new List<TileLayout>();
        var turrets = new List<TurretDataSO>();
        if (table != null)
        {
            foreach (var t in table.AllTiles()) if (!tiles.Contains(t)) tiles.Add(t);
            foreach (var t in table.AllTurrets()) if (!turrets.Contains(t)) turrets.Add(t);
        }

        BuildLane(box, true);
        BuildLane(box, false);
        BuildShelf(box, true, tiles.Count, i => tiles[i], null, scroll[0]);
        BuildShelf(box, false, turrets.Count, null, i => turrets[i], scroll[1]);
        BuildSide(box);

        if (focusTile == null && focusTurret == null) focusTurret = turretsOn.Count > 0 ? turretsOn[0] : null;
        Focus(focusTile, focusTurret);
    }

    private float ScrollOf(int i) => pools[i] != null ? pools[i].anchoredPosition.y : 0f;

    /// <summary>Between the shelves: the piece under the mouse, the status and the buttons.</summary>
    private void BuildSide(RectTransform box)
    {
        // Over the end of the belts
        UiPortal.Create(UiKit.Rect(box, "Portal", new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(-112.5f, -247f), new Vector2(112.5f, -22f)), true);

        var side = UiKit.Rect(box, "Side", new Vector2(0.5f, 0f), new Vector2(0.5f, 1f), new Vector2(-SideWidth * 0.5f, 31f), new Vector2(SideWidth * 0.5f, -255f));
        var column = UiKit.Column(side, 9f);
        column.childAlignment = TextAnchor.LowerCenter;
        detail = UiKit.Fill(side, "Detail");
        UiKit.Column(detail, 5f).childAlignment = TextAnchor.UpperCenter;
        UiKit.Size(detail, -1f, -1f).flexibleHeight = 1f;

        BuildCollapseSelector(side);
        UiKit.Text(side, "Status", warning ?? "Click a piece to turn it on or off. New unlocks start on.", 19f, TextAlignmentOptions.Center, warning != null ? UiKit.Error : UiKit.Ink2);
        if (onStart == null) return;
        UiKit.Size(UiKit.Button(side, "StartButton", "Start", new Vector2(SideWidth, 66f), Confirm, true), -1f, 66f);
        UiKit.Size(UiKit.Button(side, "BackButton", "Back", new Vector2(SideWidth, 60f), Back), -1f, 60f);
    }

    private void Focus(TileLayout tile, TurretDataSO turret)
    {
        focusTile = tile;
        focusTurret = turret;
        if (detail == null || (tile == null && turret == null)) return;
        for (int i = detail.childCount - 1; i >= 0; i--) Destroy(detail.GetChild(i).gameObject);

        var art = UiKit.Fill(detail, "Art");
        UiKit.Size(art, -1f, 130f);
        UiKit.Icon(art, "Icon", tile, turret, false);
        var name = UiKit.Title(detail, "Name", NameOf(tile, turret), 42f, TextAlignmentOptions.Center, UiKit.Ink);
        name.lineSpacing = -20f;

        string text = tile != null ? TileOptionButton.BuildTooltip(tile, null) : TurretOptionButton.BuildTooltip(turret, null);
        if (turret != null) text = text.Substring(text.IndexOf('\n') + 1);
        foreach (var line in text.Split('\n'))
        {
            if (line.Length == 0) continue;
            bool stronger = turret != null && line.StartsWith("Stronger");
            UiKit.Text(detail, "Line", line, 19f, TextAlignmentOptions.Center, stronger ? EffectPaletteSO.Current.Realm(turret.affinity) : UiKit.Ink2, stronger);
        }
    }

    private static string NameOf(TileLayout tile, TurretDataSO turret) =>
        tile != null ? tile.name.Replace("Tile-", string.Empty) : TurretOptionButton.GetDisplayName(turret);

    private void BuildCollapseSelector(RectTransform side)
    {
        collapseText = null;
        int max = ProgressionStore.MaxCollapseUnlocked;
        collapseLevel = Mathf.Clamp(PlayerPrefs.GetInt(CollapseKey, 0), 0, max);
        RunLoadout.CollapseLevel = collapseLevel;
        if (max <= 0) return;

        var holder = UiKit.Fill(side, "CollapseSelector");
        UiKit.Size(holder, -1f, 54f);
        UiKit.Row(holder, 6f, TextAnchor.MiddleCenter);
        UiKit.Size(UiKit.Button(holder, "Prev", "<", new Vector2(54f, 54f), () => ChangeCollapse(-1)), 54f, 54f);
        collapseText = UiKit.Text(holder, "Label", string.Empty, 22f, TextAlignmentOptions.Center, UiKit.OtherColor, true);
        UiKit.Size(collapseText, 0f, 54f, 1f);
        UiKit.Size(UiKit.Button(holder, "Next", ">", new Vector2(54f, 54f), () => ChangeCollapse(1)), 54f, 54f);
        RefreshCollapse(holder.gameObject.AddComponent<TooltipArea>());
    }

    public void ChangeCollapse(int delta)
    {
        int max = ProgressionStore.MaxCollapseUnlocked;
        collapseLevel = Mathf.Clamp(collapseLevel + delta, 0, max);
        PlayerPrefs.SetInt(CollapseKey, collapseLevel);
        RunLoadout.CollapseLevel = collapseLevel;
        RefreshCollapse(collapseText != null ? collapseText.GetComponentInParent<TooltipArea>() : null);
    }

    private void RefreshCollapse(TooltipArea tip)
    {
        if (collapseText == null) return;
        collapseText.text = $"Collapse: {collapseLevel}";
        if (tip != null)
        {
            var table = ProgressionStore.CollapseTable;
            tip.text = table != null ? $"Collapse {collapseLevel}\n{table.Describe(collapseLevel)}" : $"Collapse {collapseLevel}";
        }
    }

    /// <summary>Cards of a choice, without runes.</summary>
    private const float Choices = 3f;

    /// <summary>What is on travels on the belt toward the portal, the newest first.</summary>
    private void BuildLane(RectTransform box, bool isTiles)
    {
        Color tone = isTiles ? UiKit.NormalColor : UiKit.OtherColor;
        var lane = UiKit.Rect(box, isTiles ? "TilesLane" : "TurretsLane", new Vector2(isTiles ? 0f : 0.5f, 1f), new Vector2(isTiles ? 0.5f : 1f, 1f),
            new Vector2(isTiles ? 22f : 94f, -222f), new Vector2(isTiles ? -94f : -22f, -22f));
        UiKit.Image(lane, UiKit.Half(tone));
        int count = isTiles ? tilesOn.Count : turretsOn.Count;
        int unlocked = isTiles ? ProgressionStore.GetUnlockedTiles().Count : ProgressionStore.GetUnlockedTurrets().Count;
        var side = isTiles ? TextAnchor.MiddleLeft : TextAnchor.MiddleRight;
        var header = UiKit.Rect(lane, "Header", new Vector2(0f, 1f), Vector2.one, new Vector2(22f, -60f), new Vector2(-22f, -12f));
        UiKit.Row(header, 15f, side).reverseArrangement = !isTiles;
        UiKit.Title(header, "Title", isTiles ? "Tiles" : "Turrets", 45f, TextAlignmentOptions.Left, tone).textWrappingMode = TextWrappingModes.NoWrap;
        UiKit.Text(header, "Count", $"{count} of {unlocked} on", 23f, TextAlignmentOptions.Left, UiKit.Ink2, true).textWrappingMode = TextWrappingModes.NoWrap;

        if (count < unlocked)
        {
            var all = UiKit.Text(header, "AllOn", "<u>Turn all on</u>", 20f, TextAlignmentOptions.Left, UiKit.Gold, true);
            all.textWrappingMode = TextWrappingModes.NoWrap;
            all.raycastTarget = true;
            all.gameObject.AddComponent<Button>().onClick.AddListener(() => TurnAllOn(isTiles));
        }
        string chance = $"Each one appears in <b><color=#{ColorUtility.ToHtmlStringRGB(UiKit.Gold)}>{Mathf.Min(100, Mathf.RoundToInt(100f * Choices / Mathf.Max(1, count)))}%</color></b> of choices";
        UiKit.Text(UiKit.Rect(lane, "Chance", new Vector2(0f, 1f), Vector2.one, new Vector2(22f, -86f), new Vector2(-22f, -58f)), "Text", chance, 19f, isTiles ? TextAlignmentOptions.Left : TextAlignmentOptions.Right, UiKit.Ink2);

        UiBelt.Create(UiKit.Rect(lane, "Belt", Vector2.zero, new Vector2(1f, 0f), new Vector2(0f, 4f), new Vector2(0f, 40f)), isTiles ? 10f : -10f);

        float step = Mathf.Min(100f, (lane.rect.width - 60f) / BeltSlots);
        int shown = count > BeltSlots ? BeltSlots - 1 : count;
        for (int s = 0; s < shown || s == shown && shown < count; s++)
        {
            // The first one is the closest to the portal
            float x = isTiles ? -40f - (s + 1) * step : 40f + s * step;
            var anchor = new Vector2(isTiles ? 1f : 0f, 0f);
            var slot = UiKit.Rect(lane, "Slot" + s, anchor, anchor, new Vector2(x + 4f, 31f), new Vector2(x + step - 4f, 112f));
            if (s == shown) UiKit.Title(slot, "More", $"+{count - shown}", 36f, TextAlignmentOptions.Center, UiKit.Ink2);
            else UiKit.Icon(slot, "Icon", isTiles ? tilesOn[count - 1 - s] : null, isTiles ? null : turretsOn[count - 1 - s], false);
        }
    }

    private void BuildShelf(RectTransform box, bool isTiles, int count, Func<int, TileLayout> tileAt, Func<int, TurretDataSO> turretAt, float scroll)
    {
        float inner = SideWidth * 0.5f + 18f;
        var area = UiKit.Rect(box, isTiles ? "TilesShelf" : "TurretsShelf", new Vector2(isTiles ? 0f : 0.5f, 0f), new Vector2(isTiles ? 0.5f : 1f, 1f),
            new Vector2(isTiles ? 22f : inner, 31f), new Vector2(isTiles ? -inner : -22f, -240f));
        UiKit.Image(UiKit.Fill(area, "Back"), new Color32(0x0f, 0x0e, 0x17, 0x99));
        var content = UiKit.Scroll(area);
        pools[isTiles ? 0 : 1] = content;
        var grid = content.gameObject.AddComponent<GridLayoutGroup>();
        grid.padding = new RectOffset(9, 9, 0, 0);
        grid.constraint = GridLayoutGroup.Constraint.FixedColumnCount;
        grid.constraintCount = poolColumns;
        grid.cellSize = new Vector2((area.rect.width - 18f) / poolColumns, 153f);

        for (int i = 0; i < count; i++)
        {
            var tile = isTiles ? tileAt(i) : null;
            var turret = isTiles ? null : turretAt(i);
            var cell = UiKit.Fill(content, "Card");
            var plank = UiKit.Image(UiKit.Rect(cell, "Plank", Vector2.zero, new Vector2(1f, 0f), Vector2.zero, new Vector2(0f, 18f)), Color.white);
            plank.sprite = UiKit.Sprite("Plank");
            plank.type = Image.Type.Tiled;
            plank.pixelsPerUnitMultiplier = 1f / VoxelArt.Block;
            if (!(isTiles ? ProgressionStore.IsUnlocked(tile) : ProgressionStore.IsUnlocked(turret)))
            {
                BuildCrate(cell, tile, turret);
                continue;
            }

            bool on = isTiles ? tilesOn.Contains(tile) : turretsOn.Contains(turret);
            AddButton(cell, tile, turret);
            var art = UiKit.Rect(cell, "Art", new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(-50f, -98f), new Vector2(50f, -8f));
            var icon = UiKit.Icon(art, "Icon", tile, turret, false);
            if (!on) icon.color = OffTint;
            var name = UiKit.Text(cell, "Name", NameOf(tile, turret), 18f, TextAlignmentOptions.Center, on ? UiKit.Ink : new Color32(0x92, 0x8e, 0xa8, 255), true);
            name.rectTransform.offsetMin = new Vector2(4f, 20f);
            name.rectTransform.offsetMax = new Vector2(-4f, -100f);
            name.enableAutoSizing = true;
            name.fontSizeMin = 13f;
            name.fontSizeMax = 18f;

            int level = ProgressionStore.GetLevel(isTiles ? ShiftingWorldMechanic.World.Normal : ShiftingWorldMechanic.World.Other);
            bool isNew = level > 1 && (isTiles ? ProgressionStore.RequiredLevel(tile) : ProgressionStore.RequiredLevel(turret)) == level;
            if (!on || isNew)
            {
                var tag = UiKit.Rect(cell, "Tag", Vector2.one, Vector2.one, new Vector2(-56f, -34f), new Vector2(-6f, -8f));
                UiKit.Box(tag, on ? UiKit.Gold : UiKit.Well);
                UiKit.Text(tag, "Text", on ? "New" : "Off", 17f, TextAlignmentOptions.Center, on ? UiKit.DarkInk : UiKit.Ink2, true);
            }

            // Effect of the tile, or realm where the turret hits harder
            Color color = Color.white;
            string glyph = isTiles ? TileOptionButton.EffectGlyph(tile) : turret.affinity == WorldAffinity.Neutral ? null : "Up";
            if (isTiles) TileOptionButton.EffectName(tile, out color);
            else if (glyph != null) color = EffectPaletteSO.Current.Realm(turret.affinity);
            if (glyph is null or "Tile") continue;
            var mark = UiKit.Glyph(cell, glyph, on ? color : color * OffTint, 26f);
            mark.rectTransform.anchorMin = mark.rectTransform.anchorMax = new Vector2(0f, 1f);
            mark.rectTransform.anchoredPosition = new Vector2(22f, -26f);
        }

        LayoutRebuilder.ForceRebuildLayoutImmediate(content);
        float hidden = Mathf.Max(0f, content.rect.height - area.rect.height);
        content.anchoredPosition = new Vector2(0f, Mathf.Clamp(scroll, 0f, hidden));
    }

    private static readonly Color OffTint = new Color(0.3f, 0.3f, 0.36f, 1f);

    private static void BuildCrate(RectTransform cell, TileLayout tile, TurretDataSO turret)
    {
        int level = tile != null ? ProgressionStore.RequiredLevel(tile) : ProgressionStore.RequiredLevel(turret);
        var ink = new Color32(0xc9, 0xb7, 0x9c, 255);
        var crate = UiKit.Rect(cell, "Crate", new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(-52f, 18f), new Vector2(52f, 122f));
        UiKit.Slab(crate, "Crate", true);
        UiKit.Glyph(crate, "Lock", ink, 27f).rectTransform.anchoredPosition = new Vector2(0f, 17f);
        UiKit.Text(crate, "Level", "Lv " + level, 19f, TextAlignmentOptions.Center, ink, true).margin = new Vector4(0f, 38f, 0f, 0f);
        crate.gameObject.AddComponent<TooltipArea>().text = $"{NameOf(tile, turret)}\nUnlocks at {(tile != null ? WorldNames.Mortal : WorldNames.Shadow)} Lv {level}";
    }

    private void AddButton(RectTransform area, TileLayout tile, TurretDataSO turret)
    {
        var button = area.gameObject.AddComponent<Button>();
        button.targetGraphic = UiKit.Image(area, Color.white, true);
        UiKit.Skin(button, null, "Block");
        if (tile != null) button.onClick.AddListener(() => ToggleTile(tile));
        else button.onClick.AddListener(() => ToggleTurret(turret));
        area.gameObject.AddComponent<HoverArea>().onEnter = () => Focus(tile, turret);
    }

    public void ToggleTile(TileLayout tile)
    {
        if (tile == null || !ProgressionStore.IsUnlocked(tile)) return;
        focusTile = tile;
        focusTurret = null;
        Saved(LoadoutStore.Toggle(tile), "tiles");
    }

    public void ToggleTurret(TurretDataSO turret)
    {
        if (turret == null || !ProgressionStore.IsUnlocked(turret)) return;
        focusTile = null;
        focusTurret = turret;
        Saved(LoadoutStore.Toggle(turret), "turrets");
    }

    public void TurnAllOn(bool tiles)
    {
        LoadoutStore.TurnAllOn(tiles);
        Saved(true, null);
    }

    /// <summary>Every change is saved at once: there is nothing to confirm.</summary>
    private void Saved(bool done, string label)
    {
        warning = done ? null : $"Keep at least {LoadoutStore.MinPerColumn} {label} on.";
        RunLoadout.Reset();
        Rebuild();
    }

    public void Confirm()
    {
        OptionTooltip.HideTooltip();
        var action = onStart;
        onStart = null;
        gameObject.SetActive(false);
        action?.Invoke();
    }

    public void Back()
    {
        OptionTooltip.HideTooltip();
        gameObject.SetActive(false);
        onBack?.Invoke();
    }
}
