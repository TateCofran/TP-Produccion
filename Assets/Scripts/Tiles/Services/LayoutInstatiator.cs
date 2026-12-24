using System.Collections.Generic;
using UnityEngine;

public sealed class LayoutInstantiator : ILayoutInstantiator
{
    private readonly IPrefabSelector _prefabs;
    private readonly IOrientationService _orientation;
    private readonly ITilePoolManager _pool;
    private readonly Vector3 _grassOffset;
    private readonly Vector3 _pathOffset;

    public LayoutInstantiator(
        IPrefabSelector prefabs,
        IOrientationService orientation,
        ITilePoolManager pool,
        Vector3 grassOffset,
        Vector3 pathOffset)
    {
        _prefabs = prefabs; _orientation = orientation; _pool = pool;
        _grassOffset = grassOffset; _pathOffset = pathOffset;
    }

    public int InstantiateLayout(TileLayout layout, Vector3 worldOrigin, int rotSteps, bool flip, Transform parent)
    {
        int count = 0;

        for (int y = 0; y < layout.gridHeight; y++)
            for (int x = 0; x < layout.gridWidth; x++)
                if (InstantiateCell(layout, new Vector2Int(x, y), worldOrigin, rotSteps, flip, parent) != null) count++;

        return count;
    }

    public GameObject InstantiateCell(TileLayout layout, Vector2Int cell, Vector3 worldOrigin, int rotSteps, bool flip, Transform parent)
    {
        bool isPath = layout.IsPath(cell);
        GameObject prefab = isPath ? _prefabs.ChooseForMods(layout.GetPathModifiers(cell)) : _prefabs.Grass;
        if (!prefab) return null;

        Vector3 position = worldOrigin + _orientation.CellToWorldLocal(cell, layout, rotSteps, flip) + (isPath ? _pathOffset : _grassOffset);
        var rot = Quaternion.Euler(0f, rotSteps * 90f, 0f);
        var go = _pool != null ? _pool.GetPooledObject(prefab, position, rot, parent) : Object.Instantiate(prefab, position, rot, parent);
        go.name = $"{prefab.name}_({cell.x},{cell.y})";

        if (isPath) SetupPathCell(go, layout, cell);
        else SetupGrassCell(go, layout);
        return go;
    }

    private static void SetupGrassCell(GameObject go, TileLayout layout)
    {
        go.tag = "Cell";
        if (!go.TryGetComponent<BoxCollider>(out var col)) col = go.AddComponent<BoxCollider>();
        col.size = new Vector3(layout.cellSize, 0.9f, layout.cellSize);
        col.center = new Vector3(0f, 0.05f, 0f);
        if (!go.TryGetComponent<CellSlot>(out _)) go.AddComponent<CellSlot>();
        go.layer = LayerMask.NameToLayer("Cell");
        if (go.TryGetComponent<GrassCellVariant>(out var look)) look.Pick(go.transform.position, layout.cellSize);
    }

    private static void SetupPathCell(GameObject go, TileLayout layout, Vector2Int cell)
    {
        var mods = layout.GetPathModifiers(cell);
        if (go.TryGetComponent<PathCellEffect>(out var eff)) eff.Setup(mods, layout.activeIn, layout.lockedStrengthMultiplier);
    }
}
