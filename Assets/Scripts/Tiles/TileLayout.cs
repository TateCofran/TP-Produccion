using System.Collections.Generic;
using UnityEngine;

[CreateAssetMenu(menuName = "Grid/Tile Layout 5x5", fileName = "NewTileLayout")]
public class TileLayout : ScriptableObject
{
    public enum TileType { Grass, Path }

    [Header("Grid Settings")]
    [Min(1)] public int gridWidth = 5;
    [Min(1)] public int gridHeight = 5;
    [Min(0.1f)] public float cellSize = 1f;
    public Vector3 origin = Vector3.zero;

    [Header("Core Configuration")]
    public bool hasCore = true;
    public Vector2Int coreCell = new Vector2Int(-1, -1);

    [System.Serializable]
    public struct TileEntry
    {
        public Vector2Int grid;
        public TileType type;
    }

    [Header("Tile Definitions")]
    public List<TileEntry> tiles = new List<TileEntry>();

    [Header("Path Endpoints")]
    public Vector2Int entry = new Vector2Int(-1, -1);
    public List<Vector2Int> exits = new List<Vector2Int>();

    [System.Serializable]
    public struct PathModifiers
    {
        [Min(0)] public float dps;
        [Range(0f, 1f)] public float slow;
        [Min(0)] public float stun;
        public bool exposure;
        public bool antiHeal;

        public bool HasAnyEffect => dps > 0f || slow > 0f || stun > 0f || exposure || antiHeal;
    }

    [Header("Variants")]
    [Tooltip("If this layout is a mirrored copy of another one, assign the original. Mirrors are hidden from the loadout and share its dupes.")]
    [SerializeField] private TileLayout mirrorOf;
    [Tooltip("Essences of the active world granted when this layout is placed (Dead End).")]
    [Min(0)] public int onPlaceEssenceReward;
    [Tooltip("World where the effects of this layout work. Neutral works in both.")]
    public WorldAffinity activeIn = WorldAffinity.Neutral;
    [Tooltip("Effect multiplier in its own world when the layout is world-locked.")]
    [Min(0f)] public float lockedStrengthMultiplier = 2f;

    [Tooltip("It is not placed at an exit: it opens a new one on a tile that is already on the board.")]
    public bool isGraft;

    /// <summary>Cells that a graft adds to the tile. Null in the layouts of the project.</summary>
    // Without this the editor turns the null into an empty list when it reloads the scripts
    [field: System.NonSerialized] public List<Vector2Int> GraftedCells { get; private set; }

    // Longest prefix first: Up-Left is a T, not a straight tile
    private static readonly (string asset, string shown)[] ShapeNames =
    {
        ("alldirections", "Cross"), ("Up-Left", "T"), ("Up-Right", "T"), ("Up", "Straight"), ("Left", "Curve"), ("Right", "Curve")
    };

    private static readonly Dictionary<string, string> SpecialNames = new Dictionary<string, string>
    {
        { "ForkFireIce", "Fork Fire-Ice" }, { "Hybrid-SlowDps", "Hybrid Slow+DPS" }, { "Hybrid-StunDps", "Hybrid Stun+DPS" }
    };

    /// <summary>Name that the player reads: Tile-UpDPS is Straight DPS. A mirror has the name of its original.</summary>
    public string DisplayName => NameOf(name);

    public static string NameOf(string asset)
    {
        string id = asset.Replace("Tile-", string.Empty);
        if (SpecialNames.TryGetValue(id, out var special)) return special;

        foreach (var (prefix, shape) in ShapeNames)
        {
            if (!id.StartsWith(prefix, System.StringComparison.Ordinal)) continue;
            string effect = id.Substring(prefix.Length);
            if (effect.Length == 0) return shape + " Basic";
            if (effect == "AntiHeal") return shape + " Anti-heal";
            return shape + " " + effect.Replace("-Normal", " (Mortal)").Replace("-Other", " (Shadow)");
        }
        return System.Text.RegularExpressions.Regex.Replace(id, "(?<=[a-z])(?=[A-Z])", " ");
    }

    public TileLayout MirrorOf => mirrorOf;
    public bool IsMirror => mirrorOf != null;
    public TileLayout DupeKey => mirrorOf != null ? mirrorOf : this;
    public bool IsDeadEnd => exits == null || exits.Count == 0;
    public int ExtraLanes => isGraft ? 1 : exits != null ? Mathf.Max(0, exits.Count - 1) : 0;

