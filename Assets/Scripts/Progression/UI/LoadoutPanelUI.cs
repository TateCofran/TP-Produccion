using System;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

[DisallowMultipleComponent]
public class LoadoutPanelUI : MonoBehaviour
{
    private const string HintSeenKey = "Loadout_HintSeen";
    private const string CollapseKey = "Loadout_Collapse";
    private const float SideWidth = 315f;

    [Header("Layout")]
    [SerializeField, Min(1)] private int poolColumns = 4;
    [SerializeField] private bool dimBackground;

    private readonly List<TileLayout> selectedTiles = new List<TileLayout>();
    private readonly List<TurretDataSO> selectedTurrets = new List<TurretDataSO>();

    private RectTransform root;
    private Button startButton;
    private TextMeshProUGUI statusText;
    private TextMeshProUGUI collapseText;
    private RectTransform detail;
    private readonly RectTransform[] pools = new RectTransform[2];
    private TileLayout focusTile;
    private TurretDataSO focusTurret;
    private string fullMessage;
    private int collapseLevel;

    public int CollapseLevel => collapseLevel;
    public bool CollapseSelectorVisible => collapseText != null;
    private Action onStart;
    private Action onBack;
    private bool built;

    public bool DimBackground { get => dimBackground; set => dimBackground = value; }
    public bool IsOpen => root != null && gameObject.activeInHierarchy;
    public IReadOnlyList<TileLayout> SelectedTiles => selectedTiles;
    public IReadOnlyList<TurretDataSO> SelectedTurrets => selectedTurrets;
    public bool CanStart => InRange(selectedTiles.Count) && InRange(selectedTurrets.Count);

    private void OnEnable()
    {
        if (!built) Open(null, null);
    }

    public void Open(Action startAction, Action backAction)
    {
        onStart = startAction;
        onBack = backAction;
        LoadoutStore.Load(out var tiles, out var turrets);
        selectedTiles.Clear();
        selectedTiles.AddRange(tiles);
        selectedTurrets.Clear();
        selectedTurrets.AddRange(turrets);
        fullMessage = null;
        gameObject.SetActive(true);
        Rebuild();
    }

    private static bool InRange(int count) => count >= LoadoutStore.MinPerColumn && count <= LoadoutStore.MaxPerColumn;

    public void Rebuild()
    {
        built = true;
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

        if (focusTile == null && focusTurret == null) focusTurret = selectedTurrets.Count > 0 ? selectedTurrets[0] : null;
        Focus(focusTile, focusTurret);
        RefreshStatus();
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
        statusText = UiKit.Text(side, "Status", string.Empty, 19f, TextAlignmentOptions.Center, UiKit.Ink2);
        startButton = UiKit.Button(side, "StartButton", onStart != null ? "Start" : "Save", new Vector2(SideWidth, 66f), Confirm, true);
        UiKit.Size(startButton, -1f, 66f);
        if (onStart != null) UiKit.Size(UiKit.Button(side, "BackButton", "Back", new Vector2(SideWidth, 60f), Back), -1f, 60f);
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

    /// <summary>What is chosen travels on the belt toward the portal.</summary>
    private void BuildLane(RectTransform box, bool isTiles)
    {
        Color tone = isTiles ? UiKit.NormalColor : UiKit.OtherColor;
        var lane = UiKit.Rect(box, isTiles ? "TilesLane" : "TurretsLane", new Vector2(isTiles ? 0f : 0.5f, 1f), new Vector2(isTiles ? 0.5f : 1f, 1f),
            new Vector2(isTiles ? 22f : 94f, -222f), new Vector2(isTiles ? -94f : -22f, -22f));
        UiKit.Image(lane, UiKit.Half(tone));
        int count = isTiles ? selectedTiles.Count : selectedTurrets.Count;
        int max = LoadoutStore.MaxPerColumn;
        var side = isTiles ? TextAnchor.MiddleLeft : TextAnchor.MiddleRight;
        var header = UiKit.Rect(lane, "Header", new Vector2(0f, 1f), Vector2.one, new Vector2(22f, -60f), new Vector2(-22f, -12f));
        UiKit.Row(header, 15f, side).reverseArrangement = !isTiles;
        UiKit.Title(header, "Title", isTiles ? "Tiles" : "Turrets", 45f, TextAlignmentOptions.Left, tone).textWrappingMode = TextWrappingModes.NoWrap;
        UiKit.Text(header, "Count", $"{count} / {max}", 23f, TextAlignmentOptions.Left, UiKit.Ink2, true).textWrappingMode = TextWrappingModes.NoWrap;

        UiBelt.Create(UiKit.Rect(lane, "Belt", Vector2.zero, new Vector2(1f, 0f), new Vector2(0f, 4f), new Vector2(0f, 40f)), isTiles ? 10f : -10f);

        float step = Mathf.Min(125f, (lane.rect.width - 60f) / max);
        for (int s = 0; s < max; s++)
        {
            // The first one is the closest to the portal
            float x = isTiles ? -40f - (s + 1) * step : 40f + s * step;
            var anchor = new Vector2(isTiles ? 1f : 0f, 0f);
            var slot = UiKit.Rect(lane, "Slot" + s, anchor, anchor, new Vector2(x + 4f, 31f), new Vector2(x + step - 4f, 140f));
            if (s >= count)
            {
                var empty = UiKit.Rect(slot, "Empty", new Vector2(0.18f, 0.08f), new Vector2(0.82f, 0.66f), Vector2.zero, Vector2.zero);
                UiKit.Frame(empty, new Color32(0x56, 0x53, 0x6f, 255));
                continue;
            }
            AddButton(slot, isTiles ? selectedTiles[s] : null, isTiles ? null : selectedTurrets[s]);
            UiKit.Icon(slot, "Icon", isTiles ? selectedTiles[s] : null, isTiles ? null : selectedTurrets[s], false);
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

            bool selected = isTiles ? selectedTiles.Contains(tile) : selectedTurrets.Contains(turret);
            AddButton(cell, tile, turret);
            var art = UiKit.Rect(cell, "Art", new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(-50f, -98f), new Vector2(50f, -8f));
            var icon = UiKit.Icon(art, "Icon", tile, turret, selected);
            if (selected)
            {
                // It is already on the belt
                icon.color = new Color(0.22f, 0.22f, 0.28f, 1f);
                UiCubes.Dress(UiKit.Image(UiKit.Sized(art, "Chosen", new Vector2(27f, 27f)), Color.white), "CubeGold", 27f);
            }
            var name = UiKit.Text(cell, "Name", NameOf(tile, turret), 18f, TextAlignmentOptions.Center, selected ? UiKit.Gold : UiKit.Ink, true);
            name.rectTransform.offsetMin = new Vector2(4f, 20f);
            name.rectTransform.offsetMax = new Vector2(-4f, -100f);
            name.enableAutoSizing = true;
            name.fontSizeMin = 13f;
            name.fontSizeMax = 18f;

            // Effect of the tile, or realm where the turret hits harder
            Color color = Color.white;
            string glyph = isTiles ? TileOptionButton.EffectGlyph(tile) : turret.affinity == WorldAffinity.Neutral ? null : "Up";
            if (isTiles) TileOptionButton.EffectName(tile, out color);
            else if (glyph != null) color = EffectPaletteSO.Current.Realm(turret.affinity);
            if (glyph is null or "Tile") continue;
            var mark = UiKit.Glyph(cell, glyph, color, 26f);
            mark.rectTransform.anchorMin = mark.rectTransform.anchorMax = new Vector2(0f, 1f);
            mark.rectTransform.anchoredPosition = new Vector2(22f, -26f);
        }

        LayoutRebuilder.ForceRebuildLayoutImmediate(content);
        float hidden = Mathf.Max(0f, content.rect.height - area.rect.height);
        content.anchoredPosition = new Vector2(0f, Mathf.Clamp(scroll, 0f, hidden));
    }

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
        Toggle(selectedTiles, tile, "tiles");
    }

