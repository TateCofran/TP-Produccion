using System.Collections.Generic;
using UnityEngine;
using World = ShiftingWorldMechanic.World;

public class UnlockedItem
{
    public enum Kind { Tile, Turret, Modifier }

    public Kind kind;
    public TileLayout tile;
    public TurretDataSO turret;
    public ModifierSO modifier;
    public int level;
    public bool normalBar;

    public string DisplayName
    {
        get
        {
            switch (kind)
            {
                case Kind.Tile: return tile != null ? tile.DisplayName : "?";
                case Kind.Turret: return turret != null ? (!string.IsNullOrEmpty(turret.displayName) ? turret.displayName : turret.name) : "?";
                default: return modifier != null ? modifier.displayName : "?";
            }
        }
    }

    public string Caption => kind == Kind.Tile ? "New tile" : kind == Kind.Turret ? "New turret" : "New modifier";
    public bool IsLegendary => kind == Kind.Modifier && modifier != null && GameModifiersManager.IsLegendary(modifier.category);
}

public class MilestoneReward
{
    public string id;
    public string label;
    public int xp;
}

public class RunProgressResult
{
    public int blueGained;
    public int redGained;
    public int normalXpAfterEssences;
    public int otherXpAfterEssences;
    public List<MilestoneReward> milestones = new List<MilestoneReward>();
    public int collapseLevel;
    public bool won;
    public int collapseUnlocked = -1;
    public int normalXpBefore;
    public int normalXpAfter;
    public int otherXpBefore;
    public int otherXpAfter;
    public List<int> normalLevelsGained = new List<int>();
    public List<int> otherLevelsGained = new List<int>();
    public List<UnlockedItem> unlocked = new List<UnlockedItem>();
}

public static class ProgressionStore
{
    private const string NormalXpKey = "Progress_XP_Normal";
    private const string OtherXpKey = "Progress_XP_Other";
    private const string MigratedKey = "Progress_Migrated";
    private const string LegacyBlueKey = "TotalBlueEssences";
    private const string LegacyRedKey = "TotalRedEssences";
    private const string MilestonePrefix = "Progress_Milestone_";
    private const string MaxCollapseKey = "Progress_MaxCollapse";
    private const string ClampedKey = "Progress_ClampedToTable";
    public const string PendingRunKey = "Progress_PendingRun";

    public const string MilestoneBossZone1 = "first_boss_zone1";
    public const string MilestoneBossZone2 = "first_boss_zone2";
    public const string MilestoneBossZone3 = "first_boss_zone3";
    public const string MilestoneBossZone4 = "first_boss_zone4";
    public const string MilestoneBossZone5 = "first_boss_zone5";
    public const string MilestoneVictory = "first_victory";
    private static readonly string[] AllMilestones = { MilestoneBossZone1, MilestoneBossZone2, MilestoneBossZone3, MilestoneBossZone4, MilestoneBossZone5, MilestoneVictory };
    public const int DefaultMaxCollapse = 10;

    public static RunProgressResult LastRun { get; private set; }
    /// <summary>The interrupted run paid when the game opened, until the menu tells the player.</summary>
    public static RunProgressResult Recovered { get; private set; }

    public static void ForgetRecovered() => Recovered = null;

    private static ProgressionSettingsSO Settings => ProgressionSettingsSO.Instance;
    public static UnlockTableSO Table => Settings != null ? Settings.unlockTable : null;
    public static XpCurveSO Curve => Settings != null ? Settings.xpCurve : null;

    private static string KeyFor(World mode) => mode == World.Normal ? NormalXpKey : OtherXpKey;

    private static bool prefsChecked;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetStatics()
    {
        prefsChecked = false;
        Recovered = null;
    }

    private static void EnsurePrefsReady()
    {
        if (prefsChecked) return;
        EnsureMigrated();
        EnsureClampedToTable();
        prefsChecked = Table != null && Curve != null;
        if (prefsChecked) ClaimPendingRun();
    }

    /// <summary>What the run has earned so far, in case the game closes before it ends. Totals, not what is new: each wave replaces the one before.</summary>
    public static void SavePendingRun(int blue, int red, IEnumerable<string> reachedMilestones)
    {
        EnsurePrefsReady(); // a run that was cut before is paid first
        PlayerPrefs.SetString(PendingRunKey, $"{Mathf.Max(0, blue)}|{Mathf.Max(0, red)}|{string.Join(",", reachedMilestones)}");
        PlayerPrefs.Save();
    }