    public void SetMirrorOf(TileLayout original)
    {
        mirrorOf = original == this ? null : original;
    }

    [Header("Path Modifiers (Defaults for the whole tile)")]
    [Tooltip("Used by themed tiles: Damage, Slow, Stun. Basic tiles stay at 0.")]
    public PathModifiers defaultPathMods;

    [System.Serializable]
    public struct PathModOverride
    {
        public Vector2Int grid;
        public PathModifiers mods;
    }

    [Header("Path Modifiers (per cell overrides)")]
    public List<PathModOverride> perCellOverrides = new List<PathModOverride>();

    /// <summary>Sides of the tile, seen from its centre.</summary>
    public Vector2Int SideCell(Vector2Int side)
        => new(side.x == 0 ? gridWidth / 2 : side.x > 0 ? gridWidth - 1 : 0, side.y == 0 ? gridHeight / 2 : side.y > 0 ? gridHeight - 1 : 0);

    /// <summary>Grass cells from the middle of a side to the path. Null when the side is taken or there is no clean way in.</summary>
    public List<Vector2Int> FindBranch(Vector2Int side)
    {
        var cell = SideCell(side);
        var branch = new List<Vector2Int>();
        while (IsInside(cell) && !IsPath(cell))
        {
            branch.Add(cell);
            int touching = 0;
            foreach (var d in OrthoDirs) if (IsPath(cell + d)) touching++;
            // An exit has a single neighbour, and it is the one in front
            if (touching > 0) return branch.Count > 1 || touching == 1 && IsPath(cell - side) ? branch : null;
            cell -= side;
        }
        return null;
    }

    /// <summary>Copy of this layout with a new exit. It levels up with the original.</summary>
    public TileLayout WithBranch(List<Vector2Int> branch)
    {
        var copy = Instantiate(this);
        copy.name = name;
        copy.hideFlags = HideFlags.DontSave;
        copy.mirrorOf = DupeKey;
        copy.tiles.RemoveAll(t => branch.Contains(t.grid));
        foreach (var cell in branch) copy.tiles.Add(new TileEntry { grid = cell, type = TileType.Path });
        copy.exits.Add(branch[0]);
        copy.GraftedCells = branch;
        copy.BuildCaches();
        return copy;
    }

    [System.NonSerialized] private TileLayout enteredBySide;

    /// <summary>This layout and, for a T, the same one entered by its side exit: that way it opens to both sides.</summary>
    public IEnumerable<TileLayout> Entrances()
    {
        yield return this;
        if (exits == null || exits.Count != 2 || isGraft) yield break;

        // Only a T has an exit in front of the entry and another at a side
        var facing = new Vector2Int(gridWidth - 1 - entry.x, gridHeight - 1 - entry.y);
        int front = exits.IndexOf(facing);
        if (front < 0) yield break;

        if (enteredBySide == null)
        {
            enteredBySide = Instantiate(this);
            enteredBySide.name = name;
            enteredBySide.hideFlags = HideFlags.DontSave;
            enteredBySide.mirrorOf = DupeKey;
            enteredBySide.entry = exits[1 - front];
            enteredBySide.exits = new List<Vector2Int> { entry, facing };
        }
        yield return enteredBySide;
    }

    private Dictionary<Vector2Int, TileType> _tileMap;

    private HashSet<Vector2Int> _pathCells;

    private Dictionary<Vector2Int, PathModifiers> _modsByCell;

    private void OnEnable() => BuildCaches();
#if UNITY_EDITOR
    private void OnValidate()
    {
        gridWidth = Mathf.Max(1, gridWidth);
        gridHeight = Mathf.Max(1, gridHeight);

        ClampInside(ref entry);
        for (int i = 0; i < exits.Count; i++) { var e = exits[i]; ClampInside(ref e); exits[i] = e; }
        if (coreCell.x >= 0 || coreCell.y >= 0) { ClampInside(ref coreCell); }

        BuildCaches();
    }
#endif

