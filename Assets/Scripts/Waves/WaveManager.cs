using System;
using System.Collections;
using UnityEngine;

public class WaveManager : MonoBehaviour
{
    public static WaveManager Instance { get; private set; }

    [Header("Wave Recipes (SO)")]
    [SerializeField] private WaveRecipeList recipeList;
    public WaveRecipeList RecipeList => recipeList;

    [Header("Global Enemy Count Multiplier")]
    [Range(0.5f, 3f)]
    [SerializeField] private float enemyCountMultiplier = 1f;
    public float EnemyCountMultiplier => enemyCountMultiplier * (GameModifiersManager.Instance != null ? GameModifiersManager.Instance.enemyCountMultiplier : 1f);

    [Header("Settings")]
    [SerializeField] private int maxWaves = 30;
    [Tooltip("Waves per zone. The last wave of each zone is the boss wave.")]
    [SerializeField, Min(1)] private int wavesPerZone = DefaultWavesPerZone;

    public const int DefaultWavesPerZone = 10;
    public static int WavesPerZone => Instance != null ? Mathf.Max(1, Instance.wavesPerZone) : DefaultWavesPerZone;
    public static int GetZone(int wave) => Mathf.Max(1, (Mathf.Max(1, wave) - 1) / WavesPerZone + 1);
    public static bool IsBossWave(int wave) => wave > 0 && (wave % WavesPerZone == 0 || IsFinalBattle(wave));
    /// <summary>A last wave after the last complete zone: the final boss.</summary>
    public static bool IsFinalBattle(int wave) => Instance != null && wave == Instance.maxWaves && wave % WavesPerZone != 0;
    public static bool IsFinalZone(int zone) => Instance != null && Instance.maxWaves % WavesPerZone != 0 && zone >= ZoneCount;
    public static int ZoneCount => Instance != null ? Mathf.Max(1, Mathf.CeilToInt(Instance.maxWaves / (float)WavesPerZone)) : 3;

    public bool IsMiniBossWave(int wave)
    {
        var recipe = GetRecipe(wave);
        if (recipe == null) return false;
        foreach (var step in recipe.steps)
            if (EnemyTypes.IsMiniBoss(step.enemyType)) return true;
        return false;
    }

    public WaveRecipe GetRecipe(int wave)
    {
        if (recipeList == null || recipeList.waveRecipes == null) return null;
        return recipeList.waveRecipes.Find(r => r.waveNumber == wave);
    }

    [Header("Autostart")]
    [Tooltip("If enabled, placing a tile or turret while no wave is running starts the next wave.")]
    [SerializeField] private bool autoStartOnPlacement = true;

    [Tooltip("Debounce for several placement events in quick succession.")]

    [SerializeField] private float placementCooldown = 0.15f;

    public int MaxWaves => maxWaves;

    [Header("Next Wave")]
    [SerializeField] private float nextWaveDelaySeconds = 10f;
    private Coroutine nextWaveCountdownCo;

    private float _nextAllowedPlacementStartTime = 0f;

    private int currentWave = 0;
    private int enemiesAlive = 0;
    private int enemiesThisWave = 0;
    private int consecutiveOtherWorldWaves = 0;
    private int totalEnemiesKilled = 0;
    public int GetTotalEnemiesKilled() => totalEnemiesKilled;

    public bool WaveInProgress => enemiesAlive > 0;
    public bool IsFirstWave => isFirstWave;
    public bool IsLastWave() => currentWave >= maxWaves;

    private bool isFirstWave = true;
    private bool waveStarted = false;

    public event Action<int, int> OnWaveStarted;
    public event Action OnWaveEnded;
    public event System.Action<int> OnEnemiesRemainingChanged;
    public event System.Action<float> OnNextWaveCountdownTick;
    public event System.Action OnNextWaveReady;
    public event System.Action<int> OnWaveNumberChanged;

    private void Awake()
    {
        if (Instance == null) Instance = this;
        else Destroy(gameObject);

        UIController.Instance?.UpdateWave(currentWave, maxWaves);
        UIController.Instance?.UpdateEnemiesRemaining(enemiesAlive);
    }

    private void OnEnable()
    {
        PlacementEvents.OnTurretPlaced += HandleTurretPlaced;
        PlacementEvents.OnTileApplied += HandleTileApplied;
    }

    private void OnDisable()
    {
        PlacementEvents.OnTurretPlaced -= HandleTurretPlaced;
        PlacementEvents.OnTileApplied -= HandleTileApplied;
    }

    private void HandleTurretPlaced(PlacementEvents.TurretPlacedInfo info)
    {
        TryAutoStartAfterPlacement("TurretPlaced");
    }

    private void HandleTileApplied(PlacementEvents.TileAppliedInfo info)
    {
        TryAutoStartAfterPlacement("TileApplied");
    }

    private void TryAutoStartAfterPlacement(string source)
    {
        if (!autoStartOnPlacement) return;

        if (TutorialManager.Instance != null && !TutorialManager.Instance.AllowStartWave)
            return;

        if (Time.unscaledTime < _nextAllowedPlacementStartTime) return;
        _nextAllowedPlacementStartTime = Time.unscaledTime + placementCooldown;

        if (waveStarted || WaveInProgress) return;
        if (IsLastWave()) return;

        Log.Info("WaveManager", $"Autostart from {source}. Current wave: {currentWave}, enemies alive: {enemiesAlive}");
        StartNextWave();
    }

