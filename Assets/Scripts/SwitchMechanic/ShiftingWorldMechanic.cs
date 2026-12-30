using UnityEngine;

public class ShiftingWorldMechanic : MonoBehaviour
{
    public enum World { Normal, Other }

    [Header("Refs")]
    [SerializeField] private GridGenerator grid;
    [SerializeField] private ShiftingWorldUI ui;
    [SerializeField] private ShiftingWorldAudio shiftingWorldAudio;
    [SerializeField] private FogWorldMaterialSwitcher fogWorld;

    [Header("State")]
    [SerializeField] private World currentWorld = World.Normal;

    [Header("Progress (0..100)")]
    [SerializeField, Range(0f, 100f)] private float normalProgress = 0f;
    [SerializeField, Range(0f, 100f)] private float otherProgress = 0f;

    [Tooltip("The run starts with a tile and a turret to choose. The wave waits for the player anyway.")]
    [SerializeField] private bool startCharged = true;

    [Header("Speed Settings")]
    [SerializeField] private float speedPerSecond = 10f;
    [SerializeField, Range(0f, 1f)] private float passiveMultiplier = 0.25f;

    [Header("Open Lanes")]
    [Tooltip("Bar speed bonus per open enemy lane beyond the first (0.1 = +10%).")]
    [SerializeField, Min(0f)] private float laneBonus = 0.10f;

    [Header("Turret Count")]
    [Tooltip("Placed turrets that do not slow the turret bar down.")]
    [SerializeField, Min(0)] private int freeTurrets = 20;
    [Tooltip("Each turret above that makes the next one cost this much more charge (0.08 = +8%).")]
    [SerializeField, Min(0f)] private float extraTurretCost = 0.08f;

    [Header("World Switch")]
    [SerializeField, Tooltip("Cooldown in seconds before the world can be switched again")]
    private float toggleCooldownSeconds = 10f;
    private float toggleCooldownLeft = 0f;

    public float EffectiveCooldownSeconds => toggleCooldownSeconds * (1f - Mathf.Clamp01(GameModifiersManager.Stat(ModifierStat.ShiftCooldownReduction)));

    private bool normalWaitingChoice = false;
    private bool otherWaitingChoice = false;
    private bool isOtherWorld = false;

    public World CurrentWorld => currentWorld;

    public const float FullBar = 100f;

    public event System.Action<World> OnBarReset;
    public event System.Action<int, float> OnLanesChanged;

    public static float LaneBonusPerLane { get; private set; } = 0.10f;

    private int openLanes = 1;
    public int OpenLanes => openLanes;
    public float LaneSpeedBonus => laneBonus * Mathf.Max(0, openLanes - 1);
    public float LaneSpeedMultiplier => 1f + LaneSpeedBonus;

    private int turretCount = -1;
    /// <summary>How fast the turret bar charges with the turrets placed now: 1 is full speed.</summary>
    public float TurretPace { get; private set; } = 1f;

    public static float PaceFor(int turrets, int free, float extraCost) => 1f / (1f + extraCost * Mathf.Max(0, turrets - free));

    private void RefreshTurretPace()
    {
        int count = TurretManager.Existing != null ? TurretManager.Existing.GetAllTurrets().Count : 0;
        if (count == turretCount) return;
        turretCount = count;
        TurretPace = PaceFor(count, freeTurrets, extraTurretCost);
        if (ui != null) ui.SetTurretPace(count, TurretPace);
    }

    public bool IsBarWaiting(World bar) => bar == World.Normal ? normalWaitingChoice : otherWaitingChoice;
    public float GetProgress(World bar) => bar == World.Normal ? normalProgress : otherProgress;

    public float AddCharge(World bar, float amount)
    {
        if (amount <= 0f) return 0f;
        if (IsBarWaiting(bar)) return amount;

        float current = GetProgress(bar);
        float applied = Mathf.Min(amount, FullBar - current);
        if (applied < 0f) applied = 0f;

        if (bar == World.Normal) normalProgress = Mathf.Min(FullBar, normalProgress + applied);
        else otherProgress = Mathf.Min(FullBar, otherProgress + applied);

        return amount - applied;
    }

