using System.Collections.Generic;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;

public class SynergyZoneTests
{
    private static EffectZones Zones(params (int x, int y, TileEffectKind kind)[] cells)
    {
        var map = new Dictionary<Vector2Int, TileEffectKind>();
        foreach (var c in cells) map[new Vector2Int(c.x, c.y)] = c.kind;
        return new EffectZones(map);
    }

    private static SynergyTableSO Table() => AssetDatabase.LoadAssetAtPath<SynergyTableSO>("Assets/Scriptable Object/Synergy/SynergyTable.asset");

    [Test]
    public void OnlySidesJoinAZone()
    {
        var zones = Zones((0, 0, TileEffectKind.Dps), (1, 0, TileEffectKind.Dps), (2, 1, TileEffectKind.Dps));
        Assert.AreSame(zones.At(new Vector2Int(0, 0)), zones.At(new Vector2Int(1, 0)));
        Assert.AreEqual(2, zones.At(Vector2Int.zero).cells.Count);
        Assert.AreEqual(1, zones.At(new Vector2Int(2, 1)).cells.Count);
    }

    [TestCase(1, 0, 0)]
    [TestCase(3, 0, 1)]
    [TestCase(9, 0, 2)]
    [TestCase(10, 1, 2)]
    [TestCase(19, 1, 2)]
    [TestCase(20, 2, 2)]
    public void TiersFollowTheSize(int cells, int bonus, int look)
    {
        var zone = new EffectZones.Zone();
        for (int i = 0; i < cells; i++) zone.cells.Add(new Vector2Int(i, 0));
        Assert.AreEqual(bonus, zone.Tier);
        Assert.AreEqual(look, zone.LookTier);
    }

    [Test]
    public void TableAsksForTwoAndFourTiles()
    {
        Assert.AreEqual(EffectZones.MidCells, Table().midZoneCells);
        Assert.AreEqual(EffectZones.BigCells, Table().bigZoneCells);
    }

    [TestCase(TileEffectKind.Dps, TileEffectKind.Slow, TileClash.Steam)]
    [TestCase(TileEffectKind.Slow, TileEffectKind.Stun, TileClash.Chain)]
    [TestCase(TileEffectKind.AntiHeal, TileEffectKind.Dps, TileClash.Burst)]
    [TestCase(TileEffectKind.Stun, TileEffectKind.AntiHeal, TileClash.Cut)]
    [TestCase(TileEffectKind.Dps, TileEffectKind.Stun, TileClash.None)]
    [TestCase(TileEffectKind.Slow, TileEffectKind.AntiHeal, TileClash.None)]
    public void ClashesWorkInBothDirections(TileEffectKind a, TileEffectKind b, TileClash expected)
    {
        Assert.AreEqual(expected, EffectZones.ClashOf(a, b));
        Assert.AreEqual(expected, EffectZones.ClashOf(b, a));
    }

    [Test]
    public void EachBorderComesOnce()
    {
        var zones = Zones((0, 0, TileEffectKind.Dps), (1, 0, TileEffectKind.Slow), (0, 1, TileEffectKind.Slow));
        Assert.AreEqual(2, zones.Borders().Count);
        Assert.AreEqual(TileClash.Steam, zones.ClashesAt(Vector2Int.zero));
    }

    [Test]
    public void TableGivesTheBonusBySize()
    {
        var table = Table();
        foreach (var rule in table.rules)
        {
            bool any = rule.requiredEffect == TileEffectKind.Any;
            Assert.AreEqual(1f, table.BonusMultiplier(rule, 0));
            Assert.AreEqual(any ? 1.25f : 1.5f, table.BonusMultiplier(rule, 1));
            Assert.AreEqual(any ? 1.5f : 2f, table.BonusMultiplier(rule, 2));
        }
    }

    [Test]
    public void TableHasItsMaterials()
    {
        var t = Table();
        Assert.IsNotNull(t.grassMaterial);
        Assert.IsNotNull(t.groundMaterial);
        Assert.IsNotNull(t.glowMaterial);
        Assert.IsNotNull(t.sparkMaterial);
        Assert.IsTrue(t.glowMaterial.shader.isSupported);
    }

    [Test]
    public void LabelsRoundHalfUp()
    {
        var rule = new SynergyRule { stat = SynergyStat.Damage, value = 0.15f };
        Assert.AreEqual("+23% damage", rule.LabelFor(1.5f));
        Assert.AreEqual("+30% damage", rule.LabelFor(2f));
    }

    [Test]
    public void PreviewTellsTheChange()
    {
        var rule = new SynergyRule { stat = SynergyStat.FireRate, value = 0.15f };
        var zone = new EffectZones.Zone();
        var small = new List<ActiveSynergy> { new(rule, zone, 1f) };
        var big = new List<ActiveSynergy> { new(rule, zone, 2f) };
        var none = new List<ActiveSynergy>();
        Assert.IsFalse(TileSynergyPreview.Compare(small, small, out _, out _));
        Assert.IsTrue(TileSynergyPreview.Compare(small, big, out var text, out var better));
        Assert.AreEqual("+15% to +30% fire rate", text);
        Assert.IsTrue(better);
        Assert.IsTrue(TileSynergyPreview.Compare(none, small, out text, out _));
        Assert.AreEqual("+15% fire rate", text);
    }

    [Test]
    public void EveryModelIsClosedAndSmall()
    {
        foreach (var kind in new[] { TileEffectKind.Dps, TileEffectKind.Slow, TileEffectKind.Stun, TileEffectKind.AntiHeal })
            for (int tier = 0; tier < 3; tier++)
                Check(SynergyModels.Path(kind, tier == 0 ? 0 : 5, 2, tier), 1.0001f, $"{kind} {tier}");
        foreach (var clash in new[] { TileClash.Steam, TileClash.Chain, TileClash.Burst, TileClash.Cut }) Check(SynergyModels.Clash(clash), 1.2f, clash.ToString());

        var around = new SynergyModels.Neighbour[8];
        around[2] = new SynergyModels.Neighbour { exists = true, effect = TileEffectKind.Dps, tier = 2 };
        Check(SynergyModels.Ground(around, 4), 1.0001f, "ground");
        Check(SynergyModels.Turret(new[] { TileEffectKind.Slow, TileEffectKind.Stun }, 2), 1.2f, "turret");
    }

    private static void Check(SynergyModel model, float side, string label)
    {
        var b = model.solid.bounds;
        Assert.Greater(model.solid.vertexCount, 0, label);
        Assert.LessOrEqual(Mathf.Max(b.max.x, -b.min.x, b.max.z, -b.min.z), side, label);
        Assert.Less(model.solid.vertexCount, 20000, label);
        Object.DestroyImmediate(model.solid);
        if (model.glow != null) Object.DestroyImmediate(model.glow);
    }
}
