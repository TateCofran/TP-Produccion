using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;

[DisallowMultipleComponent]
public class SpawnManager : MonoBehaviour
{
    [Header("Refs")]
    [SerializeField] private WaveManager waveManager;
    [SerializeField] private GridGenerator grid;
    [SerializeField] private EnemyPool enemyPool;

    [Header("Spawn")]
    [Tooltip("Extra height when spawning (if the grid does not provide its own offset).")]
    [SerializeField] private float defaultSpawnYOffset = 0.05f;

    [Tooltip("If the grid route cannot be built, use a straight line from the exit to the core.")]
    [SerializeField] private bool fallbackLineToCore = true;

    [Tooltip("Enemy types that always spawn from the point with the longest route to the core.")]
    [SerializeField] private List<EnemyType> farthestSpawnTypes = new List<EnemyType> { EnemyType.Boss, EnemyType.Boss2, EnemyType.Boss3 };

    [Tooltip("Yield one frame between steps to avoid micro freezes.")]
    [SerializeField] private bool yieldBetweenSteps = true;

    private Coroutine runningWaveCo;
    private bool spawningForWave;

    private HashSet<EnemyType> shownTypes = new HashSet<EnemyType>();
    [SerializeField] private List<EnemyData> enemyDatabase;
    public event System.Action<EnemyData> OnFirstTimeEnemySpawned;

    private void Reset()
    {
        if (!waveManager) waveManager = FindFirstObjectByType<WaveManager>();
        if (!grid) grid = FindFirstObjectByType<GridGenerator>();
        if (!enemyPool) enemyPool = FindFirstObjectByType<EnemyPool>();
    }

    private void OnEnable()
    {
        if (!waveManager) waveManager = FindFirstObjectByType<WaveManager>();
        if (waveManager)
        {
            waveManager.OnWaveStarted += HandleWaveStarted;
            waveManager.OnWaveEnded += HandleWaveEnded;
        }

        Enemy.OnAnyEnemyKilled += HandleAnyEnemyKilled;
    }

    private void OnDisable()
    {
        if (waveManager)
        {
            waveManager.OnWaveStarted -= HandleWaveStarted;
            waveManager.OnWaveEnded -= HandleWaveEnded;
        }
        Enemy.OnAnyEnemyKilled -= HandleAnyEnemyKilled;
    }

    public EnemyData GetData(EnemyType type) => GetDataFromType(type);

    private EnemyData GetDataFromType(EnemyType type)
    {
        return enemyDatabase.FirstOrDefault(e => e.type == type);
    }

    private void HandleAnyEnemyKilled(Enemy e)
    {
        if (waveManager) waveManager.NotifyEnemyRemoved(!e.ReachedCore);
    }

    private void HandleWaveStarted(int waveNumber, int totalEnemies)
    {
        var list = waveManager ? waveManager.RecipeList : null;
        if (!list || list.waveRecipes == null || list.waveRecipes.Count == 0)
        {
            Debug.LogWarning("[SpawnManager] WaveRecipeList is not assigned or empty on WaveManager");
            return;
        }

        var recipe = list.waveRecipes.FirstOrDefault(r => r.waveNumber == waveNumber);
        if (recipe == null)
        {
            Debug.LogWarning($"[SpawnManager] No recipe for wave {waveNumber}");
            return;
        }

        if (runningWaveCo != null)
            StopCoroutine(runningWaveCo);

        runningWaveCo = StartCoroutine(SpawnRoutine(recipe));

        if (pendingCursedPack > 0)
        {
            int size = pendingCursedPack;
            Vector3 near = pendingCursedPoint;
            pendingCursedPack = 0;
            if (cursedPackCo != null) StopCoroutine(cursedPackCo);
            cursedPackCo = StartCoroutine(CursedPackRoutine(waveNumber, size, near));
        }
    }

    [Header("Cursed Pack")]
    [SerializeField, Min(0f)] private float cursedPackInterval = 0.5f;
    [SerializeField, Min(0f)] private float cursedPackDelay = 2f;

    private int pendingCursedPack;
    private Vector3 pendingCursedPoint;
    private Coroutine cursedPackCo;

    public int PendingCursedPackSize => pendingCursedPack;
    public EnemyType PendingCursedPackType => MinionForWave(waveManager != null ? waveManager.GetCurrentWave() + 1 : 1);

    public static EnemyType MinionForWave(int wave)
    {
        int zone = WaveManager.GetZone(wave);
        return zone >= 3 ? EnemyType.Minion3 : zone == 2 ? EnemyType.Minion2 : EnemyType.Minion;
    }

    public void QueueCursedPack(Vector3 nearPoint, int size)
    {
        if (size <= 0) return;
        pendingCursedPack += size;
        pendingCursedPoint = nearPoint;
        Log.Info(nameof(SpawnManager), $"Cursed pack of {pendingCursedPack} queued for the next wave");
        OnCursedPackChanged?.Invoke();
    }