    private void RecalculateLanes()
    {
        int lanes = 1;
        if (grid != null)
        {
            var points = grid.GetSpawnPoints();
            lanes = Mathf.Max(1, points != null ? points.Count : 1);
        }
        if (lanes == openLanes) return;
        openLanes = lanes;
        Log.Info(nameof(ShiftingWorldMechanic), $"Open lanes: {openLanes} (+{LaneSpeedBonus * 100f:0}% build speed)");
        OnLanesChanged?.Invoke(openLanes, LaneSpeedBonus);
        if (ui != null) ui.SetLanes(openLanes, LaneSpeedBonus);
    }

    private void HandleTilePlaced(PlacedTile tile)
    {
        RecalculateLanes();
    }

    private void Awake()
    {
        LaneBonusPerLane = laneBonus;
        if (ui != null)
        {
            ui.OnTurretChosen += HandleTurretChosen;
            ui.OnTurretLevelUp += HandleTurretLevelUp;
            ui.OnTurretPlacedSuccessfully += HandleTurretPlacedSuccessfully;
        }
    }

    private void Start()
    {
        WorldState.Initialize(currentWorld);
        if (startCharged) normalProgress = otherProgress = FullBar;

        if (grid == null) grid = FindFirstObjectByType<GridGenerator>();
        if (grid != null) grid.OnTilePlaced += HandleTilePlaced;
        openLanes = 0;
        RecalculateLanes();

        if (fogWorld != null)
        {
            bool startInOther = (currentWorld == World.Other);
            isOtherWorld = startInOther;
            fogWorld.SetWorld(startInOther);
        }
    }

    public bool LastSwitchUsedSlowMotion { get; private set; }

    public float CooldownLeft => toggleCooldownLeft;

    /// <summary>What the key and the HUD button do.</summary>
    public bool TrySwitchWorld()
    {
        if (GameTime.IsPaused) return false;
        if (toggleCooldownLeft <= 0f) return SwitchWorld();
        if (ui != null) ui.ShakeCooldownRing();
        if (shiftingWorldAudio != null) shiftingWorldAudio.PlayUnavailable();
        return false;
    }

    public bool SwitchWorld()
    {
        if (TutorialManager.Instance != null && !TutorialManager.Instance.AllowWorldSwitch)
            return false;

        currentWorld = (currentWorld == World.Normal) ? World.Other : World.Normal;
        isOtherWorld = (currentWorld == World.Other);
        WorldState.Set(currentWorld);

        if (shiftingWorldAudio != null)
            shiftingWorldAudio.PlayWorldSound(isOtherWorld);

        if (fogWorld != null)
            fogWorld.SetWorld(isOtherWorld);

        if (ui != null)
            ui.SetWorldIcon(currentWorld);

        toggleCooldownLeft = Mathf.Max(0.01f, EffectiveCooldownSeconds);

        if (currentWorld == World.Normal && !normalWaitingChoice)
        {
            float charge = GameModifiersManager.Stat(ModifierStat.ShiftChargeTileBar);
            if (charge > 0f) AddCharge(World.Normal, charge);
        }

        var feedback = FeedbackSettings.Current;
        LastSwitchUsedSlowMotion = feedback.slowMotionAtHighSpeed || GameTime.Speed <= 1f;
        if (LastSwitchUsedSlowMotion)
            SlowMotion.Play(feedback.worldShiftSlowScale, feedback.worldShiftSlowDuration);
        WorldShiftPostFX.Pulse();

        Log.Info("ShiftingWorldMechanic", $"Switched world to {currentWorld}");

        TutorialEventHub.RaiseWorldSwitched();
        return true;
    }

