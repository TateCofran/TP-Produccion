using System.Collections.Generic;
using UnityEngine;

[System.Serializable]
public class ModifierEntry
{
    public ModifierStat stat;
    public float value;
}

[CreateAssetMenu(menuName = "Modifiers/Modifier")]
public class ModifierSO : ScriptableObject, IGameModifier
{
    [Header("Identity")]
    public string id;
    public string displayName;
    [TextArea] public string description;
    public Sprite icon;
    public ModifierCategory category = ModifierCategory.NormalWorld;

    [Header("Effects")]
    public List<ModifierEntry> entries = new List<ModifierEntry>();

    [Header("Card")]
    [Tooltip("Big number, for example {0:+0%;-0%}. {0} is the value of the first entry, {1} the second. Empty when the effect has no number.")]
    [SerializeField] private string heroNumber;
    [Tooltip("What the number improves. The description is used when empty.")]
    [SerializeField] private string heroLabel;
    [Tooltip("What does not fit in the number.")]
    [SerializeField] private string heroMore;
    [Tooltip("What the player loses.")]
    [SerializeField] private string heroCost;
    [Tooltip("The card shows the placed turrets. Turrets or tiles in the requirements below are always shown.")]
    [SerializeField] private bool improvesTurrets;

    [Header("Requirements")]
    [Tooltip("Offered only if at least one of these turrets is on the board. Empty means no requirement.")]
    public TurretType[] requiresAnyTurret = new TurretType[0];
    [Tooltip("Offered only if the collection has at least one tile with one of these effects. Empty means no requirement.")]
    public TileEffectKind[] requiresAnyTileEffect = new TileEffectKind[0];
    [Tooltip("Offered only if the collection has at least one tile without effects.")]
    public bool requiresBasicTile;

    public string Name => displayName;
    public string Description => description;
    public ModifierCategory Category => category;

    public string HeroNumber => Fill(heroNumber);
    public string HeroLabel => string.IsNullOrEmpty(heroLabel) ? description : Fill(heroLabel);
    public string HeroMore => Fill(heroMore);
    public string HeroCost => Fill(heroCost);
    public bool ImprovesTurrets => improvesTurrets;

    /// <summary>The numbers come from the entries, so the card never says something else.</summary>
    private string Fill(string format)
    {
        if (string.IsNullOrEmpty(format)) return string.Empty;
        var values = new object[entries.Count];
        for (int i = 0; i < values.Length; i++) values[i] = entries[i].value;
        return string.Format(System.Globalization.CultureInfo.InvariantCulture, format, values);
    }

    public void Apply(GameModifiersManager manager)
    {
        if (manager == null || entries == null) return;
        foreach (var entry in entries)
        {
            if (entry == null) continue;
            manager.AddStat(entry.stat, entry.value);
        }
    }

    public string GetStackDescription(int stacks) => description;

    public bool HasLoadoutRequirements =>
        (requiresAnyTurret != null && requiresAnyTurret.Length > 0) ||
        (requiresAnyTileEffect != null && requiresAnyTileEffect.Length > 0) ||
        requiresBasicTile;

    public bool MeetsLoadout(IReadOnlyList<TurretDataSO> turrets, IReadOnlyList<TileLayout> tiles)
    {
        if (requiresAnyTurret != null && requiresAnyTurret.Length > 0)
        {
            bool found = false;
            if (turrets != null)
                foreach (var t in turrets)
                    if (t != null && System.Array.IndexOf(requiresAnyTurret, t.turretType) >= 0) { found = true; break; }
            if (!found) return false;
        }

        if (requiresAnyTileEffect != null && requiresAnyTileEffect.Length > 0)
        {
            bool found = false;
            if (tiles != null)
                foreach (var layout in tiles)
                    if (layout != null && TileHasAnyEffect(layout, requiresAnyTileEffect)) { found = true; break; }
            if (!found) return false;
        }

        if (requiresBasicTile)
        {
            bool found = false;
            if (tiles != null)
                foreach (var layout in tiles)
                    if (layout != null && !TileDupeSystem.IsLevelable(layout)) { found = true; break; }
            if (!found) return false;
        }

        return true;
    }

    public static bool TileHasAnyEffect(TileLayout layout, TileEffectKind[] kinds)
    {
        if (layout == null || kinds == null) return false;
        if (System.Array.IndexOf(kinds, TileEffectKind.Any) >= 0 && TileDupeSystem.IsLevelable(layout)) return true;
        if (System.Array.IndexOf(kinds, TileEffectKind.WorldLockedSameWorld) >= 0 && layout.activeIn != WorldAffinity.Neutral) return true;

        for (int y = 0; y < layout.gridHeight; y++)
            for (int x = 0; x < layout.gridWidth; x++)
            {
                var cell = new Vector2Int(x, y);
                if (!layout.IsPath(cell)) continue;
                var mods = layout.GetPathModifiers(cell);
                if (mods.dps > 0f && System.Array.IndexOf(kinds, TileEffectKind.Dps) >= 0) return true;
                if (mods.slow > 0f && System.Array.IndexOf(kinds, TileEffectKind.Slow) >= 0) return true;
                if (mods.stun > 0f && System.Array.IndexOf(kinds, TileEffectKind.Stun) >= 0) return true;
                if (mods.exposure && System.Array.IndexOf(kinds, TileEffectKind.Exposure) >= 0) return true;
                if (mods.antiHeal && System.Array.IndexOf(kinds, TileEffectKind.AntiHeal) >= 0) return true;
            }
        return false;
    }

    public bool Affects(ModifierStat stat)
    {
        if (entries == null) return false;
        foreach (var entry in entries)
            if (entry != null && entry.stat == stat) return true;
        return false;
    }
}
