using System.Collections.Generic;
using UnityEngine;
using UnityEngine.SceneManagement;

public static class RunStats
{
    public class Entry
    {
        public string key;
        public string displayName;
        public TurretDataSO turret;
        public TileLayout tile;
        public float damage;
        public int kills;
        public int maxLevel = 1;
    }

    private const string GameSceneName = "GameScene";

    private static readonly Dictionary<string, Entry> turrets = new();
    private static readonly Dictionary<string, Entry> tiles = new();
    private static readonly Dictionary<int, Entry> sourceCache = new();
    private static bool subscribed;

    public static int WaveReached { get; private set; }
    public static readonly HashSet<string> Milestones = new HashSet<string>();
    public static int MaxWaves { get; private set; } = 30;
    public static float TotalTurretDamage { get; private set; }
    public static float TotalTileDamage { get; private set; }

    public static IReadOnlyDictionary<string, Entry> Turrets => turrets;
    public static IReadOnlyDictionary<string, Entry> Tiles => tiles;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetStatics()
    {
        subscribed = false;
        Clear();
    }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    private static void Bootstrap()
    {
        if (subscribed) return;
        subscribed = true;
        SceneManager.sceneLoaded += HandleSceneLoaded;
        EnemyHealth.OnAnyDamageTaken += HandleDamage;
        Enemy.OnAnyEnemyKilled += HandleKilled;
        if (SceneManager.GetActiveScene().name == GameSceneName) Clear();
    }

    private static void HandleSceneLoaded(Scene scene, LoadSceneMode mode)
    {
        if (scene.name == GameSceneName) Clear();
    }

    public static void Clear()
    {
        turrets.Clear();
        tiles.Clear();
        sourceCache.Clear();
        WaveReached = 0;
        Milestones.Clear();
        MaxWaves = WaveManager.Instance != null ? WaveManager.Instance.MaxWaves : 30;
        TotalTurretDamage = 0f;
        TotalTileDamage = 0f;
    }

    private static void HandleDamage(EnemyHealth health, float amount, Component source)
    {
        if (amount <= 0f || source == null) return;
        var entry = Resolve(source);
        if (entry == null) return;
        entry.damage += amount;
        if (entry.tile != null) TotalTileDamage += amount;
        else TotalTurretDamage += amount;
    }

    private static void HandleKilled(Enemy enemy)
    {
        if (enemy != null && !enemy.ReachedCore)
        {
            if (enemy.Type == EnemyType.Boss) Milestones.Add(ProgressionStore.MilestoneBossZone1);
            else if (enemy.Type == EnemyType.Boss2) Milestones.Add(ProgressionStore.MilestoneBossZone2);
        }

        if (enemy == null || enemy.ReachedCore || enemy.LastHitSource == null) return;
        var entry = Resolve(enemy.LastHitSource);
        if (entry != null) entry.kills++;
    }

    private static Entry Resolve(Component source)
    {
        int id = source.GetInstanceID();
        if (sourceCache.TryGetValue(id, out var cached)) return cached;

        Entry entry = null;
        if (source is PathCellEffect cell)
        {
            var layout = cell.SourceLayout != null ? TileDupeSystem.KeyOf(cell.SourceLayout) : null;
            string key = layout != null ? layout.name : "Unknown tile";
            if (!tiles.TryGetValue(key, out entry))
            {
                entry = new Entry { key = key, displayName = key.Replace("Tile-", string.Empty), tile = layout };
                tiles[key] = entry;
            }
        }
        else
        {
            var holder = source.GetComponentInParent<TurretDataHolder>();
            var data = holder != null ? holder.turretDataSO : null;
            if (data != null)
            {
                string key = !string.IsNullOrEmpty(data.id) ? data.id : data.name;
                if (!turrets.TryGetValue(key, out entry))
                {
                    entry = new Entry { key = key, displayName = !string.IsNullOrEmpty(data.displayName) ? data.displayName : data.name, turret = data };
                    turrets[key] = entry;
                }
            }
        }

        sourceCache[id] = entry;
        return entry;
    }

    public static void CaptureEndOfRun()
    {
        var waves = WaveManager.Instance;
        if (waves != null)
        {
            WaveReached = waves.GetCurrentWave();
            MaxWaves = Mathf.Max(1, waves.MaxWaves);
        }

        var turretDupes = Object.FindFirstObjectByType<TurretDupeSystem>();
        if (turretDupes != null)
            foreach (var e in turrets.Values)
                if (e.turret != null) e.maxLevel = Mathf.Max(e.maxLevel, turretDupes.GetTurretLevelData(e.turret).currentLevel);

        var tileDupes = Object.FindFirstObjectByType<TileDupeSystem>();
        if (tileDupes != null)
            foreach (var e in tiles.Values)
                if (e.tile != null) e.maxLevel = Mathf.Max(e.maxLevel, tileDupes.GetTileLevelData(e.tile).currentLevel);
    }

    public static Entry TurretMvp => Best(turrets);
    public static Entry TileMvp => Best(tiles);

    private static Entry Best(Dictionary<string, Entry> map)
    {
        Entry best = null;
        foreach (var e in map.Values)
            if (best == null || e.damage > best.damage) best = e;
        return best;
    }
}