    public event System.Action OnCursedPackChanged;

    private IEnumerator CursedPackRoutine(int wave, int size, Vector3 near)
    {
        if (!enemyPool || !grid || waveManager == null) yield break;
        waveManager.RegisterExtraEnemies(size);
        OnCursedPackChanged?.Invoke();

        if (cursedPackDelay > 0f) yield return new WaitForSeconds(cursedPackDelay);

        EnemyType type = MinionForWave(wave);
        Vector3 exit = NearestSpawnPoint(near);
        if (warningLeadSeconds > 0f && exit != Vector3.zero)
        {
            SpawnWarningPulse.Show(exit, true, warningLeadSeconds);
            yield return new WaitForSeconds(warningLeadSeconds);
        }

        bool zoneOne = WaveManager.GetZone(wave) <= 1;
        for (int i = 0; i < size; i++)
        {
            EliteAffix affix = zoneOne || eliteRules == null ? EliteAffix.Hasted : eliteRules.PickAffix();
            spawningForWave = true;
            SpawnOne(type, exit, affix);
            spawningForWave = false;
            if (cursedPackInterval > 0f) yield return new WaitForSeconds(cursedPackInterval);
            else yield return null;
        }
        cursedPackCo = null;
    }

    private Vector3 NearestSpawnPoint(Vector3 near)
    {
        var points = grid.GetSpawnPoints();
        if (points == null || points.Count == 0) return Vector3.zero;
        Vector3 best = points[0];
        float bestDist = float.MaxValue;
        foreach (var p in points)
        {
            float d = (new Vector2(p.x, p.z) - new Vector2(near.x, near.z)).sqrMagnitude;
            if (d < bestDist) { bestDist = d; best = p; }
        }
        return best;
    }

    private void HandleWaveEnded()
    {
        if (runningWaveCo != null)
        {
            StopCoroutine(runningWaveCo);
            runningWaveCo = null;
        }
        if (cursedPackCo != null)
        {
            StopCoroutine(cursedPackCo);
            cursedPackCo = null;
        }
    }

    private IEnumerator SpawnRoutine(WaveRecipe recipe)
    {
        if (!enemyPool)
        {
            Debug.LogError("[SpawnManager] EnemyPool is missing");
            yield break;
        }
        if (!grid)
        {
            Debug.LogError("[SpawnManager] GridGenerator is missing");
            yield break;
        }

        var steps = recipe.steps;
        if (steps != null && steps.Count > 0 && warningLeadSeconds > 0f)
        {
            ShowSpawnWarning(steps[0]);
            yield return new WaitForSeconds(warningLeadSeconds);
        }

        for (int s = 0; s < (steps != null ? steps.Count : 0); s++)
        {
            var step = steps[s];
            int toSpawn = Mathf.Max(0, Mathf.CeilToInt(step.count * (waveManager ? waveManager.EnemyCountMultiplier : 1f)));
            float interval = Mathf.Max(0f, step.interval);
            float waitAfter = Mathf.Max(0f, step.waitAfterStep);
            bool hasNext = s + 1 < steps.Count;

            for (int i = 0; i < toSpawn; i++)
            {
                spawningForWave = true;
                SpawnOne(step.enemyType);
                spawningForWave = false;
                if (interval > 0f) yield return new WaitForSeconds(interval);
                else yield return null;
            }

            if (hasNext && warningLeadSeconds > 0f)
            {
                float before = Mathf.Max(0f, waitAfter - warningLeadSeconds);
                if (before > 0f) yield return new WaitForSeconds(before);
                ShowSpawnWarning(steps[s + 1]);
                yield return new WaitForSeconds(warningLeadSeconds);
            }
            else if (waitAfter > 0f)
            {
                yield return new WaitForSeconds(waitAfter);
            }
            if (yieldBetweenSteps) yield return null;
        }

        runningWaveCo = null;
    }

    [Header("Spawn Warning")]
    [Tooltip("Seconds of warning shown at the exit before each group. 0 disables it.")]
    [SerializeField, Min(0f)] private float warningLeadSeconds = 1f;

    private readonly List<Vector3> warningPoints = new List<Vector3>();

    public int WarningsShown { get; private set; }
    public IReadOnlyList<Vector3> LastWarningPoints => warningPoints;