    public void ToggleTurret(TurretDataSO turret)
    {
        if (turret == null || !ProgressionStore.IsUnlocked(turret)) return;
        focusTile = null;
        focusTurret = turret;
        Toggle(selectedTurrets, turret, "turrets");
    }

    private void Toggle<T>(List<T> list, T item, string label)
    {
        fullMessage = null;
        if (list.Contains(item)) list.Remove(item);
        else if (list.Count < LoadoutStore.MaxPerColumn) list.Add(item);
        else fullMessage = $"Only {LoadoutStore.MaxPerColumn} {label}. Remove one first.";
        Rebuild();
    }

    private bool IsDirty()
    {
        LoadoutStore.Load(out var tiles, out var turrets);
        return !Same(tiles, selectedTiles) || !Same(turrets, selectedTurrets);
    }

    // The store keeps the table order, so only the content counts
    private static bool Same<T>(List<T> saved, List<T> selected) => saved.Count == selected.Count && saved.TrueForAll(selected.Contains);

    private void RefreshStatus()
    {
        bool dirty = IsDirty();
        string text = fullMessage;
        if (text == null && !CanStart)
        {
            bool tiles = !InRange(selectedTiles.Count), turrets = !InRange(selectedTurrets.Count);
            text = $"Choose at least {LoadoutStore.MinPerColumn} {(tiles && turrets ? "tiles and turrets" : tiles ? "tiles" : "turrets")}.";
        }
        if (statusText != null)
        {
            bool firstTime = onStart != null && PlayerPrefs.GetInt(HintSeenKey, 0) == 0;
            statusText.text = text ?? (firstTime ? "Only these tiles and turrets show up during the run. Pick 3 to 5 of each." : dirty ? "Unsaved changes" : "Saved");
            statusText.color = text != null ? UiKit.Error : firstTime ? UiKit.Gold : UiKit.Ink2;
        }
        if (startButton == null) return;
        startButton.interactable = CanStart && (onStart != null || dirty);
        startButton.GetComponentInChildren<TMP_Text>().color = startButton.interactable ? UiKit.DarkInk : new Color32(0x85, 0x83, 0x9a, 255);
    }

    public void Confirm()
    {
        if (!CanStart) return;
        LoadoutStore.Save(selectedTiles, selectedTurrets);
        RunLoadout.Set(selectedTiles, selectedTurrets);
        RunLoadout.CollapseLevel = collapseLevel;
        Log.Info(nameof(LoadoutPanelUI), $"Loadout saved: {selectedTiles.Count} tiles, {selectedTurrets.Count} turrets");
        OptionTooltip.HideTooltip();
        fullMessage = null;
        RefreshStatus();
        if (onStart == null) return;
        PlayerPrefs.SetInt(HintSeenKey, 1);
        PlayerPrefs.Save();
        var action = onStart;
        onStart = null;
        gameObject.SetActive(false);
        action();
    }

    public void Back()
    {
        OptionTooltip.HideTooltip();
        gameObject.SetActive(false);
        onBack?.Invoke();
    }
}
