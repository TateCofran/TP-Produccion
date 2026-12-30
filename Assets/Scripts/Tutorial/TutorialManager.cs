using System;
using System.Collections;
using UnityEngine;
using UnityEngine.SceneManagement;
using World = ShiftingWorldMechanic.World;

/// <summary>
/// Guided practice run: one instruction at a time, most of them finished by doing the thing. What was not explained yet is locked.
/// What only shows up in a longer run is told by <see cref="FirstTimeTips"/>.
/// </summary>
public class TutorialManager : MonoBehaviour
{
    public static TutorialManager Instance;

    [SerializeField] private bool autoStart = true;
    [SerializeField] private string mainMenuSceneName = "Menu";
    [Tooltip("Time to see the tick of a goal before the next step.")]
    [SerializeField, Min(0f)] private float doneSeconds = 0.8f;

    private const int Reward = 10;

    private TutorialCard card;
    private TutorialStep[] steps;
    private int currentStep = -1;
    private bool running, advancing, paused;

    public int CurrentStepIndex => currentStep;
    public int StepCount => steps.Length;
    public bool IsRunning => running;
    public TutorialStep Current => running && currentStep >= 0 && currentStep < steps.Length ? steps[currentStep] : null;

    #region Action Locks for Other Systems
    public bool AllowPlaceTiles { get; private set; } = true;
    public bool AllowPlaceTurrets { get; private set; } = true;
    public bool AllowStartWave { get; private set; } = true;
    public bool AllowWorldSwitch { get; private set; } = true;
    #endregion

    private void Awake()
    {
        if (Instance != null)
        {
            Destroy(gameObject);
            return;
        }
        Instance = this;
        steps = BuildSteps();
    }

    private void OnEnable()
    {
        TutorialEventHub.CameraMoved += HandleCameraMoved;
        TutorialEventHub.ZoomedOut += HandleZoomedOut;
        TutorialEventHub.ChoiceOpened += HandleChoiceOpened;
        TutorialEventHub.TilePlaced += HandleTilePlaced;
        TutorialEventHub.WorldSwitched += HandleWorldSwitched;
        TutorialEventHub.TurretPlaced += HandleTurretPlaced;
        TutorialEventHub.WaveStarted += HandleWaveStarted;
        TutorialEventHub.WaveCompleted += HandleWaveCompleted;
        TutorialEventHub.ModifierChosen += HandleModifierChosen;
    }

    private void OnDisable()
    {
        TutorialEventHub.CameraMoved -= HandleCameraMoved;
        TutorialEventHub.ZoomedOut -= HandleZoomedOut;
        TutorialEventHub.ChoiceOpened -= HandleChoiceOpened;
        TutorialEventHub.TilePlaced -= HandleTilePlaced;
        TutorialEventHub.WorldSwitched -= HandleWorldSwitched;
        TutorialEventHub.TurretPlaced -= HandleTurretPlaced;
        TutorialEventHub.WaveStarted -= HandleWaveStarted;
        TutorialEventHub.WaveCompleted -= HandleWaveCompleted;
        TutorialEventHub.ModifierChosen -= HandleModifierChosen;
        SetPaused(false);
        // Everything it locked works again if something turns it off
        if (running) Release();
        running = false;
    }

    private void OnDestroy()
    {
        if (Instance == this) Instance = null;
    }

    private void Start()
    {
        if (autoStart && !running && (TutorialProgress.ForceTutorialThisRun || !TutorialProgress.IsCompleted)) ForceStartTutorial();
        TutorialProgress.ForceTutorialThisRun = false;
    }

