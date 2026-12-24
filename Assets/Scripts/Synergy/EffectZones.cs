using System;
using System.Collections.Generic;
using UnityEngine;

/// <summary>What happens on the border between two different effects.</summary>
[Flags]
public enum TileClash
{
    None = 0,
    Steam = 1,
    Chain = 2,
    Burst = 4,
    Cut = 8
}

/// <summary>
/// Path cells of the same effect that touch by a side form a zone, and two zones of different effects may clash.
/// Same rules as synergyRules.js in Enemy Studio. No scene objects here, so a preview can ask "what if".
/// </summary>
public sealed class EffectZones
{
    public sealed class Zone
    {
        public TileEffectKind kind;
        public readonly List<Vector2Int> cells = new();
        /// <summary>Size for the bonus.</summary>
        public int Tier => TierOf(cells.Count);
        /// <summary>Size for the look: one tile alone already joins its cells.</summary>
        public int LookTier => cells.Count >= 4 ? 2 : cells.Count >= 2 ? 1 : 0;
    }

    public struct Border
    {
        public Vector2Int cell;
        public Vector2Int dir;
        public TileClash clash;
    }

    public static readonly Vector2Int[] Sides = { new(0, -1), new(0, 1), new(1, 0), new(-1, 0) };
    public static readonly Vector2Int[] Around = { new(0, -1), new(0, 1), new(1, 0), new(-1, 0), new(1, -1), new(-1, -1), new(1, 1), new(-1, 1) };

    private readonly Dictionary<Vector2Int, Zone> zones = new();

    public IEnumerable<Vector2Int> Cells => zones.Keys;

    public EffectZones(IReadOnlyDictionary<Vector2Int, TileEffectKind> cells)
    {
        foreach (var start in cells)
        {
            if (zones.ContainsKey(start.Key)) continue;
            var zone = new Zone { kind = start.Value };
            zone.cells.Add(start.Key);
            zones[start.Key] = zone;
            for (int i = 0; i < zone.cells.Count; i++)
                foreach (var side in Sides)
                {
                    var next = zone.cells[i] + side;
                    if (zones.ContainsKey(next) || !cells.TryGetValue(next, out var kind) || kind != zone.kind) continue;
                    zones[next] = zone;
                    zone.cells.Add(next);
                }
        }
    }

    public Zone At(Vector2Int cell) => zones.TryGetValue(cell, out var zone) ? zone : null;

    /// <summary>Cells that a zone needs for the second and the third bonus. The synergy table sets them. A straight tile has 5.</summary>
    public static int MidCells = 10, BigCells = 20;

    public static int TierOf(int cells) => cells >= BigCells ? 2 : cells >= MidCells ? 1 : 0;

    public TileClash ClashBetween(Vector2Int a, Vector2Int b)
    {
        var from = At(a);
        var to = At(b);
        return from == null || to == null ? TileClash.None : ClashOf(from.kind, to.kind);
    }

    public static TileClash ClashOf(TileEffectKind a, TileEffectKind b)
    {
        bool Pair(TileEffectKind x, TileEffectKind y) => a == x && b == y || a == y && b == x;
        if (Pair(TileEffectKind.Dps, TileEffectKind.Slow)) return TileClash.Steam;
        if (Pair(TileEffectKind.Stun, TileEffectKind.Slow)) return TileClash.Chain;
        if (Pair(TileEffectKind.Dps, TileEffectKind.AntiHeal)) return TileClash.Burst;
        if (Pair(TileEffectKind.Stun, TileEffectKind.AntiHeal)) return TileClash.Cut;
        return TileClash.None;
    }

    /// <summary>Every clash of a cell with its four sides.</summary>
    public TileClash ClashesAt(Vector2Int cell)
    {
        var all = TileClash.None;
        foreach (var side in Sides) all |= ClashBetween(cell, cell + side);
        return all;
    }

    /// <summary>Each border comes once.</summary>
    public List<Border> Borders()
    {
        var list = new List<Border>();
        foreach (var cell in zones.Keys)
            foreach (var dir in new[] { Vector2Int.right, Vector2Int.up })
            {
                var clash = ClashBetween(cell, cell + dir);
                if (clash != TileClash.None) list.Add(new Border { cell = cell, dir = dir, clash = clash });
            }
        return list;
    }

    /// <summary>The effect a cell shows, in the order that PrefabSelector uses. False for the plain road.</summary>
    public static bool TryKind(TileLayout.PathModifiers mods, out TileEffectKind kind)
    {
        kind = mods.exposure ? TileEffectKind.Exposure
            : mods.antiHeal ? TileEffectKind.AntiHeal
            : mods.stun > 0f ? TileEffectKind.Stun
            : mods.slow > 0f ? TileEffectKind.Slow
            : TileEffectKind.Dps;
        return mods.exposure || mods.antiHeal || mods.stun > 0f || mods.slow > 0f || mods.dps > 0f;
    }
}
