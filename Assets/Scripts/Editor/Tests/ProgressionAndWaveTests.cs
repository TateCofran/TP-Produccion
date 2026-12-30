using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;
using World = ShiftingWorldMechanic.World;

// EditMode tests for the logic that writes the player's save (ProgressionStore)
// and for the per-step wave count shared by WaveManager and SpawnManager.
public class ProgressionAndWaveTests
{
    // Keys ProgressionStore and LoadoutStore write. Backed up and restored so the tests never touch the real save.
    private static readonly string[] Keys = new[]
    {
        "Progress_XP_Normal", "Progress_XP_Other", "Progress_Migrated", "Progress_MaxCollapse", "Progress_ClampedToTable", ProgressionStore.PendingRunKey,
        "Progress_Milestone_" + ProgressionStore.MilestoneBossZone1,
        "Progress_Milestone_" + ProgressionStore.MilestoneBossZone2,
        "Progress_Milestone_" + ProgressionStore.MilestoneBossZone3,
        "Progress_Milestone_" + ProgressionStore.MilestoneBossZone4,
        "Progress_Milestone_" + ProgressionStore.MilestoneBossZone5,
        "Progress_Milestone_" + ProgressionStore.MilestoneVictory,
        "TotalBlueEssences", "TotalRedEssences", "Collection_TilesOff", "Collection_TurretsOff", LoadoutPanelUI.CollapseKey, "Tutorial_Completed", "Tips_Off"
    }.Concat(System.Enum.GetNames(typeof(FirstTimeTips.Tip)).Select(tip => "Tip_" + tip)).ToArray();

    private readonly Dictionary<string, object> backup = new Dictionary<string, object>();

    [SetUp]
    public void SetUp()
    {
        backup.Clear();
        foreach (var k in Keys)
            if (PlayerPrefs.HasKey(k)) backup[k] = Read(k);
        foreach (var k in Keys) PlayerPrefs.DeleteKey(k);
        ProgressionStore.ResetAll();
        Assume.That(ProgressionStore.Curve, Is.Not.Null, "Resources/ProgressionSettings needs an XP curve");
    }

    [TearDown]
    public void TearDown()
    {
        ProgressionStore.ResetAll();
        foreach (var k in Keys) PlayerPrefs.DeleteKey(k);
        foreach (var kv in backup)
        {
            if (kv.Value is int i) PlayerPrefs.SetInt(kv.Key, i);
            else if (kv.Value is float f) PlayerPrefs.SetFloat(kv.Key, f);
            else PlayerPrefs.SetString(kv.Key, (string)kv.Value);
        }
        PlayerPrefs.Save();
    }

    // PlayerPrefs does not tell the type of a key: reading it with another type returns the default value.
    private static object Read(string key)
    {
        if (PlayerPrefs.GetInt(key, 1) == PlayerPrefs.GetInt(key, 2)) return PlayerPrefs.GetInt(key);
        if (PlayerPrefs.GetFloat(key, 1f) == PlayerPrefs.GetFloat(key, 2f)) return PlayerPrefs.GetFloat(key);
        return PlayerPrefs.GetString(key);
    }

    [Test]
    public void Victory_AddsEssencesAndMilestoneOnce_AndUnlocksNextCollapse()
    {
        int milestone = ProgressionStore.MilestoneXp;
        var milestones = new HashSet<string> { ProgressionStore.MilestoneVictory };

        var first = ProgressionStore.RecordRun(120, 80, true, milestones, 0);

        Assert.AreEqual(Mathf.Min(120 + milestone, ProgressionStore.MaxXp(World.Normal)), ProgressionStore.GetXp(World.Normal));
        Assert.AreEqual(Mathf.Min(80 + milestone, ProgressionStore.MaxXp(World.Other)), ProgressionStore.GetXp(World.Other));
        Assert.AreEqual(1, first.milestones.Count);
        Assert.AreEqual(1, first.collapseUnlocked);
        Assert.AreEqual(1, ProgressionStore.MaxCollapseUnlocked);

        int normalBefore = ProgressionStore.GetXp(World.Normal);
        var second = ProgressionStore.RecordRun(10, 0, true, milestones, 0);

        Assert.AreEqual(0, second.milestones.Count, "a milestone pays only the first time");
        Assert.AreEqual(-1, second.collapseUnlocked, "winning a lower Collapse again unlocks nothing");
        Assert.AreEqual(Mathf.Min(normalBefore + 10, ProgressionStore.MaxXp(World.Normal)), ProgressionStore.GetXp(World.Normal));
    }