    private void ClampInside(ref Vector2Int g)
    {
        if (g.x < 0 || g.y < 0) return;
        g.x = Mathf.Clamp(g.x, 0, gridWidth - 1);
        g.y = Mathf.Clamp(g.y, 0, gridHeight - 1);
    }

    private void BuildCaches()
    {
        _tileMap = _tileMap ?? new Dictionary<Vector2Int, TileType>(tiles.Count);
        _pathCells = _pathCells ?? new HashSet<Vector2Int>();
        _modsByCell = _modsByCell ?? new Dictionary<Vector2Int, PathModifiers>();

        _tileMap.Clear();
        _pathCells.Clear();
        _modsByCell.Clear();

        for (int i = 0; i < tiles.Count; i++)
        {
            var t = tiles[i];
            if (!IsInside(t.grid)) continue;
            _tileMap[t.grid] = t.type;
            if (t.type == TileType.Path) _pathCells.Add(t.grid);
        }

        for (int i = 0; i < perCellOverrides.Count; i++)
        {
            var ov = perCellOverrides[i];
            if (!IsInside(ov.grid)) continue;
            _modsByCell[ov.grid] = ov.mods;
        }
    }

    public Vector3 GridToWorld(Vector2Int g)
        => origin + new Vector3(g.x * cellSize, 0f, g.y * cellSize);

    public bool IsInside(Vector2Int g)
        => g.x >= 0 && g.x < gridWidth && g.y >= 0 && g.y < gridHeight;

    public bool TryGetTile(Vector2Int g, out TileEntry t)
    {
        if (_tileMap != null && _tileMap.TryGetValue(g, out var type))
        {
            t = new TileEntry { grid = g, type = type };
            return true;
        }
        t = default;
        return false;
    }

    public bool IsPath(Vector2Int g)
    {
        if (!IsInside(g)) return false;

        if (_pathCells != null) return _pathCells.Contains(g);
        return TryGetTile(g, out var t) && t.type == TileType.Path;
    }

    public static readonly Vector2Int[] OrthoDirs = new Vector2Int[]
    {
        Vector2Int.up,
        Vector2Int.right,
        Vector2Int.down,
        Vector2Int.left
    };

    public Vector2Int GetCoreCell()
    {
        if (coreCell.x >= 0 && coreCell.y >= 0 &&
            coreCell.x < gridWidth && coreCell.y < gridHeight &&
            IsPath(coreCell))
        {
            return coreCell;
        }

        if (IsInside(entry) && IsPath(entry))
        {
            return entry;
        }

        if (_pathCells != null && _pathCells.Count > 0)
        {
            foreach (var c in _pathCells) return c;
        }
        else
        {
            for (int y = 0; y < gridHeight; y++)
                for (int x = 0; x < gridWidth; x++)
                {
                    var cell = new Vector2Int(x, y);
                    if (IsPath(cell)) return cell;
                }
        }

        return new Vector2Int(0, 0);
    }

    public bool AutoDetectEndpoints(out Vector2Int autoEntry, out List<Vector2Int> autoExits)
    {
        autoEntry = new Vector2Int(-1, -1);
        autoExits = new List<Vector2Int>();

        if (tiles == null || tiles.Count == 0) return false;

        var degree1 = new List<Vector2Int>();

        for (int y = 0; y < gridHeight; y++)
        {
            for (int x = 0; x < gridWidth; x++)
            {
                var p = new Vector2Int(x, y);
                if (!IsPath(p)) continue;

                int neighPath = 0;
                foreach (var d in OrthoDirs)
                    if (IsPath(p + d)) neighPath++;

                if (neighPath == 1)
                    degree1.Add(p);
            }
        }

        if (degree1.Count == 0) return false;

        if (IsInside(entry) && IsPath(entry))
        {
            autoEntry = entry;
            foreach (var p in degree1)
                if (p != entry && !autoExits.Contains(p)) autoExits.Add(p);
        }
        else
        {
            autoEntry = degree1[0];
            for (int i = 1; i < degree1.Count; i++)
                autoExits.Add(degree1[i]);
        }

        return true;
    }

    public PathModifiers GetPathModifiers(Vector2Int cell)
    {
        if (!IsPath(cell)) return default;

        if (_modsByCell != null && _modsByCell.TryGetValue(cell, out var mods))
            return mods;

        return defaultPathMods;
    }
}
