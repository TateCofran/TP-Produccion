using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;

// Draw of the choices and what the cards say about it.
public class OfferDrawTests
{
    private GameModifiersManager manager;

    private static List<T> All<T>() where T : Object => AssetDatabase.FindAssets("t:" + typeof(T).Name).Select(g => AssetDatabase.LoadAssetAtPath<T>(AssetDatabase.GUIDToAssetPath(g))).ToList();
    private static ModifierSO Modifier(string id) => All<ModifierSO>().Single(m => m.id == id);

    [SetUp]
    public void SetUp()
    {
        manager = new GameObject("Modifiers").AddComponent<GameModifiersManager>();
        GameModifiersManager.Instance = manager;
        RunLoadout.Set(ProgressionStore.Table.AllTiles(), ProgressionStore.Table.AllTurrets());
    }

    [TearDown]
    public void TearDown()
    {
        GameModifiersManager.Instance = null;
        Object.DestroyImmediate(manager.gameObject);
        RunLoadout.Reset();
    }

    [TestCase(5, 3, 0.6f)]
    [TestCase(11, 3, 0.2727f)]
    [TestCase(3, 3, 1f)]
    public void ChanceOf_OnePieceWithTheSameWeight_IsCountOverTotal(int total, int count, float expected)
    {
        Assert.AreEqual(expected, OfferDraw.ChanceOf(Enumerable.Range(0, total).Select(i => (1f, i == 0)), count), 0.001f);
    }

    [TestCase("N16")]
    [TestCase("N17")]
    [TestCase("N18")]
    [TestCase("N19")]
    [TestCase("O17")]
    [TestCase("O18")]
    public void Odds_AreTheOnesOfTheDraw(string id)
    {
        var mod = Modifier(id);
        Assert.AreEqual(2f, mod.entries[0].value, "the card says x3");
        Assert.IsTrue(OfferDraw.IsUseful(mod));
        var favored = OfferDraw.Favored(mod);
        float then = OfferDraw.Odds(mod).Value.then;
        Assert.Greater(then, OfferDraw.Odds(mod).Value.now);

        mod.Apply(manager);
        Assert.AreEqual(then, OfferDraw.Odds(mod).Value.now, 0.001f);
        var pool = (id[0] == 'N' ? RunLoadout.Tiles.Cast<Object>() : RunLoadout.Turrets).ToList();
        var random = new System.Random(7);
        const int draws = 4000;
        int seen = 0;
        for (int i = 0; i < draws; i++)
        {
            var hand = OfferDraw.Pick(pool, 3, random.NextDouble);
            Assert.AreEqual(3, hand.Distinct().Count());
            if (hand.Any(favored.Contains)) seen++;
        }
        Assert.AreEqual(then, seen / (float)draws, 0.03f);
    }

    [TestCase("N02")]
    [TestCase("N03")]
    [TestCase("O02")]
    public void MoreCards_NeedMorePieces(string id)
    {
        var tiles = RunLoadout.Tiles.ToList();
        var turrets = RunLoadout.Turrets.ToList();
        RunLoadout.Set(tiles.Take(3), turrets.Take(3));
        Assert.IsFalse(OfferDraw.IsUseful(Modifier(id)), "the three pieces are already on the cards");
        RunLoadout.Set(tiles.Take(4), turrets.Take(4));
        Assert.IsTrue(OfferDraw.IsUseful(Modifier(id)));
    }

    [Test]
    public void NothingToFavor_IsNotOffered()
    {
        Assert.IsFalse(OfferDraw.IsUseful(Modifier("O16")), "no turret on the board");
        Assert.IsFalse(OfferDraw.IsUseful(Modifier("LO4")), "no turret on the board");
        RunLoadout.Set(RunLoadout.Tiles.ToList(), RunLoadout.Turrets.Where(t => t.affinity == WorldAffinity.Normal).ToList());
        Assert.IsFalse(OfferDraw.IsUseful(Modifier("O17")), "every turret is favored");
        Assert.IsFalse(OfferDraw.IsUseful(Modifier("O18")), "no turret is favored");
        Assert.IsTrue(OfferDraw.IsUseful(Modifier("O03")), "it is not about odds");
    }
}
