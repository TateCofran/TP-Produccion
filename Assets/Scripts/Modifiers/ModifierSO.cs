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

    [Header("Loadout Requirements")]
    [Tooltip("Offered only if the run loadout has at least one of these turrets. Empty means no requirement.")]
    public TurretType[] requiresAnyTurret = new TurretType[0];
    [Tooltip("Offered only if the run loadout has at least one tile with one of these effects. Empty means no requirement.")]
    public TileEffectKind[] requiresAnyTileEffect = new TileEffectKind[0];
    [Tooltip("Offered only if the run loadout has at least one tile without effects.")]
    public bool requiresBasicTile;

    public string Name => displayName;
    public string Description => description;
    public ModifierCategory Category => category;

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
