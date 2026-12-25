using System;
using System.Collections.Generic;
using UnityEngine;

[DisallowMultipleComponent]
public class FogOfWarSystem : MonoBehaviour
{
    [Header("Refs")]
    [SerializeField] private GridGenerator grid;
    [Tooltip("Draws the fog. This component only decides which cells have it.")]
    [SerializeField] private FogVoxelRenderer voxels;

    [Header("Grid")]
    [SerializeField, Min(1)] private int radiusInTiles = 6;
    [SerializeField] private float heightOffset = 0.3f;
    [Tooltip("Small inset so neighbour tiles that only touch at the gap do not count as overlapping.")]
    [SerializeField, Min(0f)] private float overlapEpsilon = 0.01f;

    [Header("Reveal")]
    [SerializeField] private GameObject revealVfxPrefab;
    [Tooltip("Random extra delay per fog tile so the edge looks noisy.")]
    [SerializeField, Min(0f)] private float dissolveNoiseDelay = 0.08f;
    [Tooltip("Extra delay per world unit of distance from the placed tile, so the fog opens away from it.")]
    [SerializeField, Min(0f)] private float dissolveDelayPerUnit = 0.02f;

    public event Action<int> OnFogRevealed;
    public event Action OnGridInitialized;

    private readonly HashSet<Vector2Int> activeTiles = new HashSet<Vector2Int>();
    private readonly HashSet<Vector2Int> revealed = new HashSet<Vector2Int>();
    private readonly List<(Vector3 min, Vector3 max)> placedBounds = new List<(Vector3, Vector3)>();
    private readonly List<Vector2Int> toReveal = new List<Vector2Int>();

    public int DissolvingCount => voxels != null ? voxels.ClearingCount : 0;

    private bool initialized;
    private Vector3 gridOrigin;
    private float step;
    private float footprint;
    private WorldSwitchPoints essences;

    public int ActiveFogCount => activeTiles.Count;
    public bool IsInitialized => initialized;
    public float Footprint => footprint;
    public float Step => step;
    public int RadiusInTiles => radiusInTiles;
    public float FogHeight => gridOrigin.y;
    public bool IsFogged(Vector2Int index) => activeTiles.Contains(index);
    public IEnumerable<Vector2Int> FoggedIndices => activeTiles;

    private void Awake()
    {
        if (grid == null) grid = FindFirstObjectByType<GridGenerator>();
        if (voxels == null) voxels = GetComponent<FogVoxelRenderer>();
        if (voxels == null) Debug.LogError("[FogOfWarSystem] FogVoxelRenderer is missing: the fog will not be drawn");
    }

    private void OnEnable()
    {
        if (grid != null) grid.OnTilePlaced += HandleTilePlaced;
        WorldState.OnWorldChanged += HandleWorldChanged;
    }

    private void OnDisable()
    {
        if (grid != null) grid.OnTilePlaced -= HandleTilePlaced;
        WorldState.OnWorldChanged -= HandleWorldChanged;
    }

    private void Start()
    {
        if (initialized || grid == null || grid.PlacedTileCount == 0) return;

        for (int i = 0; i < grid.PlacedTileCount; i++)
            HandleTilePlaced(grid.GetPlacedTile(i));
    }

    private void HandleTilePlaced(PlacedTile tile)
    {
        placedBounds.Add((tile.aabbMin, tile.aabbMax));

        if (!initialized)
            InitializeGrid(tile);

        RevealOverlapping(tile.aabbMin, tile.aabbMax);
        EnsureRadiusAround(CenterOf(tile));
    }

    private void InitializeGrid(PlacedTile first)
    {
        footprint = grid.TileFootprint;
        step = footprint + grid.TileGap;
        Vector3 center = (first.aabbMin + first.aabbMax) * 0.5f;
        gridOrigin = new Vector3(center.x, first.aabbMin.y + heightOffset, center.z);
        initialized = true;
        if (grid.TryGetCoreBounds(out var coreMin, out var coreMax)) placedBounds.Add((coreMin, coreMax));

        if (voxels != null)
        {
            voxels.Configure(gridOrigin, step);
            voxels.SetWorld(WorldState.IsOther, true);
        }
        EnsureRadiusAround(Vector2Int.zero);
        Debug.Log($"[FogOfWarSystem] Fog grid created with {activeTiles.Count} tiles (step {step})");
        OnGridInitialized?.Invoke();
    }

    public Vector2Int CenterOf(PlacedTile tile)
    {
        Vector3 c = (tile.aabbMin + tile.aabbMax) * 0.5f;
        return WorldToIndex(c);
    }

    public Vector2Int WorldToIndex(Vector3 world)
    {
        return new Vector2Int(
            Mathf.RoundToInt((world.x - gridOrigin.x) / step),
            Mathf.RoundToInt((world.z - gridOrigin.z) / step));
    }

    public Vector3 IndexToWorld(Vector2Int index)
    {
        return new Vector3(gridOrigin.x + index.x * step, gridOrigin.y, gridOrigin.z + index.y * step);
    }

