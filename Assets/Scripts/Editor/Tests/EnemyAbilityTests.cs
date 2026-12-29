using System.Collections.Generic;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;

// EditMode tests for the enemy ability rules, and that the prefabs do what their description says.
public class EnemyAbilityTests
{
    private GameObject go;

    [SetUp]
    public void SetUp() => go = new GameObject("Enemy test");

    [TearDown]
    public void TearDown() => Object.DestroyImmediate(go);

    [Test]
    public void SlowStillAppliesWithABigSpeedBuff()
    {
        var effects = go.AddComponent<EnemyEffects>();
        effects.AddSpeedMultiplier(this, 300f);
        Assert.AreEqual(2f, effects.CurrentSpeedMultiplier, 0.001f);
        effects.ApplySlow(0.5f, 10f);
        Assert.AreEqual(1f, effects.CurrentSpeedMultiplier, 0.001f);
    }

    [Test]
    public void AWeakSlowDoesNotExtendAStrongOne()
    {
        var slows = new SlowStack();
        slows.Add(0.7f, 0.3f, 0f);
        slows.Add(0.2f, 5f, 0f);
        Assert.AreEqual(0.7f, slows.At(0.2f));
        Assert.AreEqual(0.2f, slows.At(1f));
        Assert.AreEqual(0f, slows.At(6f));
        for (int i = 0; i < 50; i++) slows.Add(0.35f, 10f + i, 7f);
        Assert.AreEqual(1, slows.Count);
    }

    // One hit burns its damage. A hit per second ends up doing its damage per second.
    [TestCase(1, 4f, 4f)]
    [TestCase(30, 100f, 120f)]
    public void BurnGrowsWithTheHits(int hits, float min, float max)
    {
        float left = 0f, total = 0f;
        for (int second = 0; second < (hits == 1 ? 10 : hits); second++)
        {
            if (second < hits) left += 4f;
            float tick = FireTurret.TickDamage(left, 4f, 0.33f);
            left -= tick;
            total += tick;
        }
        Assert.GreaterOrEqual(total, min - 0.01f);
        Assert.LessOrEqual(total, max + 0.01f);
    }

    [TestCase(0f, false)]
    [TestCase(20f, true)]
    [TestCase(30f, false)]
    public void LowHealthShieldNeedsToBeAlive(float health, bool shielded)
    {
        var hp = go.AddComponent<EnemyHealth>();
        hp.Initialize(100f, 0f);
        var ability = go.AddComponent<Ability_ShieldOnLowHP>();
        ability.Initialize(new AbilityContext { Health = hp, Transform = go.transform });
        ability.OnDamaged(0f, health, null);
        Assert.AreEqual(shielded, hp.HasHealthShield);
    }

    [Test]
    public void HealSaysWhetherItHealed()
    {
        var hp = go.AddComponent<EnemyHealth>();
        hp.Initialize(100f, 0f);
        Assert.IsFalse(hp.Heal(10f));
        hp.SetCurrentHealth(50f);
        Assert.IsTrue(hp.Heal(10f));
        Assert.AreEqual(60f, hp.GetCurrentHealth());
    }

    [Test]
    public void RouteFromWalksTheCornersAndKeepsTheEnd()
    {
        var route = new List<Vector3> { Vector3.zero, new Vector3(2, 0, 0), new Vector3(2, 0, 4) };
        CollectionAssert.AreEqual(new[] { new Vector3(2, 0, 1), route[2] }, Ability_LinkedShield.RouteFrom(route[0], route, 0, 3f));
        var far = Ability_LinkedShield.RouteFrom(route[0], route, 0, 99f);
        Assert.AreEqual(2, far.Count);
        Assert.Less(far[0].z, 4f);
    }

    [TestCase("EnemyFastPrefab", "Ability_SprintOnLowHP", "multiplier", 2f)]
    [TestCase("EnemyHeavyPrefab", "Ability_SpeedAura", "speedMultiplier", 1.5f)]
    [TestCase("EnemyMiniBossPrefab", "Ability_ShieldOnLowHP", "thresholdPercent", 0.25f)]
    [TestCase("EnemyMiniBossPrefab", "Ability_ShieldOnLowHP", "hpMultiplier", 2f)]
    [TestCase("EnemyBossPrefab", "Ability_SpawnMinionsPeriodic", "countPerWave", 3f)]
    [TestCase("EnemyBossPrefab", "Ability_SpawnMinionsPeriodic", "periodSeconds", 5f)]
    [TestCase("Zone2/EnemyFastPrefab2", "Ability_SprintOnLowHP", "multiplier", 2f)]
    [TestCase("Zone2/EnemyHeavyPrefab2", "Ability_ShieldAuraHpBoost", "hpMultiplier", 1.5f)]
    [TestCase("Zone2/EnemyMiniBossPrefab2", "Ability_SecondLifeBerserk", "revivePercent", 0.5f)]
    [TestCase("Zone2/EnemyBossPrefab2", "Ability_LinkedShield", "minionCount", 5f)]
    [TestCase("Zone3/EnemyFastPrefab3", "Ability_SprintOnLowHP", "multiplier", 2f)]
    [TestCase("Zone3/DirectEnemy3", "Ability_HealOnAllyDeath", "healPercent", 0.15f)]
    [TestCase("Zone3/EnemyHeavyPrefab3", "Ability_HealAura", "healPercentOfMaxHP", 0.1f)]
    [TestCase("Zone3/EnemyMiniBossPrefab3", "Ability_SpawnOnDeath", "countOnDeath", 3f)]
    [TestCase("Zone3/EnemyMiniBossPrefab3", "Ability_SpawnOnDeath", "spawnType", (float)EnemyType.Minion3)]
    [TestCase("Zone3/EnemyBossPrefab3", "Ability_DisableTowersEMP", "disableDuration", 10f)]
    [TestCase("Zone3/EnemyBossPrefab3", "Ability_DestroyRandomTurretOnLowHP", "hpThresholdPercent", 0.25f)]
    public void PrefabMatchesItsDescription(string prefab, string ability, string field, float expected)
    {
        var asset = AssetDatabase.LoadAssetAtPath<GameObject>($"Assets/Prefabs/Enemies/{prefab}.prefab");
        var component = asset.GetComponent(ability);
        Assert.IsNotNull(component, ability);
        var property = new SerializedObject(component).FindProperty(field);
        float value = property.propertyType == SerializedPropertyType.Float ? property.floatValue : property.intValue;
        Assert.AreEqual(expected, value, 0.0001f);
    }
}