    private TutorialStep[] BuildSteps()
    {
        string mortal = $"<color=#{ColorUtility.ToHtmlStringRGB(UiKit.NormalColor)}>{WorldNames.Mortal}</color>";
        string shadow = $"<color=#{ColorUtility.ToHtmlStringRGB(UiKit.OtherColor)}>{WorldNames.Shadow}</color>";
        return new[]
        {
            // --- The map ---
            new TutorialStep
            {
                title = "The core",
                text = $"Two realms share this land, and the core holds them together. Enemies walk the road to break it.\n\nIn a real run you lose when its health reaches 0. In this practice it can't fall.",
                focus = TutorialFocus.Core
            },
            new TutorialStep
            {
                title = "Look around",
                text = "<b>{key:MoveUp} {key:MoveLeft} {key:MoveDown} {key:MoveRight}</b> or the arrow keys move the camera. You can also hold the <b>right button</b> and drag.",
                goal = "Move the camera",
                waitFor = TutorialEventType.CameraMoved
            },
            new TutorialStep
            {
                title = "The fog",
                text = "Fog covers everything you haven't built on. Each tile you place opens it.\n\nThe <b>mouse wheel</b>, or <b>{key:ZoomOut}</b> and <b>{key:ZoomIn}</b>, zoom out and in.",
                goal = "Zoom all the way out",
                waitFor = TutorialEventType.ZoomedOut,
                onEnter = () =>
                {
                    if (View != null && View.IsZoomedOut) Check(TutorialEventType.ZoomedOut);
                }
            },
            new TutorialStep
            {
                title = "Shrines",
                text = "Four shrines sleep on the map. Put a tile side by side with one and it wakes up for the rest of the run.\n\n"
                    + "<b>Forge</b>  50% more turret damage\n<b>Watchtower</b>  30% more range\n<b>Obelisk</b>  the realm bonus always counts\n<b>Graveyard</b>  double essence\n\nThey only help what is close to them. When a boss falls, the ones still asleep fall too and new ones rise.",
                focus = TutorialFocus.Shrine
            },
            new TutorialStep
            {
                title = "The boss lair",
                text = "Get the road to the lair before the boss comes and it starts with 25% less health.\n\nIt works once. After that, a new lair appears somewhere else.",
                focus = TutorialFocus.Lair
            },
            new TutorialStep
            {
                title = "Reward zones",
                text = "They show in the fog when you zoom out. Cover a <color=#FFC733>yellow</color> zone with a tile to win its prize.\n\nA <color=#FF6B6B>red</color> one is cursed: two prizes, but the next wave brings a pack of elite enemies.",
                focus = TutorialFocus.RewardZone
            },

            // --- Build ---
            new TutorialStep
            {
                title = "Tiles",
                text = "The left bar fills with time and with kills. When it's full it waits for you: nothing opens by itself.",
                goal = "Click the Tiles bar",
                waitFor = TutorialEventType.TileChoiceOpened,
                focus = TutorialFocus.TileBar,
                allowTiles = true,
                onEnter = () =>
                {
                    FillBar(World.Normal);
                    if (View != null) View.FocusOn(CorePoint, 0.4f);
                }
            },
            new TutorialStep
            {
                title = "Build the road",
                text = "Pick a card, then click an arrow. Hover it first to see where the tile goes and which zones it touches.\n\n<b>{key:TurnTile}</b> turns the pieces that can go more than one way. Once placed, they stay.\n\nColored roads hurt, slow, stun or stop healing.",
                goal = "Place a tile",
                waitFor = TutorialEventType.TilePlaced,
                allowTiles = true
            },
            new TutorialStep
            {
                title = "Switch realms",
                text = $"Tiles belong to the {mortal}, turrets to the {shadow}.\n\nThe bar of the realm you are in fills four times faster. After a switch you have to wait a moment to switch again.",
                goal = "Press {key:SwitchRealm} or the round button",
                waitFor = TutorialEventType.WorldSwitched,
                focus = TutorialFocus.ShiftButton,
                allowWorld = true
            },
            new TutorialStep
            {
                title = "Turrets",
                text = $"You are in the {shadow}. Its bar gives you turrets.",
                goal = "Click the Turrets bar",
                waitFor = TutorialEventType.TurretChoiceOpened,
                focus = TutorialFocus.TurretBar,
                allowTurrets = true,
                onEnter = () => FillBar(World.Other)
            },
            new TutorialStep
            {
                title = "Guard the road",
                text = "Pick a turret and click a free cell. The circle shows its range: try to cover a corner of the road.\n\nEach turret is stronger in one realm. Its card says which.",
                goal = "Place a turret",
                waitFor = TutorialEventType.TurretPlaced,
                allowTurrets = true
            },
            new TutorialStep
            {
                title = "Synergies",
                text = "A turret next to the right colored road gets stronger, like a Sniper beside Slow. Join tiles of the same color and the bonus grows.\n\nWhere two colors touch they clash, and the border hits whoever walks over it.\n\nClick a turret to read its bonuses."
            },
            new TutorialStep
            {
                title = "Copies",
                text = "Choosing a turret or a tile you already have adds a copy. With enough copies it levels up, and so do all the ones on the board.\n\nThe cards show how many you need."
            },

            // --- Fight ---
            new TutorialStep
            {
                title = "Start the wave",
                text = "Here you can see who comes next. Between waves there is no hurry.\n\nIn a real run, placing a tile or a turret also starts it.",
                goal = "Click Start wave",
                waitFor = TutorialEventType.WaveStarted,
                focus = TutorialFocus.WaveButton,
                allowTiles = true, allowTurrets = true, allowWave = true, allowWorld = true
            },
            new TutorialStep
            {
                title = "Two realms, two targets",
                text = $"Some enemies only exist in one realm. While you are in the other one they look like ghosts and nothing hurts them: switch.\n\nEach kill gives essence of the realm you are in. It charges that bar, and at the end of the run it unlocks new content.",
                focus = TutorialFocus.ShiftButton,
                pause = true,
                allowTiles = true, allowTurrets = true, allowWave = true, allowWorld = true
            },
            new TutorialStep
            {
                title = "Survive",
                text = "Keep building while they come. Speed is at the top left.",
                goal = "Finish the wave",
                waitFor = TutorialEventType.WaveCompleted,
                allowTiles = true, allowTurrets = true, allowWave = true, allowWorld = true
            },
            new TutorialStep
            {
                title = "Modifiers",
                allowTiles = true, allowTurrets = true, // a card picked before the wave ended can still be placed
                text = "Every 5 waves you choose one of three modifiers, and it lasts the whole run. The realm you are in decides which ones you get.\n\nTry it now.",
                button = "Show me"
            },
            new TutorialStep
            {
                title = "Your first modifier",
                text = "If you still have a tile or a turret to place, do it first.",
                goal = "Choose a card",
                waitFor = TutorialEventType.ModifierChosen,
                allowTiles = true, allowTurrets = true,
                onEnter = OfferModifier
            },
            new TutorialStep
            {
                title = "The road ahead",
                text = "There are five lands, ten waves each. A boss closes every land, and when it falls the next one spreads over the map.\n\nAt the end waits <b>The Sundered King</b>. When he breaks in two, one half stays in each realm.",
                button = "Finish",
                focus = TutorialFocus.Core
            }
        };
    }

