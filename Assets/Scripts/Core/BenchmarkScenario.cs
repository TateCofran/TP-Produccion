using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Text;
using Unity.Profiling;
using UnityEngine;
using UnityEngine.Profiling;
using UnityEngine.SceneManagement;

public class BenchmarkScenario : MonoBehaviour
{
    public const string CommandLineFlag = "-benchmark";

    [Header("Scenario")]
    [SerializeField] private string gameSceneName = "GameScene";
    [SerializeField, Min(1)] private int wave = 27;
    [SerializeField, Min(1f)] private float speed = 3f;
    [SerializeField, Min(0)] private int extraTiles = 14;
    [SerializeField, Min(0)] private int turretCount = 60; // what a player has around wave 20

    [Header("Recording")]
    [SerializeField, Min(0f)] private float warmupSeconds = 4f;
    [SerializeField, Min(1f)] private float recordSeconds = 30f;
    [SerializeField] private bool quitWhenDone = true;

    public static string Label { get; set; } = "run";
    public static bool Running { get; private set; }
    public static string LastResult { get; private set; }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    private static void Bootstrap()
    {
        var args = Environment.GetCommandLineArgs();
        bool enabled = false;
        int wave = 0, turrets = 0;
        for (int i = 0; i < args.Length; i++)
        {
            if (args[i] == CommandLineFlag) enabled = true;
            if (args[i] == "-benchmarkLabel" && i + 1 < args.Length) Label = args[i + 1];
            if (args[i] == "-benchmarkWave" && i + 1 < args.Length) int.TryParse(args[i + 1], out wave);
            if (args[i] == "-benchmarkTurrets" && i + 1 < args.Length) int.TryParse(args[i + 1], out turrets);
        }
        if (enabled) Launch(true, wave, turrets);
    }

    /// <summary>0 keeps the default wave or number of turrets.</summary>
    public static BenchmarkScenario Launch(bool quit, int wave = 0, int turrets = 0)
    {
        var go = new GameObject("BenchmarkScenario");
        DontDestroyOnLoad(go);
        var scenario = go.AddComponent<BenchmarkScenario>();
        scenario.quitWhenDone = quit;
        if (wave > 0) scenario.wave = wave;
        if (turrets > 0) scenario.turretCount = turrets;
        return scenario;
    }

    private IEnumerator Start()
    {
        Running = true;
        Application.runInBackground = true;
        if (SceneManager.GetActiveScene().name != gameSceneName)
        {
            SceneManager.LoadScene(gameSceneName);
            yield return null;
            yield return null;
        }
        yield return new WaitForSecondsRealtime(1f);

        Setup();
        yield return new WaitForSecondsRealtime(warmupSeconds);
        yield return Record();
        if (quitWhenDone) Application.Quit();
    }

    // Not when the recording ends: the wave goes on, and it would be saved as a run of the player
    private void OnDestroy() => Running = false;

    private void Setup()
    {
        if (TutorialManager.Instance != null) TutorialManager.Instance.gameObject.SetActive(false);
        foreach (var popup in FindObjectsByType<EnemyPopupUI>(FindObjectsInactive.Include, FindObjectsSortMode.None)) popup.enabled = false;
        if (Core.Active != null) Core.Active.SetInfiniteHealth(true);

        var grid = FindFirstObjectByType<GridGenerator>();
        int appended = 0;
        if (grid != null)
            for (int i = 0; i < extraTiles; i++)
            {
                int before = grid.PlacedTileCount;
                grid.AppendNextUsingSelectedExit();
                if (grid.PlacedTileCount > before) appended++;
            }

        int placed = PlaceTurrets();
        GameTime.ResetAll();
        GameTime.SetSpeed(speed);
        WaveManager.Instance?.JumpToWave(wave);
        Debug.Log($"[BenchmarkScenario] Setup done: {appended} extra tiles, {placed} turrets, wave {wave}, speed x{speed}");
    }

