using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;

// Shape of the tiles, and forks that are grafted on a placed one.
public class TileLayoutTests
{
    private static List<TileLayout> All() => AssetDatabase.FindAssets("t:TileLayout").Select(g => AssetDatabase.LoadAssetAtPath<TileLayout>(AssetDatabase.GUIDToAssetPath(g))).ToList();
    private static TileLayout Tile(string name) => All().Single(t => t.name == name);

    [Test]
    public void EntryAndExits_AreInTheMiddleOfASide()
    {
        // Otherwise the next tile moves half a tile away and nothing fits next to it
        foreach (var tile in All().Where(t => !t.isGraft))
        {
            var sides = TileLayout.OrthoDirs.Select(tile.SideCell).ToList();
            Assert.Contains(tile.entry, sides, tile.name);
            foreach (var exit in tile.exits)
            {
                Assert.Contains(exit, sides, tile.name);
                Assert.AreEqual(1, TileLayout.OrthoDirs.Count(d => tile.IsPath(exit + d)), tile.name + ": an exit needs a single neighbour");
            }
            Assert.AreEqual(tile.exits.Count, GridGenerator.LayoutExitDistances(tile).Count, tile.name + ": every exit is reached from the entry");
        }
    }

    [Test]
    public void EveryUnlockedTile_CanBePlacedInTheGame()
    {
        foreach (var tile in ProgressionStore.Table.AllTiles()) Assert.IsNotNull(tile);
        Assert.AreEqual(1, ProgressionStore.Table.AllTiles().Count(t => t.isGraft));
    }

    [Test]
    public void Branch_OpensAnExitOnTheFreeSides()
    {
        var straight = Tile("Tile-UpDPS");
        Assert.IsNull(straight.FindBranch(Vector2Int.up), "that side is already an exit");
        Assert.IsNull(straight.FindBranch(Vector2Int.down), "that side is the entry");

        var branch = straight.FindBranch(Vector2Int.left);
        CollectionAssert.AreEqual(new[] { new Vector2Int(0, 2), new Vector2Int(1, 2) }, branch);

        var forked = straight.WithBranch(branch);
        Assert.AreEqual(2, forked.exits.Count);
        Assert.AreEqual(1, straight.exits.Count, "the asset does not change");
        Assert.IsFalse(straight.IsPath(new Vector2Int(0, 2)), "the asset does not change");
        Assert.AreEqual(straight.defaultPathMods.dps, forked.GetPathModifiers(new Vector2Int(0, 2)).dps, "the branch has the effect of the tile");
        Assert.AreSame(TileDupeSystem.KeyOf(straight), TileDupeSystem.KeyOf(forked));

        var second = forked.WithBranch(forked.FindBranch(Vector2Int.right));
        Assert.AreEqual(3, GridGenerator.LayoutExitDistances(second).Count);
        Object.DestroyImmediate(forked);
        Object.DestroyImmediate(second);
    }

    [TestCase("Tile-Up", 1)]
    [TestCase("Tile-alldirections", 1)]
    [TestCase("Tile-DeadEnd", 1)]
    [TestCase("Tile-ForkY", 1)]
    [TestCase("Tile-Ring", 1)]
    [TestCase("Tile-Left", 2)]
    [TestCase("Tile-RightDPS", 2)]
    [TestCase("Tile-LeftAntiHeal", 2)]
    [TestCase("Tile-Serpent", 2)]
    [TestCase("Tile-ForkFireIce", 2)]
    [TestCase("Tile-Up-Left", 3)]
    [TestCase("Tile-Up-RightStun", 3)]
    public void Turns_AreTheDifferentWaysToPlaceATile(string name, int expected)
    {
        var host = new GameObject("Orientation");
        try
        {
            var orientation = new OrientationAdapter(host.AddComponent<TileOrientationCalculator>());
            var tile = Tile(name);
            foreach (var road in TileLayout.OrthoDirs)
            {
                var turns = GridGenerator.Turns(tile, road, new CandidateProvider(true), orientation);
                Assert.AreEqual(expected, turns.Count, $"{name} on a road to {road}");
                foreach (var (layout, rot, flip) in turns)
                {
                    Assert.AreSame(TileDupeSystem.KeyOf(tile), TileDupeSystem.KeyOf(layout), "turning it does not make another piece");
                    Assert.AreEqual(tile.exits.Count, GridGenerator.LayoutExitDistances(layout).Count, "every exit is reached from the entry");
                    // The entry looks back to the road it comes from
                    var inside = TileLayout.OrthoDirs.Single(d => layout.IsPath(layout.entry + d));
                    if (tile.exits.Count > 0) Assert.AreEqual(road, orientation.ApplyToDir(inside, rot, flip));
                }
            }
        }
        finally
        {
            Object.DestroyImmediate(host);
        }
    }

    [Test]
    public void EndlessRoads_AlwaysOffersAFork()
    {
        var manager = new GameObject("Modifiers").AddComponent<GameModifiersManager>();
        GameModifiersManager.Instance = manager;
        try
        {
            AssetDatabase.LoadAssetAtPath<ModifierSO>(AssetDatabase.GUIDToAssetPath(AssetDatabase.FindAssets("LN4_EndlessRoads").Single())).Apply(manager);
            var random = new System.Random(3);
            var pool = ProgressionStore.Table.AllTiles().ToList();
            for (int i = 0; i < 300; i++)
            {
                var hand = OfferDraw.PickTiles(pool, 3, random.NextDouble);
                Assert.AreEqual(3, hand.Distinct().Count());
                Assert.IsTrue(hand.Any(t => t.ExtraLanes > 0));
            }
        }
        finally
        {
            GameModifiersManager.Instance = null;
            Object.DestroyImmediate(manager.gameObject);
        }
    }
}