    // --- Run ---

    /// <summary>Starts it from the first step, even if it was finished before.</summary>
    public void ForceStartTutorial()
    {
        if (card == null) card = TutorialCard.Create("TutorialCard");
        if (card == null) return;
        running = true;
        advancing = false;
        currentStep = -1;
        if (Core.Active != null) Core.Active.SetInfiniteHealth(true);
        NextStep();
    }

    public void SkipTutorial()
    {
        if (!running) return;
        StopAllCoroutines();
        TutorialProgress.MarkCompleted();
        End();
    }

    private void End()
    {
        running = false;
        SetPaused(false);
        Release();
        card.Hide();
    }

    private void Release()
    {
        AllowPlaceTiles = AllowPlaceTurrets = AllowStartWave = AllowWorldSwitch = true;
        if (Core.Active != null) Core.Active.SetInfiniteHealth(false);
    }

    public void NextStep()
    {
        if (!running) return;
        advancing = false;
        currentStep++;
        if (currentStep >= steps.Length)
        {
            Finish();
            return;
        }

        var s = steps[currentStep];
        AllowPlaceTiles = s.allowTiles;
        AllowPlaceTurrets = s.allowTurrets;
        AllowStartWave = s.allowWave;
        AllowWorldSwitch = s.allowWorld;
        SetPaused(s.pause);

        bool manual = s.waitFor == TutorialEventType.Manual;
        card.Show(s.title, s.text, s.goal, manual ? s.button : null, NextStep, "Skip tutorial", SkipTutorial, currentStep, steps.Length);
        Point(s.focus);
        s.onEnter?.Invoke();
    }

    private void Finish()
    {
        bool firstTime = !TutorialProgress.IsCompleted;
        TutorialProgress.MarkCompleted();
        if (firstTime) ProgressionStore.AddXp(World.Normal, Reward);
        End();
        card.Show("You are ready", firstTime ? $"You earned <b>{Reward} {WorldNames.MortalEssence}</b>.\n\nBack to the menu..." : "Back to the menu...", null, null, null, null, null);
        StartCoroutine(ReturnToMenu());
    }