    private int PlaceTurrets()
    {
        var turrets = new List<TurretDataSO>();
        var table = ProgressionStore.Table;
        if (table != null)
            foreach (var t in table.AllTurrets())
                if (t != null && t.prefab != null && !turrets.Contains(t)) turrets.Add(t);
        turrets.Sort((a, b) => Priority(b).CompareTo(Priority(a)));
        if (turrets.Count == 0) return 0;

        var slots = new List<CellSlot>(FindObjectsByType<CellSlot>(FindObjectsSortMode.None));
        var core = Core.Active != null ? Core.Active.transform.position : Vector3.zero;
        slots.Sort((a, b) => (a.transform.position - core).sqrMagnitude.CompareTo((b.transform.position - core).sqrMagnitude));

        int placed = 0;
        foreach (var slot in slots)
        {
            if (placed >= turretCount) break;
            if (slot == null || slot.IsOccupied) continue;
            var data = turrets[placed % turrets.Count];
            if (slot.TryPlace(data.prefab, data, out _)) placed++;
        }
        return placed;
    }

    private static int Priority(TurretDataSO t)
    {
        return t.turretType == TurretType.WarBanner || t.turretType == TurretType.Warden ? 1 : 0;
    }

    private IEnumerator Record()
    {
        var frameTimes = new List<double>(4096);
        var gcAllocs = new List<long>(4096);
        string profilePath = Path.Combine(Application.persistentDataPath, $"benchmark_{Label}.raw");

        Profiler.logFile = profilePath;
        Profiler.enableBinaryLog = true;
        Profiler.enabled = true;

        using (var mainThread = ProfilerRecorder.StartNew(ProfilerCategory.Internal, "Main Thread", 1))
        using (var gc = ProfilerRecorder.StartNew(ProfilerCategory.Memory, "GC Allocated In Frame", 1))
        {
            float end = Time.unscaledTime + recordSeconds;
            yield return null;
            float minEnd = Time.unscaledTime + 5f;
            while (Time.unscaledTime < end)
            {
                if (Time.unscaledTime > minEnd && WaveManager.Instance != null && WaveManager.Instance.GetEnemiesAlive() <= 0) break;
                yield return null;
                double ms = mainThread.Valid && mainThread.LastValue > 0 ? mainThread.LastValue / 1e6 : Time.unscaledDeltaTime * 1000.0;
                frameTimes.Add(ms);
                gcAllocs.Add(gc.Valid ? gc.LastValue : 0);
            }
        }

        Profiler.enabled = false;
        Profiler.enableBinaryLog = false;
        Profiler.logFile = string.Empty;

        LastResult = Summarize(frameTimes, gcAllocs, profilePath);
        string resultPath = Path.Combine(Application.persistentDataPath, $"benchmark_{Label}.txt");
        File.WriteAllText(resultPath, LastResult);
        Debug.Log($"[BenchmarkScenario] Result written to {resultPath}\n{LastResult}");
    }

    private string Summarize(List<double> frames, List<long> gc, string profilePath)
    {
        var sorted = new List<double>(frames);
        sorted.Sort();
        double sum = 0;
        int over16 = 0;
        int over33 = 0;
        foreach (var f in frames)
        {
            sum += f;
            if (f > 16.7) over16++;
            if (f > 33.3) over33++;
        }
        long gcSum = 0;
        long gcMax = 0;
        foreach (var g in gc)
        {
            gcSum += g;
            if (g > gcMax) gcMax = g;
        }

        var sb = new StringBuilder();
        sb.AppendLine($"label={Label}");
        sb.AppendLine($"editor={Application.isEditor} development={Debug.isDebugBuild}");
        sb.AppendLine($"wave={WaveManager.Instance?.GetCurrentWave()} alive={WaveManager.Instance?.GetEnemiesAlive()} turrets={FindObjectsByType<Turret>(FindObjectsSortMode.None).Length}");
        sb.AppendLine($"frames={frames.Count}");
        sb.AppendLine($"mainThreadAvgMs={(frames.Count > 0 ? sum / frames.Count : 0):0.00}");
        sb.AppendLine($"p50={Percentile(sorted, 0.50):0.00} p95={Percentile(sorted, 0.95):0.00} p99={Percentile(sorted, 0.99):0.00}");
        sb.AppendLine($"framesOver16_7={over16} framesOver33={over33}");
        sb.AppendLine($"gcAllocAvgBytes={(gc.Count > 0 ? gcSum / gc.Count : 0)} gcAllocMaxBytes={gcMax}");
        sb.AppendLine($"profile={profilePath}");
        return sb.ToString();
    }

    private static double Percentile(List<double> sorted, double p)
    {
        if (sorted.Count == 0) return 0;
        int idx = Mathf.Clamp(Mathf.CeilToInt((float)(p * sorted.Count)) - 1, 0, sorted.Count - 1);
        return sorted[idx];
    }
}