    private void EnsureRadiusAround(Vector2Int center)
    {
        for (int x = -radiusInTiles; x <= radiusInTiles; x++)
        {
            for (int z = -radiusInTiles; z <= radiusInTiles; z++)
            {
                var index = new Vector2Int(center.x + x, center.y + z);
                if (activeTiles.Contains(index) || revealed.Contains(index)) continue;

                if (OverlapsAnyPlaced(index))
                {
                    revealed.Add(index);
                    if (voxels != null) voxels.AddCell(index, true);
                    continue;
                }

                activeTiles.Add(index);
                if (voxels != null) voxels.AddCell(index, false);
            }
        }
    }

    private bool OverlapsAnyPlaced(Vector2Int index)
    {
        GetFogBounds(index, out var min, out var max);
        foreach (var (pMin, pMax) in placedBounds)
            if (Overlaps(min, max, pMin, pMax)) return true;
        return false;
    }

    public void GetFogBounds(Vector2Int index, out Vector3 min, out Vector3 max)
    {
        Vector3 c = IndexToWorld(index);
        float half = footprint * 0.5f;
        min = new Vector3(c.x - half, 0f, c.z - half);
        max = new Vector3(c.x + half, 0f, c.z + half);
    }

    public bool Overlaps(Vector3 aMin, Vector3 aMax, Vector3 bMin, Vector3 bMax)
    {
        return aMin.x + overlapEpsilon < bMax.x && aMax.x - overlapEpsilon > bMin.x
            && aMin.z + overlapEpsilon < bMax.z && aMax.z - overlapEpsilon > bMin.z;
    }

    /// <summary>Opens one cell from the start, without giving anything for it.</summary>
    public void OpenCell(Vector2Int index)
    {
        if (!activeTiles.Remove(index)) return;
        revealed.Add(index);
        if (voxels != null) voxels.Reveal(index, 0f);
    }

    /// <summary>The fog takes back a cell where there is nothing left.</summary>
    public void CoverCell(Vector2Int index)
    {
        if (!revealed.Remove(index)) return;
        activeTiles.Add(index);
        if (voxels != null) voxels.Cover(index);
    }

    public void RevealRadius(Vector3 center, float radius)
    {
        if (!initialized) return;
        var r = new Vector3(radius, 1000f, radius);
        RevealOverlapping(center - r, center + r);
    }

    public int CountFogOverlapping(Vector3 min, Vector3 max)
    {
        int count = 0;
        foreach (var index in activeTiles)
        {
            GetFogBounds(index, out var fMin, out var fMax);
            if (Overlaps(fMin, fMax, min, max)) count++;
        }
        return count;
    }

    private void RevealOverlapping(Vector3 min, Vector3 max)
    {
        toReveal.Clear();
        foreach (var index in activeTiles)
        {
            GetFogBounds(index, out var fMin, out var fMax);
            if (Overlaps(fMin, fMax, min, max)) toReveal.Add(index);
        }

        Vector3 source = (min + max) * 0.5f;
        foreach (var index in toReveal)
        {
            activeTiles.Remove(index);
            revealed.Add(index);
            if (voxels == null) continue;
            var center = IndexToWorld(index);
            float distance = Vector2.Distance(new Vector2(center.x, center.z), new Vector2(source.x, source.z));
            voxels.Reveal(index, UnityEngine.Random.Range(0f, dissolveNoiseDelay) + distance * dissolveDelayPerUnit);
        }

        if (toReveal.Count > 0)
        {
            if (revealVfxPrefab != null)
            {
                VfxPool.Spawn(revealVfxPrefab, source + Vector3.up * 0.35f, Quaternion.identity, 1.2f);
            }
            OnFogRevealed?.Invoke(toReveal.Count);
            GrantFogEssence(toReveal.Count);
        }
    }

    /// <summary>Lowers the fog where a tile is about to be placed.</summary>
    public void SetHover(Vector3 min, Vector3 max)
    {
        if (!initialized || voxels == null) return;
        voxels.ClearHover();
        foreach (var index in activeTiles)
        {
            GetFogBounds(index, out var fMin, out var fMax);
            if (Overlaps(fMin, fMax, min, max)) voxels.SetHover(index, true);
        }
    }

    public void ClearHover()
    {
        if (voxels != null) voxels.ClearHover();
    }

    public void ShowZone(RewardZone zone)
    {
        if (voxels != null) voxels.AddZone(zone.GridIndex, zone.Reward, zone.IsCursed);
    }

    public void SetZoneVisible(RewardZone zone, bool visible)
    {
        if (voxels != null) voxels.SetZoneVisible(zone.GridIndex, visible);
    }

    public void ClaimZone(RewardZone zone)
    {
        if (voxels != null) voxels.ClaimZone(zone.GridIndex);
    }

    private void GrantFogEssence(int count)
    {
        float perTile = GameModifiersManager.Stat(ModifierStat.FogRevealEssence);
        if (perTile <= 0f) return;

        if (essences == null) essences = FindFirstObjectByType<WorldSwitchPoints>();
        if (essences == null) return;

        int amount = Mathf.RoundToInt(perTile * count);
        if (amount <= 0) return;

        essences.AddBlueEssence(amount);
        Log.Info("FogOfWarSystem", $"Granted {amount} blue essences for {count} revealed fog tiles");
    }

    private void HandleWorldChanged(ShiftingWorldMechanic.World world)
    {
        if (initialized && voxels != null) voxels.SetWorld(WorldState.IsOther, false);
    }
}