    private IEnumerator ReturnToMenu()
    {
        yield return new WaitForSecondsRealtime(3f);
        if (!string.IsNullOrEmpty(mainMenuSceneName)) SceneManager.LoadScene(mainMenuSceneName);
    }

    private void SetPaused(bool on)
    {
        if (paused == on) return;
        paused = on;
        if (on) GameTime.RequestPause();
        else GameTime.ReleasePause();
    }

    private void Point(TutorialFocus focus)
    {
        var hud = GameHud.Instance != null ? GameHud.Instance.Spot(focus) : null;
        var spot = SpotOnMap(focus, out float height);
        card.PointAt(hud, spot.HasValue ? spot.Value + Vector3.up * height : null);
        if (!spot.HasValue) return;
        if (View != null) View.FocusOn(spot.Value, focus == TutorialFocus.RewardZone ? 0.75f : 0.25f);
    }

    private CameraController view;
    private CameraController View => view != null ? view : view = FindFirstObjectByType<CameraController>();

    private static Vector3 CorePoint
    {
        get
        {
            Vector3 point = Core.Active != null ? Core.Active.transform.position : Vector3.zero;
            point.y = 0f;
            return point;
        }
    }

    private static Vector3? SpotOnMap(TutorialFocus focus, out float height)
    {
        height = 3.4f;
        Vector3 core = CorePoint;
        var shrines = ShrineSystem.Instance;
        switch (focus)
        {
            case TutorialFocus.Core:
                return core;
            case TutorialFocus.Lair:
                return shrines != null && shrines.Lair != null ? shrines.Lair.center : null;
            case TutorialFocus.Shrine:
            {
                Vector3? best = null;
                if (shrines == null) return null;
                foreach (var p in shrines.All)
                    if (p != shrines.Lair && (best == null || (p.center - core).sqrMagnitude < (best.Value - core).sqrMagnitude)) best = p.center;
                return best;
            }
            case TutorialFocus.RewardZone:
            {
                height = 1.5f;
                Vector3? best = null;
                foreach (var zone in FindObjectsByType<RewardZone>(FindObjectsSortMode.None))
                    if (best == null || (zone.Bounds.center - core).sqrMagnitude < (best.Value - core).sqrMagnitude) best = zone.Bounds.center;
                return best;
            }
            default:
                return null;
        }
    }

    private static void FillBar(World bar)
    {
        var mechanic = FindFirstObjectByType<ShiftingWorldMechanic>();
        if (mechanic != null) mechanic.AddCharge(bar, ShiftingWorldMechanic.FullBar);
    }

    private static void OfferModifier()
    {
        var panel = ModifierPanelSelection.Instance;
        if (panel != null) ModalPanelQueue.Instance.Enqueue(() => panel.OpenExtraPick(), () => panel != null && panel.IsOpen, ModalPriority.ExtraPick, "Tutorial modifier");
    }

    // --- Events ---

    private void HandleCameraMoved() => Check(TutorialEventType.CameraMoved);
    private void HandleZoomedOut() => Check(TutorialEventType.ZoomedOut);
    private void HandleChoiceOpened(World bar) => Check(bar == World.Normal ? TutorialEventType.TileChoiceOpened : TutorialEventType.TurretChoiceOpened);
    private void HandleTilePlaced() => Check(TutorialEventType.TilePlaced);
    private void HandleWorldSwitched() => Check(TutorialEventType.WorldSwitched);
    private void HandleTurretPlaced() => Check(TutorialEventType.TurretPlaced);
    private void HandleWaveStarted() => Check(TutorialEventType.WaveStarted);
    private void HandleWaveCompleted() => Check(TutorialEventType.WaveCompleted);
    private void HandleModifierChosen() => Check(TutorialEventType.ModifierChosen);

    private void Check(TutorialEventType happened)
    {
        var step = Current;
        if (step == null || advancing || step.waitFor != happened) return;
        // The next page explains what is already on the screen
        if (happened is TutorialEventType.TileChoiceOpened or TutorialEventType.TurretChoiceOpened)
        {
            NextStep();
            return;
        }
        advancing = true;
        card.MarkDone();
        StartCoroutine(NextAfterTick());
    }

    private IEnumerator NextAfterTick()
    {
        yield return new WaitForSecondsRealtime(doneSeconds);
        NextStep();
    }
}
