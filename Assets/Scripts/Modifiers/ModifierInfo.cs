using System.Collections.Generic;
using UnityEngine;

/// <summary>What a modifier means for this run. Used by the cards and by the detail of the active runes.</summary>
public static class ModifierInfo
{
    public static string Kind(ModifierSO mod)
    {
        if (GameModifiersManager.IsLegendary(mod.Category)) return "Legendary";
        return mod.Category == ModifierCategory.OtherWorld ? WorldNames.Shadow : mod.Category == ModifierCategory.NormalWorld ? WorldNames.Mortal : "Both realms";
    }

    /// <summary>Percentage this modifier adds up to with the active ones. Null when no active modifier improves the same thing.</summary>
    public static string Total(ModifierSO mod)
    {
        var manager = GameModifiersManager.Instance;
        if (manager == null) return null;
        foreach (var entry in mod.entries)
        {
            // Whole numbers and seconds are not percentages
            if (Mathf.Abs(entry.value) >= 1f || entry.stat is ModifierStat.RewardZoneBonus or ModifierStat.TileStunSeconds) continue;
            float had = 0f;
            foreach (var active in manager.GetModifiers())
                if (active is ModifierSO so)
                    foreach (var other in so.entries)
                        if (other.stat == entry.stat) had += other.value;
            if (!Mathf.Approximately(had, 0f)) return (had + entry.value).ToString("+0%;-0%", System.Globalization.CultureInfo.InvariantCulture);
        }
        return null;
    }

    /// <summary>"27% → 58%" for the modifiers that change the draw. Null for the others.</summary>
    public static string Odds(ModifierSO mod)
    {
        if (OfferDraw.Odds(mod) is not { } odds) return null;
        return $"In your choices: {Mathf.RoundToInt(odds.now * 100f)}% → <b><color=#{ColorUtility.ToHtmlStringRGB(UiKit.Good)}>{Mathf.RoundToInt(odds.then * 100f)}%</color></b>";
    }

    /// <summary>Placed turrets or collection tiles it improves, or the pieces it makes more likely. Null when it does not depend on them.</summary>
    public static List<Object> Targets(ModifierSO mod)
    {
        var favored = OfferDraw.Favored(mod);
        if (favored != null) return favored;
        bool byType = mod.requiresAnyTurret != null && mod.requiresAnyTurret.Length > 0;
        bool byEffect = mod.requiresAnyTileEffect != null && mod.requiresAnyTileEffect.Length > 0;
        if (!mod.ImprovesTurrets && !byType && !byEffect && !mod.requiresBasicTile) return null;

        var found = new List<Object>();
        if (mod.ImprovesTurrets || byType)
            foreach (var data in OfferDraw.PlacedTurrets())
            {
                if (byType && System.Array.IndexOf(mod.requiresAnyTurret, data.turretType) < 0) continue;
                // Neutral turrets have no affinity bonus to keep
                if (mod.Affects(ModifierStat.Worldless) && data.affinity == WorldAffinity.Neutral) continue;
                found.Add(data);
            }
        if (byEffect || mod.requiresBasicTile)
            foreach (var tile in RunLoadout.Tiles)
                if (tile != null && (byEffect && ModifierSO.TileHasAnyEffect(tile, mod.requiresAnyTileEffect) || mod.requiresBasicTile && !TileDupeSystem.IsLevelable(tile))) found.Add(tile);
        return found;
    }

    /// <summary>Same order as the card: the number, what it improves and what it costs.</summary>
    public static (string head, string body) Detail(ModifierSO mod)
    {
        string gold = ColorUtility.ToHtmlStringRGB(UiKit.Gold), cost = ColorUtility.ToHtmlStringRGB(UiKit.Penalty), dim = ColorUtility.ToHtmlStringRGB(UiKit.Ink2);
        string head = string.IsNullOrEmpty(mod.HeroNumber) ? $"<color=#{gold}>{mod.HeroLabel}</color>" : $"<size=170%><color=#{gold}>{mod.HeroNumber}</color></size>\n{mod.HeroLabel}";
        string body = string.Empty;
        if (!string.IsNullOrEmpty(mod.HeroMore)) body += $"<color=#{dim}>{mod.HeroMore}</color>\n";
        if (!string.IsNullOrEmpty(mod.HeroCost)) body += $"<b><color=#{cost}>{mod.HeroCost}</color></b>\n";
        return (head, body + $"<b><color=#{dim}>{mod.displayName}</color></b>");
    }
}
