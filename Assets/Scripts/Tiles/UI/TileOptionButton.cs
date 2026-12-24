using System;
using System.Text;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

[DisallowMultipleComponent]
public class TileOptionButton : MonoBehaviour, IPointerEnterHandler, IPointerExitHandler
{
    [Header("Refs")]
    [SerializeField] private Button button;
    [SerializeField] private RawImage preview;
    [SerializeField] private TMP_Text nameLabel;
    [SerializeField] private TMP_Text levelLabel;
    [SerializeField] private TileDupeBarUI dupeBar;
    [SerializeField] private GameObject levelUpBadge;
    [Tooltip("Optional. Shows how many path cells the layout has.")]
    [SerializeField] private TMP_Text pathLengthLabel;
    [SerializeField] private TMP_Text effectLabel;
    [SerializeField] private Image effectIcon;
    [SerializeField] private CopiesBarUI copies;
    [Tooltip("Shown when a rune makes this piece more likely.")]
    [SerializeField] private TMP_Text favoredLabel;

    private TileLayout layout;
    private TileLevelData level;

    public TileLayout Layout => layout;

    private void Awake()
    {
        if (button == null) button = GetComponent<Button>();
        if (dupeBar == null) dupeBar = GetComponentInChildren<TileDupeBarUI>(true);
    }

    public void Bind(TileLayout newLayout, TileLevelData levelData, Action onClick)
    {
        if (button == null) button = GetComponent<Button>();
        if (dupeBar == null) dupeBar = GetComponentInChildren<TileDupeBarUI>(true);

        layout = newLayout;
        level = levelData;

        if (button != null)
        {
            button.onClick.RemoveAllListeners();
            if (onClick != null) button.onClick.AddListener(() => onClick());
            button.interactable = true;
        }
        gameObject.SetActive(true);

        if (preview != null)
        {
            preview.texture = TileIconGenerator.GetArt(layout);
            preview.uvRect = new Rect(0f, 0f, 1f, 1f);
            var fitter = preview.GetComponent<AspectRatioFitter>();
            if (fitter != null && layout != null)
                fitter.aspectRatio = (float)preview.texture.width / preview.texture.height;
        }

        if (nameLabel != null) nameLabel.text = layout != null ? layout.DisplayName : string.Empty;
        if (dupeBar != null && layout != null) dupeBar.SetLayout(layout);
        bool levelable = TileDupeSystem.IsLevelable(layout);
        if (levelLabel != null) levelLabel.text = !levelable ? string.Empty : level != null ? $"Lv {level.currentLevel}" : "Lv 1";
        if (levelLabel != null && levelLabel.transform.parent.name == "Badge") levelLabel.transform.parent.gameObject.SetActive(levelable);
        if (levelUpBadge != null) levelUpBadge.SetActive(levelable && WillLevelUp(level));
        if (pathLengthLabel != null) pathLengthLabel.text = layout != null && layout.isGraft ? "Opens a placed tile, +1 lane" : layout != null ? $"{CountPathCells(layout)} path cells{(layout.IsDeadEnd ? ", closes the lane" : layout.ExtraLanes > 0 ? $", +{layout.ExtraLanes} lane" : string.Empty)}" : string.Empty;
        if (effectLabel != null && layout != null)
        {
            effectLabel.text = EffectName(layout, out var color);
            effectLabel.color = color;
            if (effectIcon != null)
            {
                effectIcon.sprite = UiKit.Sprite(EffectGlyph(layout));
                effectIcon.color = color;
            }
        }
        OfferDraw.ShowFavored(favoredLabel, layout);
        if (copies != null) copies.Show(level != null ? level.currentDupes : 0, levelable && level != null ? level.dupesRequiredForNextLevel : 0, level != null ? level.currentLevel : 1, true);
    }

    public static int GetAddedPathCells(TileLayout layout)
    {
        if (layout == null) return 0;
        if (!layout.IsInside(layout.entry) || !layout.IsPath(layout.entry)) return CountPathCells(layout);

        bool hasExit = layout.exits != null && layout.exits.Count > 0;
        var visited = new System.Collections.Generic.HashSet<Vector2Int>();
        int best = 0;
        int budget = 20000;
        LongestPath(layout, layout.entry, 1, hasExit, visited, ref best, ref budget);
        return best > 0 ? best : CountPathCells(layout);
    }

    private static void LongestPath(TileLayout layout, Vector2Int cell, int depth, bool hasExit,
        System.Collections.Generic.HashSet<Vector2Int> visited, ref int best, ref int budget)
    {
        if (--budget <= 0) return;
        visited.Add(cell);
        if (!hasExit || layout.exits.Contains(cell)) best = Mathf.Max(best, depth);

        foreach (var dir in TileLayout.OrthoDirs)
        {
            var next = cell + dir;
            if (!layout.IsPath(next) || visited.Contains(next)) continue;
            LongestPath(layout, next, depth + 1, hasExit, visited, ref best, ref budget);
        }

        visited.Remove(cell);
    }

