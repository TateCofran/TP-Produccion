using System.Collections.Generic;
using UnityEngine;

// Graft: opens a new exit on a tile that is already on the board.
public partial class GridGenerator
{
    private struct GraftSpot
    {
        public string label;
        public int tileIndex;
        public List<Vector2Int> branch;
        public Vector3 exitWorld;
        public Vector2Int dirOut;
    }

    // The first tile is the door of the core
    private const int FirstGraftableTile = 1;

    private List<GraftSpot> FindGraftSpots()
    {
        var spots = new List<GraftSpot>();
        for (int i = FirstGraftableTile; i < chain.Count; i++)
        {
            var tile = chain.Get(i);
            if (tile.layout == null) continue;
            foreach (var side in TileLayout.OrthoDirs)
            {
                var branch = tile.layout.FindBranch(side);
                if (branch == null || !BranchIsFree(tile, branch)) continue;

                var dirOut = ClampToOrtho(orient.ApplyToDir(side, tile.rotSteps, tile.flipped));
                if (!RoomBehind(tile, dirOut)) continue;
                spots.Add(new GraftSpot
                {
                    label = $"{i}:{side.x},{side.y}",
                    tileIndex = i,
                    branch = branch,
                    exitWorld = CellWorld(tile, branch[0]),
                    dirOut = dirOut
                });
            }
        }
        return spots;
    }

    private Vector3 CellWorld(in PlacedTile tile, Vector2Int cell)
        => tile.worldOrigin + orient.CellToWorldLocal(cell, tile.layout, tile.rotSteps, tile.flipped);

    /// <summary>Where a cell of a tile that is not placed yet would be.</summary>
    public Vector3 CellWorld(in TilePlacementInfo info, Vector2Int cell)
        => info.origin + orient.CellToWorldLocal(cell, info.layout, info.rotSteps, info.flip) + pathCellOffset;

    /// <summary>A whole tile has to fit after the new exit.</summary>
    private bool RoomBehind(in PlacedTile tile, Vector2Int dirOut)
    {
        Vector3 size = tile.aabbMax - tile.aabbMin;
        var shift = new Vector3(dirOut.x * (size.x + tileGap), 0f, dirOut.y * (size.z + tileGap));
        // A bit smaller, so that the tiles at the sides do not count
        var margin = new Vector3(0.05f, 0f, 0.05f);
        return !overlap.OverlapsAny(tile.aabbMin + shift + margin, tile.aabbMax + shift - margin);
    }

    private bool BranchIsFree(in PlacedTile tile, List<Vector2Int> branch)
    {
        foreach (var cell in branch)
        {
            var go = FindCell(tile, cell);
            if (go == null || go.TryGetComponent<CellSlot>(out var slot) && slot.IsOccupied) return false;
        }
        return true;
    }

    private static Transform FindCell(in PlacedTile tile, Vector2Int cell)
    {
        if (tile.parent == null) return null;
        string suffix = $"_({cell.x},{cell.y})";
        for (int i = 0; i < tile.parent.childCount; i++)
        {
            var child = tile.parent.GetChild(i);
            if (child.gameObject.activeSelf && child.name.EndsWith(suffix)) return child;
        }
        return null;
    }

    private bool TryGetGraftPlacement(string label, out TilePlacementInfo info)
    {
        info = default;
        var spot = FindGraftSpots().Find(s => s.label == label);
        if (spot.branch == null) return false;

        var tile = chain.Get(spot.tileIndex);
        info = new TilePlacementInfo
        {
            layout = tile.layout.WithBranch(spot.branch),
            rotSteps = tile.rotSteps,
            flip = tile.flipped,
            origin = tile.worldOrigin,
            aabbMin = tile.aabbMin,
            aabbMax = tile.aabbMax,
            exitLabel = spot.label,
            exitWorld = spot.exitWorld,
            dirOut = spot.dirOut
        };
        return true;
    }

    private bool TryPreviewGraftRoute(TilePlacementInfo info, int currentCells, out int resultingCells)
    {
        resultingCells = currentCells;
        var branch = info.layout.GraftedCells;
        // The path cell that the branch touches
        Vector3 inwards = -new Vector3(info.dirOut.x, 0f, info.dirOut.y) * (branch.Count * info.layout.cellSize);
        if (TryGetRouteLength(info.exitWorld + inwards, out int distance)) resultingCells = Mathf.Min(currentCells, distance + branch.Count);
        return true;
    }

    public bool PlaceGraft(string label)
    {
        if (!TryGetGraftPlacement(label, out var info)) return false;
        int index = FindGraftSpots().Find(s => s.label == label).tileIndex;
        var tile = chain.Get(index);

        foreach (var cell in info.layout.GraftedCells)
        {
            var grass = FindCell(tile, cell);
            grass.gameObject.SetActive(false);
            Destroy(grass.gameObject);
            var path = instantiator.InstantiateCell(info.layout, cell, tile.worldOrigin, tile.rotSteps, tile.flipped, tile.parent);
            int fromThePath = info.layout.GraftedCells.Count - 1 - info.layout.GraftedCells.IndexOf(cell);
            if (placementSequencer != null) placementSequencer.PlayForCell(path, fromThePath);
        }

        tile.layout = info.layout;
        chain.Replace(index, tile);
        exits.Add(new ExitRecord { tileIndex = index, cell = info.layout.GraftedCells[0], label = string.Empty });
        ResolveBlockedExits();
        exits.Relabel();

        // The new cells take the level of the tile
        var applier = tile.parent.GetComponent<TileLevelApplier>();
        if (applier != null) applier.Initialize(applier.Layout);

        Log.Info(nameof(GridGenerator), $"Grafted a fork on tile #{index} ({tile.layout.name})");
        TutorialEventHub.RaiseTilePlaced();
        OnTilePlaced?.Invoke(tile);
        return true;
    }
}
