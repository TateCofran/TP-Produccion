using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;

/// <summary>The collection. Everything unlocked goes to the run, and only what the player turned off is saved.</summary>
public static class LoadoutStore
{
    private const string TilesOffKey = "Collection_TilesOff";
    private const string TurretsOffKey = "Collection_TurretsOff";

    public static int MinPerColumn => ProgressionSettingsSO.Instance != null ? ProgressionSettingsSO.Instance.minPerColumn : 3;

    /// <summary>What can show up in the run, in the order it is unlocked.</summary>
    public static void Load(out List<TileLayout> tiles, out List<TurretDataSO> turrets)
    {
        tiles = On(ProgressionStore.GetUnlockedTiles(), TilesOffKey, TileId);
        turrets = On(ProgressionStore.GetUnlockedTurrets(), TurretsOffKey, TurretId);
    }

    /// <summary>False when it can't be turned off, because too few would stay on.</summary>
    public static bool Toggle(TileLayout tile) => Toggle(ProgressionStore.GetUnlockedTiles(), tile, TilesOffKey, TileId);
    public static bool Toggle(TurretDataSO turret) => Toggle(ProgressionStore.GetUnlockedTurrets(), turret, TurretsOffKey, TurretId);

    public static void TurnAllOn(bool tiles)
    {
        PlayerPrefs.DeleteKey(tiles ? TilesOffKey : TurretsOffKey);
        PlayerPrefs.Save();
    }

    private static List<T> On<T>(List<T> unlocked, string key, Func<T, string> id)
    {
        var off = PlayerPrefs.GetString(key, string.Empty).Split(',');
        // A save from another version could leave too few: the first ones go back on
        int missing = MinPerColumn - unlocked.Count(p => !off.Contains(id(p)));
        return unlocked.Where(p => !off.Contains(id(p)) || missing-- > 0).ToList();
    }

    private static bool Toggle<T>(List<T> unlocked, T piece, string key, Func<T, string> id)
    {
        if (!unlocked.Contains(piece)) return false;
        var on = On(unlocked, key, id);
        if (!on.Contains(piece)) on.Add(piece);
        else if (on.Count > MinPerColumn) on.Remove(piece);
        else return false;
        PlayerPrefs.SetString(key, string.Join(",", unlocked.Except(on).Select(id)));
        PlayerPrefs.Save();
        return true;
    }

    public static void Clear()
    {
        PlayerPrefs.DeleteKey(TilesOffKey);
        PlayerPrefs.DeleteKey(TurretsOffKey);
    }

    private static string TileId(TileLayout tile) => tile.name;

    public static string TurretId(TurretDataSO turret)
    {
        return turret == null ? string.Empty : !string.IsNullOrEmpty(turret.id) ? turret.id : turret.name;
    }
}