    public static int CountPathCells(TileLayout layout)
    {
        int count = 0;
        for (int y = 0; y < layout.gridHeight; y++)
            for (int x = 0; x < layout.gridWidth; x++)
                if (layout.IsPath(new Vector2Int(x, y))) count++;
        return count;
    }

    public static string EffectGlyph(TileLayout layout)
    {
        for (int y = 0; y < layout.gridHeight; y++)
            for (int x = 0; x < layout.gridWidth; x++)
            {
                var cell = new Vector2Int(x, y);
                if (!layout.IsPath(cell)) continue;
                var mods = layout.GetPathModifiers(cell);
                if (mods.exposure) return "Eye";
                if (mods.antiHeal) return "Poison";
                if (mods.stun > 0f) return "Bolt";
                if (mods.slow > 0f) return "Snow";
                if (mods.dps > 0f) return "Fire";
            }
        return "Tile";
    }

    public static string EffectName(TileLayout layout, out Color color)
    {
        var found = new TileLayout.PathModifiers();
        for (int y = 0; y < layout.gridHeight; y++)
            for (int x = 0; x < layout.gridWidth; x++)
            {
                var cell = new Vector2Int(x, y);
                if (!layout.IsPath(cell)) continue;
                var mods = layout.GetPathModifiers(cell);
                found.dps = Mathf.Max(found.dps, mods.dps);
                found.slow = Mathf.Max(found.slow, mods.slow);
                found.stun = Mathf.Max(found.stun, mods.stun);
                found.exposure |= mods.exposure;
                found.antiHeal |= mods.antiHeal;
            }

        color = EffectPaletteSO.Current.For(found, UiKit.Ink2);
        if (layout.isGraft) return "Graft a fork";
        var names = new System.Collections.Generic.List<string>();
        if (found.dps > 0f) names.Add("Damage");
        if (found.slow > 0f) names.Add("Slow");
        if (found.stun > 0f) names.Add("Stun");
        if (found.exposure) names.Add("Exposure");
        if (found.antiHeal) names.Add("Anti-heal");
        return names.Count > 0 ? string.Join(" and ", names) : "Basic path";
    }

    public static bool WillLevelUp(TileLevelData data)
    {
        return data != null && data.dupesRequiredForNextLevel - data.currentDupes == 1;
    }

    public static string BuildTooltip(TileLayout layout, TileLevelData data)
    {
        if (layout == null) return string.Empty;

        float dps = 0f, slow = 0f, stun = 0f;
        bool exposure = false, antiHeal = false;
        for (int y = 0; y < layout.gridHeight; y++)
            for (int x = 0; x < layout.gridWidth; x++)
            {
                var cell = new Vector2Int(x, y);
                if (!layout.IsPath(cell)) continue;
                var mods = layout.GetPathModifiers(cell);
                dps = Mathf.Max(dps, mods.dps);
                slow = Mathf.Max(slow, mods.slow);
                stun = Mathf.Max(stun, mods.stun);
                exposure |= mods.exposure;
                antiHeal |= mods.antiHeal;
            }

        float lockMult = layout.activeIn != WorldAffinity.Neutral ? layout.lockedStrengthMultiplier : 1f;
        dps *= lockMult;
        slow *= lockMult;
        stun *= lockMult;

        float dmgMult = data != null ? data.damageMultiplier : 1f;
        float slowMult = data != null ? data.slowMultiplier : 1f;
        float stunMult = data != null ? data.stunMultiplier : 1f;

        var sb = new StringBuilder();
        if (dps > 0f) sb.Append($"Damage {dps * dmgMult:0.#}/s\n");
        if (slow > 0f) sb.Append($"Slow {Mathf.Min(slow * slowMult, 0.95f) * 100f:0}%\n");
        if (stun > 0f) sb.Append($"Stun {stun * stunMult:0.##}s\n");
        if (exposure) sb.Append("Exposure: enemies can be hit in any world\n");
        if (antiHeal) sb.Append("Anti-heal: blocks healing for 4s\n");
        if (layout.isGraft) sb.Append("Opens a new exit on a tile that is already placed\nThe branch has the effect of that tile\n");
        else if (sb.Length == 0) sb.Append("Basic path\n");
        if (layout.activeIn != WorldAffinity.Neutral)
            sb.Append($"Only in {WorldNames.For(layout.activeIn)} (x{layout.lockedStrengthMultiplier:0.#})\n");
        if (layout.ExtraLanes > 0) sb.Append($"+{layout.ExtraLanes} enemy lane{(layout.ExtraLanes > 1 ? "s" : "")}, +{layout.ExtraLanes * ShiftingWorldMechanic.LaneBonusPerLane * 100f:0}% build speed\n");
        if (layout.IsDeadEnd) sb.Append($"Closes this lane, +{layout.onPlaceEssenceReward} essences\n");
        if (data != null && TileDupeSystem.IsLevelable(layout)) sb.Append($"Lv {data.currentLevel} ({data.currentDupes}/{data.dupesRequiredForNextLevel})");
        return sb.ToString().TrimEnd();
    }

    public void OnPointerEnter(PointerEventData eventData)
    {
        if (layout == null) return;
        OptionTooltip.Show(BuildTooltip(layout, level), transform as RectTransform);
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