    [Test]
    public void SavingEachWave_PaysTheSameAsSavingOnce()
    {
        var milestones = new HashSet<string>();
        ProgressionStore.SavePendingRun(30, 10, milestones);
        milestones.Add(ProgressionStore.MilestoneBossZone1);
        ProgressionStore.SavePendingRun(70, 25, milestones);
        Assert.AreEqual(0, ProgressionStore.GetXp(World.Normal), "nothing is paid during the run");

        var result = ProgressionStore.RecordRun(90, 40, false, milestones, 0);

        Assert.AreEqual(90 + ProgressionStore.MilestoneXp, ProgressionStore.GetXp(World.Normal));
        Assert.AreEqual(40 + ProgressionStore.MilestoneXp, ProgressionStore.GetXp(World.Other));
        Assert.AreEqual(0, result.normalXpBefore, "the result shows the whole run");
        Assert.AreEqual(90, result.blueGained);
        Assert.IsFalse(ProgressionStore.ClaimPendingRun(), "a finished run leaves nothing to pay");
    }

    [Test]
    public void AnInterruptedRun_IsPaidOnce()
    {
        ProgressionStore.SavePendingRun(70, 25, new[] { ProgressionStore.MilestoneBossZone1 });

        Assert.IsTrue(ProgressionStore.ClaimPendingRun());
        Assert.IsFalse(ProgressionStore.ClaimPendingRun());
        Assert.AreEqual(70, ProgressionStore.Recovered.blueGained, "the menu tells what was recovered");

        Assert.AreEqual(70 + ProgressionStore.MilestoneXp, ProgressionStore.GetXp(World.Normal));
        Assert.AreEqual(25 + ProgressionStore.MilestoneXp, ProgressionStore.GetXp(World.Other));
        Assert.IsTrue(ProgressionStore.IsMilestoneDone(ProgressionStore.MilestoneBossZone1));
        Assert.AreEqual(0, ProgressionStore.MaxCollapseUnlocked);
    }

    [Test]
    public void WorstThreat_IsTheOneThatDamagedTheCoreMost_NotTheMostNumerous()
    {
        var many = ScriptableObject.CreateInstance<EnemyData>();
        var big = ScriptableObject.CreateInstance<EnemyData>();
        many.damageToCore = 1;
        big.damageToCore = 10;
        try
        {
            RunStats.Clear();
            Assert.IsNull(RunStats.WorstThreat);
            for (int i = 0; i < 5; i++) RunStats.AddCoreDamage(many, true);
            RunStats.AddCoreDamage(big, true);
            RunStats.AddCoreDamage(big, false);

            var worst = RunStats.WorstThreat;
            Assert.AreSame(big, worst.enemy);
            Assert.AreEqual(20, worst.damage);
            Assert.AreEqual(2, worst.arrived);
            Assert.AreEqual(1, worst.immune);
        }
        finally
        {
            RunStats.Clear();
            Object.DestroyImmediate(many);
            Object.DestroyImmediate(big);
        }
    }

    [Test]
    public void ResetAll_ForgetsTheInterruptedRun()
    {
        ProgressionStore.SavePendingRun(70, 25, new string[0]);
        ProgressionStore.ResetAll();
        Assert.IsFalse(ProgressionStore.ClaimPendingRun());
        Assert.AreEqual(0, ProgressionStore.GetXp(World.Normal));
    }

    [Test]
    public void LevelsGained_MatchTheXpCurve()
    {
        var curve = ProgressionStore.Curve;
        int toLevel3 = curve.TotalXpForLevel(3);

        var result = ProgressionStore.RecordRun(toLevel3, 0, false, null, 0);

        int expectedLevel = Mathf.Min(3, ProgressionStore.MaxLevel(World.Normal));
        Assert.AreEqual(expectedLevel, ProgressionStore.GetLevel(World.Normal));
        CollectionAssert.AreEqual(Range(2, expectedLevel), result.normalLevelsGained);
        Assert.IsEmpty(result.otherLevelsGained);
        Assert.AreEqual(-1, result.collapseUnlocked, "a loss never unlocks Collapse");
    }

    [Test]
    public void Progression_LastsSeveralVictories_AndStartsFast()
    {
        const int victory = 3900, halfZoneOne = 148; // essences of one realm, both used evenly, without elites or modifiers
        var curve = ProgressionStore.Curve;
        int milestones = 6 * ProgressionStore.MilestoneXp;
        int LevelAfter(int wins) => curve.LevelForXp(milestones + victory * wins, out _, out _);

        Assert.GreaterOrEqual(curve.LevelForXp(halfZoneOne, out _, out _), 3, "the first run already unlocks things");
        Assert.Less(LevelAfter(3), ProgressionStore.MaxLevel(World.Normal), "three victories are not the end");
        Assert.GreaterOrEqual(LevelAfter(5), ProgressionStore.MaxLevel(World.Normal), "five victories are enough");
    }