    /// <summary>Pays a run that never got to its end. Not during a run: its levels would change what the run offers.</summary>
    public static bool ClaimPendingRun()
    {
        EnsurePrefsReady();
        var parts = PlayerPrefs.GetString(PendingRunKey, string.Empty).Split('|');
        if (parts.Length != 3 || !int.TryParse(parts[0], out int blue) || !int.TryParse(parts[1], out int red)) return false;
        Recovered = RecordRun(blue, red, false, parts[2].Split(','), 0);
        Log.Info(nameof(ProgressionStore), $"Paid an interrupted run: Normal {blue}, Other {red}");
        return true;
    }

    public static void EnsureMigrated()
    {
        if (PlayerPrefs.GetInt(MigratedKey, 0) == 1) return;
        int blue = PlayerPrefs.GetInt(LegacyBlueKey, 0);
        int red = PlayerPrefs.GetInt(LegacyRedKey, 0);
        if (blue > 0) PlayerPrefs.SetInt(NormalXpKey, PlayerPrefs.GetInt(NormalXpKey, 0) + blue);
        if (red > 0) PlayerPrefs.SetInt(OtherXpKey, PlayerPrefs.GetInt(OtherXpKey, 0) + red);
        PlayerPrefs.DeleteKey(LegacyBlueKey);
        PlayerPrefs.DeleteKey(LegacyRedKey);
        PlayerPrefs.SetInt(MigratedKey, 1);
        PlayerPrefs.Save();
        if (blue > 0 || red > 0) Log.Info(nameof(ProgressionStore), $"Migrated legacy essences to XP: Normal {blue}, Other {red}");
    }

    public static int GetXp(World mode)
    {
        EnsurePrefsReady();
        return PlayerPrefs.GetInt(KeyFor(mode), 0);
    }

    public static int GetLevel(World mode) => LevelForXp(GetXp(mode), out _, out _);

    public static int MaxLevel(World mode)
    {
        var table = Table;
        if (table == null) return int.MaxValue;
        return Mathf.Max(1, mode == World.Normal ? table.MaxNormalLevel : table.MaxOtherLevel);
    }

    public static int GlobalMaxLevel
    {
        get
        {
            var table = Table;
            if (table == null) return int.MaxValue;
            return Mathf.Max(1, Mathf.Max(table.MaxNormalLevel, table.MaxOtherLevel));
        }
    }

    public static int MaxXp(World mode)
    {
        var curve = Curve;
        int max = MaxLevel(mode);
        if (curve == null || max == int.MaxValue) return int.MaxValue;
        return curve.TotalXpForLevel(max);
    }

    public static bool IsMaxLevel(World mode) => GetLevel(mode) >= MaxLevel(mode);

    private static void EnsureClampedToTable()
    {
        if (PlayerPrefs.GetInt(ClampedKey, 0) == 1 || Table == null || Curve == null) return;
        foreach (World mode in new[] { World.Normal, World.Other })
        {
            int xp = PlayerPrefs.GetInt(KeyFor(mode), 0);
            int max = MaxXp(mode);
            if (xp > max)
            {
                PlayerPrefs.SetInt(KeyFor(mode), max);
                Log.Info(nameof(ProgressionStore), $"{mode} XP clamped from {xp} to {max} (max level {MaxLevel(mode)})");
            }
        }
        PlayerPrefs.SetInt(ClampedKey, 1);
        PlayerPrefs.Save();
    }

    public static int LevelForXp(int xp, out int into, out int needed)
    {
        var curve = Curve;
        if (curve == null)
        {
            into = 0;
            needed = 1;
            return 1;
        }
        int level = curve.LevelForXp(xp, out into, out needed);
        int max = GlobalMaxLevel;
        if (level >= max)
        {
            level = max;
            needed = Mathf.Max(1, curve.XpToNext(max));
            into = needed;
        }
        return level;
    }

    public static bool IsMilestoneDone(string id) => PlayerPrefs.GetInt(MilestonePrefix + id, 0) == 1;

