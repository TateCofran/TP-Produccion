using System.Linq;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;

// The card reads its numbers from the entries of each modifier.
public class ModifierCardTests
{
    private static ModifierSO[] All() => AssetDatabase.FindAssets("t:ModifierSO").Select(g => AssetDatabase.LoadAssetAtPath<ModifierSO>(AssetDatabase.GUIDToAssetPath(g))).ToArray();

    [Test]
    public void EveryModifier_HasACardThatCanBeWritten()
    {
        var all = All();
        Assert.IsNotEmpty(all);
        foreach (var mod in all)
        {
            Assert.IsNotEmpty(mod.HeroLabel, mod.name);
            foreach (string text in new[] { mod.HeroNumber, mod.HeroLabel, mod.HeroMore, mod.HeroCost })
                Assert.IsFalse(text.Contains("{"), $"{mod.name}: {text}");
        }
    }

    [TestCase("N01", "+20%", "")]
    [TestCase("N06", "+0.3s", "")]
    [TestCase("N10", "-8%", "")]
    [TestCase("N14", "+35%", "-1 tile option")]
    [TestCase("O14", "+40%", "-3 core max health")]
    [TestCase("O15", "x2", "+30% enemies")]
    [TestCase("LO2", "-80%", "")]
    public void Card_ShowsTheNumberAndTheCost(string id, string number, string cost)
    {
        var mod = All().Single(m => m.id == id);
        Assert.AreEqual(number, mod.HeroNumber);
        Assert.AreEqual(cost, mod.HeroCost);
    }

    [Test]
    public void AffinityBonus_IsTheOneWrittenInWorldless()
    {
        string expected = All().Single(m => m.id == "LO1").HeroNumber;
        foreach (string guid in AssetDatabase.FindAssets("t:TurretDataSO"))
        {
            var turret = AssetDatabase.LoadAssetAtPath<TurretDataSO>(AssetDatabase.GUIDToAssetPath(guid));
            if (turret.affinity != WorldAffinity.Neutral) Assert.AreEqual(expected, "+" + Mathf.RoundToInt(turret.affinityBonus * 100f) + "%", turret.name);
        }
    }
}
