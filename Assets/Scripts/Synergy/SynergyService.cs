using System.Collections.Generic;
using UnityEngine;

/// <summary>Knows where every effect cell and every turret slot is, and gives each turret its bonus.</summary>
[DisallowMultipleComponent]
public class SynergyService : MonoBehaviour
{
    public static SynergyService Instance { get; private set; }

    [Header("Refs")]
    [SerializeField] private SynergyTableSO table;
    [SerializeField] private GridGenerator grid;

    [Header("Board")]
    [SerializeField, Min(0.1f)] private float cellSize = 1f;

    private readonly Dictionary<Vector2Int, TileEffectKind> kinds = new();
    private readonly Dictionary<Vector2Int, PathCellEffect> paths = new();
    private readonly Dictionary<Vector2Int, CellSlot> slots = new();
    private Vector3 origin;
    private bool hasOrigin;

    public SynergyTableSO Table => table;
    public EffectZones Zones { get; private set; } = new(new Dictionary<Vector2Int, TileEffectKind>());
    public IReadOnlyDictionary<Vector2Int, TileEffectKind> Kinds => kinds;
    public IReadOnlyDictionary<Vector2Int, PathCellEffect> Paths => paths;
    public IReadOnlyDictionary<Vector2Int, CellSlot> Slots => slots;

    private void Awake()
    {
        if (Instance != null && Instance != this)
        {
            Destroy(this);
            return;
        }
        Instance = this;
        if (table != null)
        {
            EffectZones.MidCells = table.midZoneCells;
            EffectZones.BigCells = table.bigZoneCells;
        }
        if (grid == null) grid = FindFirstObjectByType<GridGenerator>();
        gameObject.AddComponent<SynergyTerrain>();
        gameObject.AddComponent<ClashEffects>();
    }

    private void OnEnable()
    {
        CellSlot.OnTurretPlaced += HandleTurretPlaced;
        if (grid != null) grid.OnTilePlaced += HandleTilePlaced;
    }

    // The first tile may have been placed before this object woke up
    private void Start() => ReadBoard();

    private void OnDisable()
    {
        CellSlot.OnTurretPlaced -= HandleTurretPlaced;
        if (grid != null) grid.OnTilePlaced -= HandleTilePlaced;
    }

    private void OnDestroy()
    {
        if (Instance == this) Instance = null;
    }

    private void HandleTurretPlaced(CellSlot slot, GameObject turret)
    {
        Refresh(slot, turret);
        RefreshLook();
    }

    private void HandleTilePlaced(PlacedTile tile) => ReadBoard();

    public Vector2Int CellOf(Vector3 world)
    {
        Vector3 d = (world - origin) / cellSize;
        return new Vector2Int(Mathf.RoundToInt(d.x), Mathf.RoundToInt(d.z));
    }

    private void ReadBoard()
    {
        if (grid == null) return;
        kinds.Clear();
        paths.Clear();
        slots.Clear();
        for (int i = 0; i < grid.PlacedTileCount; i++)
        {
            var parent = grid.GetPlacedTile(i).parent;
            if (parent == null) continue;
            foreach (Transform child in parent)
            {
                // A graft turns off the grass it replaces
                if (!child.gameObject.activeSelf) continue;
                if (!hasOrigin)
                {
                    origin = child.position;
                    hasOrigin = true;
                }
                if (child.TryGetComponent<PathCellEffect>(out var path))
                {
                    var cell = CellOf(child.position);
                    paths[cell] = path;
                    if (path.TryGetKind(out var kind)) kinds[cell] = kind;
                }
                else if (child.TryGetComponent<CellSlot>(out var slot)) slots[CellOf(child.position)] = slot;
            }
        }

        Zones = new EffectZones(kinds);
        foreach (var pair in paths) pair.Value.Clashes = Zones.ClashesAt(pair.Key);
        RefreshAll();
    }

    public void RefreshAll()
    {
        foreach (var slot in slots.Values)
            if (slot != null && slot.IsOccupied) Refresh(slot, slot.GetCurrentTurret());
        RefreshLook();
    }

    private void RefreshLook()
    {
        if (TryGetComponent<SynergyTerrain>(out var terrain)) terrain.Refresh(this);
    }

    public void Refresh(CellSlot slot, GameObject turret)
    {
        if (slot == null || turret == null || table == null) return;
        var holder = turret.GetComponent<TurretDataHolder>();
        if (holder == null || holder.turretDataSO == null) return;

        var found = Evaluate(CellOf(slot.transform.position), holder.turretDataSO, Zones);
        if (!turret.TryGetComponent<TurretSynergy>(out var synergy))
        {
            if (found.Count == 0) return;
            synergy = turret.AddComponent<TurretSynergy>();
        }
        synergy.SetActive(found);
    }

    /// <summary>
    /// Bonuses of a turret on a cell: the eight cells around count. When it touches several zones the biggest one wins.
    /// </summary>
    public List<ActiveSynergy> Evaluate(Vector2Int cell, TurretDataSO turret, EffectZones zones)
    {
        var result = new List<ActiveSynergy>();
        if (turret == null || table == null) return result;

        foreach (var rule in table.RulesFor(turret.turretType))
        {
            EffectZones.Zone best = null;
            foreach (var dir in EffectZones.Around)
            {
                var zone = zones.At(cell + dir);
                if (zone == null || !Matches(cell + dir, zone, rule, turret)) continue;
                if (best == null || zone.cells.Count > best.cells.Count) best = zone;
            }
            if (best != null) result.Add(new ActiveSynergy(rule, best, table.BonusMultiplier(rule, best.Tier)));
        }
        return result;
    }

    private bool Matches(Vector2Int cell, EffectZones.Zone zone, SynergyRule rule, TurretDataSO turret)
    {
        if (rule.requiredEffect != TileEffectKind.WorldLockedSameWorld) return rule.Accepts(zone.kind);
        return turret.affinity != WorldAffinity.Neutral && paths.TryGetValue(cell, out var path) && path != null && path.ActiveIn == turret.affinity;
    }
}
