using System.Collections.Generic;
using NUnit.Framework;
using UnityEngine;
using World = ShiftingWorldMechanic.World;

// EditMode tests for the logic that writes the player's save (ProgressionStore)
// and for the per-step wave count shared by WaveManager and SpawnManager.
public class ProgressionAndWaveTests
{
    // Keys ProgressionStore and LoadoutStore write. Backed up and restored so the tests never touch the real save.
    private static readonly string[] Keys =
    {
        "Progress_XP_Normal", "Progress_XP_Other", "Progress_Migrated", "Progress_MaxCollapse", "Progress_ClampedToTable",
        "Progress_Milestone_" + ProgressionStore.MilestoneBossZone1,
        "Progress_Milestone_" + ProgressionStore.MilestoneBossZone2,
        "Progress_Milestone_" + ProgressionStore.MilestoneVictory,
        "TotalBlueEssences", "TotalRedEssences", "Loadout_Tiles", "Loadout_Turrets"
    };

    private readonly Dictionary<string, string> backup = new Dictionary<string, string>();

    [SetUp]
    public void SetUp()
    {
        backup.Clear();
        foreach (var k in Keys)
            if (PlayerPrefs.HasKey(k)) backup[k] = PlayerPrefs.GetString(k, null) ?? PlayerPrefs.GetInt(k).ToString();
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
            if (int.TryParse(kv.Value, out int i)) PlayerPrefs.SetInt(kv.Key, i);
            else PlayerPrefs.SetString(kv.Key, kv.Value);
        }
        PlayerPrefs.Save();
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
    public void Xp_IsCappedAtMaxLevel()
    {
        ProgressionStore.RecordRun(int.MaxValue / 2, 0, false, null, 0);

        Assert.AreEqual(ProgressionStore.MaxXp(World.Normal), ProgressionStore.GetXp(World.Normal));
        Assert.IsTrue(ProgressionStore.IsMaxLevel(World.Normal));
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
