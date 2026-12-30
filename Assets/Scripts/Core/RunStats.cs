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
        /// <summary>Damage in the current zone. 0 = Mortal Realm, 1 = Shadow Realm.</summary>
        public readonly float[] zoneDamage = new float[2];
    }

    /// <summary>What one type of enemy did to the core.</summary>
    public class CoreThreat
    {
        public EnemyData enemy;
        public int damage, arrived;
        /// <summary>The ones that arrived while the active realm made them immune.</summary>
        public int immune;
    }

    private const string GameSceneName = "GameScene";

    private static readonly Dictionary<string, Entry> turrets = new();
    private static readonly Dictionary<string, Entry> tiles = new();
    private static readonly Dictionary<int, Entry> sourceCache = new();
    private static readonly Dictionary<Turret, float[]> dealtBy = new();
    private static readonly Dictionary<int, Turret> ownerCache = new();
    private static readonly float[] None = new float[2];
    private static readonly Dictionary<EnemyData, CoreThreat> threats = new();
    private static int zone;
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
        dealtBy.Clear();
        ownerCache.Clear();
        zone = 0;
        WaveReached = 0;
        Milestones.Clear();
        threats.Clear();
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
        SyncZone();
        int realm = WorldState.IsOther ? 1 : 0;
        entry.zoneDamage[realm] += amount;
        if (entry.turret != null)
        {
            int id = source.GetInstanceID();
            if (!ownerCache.TryGetValue(id, out var owner)) ownerCache[id] = owner = source.GetComponentInParent<Turret>();
            if (owner != null)
            {
                if (!dealtBy.TryGetValue(owner, out var dealt)) dealtBy[owner] = dealt = new float[2];
                dealt[realm] += amount;
            }
        }
        if (entry.tile != null) TotalTileDamage += amount;
        else TotalTurretDamage += amount;
    }

    /// <summary>The damage by realm starts again with each zone.</summary>
    public static void SyncZone()
    {
        int current = WaveManager.Instance != null ? WaveManager.GetZone(WaveManager.Instance.GetCurrentWave()) : 0;
        if (current == zone) return;
        zone = current;
        dealtBy.Clear();
        foreach (var e in turrets.Values) e.zoneDamage[0] = e.zoneDamage[1] = 0f;
        foreach (var e in tiles.Values) e.zoneDamage[0] = e.zoneDamage[1] = 0f;
    }

    /// <summary>Damage dealt by one turret in this zone. 0 = Mortal Realm, 1 = Shadow Realm.</summary>
    public static IReadOnlyList<float> DealtBy(Turret turret) => turret != null && dealtBy.TryGetValue(turret, out var dealt) ? dealt : None;

    public static float ZoneDamage(TurretDataSO turret, int realm) =>
        turret != null && turrets.TryGetValue(!string.IsNullOrEmpty(turret.id) ? turret.id : turret.name, out var e) ? e.zoneDamage[realm] : 0f;

    private static void HandleKilled(Enemy enemy)
    {
        if (enemy != null && !enemy.ReachedCore)
        {
            if (enemy.Type == EnemyType.Boss) Milestones.Add(ProgressionStore.MilestoneBossZone1);
            else if (enemy.Type == EnemyType.Boss2) Milestones.Add(ProgressionStore.MilestoneBossZone2);
            else if (WaveManager.Instance != null && !WaveManager.Instance.IsLastWave()) // the last one is the victory
            {
                if (enemy.Type == EnemyType.Boss3) Milestones.Add(ProgressionStore.MilestoneBossZone3);
                else if (enemy.Type == EnemyType.Boss4) Milestones.Add(ProgressionStore.MilestoneBossZone4);
                else if (enemy.Type == EnemyType.Boss5) Milestones.Add(ProgressionStore.MilestoneBossZone5);
            }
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
                entry = new Entry { key = key, displayName = TileLayout.NameOf(key), tile = layout };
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

    public static void AddCoreDamage(EnemyData enemy, bool vulnerable)
    {
        if (enemy == null || enemy.damageToCore <= 0) return;
        if (!threats.TryGetValue(enemy, out var threat)) threats[enemy] = threat = new CoreThreat { enemy = enemy };
        threat.damage += enemy.damageToCore;
        threat.arrived++;
        if (!vulnerable) threat.immune++;
    }

    /// <summary>The type of enemy that damaged the core the most, or null.</summary>
    public static CoreThreat WorstThreat
    {
        get
        {
            CoreThreat worst = null;
            foreach (var t in threats.Values)
                if (worst == null || t.damage > worst.damage) worst = t;
            return worst;
        }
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