    public void StartNextWave()
    {
        if (waveStarted) return;
        if (IsLastWave())
        {
            Debug.Log("[WaveManager] The last wave has already been reached");
            return;
        }

        waveStarted = true;
        currentWave++;
        OnWaveNumberChanged?.Invoke(currentWave);

        enemiesThisWave = CalculateEnemiesThisWave();
        enemiesAlive = enemiesThisWave;
        OnEnemiesRemainingChanged?.Invoke(enemiesAlive);

        Log.Info("WaveManager", $"Wave {currentWave} started with {enemiesThisWave} enemies");
        OnWaveStarted?.Invoke(currentWave, enemiesThisWave);

        TutorialEventHub.RaiseWaveStarted();

        if (nextWaveCountdownCo != null) { StopCoroutine(nextWaveCountdownCo); nextWaveCountdownCo = null; }

        UIController.Instance?.UpdateWave(currentWave, maxWaves);
        UIController.Instance?.UpdateEnemiesRemaining(enemiesAlive);
    }
    public void ForceStartNextWave()
    {
        if (TutorialManager.Instance != null && !TutorialManager.Instance.AllowStartWave)
            return;

        if (waveStarted || WaveInProgress || IsLastWave())
        {
            Debug.Log("[WaveManager] Cannot force a new wave right now");
            return;
        }

        if (nextWaveCountdownCo != null)
        {
            StopCoroutine(nextWaveCountdownCo);
            nextWaveCountdownCo = null;
        }

        Debug.Log("[WaveManager] Starting the next wave manually");
        StartNextWave();
    }
    public void JumpToWave(int wave)
    {
        int target = Mathf.Clamp(wave, 1, maxWaves);

        if (nextWaveCountdownCo != null)
        {
            StopCoroutine(nextWaveCountdownCo);
            nextWaveCountdownCo = null;
        }

        waveStarted = false;
        enemiesAlive = 0;
        enemiesThisWave = 0;
        OnEnemiesRemainingChanged?.Invoke(enemiesAlive);

        currentWave = target - 1;

        UIController.Instance?.UpdateWave(currentWave, maxWaves);
        UIController.Instance?.UpdateEnemiesRemaining(enemiesAlive);

        Debug.Log($"[WaveManager] JumpToWave({wave}): starting wave {target}");
        StartNextWave();
    }

    public void RegisterExtraEnemies(int count)
    {
        if (!waveStarted || count <= 0) return;

        enemiesAlive += count;
        enemiesThisWave += count;

        OnEnemiesRemainingChanged?.Invoke(enemiesAlive);
        UIController.Instance?.UpdateEnemiesRemaining(enemiesAlive);
    }

    public void NotifyEnemyRemoved(bool wasKilled)
    {
        enemiesAlive = Mathf.Max(0, enemiesAlive - 1);
        if (wasKilled) totalEnemiesKilled++;

        OnEnemiesRemainingChanged?.Invoke(enemiesAlive);

        UIController.Instance?.UpdateEnemiesRemaining(enemiesAlive);

        if (waveStarted && enemiesAlive <= 0)
        {
            Log.Info("WaveManager", $"Wave {currentWave} finished");
            waveStarted = false;
            OnWaveEnded?.Invoke();

            TutorialEventHub.RaiseWaveCompleted();

            if (nextWaveCountdownCo != null) StopCoroutine(nextWaveCountdownCo);
            nextWaveCountdownCo = StartCoroutine(NextWaveCountdownRoutine());
        }
    }
    private IEnumerator NextWaveCountdownRoutine()
    {
        float t = nextWaveDelaySeconds;
        while (t > 0f)
        {
            OnNextWaveCountdownTick?.Invoke(t);
            yield return null;
            t -= Time.deltaTime;
        }

        OnNextWaveCountdownTick?.Invoke(0f);
        OnNextWaveReady?.Invoke();
        nextWaveCountdownCo = null;
    }
    public int GetCurrentWave() => currentWave;
    public int GetEnemiesAlive() => enemiesAlive;
    public int GetEnemiesThisWave() => enemiesThisWave;

    private readonly System.Collections.Generic.List<int> stepCounts = new System.Collections.Generic.List<int>();

    /// <summary>Enemies of step <paramref name="step"/> of the current wave, fixed when the wave started.</summary>
    public int GetStepCount(int step) => step >= 0 && step < stepCounts.Count ? stepCounts[step] : 0;

    public static int StepCount(int baseCount, float multiplier) => Mathf.Max(0, Mathf.CeilToInt(baseCount * multiplier));

    private int CalculateEnemiesThisWave()
    {
        stepCounts.Clear();
        if (recipeList == null)
        {
            Debug.LogWarning("[WaveManager] WaveRecipeList is not assigned");
            return 0;
        }

        var recipe = GetRecipe(currentWave);
        if (recipe == null)
        {
            Debug.LogWarning($"[WaveManager] No recipe configured for wave {currentWave}");
            return 0;
        }

        float multiplier = EnemyCountMultiplier;
        int total = 0;
        foreach (var step in recipe.steps)
        {
            int count = StepCount(step.count, multiplier);
            stepCounts.Add(count);
            total += count;
        }

        Log.Info("WaveManager", $"Total enemies this wave: {total} (x{multiplier})");
        return total;
    }

    public void ResetWaves()
    {
        currentWave = 0;
        enemiesAlive = 0;
        enemiesThisWave = 0;
        waveStarted = false;
        totalEnemiesKilled = 0;

        UIController.Instance?.UpdateWave(currentWave, maxWaves);
        UIController.Instance?.UpdateEnemiesRemaining(enemiesAlive);
    }
}
