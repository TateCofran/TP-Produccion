using TMPro;
using UnityEngine;
using UnityEngine.UI;

/// <summary>What a tile or a turret does, with icons and numbers. Fills a column: the Collection, the cards and the result use it.</summary>
public static class PieceFacts
{
    public static void Build(RectTransform into, TurretDataSO turret, TurretLevelData level)
    {
        if (turret == null) return;
        TurretOptionButton.ComputeStats(turret, level, out float damage, out float range, out float fireRate);

        var stats = Row(into, "Stats");
        Chip(stats, "Sword", UiKit.Ink2, $"{damage:0.#}");
        Chip(stats, "Range", UiKit.Ink2, $"{range:0.#}");
        Chip(stats, "Clock", UiKit.Ink2, fireRate > 0f ? $"{fireRate:0.##}/s" : "Aura");

        var realm = Row(into, "Realm");
        if (turret.affinity == WorldAffinity.Neutral)
        {
            var chip = Chip(realm, null, UiKit.Ink2, "Both realms", 19f);
            UiKit.Essence(chip, true, 24f).transform.SetAsFirstSibling();
            UiKit.Essence(chip, false, 24f).transform.SetAsFirstSibling();
        }
        else RealmChip(realm, turret.affinity, $"+{turret.affinityBonus * 100f:0}%");

        var table = SynergyService.Instance != null ? SynergyService.Instance.Table : null;
        if (table == null && ProgressionSettingsSO.Instance != null) table = ProgressionSettingsSO.Instance.synergyTable;
        if (table == null) return;
        foreach (var rule in table.RulesFor(turret.turretType)) Synergy(into, table, rule);
    }

    public static void Build(RectTransform into, TileLayout tile, TileLevelData level)
    {
        if (tile == null) return;
        var best = new TileLayout.PathModifiers();
        int cells = 0;
        for (int y = 0; y < tile.gridHeight; y++)
            for (int x = 0; x < tile.gridWidth; x++)
            {
                var cell = new Vector2Int(x, y);
                if (!tile.IsPath(cell)) continue;
                cells++;
                var mods = tile.GetPathModifiers(cell);
                best.dps = Mathf.Max(best.dps, mods.dps);
                best.slow = Mathf.Max(best.slow, mods.slow);
                best.stun = Mathf.Max(best.stun, mods.stun);
                best.exposure |= mods.exposure;
                best.antiHeal |= mods.antiHeal;
            }
        float locked = tile.activeIn != WorldAffinity.Neutral ? tile.lockedStrengthMultiplier : 1f;
        float dps = best.dps * locked * (level != null ? level.damageMultiplier : 1f);
        float slow = Mathf.Min(best.slow * locked * (level != null ? level.slowMultiplier : 1f), 0.95f);
        float stun = best.stun * locked * (level != null ? level.stunMultiplier : 1f);

        var stats = Row(into, "Stats");
        if (tile.isGraft) Chip(stats, "Fork", UiKit.Gold, "New exit on a placed tile", 19f);
        else Chip(stats, "Tile", UiKit.Ink2, cells.ToString());
        if (dps > 0f) Chip(stats, "Fire", ColorOf(TileEffectKind.Dps), $"{dps:0.#}/s");
        if (slow > 0f) Chip(stats, "Snow", ColorOf(TileEffectKind.Slow), $"{slow * 100f:0}%");
        if (stun > 0f) Chip(stats, "Bolt", ColorOf(TileEffectKind.Stun), $"{stun:0.##}s");

        if (best.exposure) Chip(Row(into, "Exposure"), "Eye", ColorOf(TileEffectKind.Exposure), "Hit from any realm", 19f);
        if (best.antiHeal) Chip(Row(into, "AntiHeal"), "Poison", ColorOf(TileEffectKind.AntiHeal), "No healing, 4s", 19f);
        if (tile.activeIn != WorldAffinity.Neutral) RealmChip(Row(into, "Realm"), tile.activeIn, "Only here");
        if (tile.ExtraLanes > 0)
        {
            var lanes = Row(into, "Lanes");
            Chip(lanes, "Fork", UiKit.Penalty, $"+{tile.ExtraLanes}");
            Chip(lanes, "Clock", UiKit.Good, $"+{tile.ExtraLanes * ShiftingWorldMechanic.LaneBonusPerLane * 100f:0}%");
        }
        if (tile.IsDeadEnd)
        {
            var end = Row(into, "DeadEnd");
            Chip(end, "Close", UiKit.Good, "Lane");
            Chip(end, "Core", UiKit.Gold, $"+{tile.onPlaceEssenceReward}");
        }
    }