    public static int MilestoneXp => Settings != null ? Settings.milestoneXp : 300;

    public static string MilestoneLabel(string id)
    {
        switch (id)
        {
            case MilestoneBossZone1: return "First time: Goblin King defeated";
            case MilestoneBossZone2: return "First time: Necromancer defeated";
            case MilestoneBossZone3: return "First time: Fallen Angel defeated";
            case MilestoneBossZone4: return "First time: Forge Tyrant defeated";
            case MilestoneBossZone5: return "First time: The Devourer defeated";
            case MilestoneVictory: return "First time: Victory";
            default: return "First time: " + id;
        }
    }

    public static CollapseTableSO CollapseTable => Settings != null ? Settings.collapseTable : null;
    public static int CollapseCap => CollapseTable != null ? CollapseTable.maxLevel : DefaultMaxCollapse;

    public static int MaxCollapseUnlocked => Mathf.Clamp(PlayerPrefs.GetInt(MaxCollapseKey, 0), 0, CollapseCap);

    private static int UnlockNextCollapse(int wonAt)
    {
        int current = MaxCollapseUnlocked;
        if (wonAt < current || current >= CollapseCap) return -1;
        int next = Mathf.Min(CollapseCap, wonAt + 1);
        if (next <= current) return -1;
        PlayerPrefs.SetInt(MaxCollapseKey, next);
        PlayerPrefs.Save();
        Log.Info(nameof(ProgressionStore), $"Collapse {next} unlocked");
        return next;
    }

    public static List<int> AddXp(World mode, int amount)
    {
        var gained = new List<int>();
        if (amount <= 0) return gained;
        int before = GetXp(mode);
        int levelBefore = LevelForXp(before, out _, out _);
        long sum = (long)before + amount;
        int after = (int)System.Math.Min(sum, (long)MaxXp(mode));
        PlayerPrefs.SetInt(KeyFor(mode), after);
        PlayerPrefs.Save();
        int levelAfter = LevelForXp(after, out _, out _);
        for (int l = levelBefore + 1; l <= levelAfter; l++) gained.Add(l);
        if (gained.Count > 0) Log.Info(nameof(ProgressionStore), $"{mode} bar reached level {levelAfter}");
        return gained;
    }

    public static RunProgressResult RecordRun(int blue, int red, bool won, ICollection<string> reachedMilestones, int collapseLevel)
    {
        EnsurePrefsReady();
        PlayerPrefs.DeleteKey(PendingRunKey); // these totals already include it
        var result = new RunProgressResult
        {
            blueGained = Mathf.Max(0, blue),
            redGained = Mathf.Max(0, red),
            normalXpBefore = GetXp(World.Normal),
            otherXpBefore = GetXp(World.Other),
            won = won,
            collapseLevel = collapseLevel
        };
        result.normalLevelsGained = AddXp(World.Normal, result.blueGained);
        result.otherLevelsGained = AddXp(World.Other, result.redGained);
        result.normalXpAfterEssences = GetXp(World.Normal);
        result.otherXpAfterEssences = GetXp(World.Other);

        if (reachedMilestones != null)
        {
            foreach (string id in AllMilestones)
            {
                if (!reachedMilestones.Contains(id) || IsMilestoneDone(id)) continue;
                PlayerPrefs.SetInt(MilestonePrefix + id, 1);
                int xp = MilestoneXp;
                result.milestones.Add(new MilestoneReward { id = id, label = MilestoneLabel(id), xp = xp });
                result.normalLevelsGained.AddRange(AddXp(World.Normal, xp));
                result.otherLevelsGained.AddRange(AddXp(World.Other, xp));
                Log.Info(nameof(ProgressionStore), $"Milestone {id} reached: +{xp} XP to both bars");
            }
            PlayerPrefs.Save();
        }

        if (won) result.collapseUnlocked = UnlockNextCollapse(collapseLevel);
        PlayerPrefs.Save();

        result.normalXpAfter = GetXp(World.Normal);
        result.otherXpAfter = GetXp(World.Other);

        var table = Table;
        if (table != null)
        {
            foreach (int l in result.normalLevelsGained) AppendUnlocks(result.unlocked, table.GetLevel(true, l), true);
            foreach (int l in result.otherLevelsGained) AppendUnlocks(result.unlocked, table.GetLevel(false, l), false);
        }

        LastRun = result;
        return result;
    }

