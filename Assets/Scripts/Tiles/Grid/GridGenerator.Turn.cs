using System.Collections.Generic;
using System.Linq;
using System.Text;
using UnityEngine;

// The player chooses which way a tile turns before placing it.
public partial class GridGenerator
{
    /// <summary>Every different way to connect a tile to an exit. The first one is what the game would choose.</summary>
    public List<TilePlacementInfo> GetPlacementsForExit(TileLayout layout, string exitLabel)
    {
        var result = new List<TilePlacementInfo>();
        if (layout == null || exits == null) return result;
        if (layout.isGraft)
        {
            if (TryGetGraftPlacement(exitLabel, out var graft)) result.Add(graft);
            return result;
        }
        if (WouldCloseLastLane(layout) || !TryGetOpenExit(exitLabel, out _, out var rec) || !TryGetExitFrame(rec, out var dirOut, out var exitWorld)) return result;

        var prevTile = chain.Get(rec.tileIndex);
        foreach (var (turned, rot, flip) in Turns(layout, dirOut, candidates, orient, allowRotations, allowFlip))
        {
            if (!TryFit(turned, rot, flip, dirOut, exitWorld, prevTile, out var origin, out var min, out var max)) continue;
            result.Add(new TilePlacementInfo
            {
                layout = turned,
                rotSteps = rot,
                flip = flip,
                origin = origin,
                aabbMin = min,
                aabbMax = max,
                exitLabel = rec.label,
                exitWorld = exitWorld,
                dirOut = dirOut
            });
        }
        return result;
    }

    /// <summary>Places a tile the way the preview showed it. False if it does not fit there any more.</summary>
    public bool PlaceTurned(TileLayout layout, TilePlacementInfo chosen)
    {
        // The map can change while the player decides, so it is calculated again
        foreach (var info in GetPlacementsForExit(layout, chosen.exitLabel))
        {
            if (info.layout != chosen.layout || info.rotSteps != chosen.rotSteps || info.flip != chosen.flip) continue;
            if (!TryGetOpenExit(chosen.exitLabel, out int global, out var rec)) return false;
            PlaceTile(global, rec, info.layout, info.rotSteps, info.flip, info.origin, info.aabbMin, info.aabbMax);
            return true;
        }
        return false;
    }

    private bool TryGetOpenExit(string label, out int global, out ExitRecord rec)
    {
        rec = default;
        int available = exits.AvailableIndexByLabel(label);
        global = available < 0 ? -1 : exits.GlobalIndexFromAvailable(available);
        if (global < 0) return false;
        rec = exits.Get(global);
        return !rec.Used && !rec.Closed;
    }

    /// <summary>Orientations that connect to a road going in that direction, without the ones that look the same.</summary>
    public static List<(TileLayout layout, int rot, bool flip)> Turns(TileLayout layout, Vector2Int dirOut, ICandidateProvider provider,
        IOrientationService orientation, bool allowRotations = true, bool allowFlip = true)
    {
        var seen = new HashSet<string>();
        return provider.GetValidCandidates(layout.Entrances(), dirOut, allowRotations, allowFlip, orientation)
            .Where(c => seen.Add(LookOf(c.layout, c.rot, c.flip, orientation))).ToList();
    }

    private static string LookOf(TileLayout layout, int rot, bool flip, IOrientationService orientation)
    {
        var cells = new List<(Vector2Int cell, TileLayout.PathModifiers mods)>();
        for (int y = 0; y < layout.gridHeight; y++)
            for (int x = 0; x < layout.gridWidth; x++)
            {
                var cell = new Vector2Int(x, y);
                if (layout.IsPath(cell)) cells.Add((orientation.ApplyToCell(cell, layout, rot, flip), layout.GetPathModifiers(cell)));
            }

        var look = new StringBuilder();
        foreach (var (cell, mods) in cells.OrderBy(c => c.cell.x).ThenBy(c => c.cell.y))
            look.Append(cell).Append(mods.dps).Append('/').Append(mods.slow).Append('/').Append(mods.stun).Append(mods.exposure).Append(mods.antiHeal);
        return look.ToString();
    }
}