    public static Color ColorOf(TileEffectKind kind) => EffectPaletteSO.Current.For(kind);

    public static string GlyphOf(TileEffectKind kind) => kind switch
    {
        TileEffectKind.Dps => "Fire",
        TileEffectKind.Slow => "Snow",
        TileEffectKind.Stun => "Bolt",
        TileEffectKind.Exposure => "Eye",
        TileEffectKind.AntiHeal => "Poison",
        TileEffectKind.WorldLockedSameWorld => "Lock",
        _ => "Tile"
    };

    /// <summary>The tile it needs beside it, what it gets, and how much with each size of the zone.</summary>
    private static void Synergy(RectTransform into, SynergyTableSO table, SynergyRule rule)
    {
        var box = UiKit.Fill(into, "Synergy");
        UiKit.Box(box, UiKit.Well);
        UiKit.Column(box, 4f, 9, 9);

        var head = Row(box, "Head");
        UiKit.Glyph(head, GlyphOf(rule.requiredEffect), ColorOf(rule.requiredEffect), 27f);
        if (rule.useAlternative) UiKit.Glyph(head, GlyphOf(rule.alternativeEffect), ColorOf(rule.alternativeEffect), 27f);
        UiKit.Glyph(head, "Play", UiKit.Ink2, 14f);
        var (glyph, name) = rule.StatLabel;
        UiKit.Glyph(head, glyph, UiKit.Ink, 22f);
        OneLine(UiKit.Text(head, "Stat", name, 19f, TextAlignmentOptions.Left, UiKit.Ink, true));

        var sizes = Row(box, "Sizes");
        int[] cells = { 1, table.midZoneCells, table.bigZoneCells };
        for (int tier = 0; tier < cells.Length; tier++)
        {
            var step = UiKit.Fill(sizes, "Size" + tier);
            UiKit.Column(step, -2f);
            UiKit.Size(step, 0f, -1f, 1f);
            UiKit.Title(step, "Value", rule.ValueFor(table.BonusMultiplier(rule, tier)), 28f, TextAlignmentOptions.Center, tier == 2 ? UiKit.Gold : UiKit.Ink);
            var need = Row(step, "Cells", 3f);
            UiKit.Glyph(need, "Tile", UiKit.Ink2, 17f);
            OneLine(UiKit.Text(need, "Count", cells[tier] + "+", 16f, TextAlignmentOptions.Left, UiKit.Ink2));
        }
    }

    private static void RealmChip(RectTransform row, WorldAffinity realm, string text)
    {
        var chip = Chip(row, null, UiKit.Ink2, text);
        chip.GetComponentInChildren<TMP_Text>().color = EffectPaletteSO.Current.Realm(realm);
        UiKit.Essence(chip, realm == WorldAffinity.Normal, 24f).transform.SetAsFirstSibling();
    }

    public static RectTransform Row(RectTransform into, string name, float spacing = 6f)
    {
        var row = UiKit.Fill(into, name);
        UiKit.Row(row, spacing, TextAnchor.MiddleCenter);
        return row;
    }

    /// <summary>Icon and number on a dark plate. The plates of a row share its width.</summary>
    public static RectTransform Chip(RectTransform row, string glyph, Color color, string value, float size = 28f)
    {
        var chip = UiKit.Fill(row, glyph ?? "Chip");
        UiKit.Box(chip, UiKit.Well);
        UiKit.Row(chip, 7f, TextAnchor.MiddleCenter, 6, 3);
        UiKit.Size(chip, 0f, 39f, 1f);
        if (glyph != null) UiKit.Glyph(chip, glyph, color, 22f);
        OneLine(size >= 24f ? UiKit.Title(chip, "Value", value, size, TextAlignmentOptions.Left, UiKit.Ink) : UiKit.Text(chip, "Value", value, size, TextAlignmentOptions.Left, UiKit.Ink));
        return chip;
    }

    private static void OneLine(TMP_Text text) => text.textWrappingMode = TextWrappingModes.NoWrap;
}