    public static void AppendUnlocks(List<UnlockedItem> list, UnlockLevel level, bool normalBar)
    {
        if (level == null) return;
        foreach (var t in level.tiles) if (t != null) list.Add(new UnlockedItem { kind = UnlockedItem.Kind.Tile, tile = t, level = level.level, normalBar = normalBar });
        foreach (var t in level.turrets) if (t != null) list.Add(new UnlockedItem { kind = UnlockedItem.Kind.Turret, turret = t, level = level.level, normalBar = normalBar });
        foreach (var m in level.modifiers) if (m != null) list.Add(new UnlockedItem { kind = UnlockedItem.Kind.Modifier, modifier = m, level = level.level, normalBar = normalBar });
    }

    public static int RequiredLevel(TileLayout tile) => Table != null ? Table.LevelOf(tile) : 1;
    public static int RequiredLevel(TurretDataSO turret) => Table != null ? Table.LevelOf(turret) : 1;

    public static bool IsUnlocked(TileLayout tile)
    {
        if (tile == null) return false;
        if (Table == null) return true;
        int req = Table.LevelOf(tile);
        return req >= 1 && GetLevel(World.Normal) >= req;
    }

    public static bool IsUnlocked(TurretDataSO turret)
    {
        if (turret == null) return false;
        if (Table == null) return true;
        int req = Table.LevelOf(turret);
        return req >= 1 && GetLevel(World.Other) >= req;
    }

    public static bool IsUnlocked(ModifierSO modifier)
    {
        if (modifier == null) return false;
        if (Table == null) return true;
        int req = Table.LevelOf(modifier);
        if (req < 0) return true;
        bool normal = Table.IsNormalModifier(modifier);
        return GetLevel(normal ? World.Normal : World.Other) >= req;
    }

    public static List<TileLayout> GetUnlockedTiles()
    {
        var result = new List<TileLayout>();
        if (Table == null) return result;
        foreach (var t in Table.AllTiles()) if (!result.Contains(t) && IsUnlocked(t)) result.Add(t);
        return result;
    }

    public static List<TurretDataSO> GetUnlockedTurrets()
    {
        var result = new List<TurretDataSO>();
        if (Table == null) return result;
        foreach (var t in Table.AllTurrets()) if (!result.Contains(t) && IsUnlocked(t)) result.Add(t);
        return result;
    }

    public static List<ModifierSO> GetUnlockedModifiers(ModifierCategory category)
    {
        var result = new List<ModifierSO>();
        var manager = GameModifiersManager.Instance;
        if (manager == null) return result;
        IReadOnlyList<ModifierSO> pool;
        switch (category)
        {
            case ModifierCategory.OtherWorld: pool = manager.OtherPool; break;
            case ModifierCategory.LegendaryNormal: pool = manager.LegendaryNormalPool; break;
            case ModifierCategory.LegendaryOther: pool = manager.LegendaryOtherPool; break;
            default: pool = manager.NormalPool; break;
        }
        foreach (var m in pool) if (m != null && IsUnlocked(m)) result.Add(m);
        return result;
    }

    /// <summary>A new player: levels, unlocks, Collapse, collection, tutorial and tips. The options stay.</summary>
    public static void ResetAll()
    {
        PlayerPrefs.DeleteKey(NormalXpKey);
        PlayerPrefs.DeleteKey(OtherXpKey);
        PlayerPrefs.DeleteKey(MaxCollapseKey);
        PlayerPrefs.DeleteKey(PendingRunKey);
        foreach (string id in AllMilestones)
            PlayerPrefs.DeleteKey(MilestonePrefix + id);
        PlayerPrefs.SetInt(MigratedKey, 1);
        prefsChecked = false;
        LoadoutStore.Clear();
        RunLoadout.Reset();
        RunLoadout.CollapseLevel = 0;
        PlayerPrefs.DeleteKey(LoadoutPanelUI.CollapseKey);
        TutorialProgress.Clear();
        FirstTimeTips.ResetSeen();
        PlayerPrefs.Save();
        LastRun = null;
        Recovered = null;
    }
}