    private void Update()
    {
        if (toggleCooldownLeft > 0f)
        {
            toggleCooldownLeft = Mathf.Max(0f, toggleCooldownLeft - Time.deltaTime);
        }

        if (ui != null)
        {
            float effectiveCooldown = EffectiveCooldownSeconds;
            float cooldownNormalized = (effectiveCooldown <= 0f)
                ? 1f
                : Mathf.Clamp01(1f - (toggleCooldownLeft / effectiveCooldown));
            ui.SetWorldToggleCooldown(cooldownNormalized);
        }
        if (GameKeys.Down(GameKey.SwitchRealm)) TrySwitchWorld();

        RefreshTurretPace();
        float dt = Time.deltaTime;
        float laneMultiplier = LaneSpeedMultiplier;
        float activeDelta = speedPerSecond * laneMultiplier * dt;
        float normalActiveDelta = activeDelta * Mathf.Max(0f, GameModifiersManager.Multiplier(ModifierStat.TileBarSpeed));
        float otherActiveDelta = activeDelta * Mathf.Max(0f, GameModifiersManager.Multiplier(ModifierStat.TurretBarSpeed)) * TurretPace;

        float extraEnergyPerSecond = WorldEnergyRegistry.GetTotalChargePerSecond();
        float extraDelta = extraEnergyPerSecond * dt;

        if (currentWorld == World.Normal)
        {
            if (!normalWaitingChoice)
                normalProgress = Mathf.Min(100f, normalProgress + normalActiveDelta + extraDelta);
            if (!otherWaitingChoice)
                otherProgress = Mathf.Min(100f, otherProgress + otherActiveDelta * passiveMultiplier);
        }
        else
        {
            if (!otherWaitingChoice)
                otherProgress = Mathf.Min(100f, otherProgress + otherActiveDelta + extraDelta * TurretPace);
            if (!normalWaitingChoice)
                normalProgress = Mathf.Min(100f, normalProgress + normalActiveDelta * passiveMultiplier);
        }

        if (ui != null)
            ui.SetWorldProgress(normalProgress / 100f, otherProgress / 100f);

        MarkFullBars();
    }

    /// <summary>A full bar waits until the player presses it.</summary>
    private void MarkFullBars()
    {
        if (Mathf.FloorToInt(normalProgress) >= 100) normalWaitingChoice = true;
        if (Mathf.FloorToInt(otherProgress) >= 100) otherWaitingChoice = true;
    }

    /// <summary>What pressing a bar of the HUD does: opens its choice if the bar is full and nothing else is open.</summary>
    public bool TryOpenChoice(World bar)
    {
        if (ui == null || GameTime.IsPaused || !IsBarWaiting(bar)) return false;
        if (ui.IsTileChoiceActive || ui.IsTurretChoiceActive || ModalPanelQueue.Instance.HasOpenPanel) return false;

        if (bar == World.Normal)
            ModalPanelQueue.Instance.Enqueue(() => ui.ShowNormalReached(() => ResetBar(World.Normal)), () => ui != null && ui.IsTileChoiceActive, ModalPriority.TileOrTurret, "Tile panel");
        else
            ModalPanelQueue.Instance.Enqueue(() => ui.ShowOtherReached(() => ResetBar(World.Other)), () => ui != null && ui.IsTurretChoiceActive, ModalPriority.TileOrTurret, "Turret panel");
        return true;
    }

    // Placing a turret reports it twice: the second one must not erase the banked charge
    private void ResetBar(World bar)
    {
        if (!IsBarWaiting(bar)) return;
        if (bar == World.Normal)
        {
            normalProgress = 0f;
            normalWaitingChoice = false;
        }
        else
        {
            otherProgress = 0f;
            otherWaitingChoice = false;
        }
        OnBarReset?.Invoke(bar);
    }

    private void OnDestroy()
    {
        // WorldState outlives the scene: the ground and the HUD of the next run read it before Start
        WorldState.Initialize(World.Normal);

        if (grid != null) grid.OnTilePlaced -= HandleTilePlaced;
        if (ui != null)
        {
            ui.OnTurretChosen -= HandleTurretChosen;
            ui.OnTurretLevelUp -= HandleTurretLevelUp;
            ui.OnTurretPlacedSuccessfully -= HandleTurretPlacedSuccessfully;
        }
    }

    private void HandleTurretLevelUp(TurretDataSO turret, TurretLevelData levelData)
    {
        Log.Info("ShiftingWorldMechanic", $"{turret.displayName} reached level {levelData.currentLevel}");
    }

    private void HandleTurretChosen(TurretDataSO so) {  }

    private void HandleTurretPlacedSuccessfully(World world) => ResetBar(world);

    public int GetNormalInt() => Mathf.Min(100, Mathf.FloorToInt(normalProgress));
    public int GetOtherInt() => Mathf.Min(100, Mathf.FloorToInt(otherProgress));
    public ShiftingWorldMechanic.World GetCurrentWorld()
    {
        return currentWorld;
    }
}