    [Test]
    public void Xp_IsCappedAtMaxLevel()
    {
        ProgressionStore.RecordRun(int.MaxValue / 2, 0, false, null, 0);

        Assert.AreEqual(ProgressionStore.MaxXp(World.Normal), ProgressionStore.GetXp(World.Normal));
        Assert.IsTrue(ProgressionStore.IsMaxLevel(World.Normal));
    }

    [Test]
    public void Collection_StartsOn_AndNeverGoesBelowTheMinimum()
    {
        ProgressionStore.RecordRun(0, int.MaxValue / 2, false, null, 0);
        var unlocked = ProgressionStore.GetUnlockedTurrets();
        LoadoutStore.Load(out _, out var on);
        CollectionAssert.AreEqual(unlocked, on, "new unlocks start on");

        int turnedOff = 0;
        foreach (var turret in unlocked) if (LoadoutStore.Toggle(turret)) turnedOff++;
        LoadoutStore.Load(out _, out on);
        Assert.AreEqual(unlocked.Count - LoadoutStore.MinPerColumn, turnedOff);
        Assert.AreEqual(LoadoutStore.MinPerColumn, on.Count);

        Assert.IsTrue(LoadoutStore.Toggle(unlocked[0]), "it can go back on");
        LoadoutStore.TurnAllOn(false);
        LoadoutStore.Load(out _, out on);
        CollectionAssert.AreEqual(unlocked, on);
    }

    [Test]
    public void Collection_AtLevelOne_IgnoresASaveThatLeavesTooFew()
    {
        PlayerPrefs.SetString("Collection_TurretsOff", string.Join(",", ProgressionStore.GetUnlockedTurrets().ConvertAll(LoadoutStore.TurretId)));
        LoadoutStore.Load(out _, out var on);
        Assert.AreEqual(LoadoutStore.MinPerColumn, on.Count);
    }

    [Test]
    public void ResetAll_LeavesANewPlayer_AndKeepsTheOptions()
    {
        PlayerPrefs.SetInt("Progress_XP_Normal", 4000);
        PlayerPrefs.SetInt("Progress_XP_Other", 4000);
        PlayerPrefs.SetInt("Progress_MaxCollapse", 3);
        PlayerPrefs.SetInt("Progress_Milestone_" + ProgressionStore.MilestoneVictory, 1);
        PlayerPrefs.SetInt(LoadoutPanelUI.CollapseKey, 2);
        PlayerPrefs.SetInt("Tip_Boss", 1);
        TutorialProgress.MarkCompleted();
        RunLoadout.CollapseLevel = 2;
        var language = Loc.Current;

        ProgressionStore.ResetAll();

        Assert.AreEqual(0, ProgressionStore.GetXp(World.Normal));
        Assert.AreEqual(0, ProgressionStore.GetXp(World.Other));
        Assert.AreEqual(1, ProgressionStore.GetLevel(World.Normal));
        Assert.AreEqual(0, ProgressionStore.MaxCollapseUnlocked);
        Assert.AreEqual(0, RunLoadout.CollapseLevel);
        Assert.IsFalse(PlayerPrefs.HasKey("Progress_Milestone_" + ProgressionStore.MilestoneVictory));
        Assert.IsFalse(PlayerPrefs.HasKey(LoadoutPanelUI.CollapseKey));
        Assert.IsFalse(TutorialProgress.IsCompleted);
        Assert.IsFalse(FirstTimeTips.Seen(FirstTimeTips.Tip.Boss));
        Assert.AreEqual(language, Loc.Current);
    }

    [TestCase(10, 1f, 10)]
    [TestCase(3, 1.5f, 5)]   // 4.5 rounds up
    [TestCase(1, 0.1f, 1)]
    [TestCase(5, 0f, 0)]
    [TestCase(-2, 1f, 0)]
    public void StepCount_RoundsUpAndNeverGoesNegative(int baseCount, float multiplier, int expected)
    {
        Assert.AreEqual(expected, WaveManager.StepCount(baseCount, multiplier));
    }

    private static List<int> Range(int from, int to)
    {
        var list = new List<int>();
        for (int i = from; i <= to; i++) list.Add(i);
        return list;
    }
}
