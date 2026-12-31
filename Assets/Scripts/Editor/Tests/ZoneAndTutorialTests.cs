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

    // Each zone has to be harder and pay more than the one before, and its boss wave has to be its hardest.
    [Test]
    public void Zones_GrowInHealthAndEssences()
    {
        var data = new Dictionary<EnemyType, EnemyData>();
        foreach (var enemy in AllEnemies()) data[enemy.type] = enemy;
        float lastHealth = 0f, lastEssence = 0f;
        for (int zone = 1; zone <= 5; zone++)
        {
            float health = 0f, essence = 0f, hardest = 0f, boss = 0f;
            for (int wave = zone * 10 - 9; wave <= zone * 10; wave++)
            {
                boss = 0f;
                foreach (var step in Waves().waveRecipes.Find(w => w.waveNumber == wave).steps)
                {
                    boss += data[step.enemyType].maxHealth * step.count;
                    essence += data[step.enemyType].essenceReward * step.count;
                }
                health += boss;
                hardest = Mathf.Max(hardest, boss);
            }
            Assert.Greater(health, lastHealth * 1.3f, $"health of zone {zone}");
            Assert.Greater(essence, lastEssence, $"essences of zone {zone}");
            Assert.AreEqual(hardest, boss, $"boss wave of zone {zone}");
            lastHealth = health;
            lastEssence = essence;
        }
    }

    // Boss waves apart, no wave may be a hole next to the one before.
    [Test]
    public void NoWave_IsAHoleAfterTheOneBefore()
    {
        var data = new Dictionary<EnemyType, EnemyData>();
        foreach (var enemy in AllEnemies()) data[enemy.type] = enemy;
        float last = 0f;
        for (int wave = 11; wave < LastWave; wave++)
        {
            float health = 0f;
            foreach (var step in Waves().waveRecipes.Find(w => w.waveNumber == wave).steps) health += data[step.enemyType].maxHealth * step.count;
            if (wave % 10 != 1) Assert.Greater(health, last * 0.55f, $"wave {wave}");
            last = health;
        }
    }

    // The first boss is not the hardest moment for long: zone 2 starts where it left off and keeps rising.
    [Test]
    public void ZoneTwo_KeepsRisingAfterTheFirstBoss()
    {
        var data = new Dictionary<EnemyType, EnemyData>();
        foreach (var enemy in AllEnemies()) data[enemy.type] = enemy;
        float last = 0f;
        for (int wave = 10; wave <= 20; wave++)
        {
            float health = 0f;
            foreach (var step in Waves().waveRecipes.Find(w => w.waveNumber == wave).steps) health += data[step.enemyType].maxHealth * step.count;
            Assert.Greater(health, last * 0.9f, $"wave {wave}");
            last = health;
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

    // A build leaves uninitialized memory in the ambient probe of a scene without baked light: the first
    // zone came out with inverted colours after the first run.
    [Test]
    public void TheAmbientOfAZoneIgnoresTheProbe()
    {
        var oldProbe = RenderSettings.ambientProbe;
        var oldMode = RenderSettings.ambientMode;
        Color oldSky = RenderSettings.ambientSkyColor, oldSide = RenderSettings.ambientEquatorColor, oldGround = RenderSettings.ambientGroundColor;
        var garbage = new UnityEngine.Rendering.SphericalHarmonicsL2();
        for (int i = 0; i < 9; i++) { garbage[0, i] = -3e26f; garbage[1, i] = 1e30f; }
        var looks = ScriptableObject.CreateInstance<ZoneLookSO>();
        looks.zones = new[] { new ZoneLook() };
        var go = new GameObject("Zones");
        try
        {
            RenderSettings.ambientProbe = garbage;
            const System.Reflection.BindingFlags hidden = System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance;
            go.SetActive(false);
            var zones = go.AddComponent<ZoneController>();
            typeof(ZoneController).GetField("looks", hidden).SetValue(zones, looks);
            typeof(ZoneController).GetMethod("Awake", hidden).Invoke(zones, null);
            typeof(ZoneController).GetMethod("ApplyLight", hidden).Invoke(zones, null);

            foreach (var c in new[] { RenderSettings.ambientSkyColor, RenderSettings.ambientEquatorColor, RenderSettings.ambientGroundColor })
                for (int i = 0; i < 3; i++) Assert.That(c[i], Is.InRange(0.2f, 0.8f), c.ToString());
        }
        finally
        {
            typeof(ZoneController).GetProperty("Instance").GetSetMethod(true).Invoke(null, new object[] { null });
            UnityEngine.Object.DestroyImmediate(go);
            UnityEngine.Object.DestroyImmediate(looks);
            RenderSettings.ambientProbe = oldProbe;
            RenderSettings.ambientMode = oldMode;
            RenderSettings.ambientSkyColor = oldSky; RenderSettings.ambientEquatorColor = oldSide; RenderSettings.ambientGroundColor = oldGround;
        }
    }
}