    private void ShowSpawnWarning(WaveStep step)
    {
        if (grid == null || step == null) return;
        int count = Mathf.Max(1, Mathf.CeilToInt(step.count * (waveManager ? waveManager.EnemyCountMultiplier : 1f)));
        bool big = IsBossType(step.enemyType);
        bool useFarthest = farthestSpawnTypes != null && farthestSpawnTypes.Contains(step.enemyType);
        warningPoints.Clear();
        if (useFarthest)
        {
            var p = grid.GetFarthestSpawnPoint();
            if (p != Vector3.zero) warningPoints.Add(p);
        }
        else
        {
            grid.PeekRoundRobin(count, warningPoints);
        }
        for (int i = 0; i < warningPoints.Count; i++)
            SpawnWarningPulse.Show(warningPoints[i], big, warningLeadSeconds);
        WarningsShown++;
    }

    private static bool IsBossType(EnemyType type)
    {
        string n = type.ToString();
        return n.StartsWith("Boss") || n.StartsWith("MiniBoss");
    }

    private void SpawnOne(EnemyType type)
    {
        SpawnOne(type, Vector3.zero, null);
    }

    private void SpawnOne(EnemyType type, Vector3 exitOverride, EliteAffix? forcedAffix)
    {
        EnemyData data = GetDataFromType(type);

        if (data != null && !shownTypes.Contains(type))
        {
            shownTypes.Add(type);
            OnFirstTimeEnemySpawned?.Invoke(data);
        }

        bool useFarthest = farthestSpawnTypes != null && farthestSpawnTypes.Contains(type);
        Vector3 exit = exitOverride != Vector3.zero ? exitOverride : useFarthest ? grid.GetFarthestSpawnPoint() : grid.GetNextSpawnRoundRobin();
        if (exit == Vector3.zero)
        {
            var all = grid.GetSpawnPoints();
            if (all.Count == 0)
            {
                Debug.LogWarning("[SpawnManager] The grid has no spawn points available");
                CancelPendingEnemy();
                return;
            }
            exit = all[0];
        }

        List<Vector3> route;
        bool hasRoute = grid.TryGetRouteExitToCore(exit, out route);
        if (!hasRoute || route == null || route.Count == 0)
        {
            if (!fallbackLineToCore)
            {
                Debug.LogWarning("[SpawnManager] Could not build a route from the exit to the core and the fallback is disabled");
                CancelPendingEnemy();
                return;
            }

            route = new List<Vector3>();
            float y = TryGetGridYOffsetOrDefault();
            route.Add(new Vector3(exit.x, y, exit.z));
            var corePos = grid.HasCore() ? grid.GetCorePosition() : exit;
            route.Add(new Vector3(corePos.x, y, corePos.z));
        }

        GameObject go = enemyPool.GetEnemy(type);
        if (!go)
        {
            Debug.LogWarning($"[SpawnManager] EnemyPool returned null for {type}");
            CancelPendingEnemy();
            return;
        }

        go.transform.position = route[0];

        var enemy = go.GetComponent<Enemy>();
        if (!enemy)
        {
            Debug.LogWarning("[SpawnManager] The pooled prefab has no Enemy component");
            enemyPool.ReturnEnemy(go);
            CancelPendingEnemy();
            return;
        }

        enemy.Init(route);
        if (forcedAffix.HasValue) MakeElite(enemy, forcedAffix.Value);
        else TryMakeElite(enemy, type);
    }

    private static void MakeElite(Enemy enemy, EliteAffix affix)
    {
        if (enemy == null) return;
        var elite = enemy.GetComponent<EliteController>();
        if (elite == null) elite = enemy.gameObject.AddComponent<EliteController>();
        elite.Apply(affix);
    }

    [Header("Elites")]
    [SerializeField] private EliteSpawnRules eliteRules;

    public EliteSpawnRules EliteRules => eliteRules;

    private void TryMakeElite(Enemy enemy, EnemyType type)
    {
        if (eliteRules == null || enemy == null || enemy.IsSummoned) return;
        int wave = waveManager != null ? waveManager.GetCurrentWave() : 1;
        if (!eliteRules.TryRoll(wave, type, out var affix)) return;
        var elite = enemy.GetComponent<EliteController>();
        if (elite == null) elite = enemy.gameObject.AddComponent<EliteController>();
        elite.Apply(affix);
    }

    private void CancelPendingEnemy()
    {
        if (spawningForWave && waveManager) waveManager.NotifyEnemyRemoved(false);
    }

    private float TryGetGridYOffsetOrDefault()
    {
        try
        {
            return grid ? grid.GetRunnerYOffset() : defaultSpawnYOffset;
        }
        catch
        {
            return defaultSpawnYOffset;
        }
    }

    [ContextMenu("Test: Spawn 3 Minions")]
    private void TestSpawn3Minions()
    {
        StartCoroutine(TestBurst(EnemyType.Minion, 3, 0.25f));
    }

    private IEnumerator TestBurst(EnemyType type, int count, float interval)
    {
        for (int i = 0; i < count; i++)
        {
            SpawnOne(type);
            if (interval > 0f) yield return new WaitForSeconds(interval);
            else yield return null;
        }
    }
}
