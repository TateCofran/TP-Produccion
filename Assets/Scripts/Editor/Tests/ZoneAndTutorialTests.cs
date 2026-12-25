using System;
using System.Collections.Generic;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;

// Shrines, zones 4 and 5, the final battle and the texts of the tips.
public class ZoneAndTutorialTests
{
    private const int LastWave = 51;

    private static IEnumerable<EnemyData> AllEnemies()
    {
        foreach (var guid in AssetDatabase.FindAssets("t:EnemyData"))
            yield return AssetDatabase.LoadAssetAtPath<EnemyData>(AssetDatabase.GUIDToAssetPath(guid));
    }

    private static WaveRecipeList Waves()
    {
        var guids = AssetDatabase.FindAssets("t:WaveRecipeList");
        Assert.IsNotEmpty(guids);
        return AssetDatabase.LoadAssetAtPath<WaveRecipeList>(AssetDatabase.GUIDToAssetPath(guids[0]));
    }

    [TestCase(EnemyType.Minion, 1)]
    [TestCase(EnemyType.Boss3, 3)]
    [TestCase(EnemyType.Minion4, 4)]
    [TestCase(EnemyType.Boss5, 5)]
    public void EnemyTypes_KnowTheirZone(EnemyType type, int zone) => Assert.AreEqual(zone, EnemyTypes.Zone(type));

    [TestCase(1, false)]
    [TestCase(10, true)]
    [TestCase(40, true)]
    [TestCase(50, true)]
    public void BossWaves_CloseEveryZone(int wave, bool boss) => Assert.AreEqual(boss, WaveManager.IsBossWave(wave));

    [Test]
    public void TheKing_ComesOnlyInTheLastWave()
    {
        foreach (var recipe in Waves().waveRecipes)
            Assert.AreEqual(recipe.waveNumber == LastWave, recipe.steps.Exists(s => s.enemyType == EnemyType.FinalBoss), $"wave {recipe.waveNumber}");
    }

    [Test]
    public void EveryWave_HasEnemiesThatExist()
    {
        var known = new HashSet<EnemyType>();
        foreach (var data in AllEnemies()) known.Add(data.type);
        var waves = Waves();
        for (int i = 1; i <= LastWave; i++)
        {
            var recipe = waves.waveRecipes.Find(w => w.waveNumber == i);
            Assert.IsNotNull(recipe, $"wave {i}");
            Assert.IsNotEmpty(recipe.steps, $"wave {i}");
            foreach (var step in recipe.steps)
            {
                Assert.Greater(step.count, 0, $"wave {i}");
                Assert.IsTrue(known.Contains(step.enemyType), $"wave {i}: {step.enemyType}");
            }
        }
    }

    [TestCase("ShrineForge")]
    [TestCase("ShrineWatchtower")]
    [TestCase("ShrineGraveyard")]
    [TestCase("ShrineObelisk")]
    [TestCase("BossLair")]
    public void Shrine_CanFall(string id)
    {
        var prefab = UnityEditor.AssetDatabase.LoadAssetAtPath<GameObject>($"Assets/Prefabs/Shrines/{id}.prefab");
        var animator = prefab.GetComponentInChildren<Animator>(true);
        var controller = (UnityEditor.Animations.AnimatorController)animator.runtimeAnimatorController;
        var fall = System.Array.Find(controller.layers[0].stateMachine.states, s => s.state.name == "Destroy").state;
        Assert.IsNotNull(fall);
        Assert.AreEqual(Shrine.CollapseSeconds, fall.motion.averageDuration, 0.3f);
        Assert.IsFalse(fall.motion.isLooping);
        var ruins = System.Array.Find(animator.GetComponentsInChildren<Transform>(true), t => t.name == "Ruins");
        Assert.IsNotNull(ruins);
        Assert.Greater(ruins.childCount, 20);
    }

    [Test]
    public void ReleasedArea_IsFreeAgain()
    {
        var go = new GameObject("Grid");
        try
        {
            var grid = go.AddComponent<SpatialPartitioner>();
            var size = new Vector3(5f, 0f, 5f);
            var a = new PlacedTile { aabbMin = Vector3.zero, aabbMax = size };
            var b = new PlacedTile { aabbMin = size, aabbMax = size * 2f };
            grid.AddToSpatialGrid(a, -2);
            grid.AddToSpatialGrid(b, -3);
            grid.RemoveFromSpatialGrid(-2);
            Assert.IsFalse(grid.OverlapsAnyOptimized(a.aabbMin, a.aabbMax));
            Assert.IsTrue(grid.OverlapsAnyOptimized(b.aabbMin, b.aabbMax));
        }
        finally { UnityEngine.Object.DestroyImmediate(go); }
    }

    // A tile of 5x5 beside a shrine, one that only touches a corner and one with a hole between them
    [TestCase(5f, 0f, true)]
    [TestCase(5f, 4f, true)]
    [TestCase(5f, 5f, false)]
    [TestCase(10f, 0f, false)]
    public void Shrine_WakesUpOnlyWithASharedSide(float x, float z, bool expected)
    {
        var size = new Vector3(5f, 0f, 5f);
        var tile = new Vector3(x, 0f, z);
        Assert.AreEqual(expected, ShrineSystem.Touches(Vector3.zero, size, tile, tile + size, 0f));
    }

    [Test]
    public void EveryTip_HasTitleAndText()
    {
        foreach (FirstTimeTips.Tip tip in Enum.GetValues(typeof(FirstTimeTips.Tip)))
        {
            var (title, text) = FirstTimeTips.TextOf(tip);
            Assert.IsNotEmpty(title, tip.ToString());
            Assert.IsNotEmpty(text, tip.ToString());
        }
    }
}
