using System.Collections;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;
using World = ShiftingWorldMechanic.World;

/// <summary>Parts of the run HUD that no other script fills: the machine (tubes, portal and runes), time buttons, wave banner and notes.</summary>
[DisallowMultipleComponent]
public class GameHud : MonoBehaviour
{
    [Header("Waves")]
    [SerializeField] private TMP_Text waveTotalText;
    [SerializeField] private GameObject countdown;
    [SerializeField] private GameObject nextWaveButton;
    [SerializeField] private RectTransform banner;
    [SerializeField] private TMP_Text bannerTitle;
    [SerializeField] private TMP_Text bannerText;

    [Header("Tubes (0 = tiles, 1 = turrets)")]
    [SerializeField] private RectTransform[] barRoots;
    [SerializeField] private Image[] barPanels;
    [SerializeField] private UiCubes[] barFills;
    [SerializeField] private Image[] barIcons;
    [SerializeField] private TMP_Text[] barTitles;
    [SerializeField] private TMP_Text[] barEssences;
    [SerializeField] private TMP_Text[] barStates;

    [Header("Realm")]
    [SerializeField] private UiPortal portal;
    [SerializeField] private Button shiftButton;
    [SerializeField] private Image shiftIcon;
    [SerializeField] private TMP_Text realmText;
    [SerializeField] private TMP_Text shiftHint;

    [Header("Time")]
    [SerializeField] private Button menuButton;
    [SerializeField] private Button pauseButton;
    [SerializeField] private Image pauseIcon;
    [SerializeField] private Button[] speedButtons;
    [SerializeField] private TMP_Text clock;
    [SerializeField] private GameObject pausedLabel;

    [Header("Others")]
    [Tooltip("Runes of the active modifiers. 0 = Mortal side, 1 = Shadow side.")]
    [SerializeField] private RectTransform[] runes;
    [SerializeField] private GameObject placementHint;
    [SerializeField] private TMP_Text placementText;
    [SerializeField] private GameObject note;
    [SerializeField] private TMP_Text noteText;

    private ShiftingWorldMechanic mechanic;
    private bool paused;
    private int shownCooldown = -1, shownSecond = -1;
    private readonly int[] shownBars = { -2, -2 };
    private readonly float[] barRestY = new float[2];
    private float runTime, noteUntil;
    private Coroutine bannerRoutine;

    public static GameHud Instance { get; private set; }
    public static ShiftingWorldUI Choices { get; private set; }

    private void Awake()
    {
        Instance = this;
        for (int i = 0; i < 2; i++) barRestY[i] = barRoots[i].anchoredPosition.y;
        banner.gameObject.SetActive(false);
        note.SetActive(false);
    }

    private void Start()
    {
        mechanic = FindFirstObjectByType<ShiftingWorldMechanic>();
        Choices = FindFirstObjectByType<ShiftingWorldUI>();

        menuButton.onClick.AddListener(() =>
        {
            Unfocus();
            if (GameManager.Instance != null) GameManager.Instance.PauseGame();
        });
        pauseButton.onClick.AddListener(TogglePause);
        for (int i = 0; i < speedButtons.Length; i++)
        {
            float speed = i + 1;
            speedButtons[i].onClick.AddListener(() =>
            {
                if (paused) TogglePause();
                GameTime.SetSpeed(speed);
                Unfocus();
            });
        }
        shiftButton.onClick.AddListener(() =>
        {
            if (mechanic != null) mechanic.TrySwitchWorld();
            Unfocus();
        });

        GameTime.OnSpeedChanged += ShowSpeed;
        WorldState.OnWorldChanged += ShowRealm;
        if (GameModifiersManager.Instance != null) GameModifiersManager.Instance.OnModifierApplied += HandleModifier;
        if (WaveManager.Instance != null) WaveManager.Instance.OnWaveStarted += ShowBanner;

        ShowSpeed(GameTime.Speed);
        ShowRealm(WorldState.Current);
        ShowModifiers();
    }

    private void OnDestroy()
    {
        if (Instance == this) Instance = null;
        GameTime.OnSpeedChanged -= ShowSpeed;
        WorldState.OnWorldChanged -= ShowRealm;
        if (GameModifiersManager.Instance != null) GameModifiersManager.Instance.OnModifierApplied -= HandleModifier;
        if (WaveManager.Instance != null) WaveManager.Instance.OnWaveStarted -= ShowBanner;
        if (paused) GameTime.ReleasePause();
    }

    /// <summary>Otherwise Enter or Space would press the last clicked button again.</summary>
    public static void Unfocus()
    {
        if (EventSystem.current != null) EventSystem.current.SetSelectedGameObject(null);
    }

    public void TogglePause()
    {
        paused = !paused;
        if (paused) GameTime.RequestPause();
        else GameTime.ReleasePause();
        pauseIcon.sprite = UiKit.Sprite(paused ? "Play" : "Pause");
        pausedLabel.SetActive(paused);
        Unfocus();
    }

    private void ShowSpeed(float speed)
    {
        for (int i = 0; i < speedButtons.Length; i++)
        {
            bool on = Mathf.Approximately(speed, i + 1);
            UiKit.Skin(speedButtons[i], on ? "Bone" : null, on ? "Bone" : "Block");
            speedButtons[i].GetComponentInChildren<TMP_Text>().color = on ? UiKit.DarkInk : UiKit.Ink2;
        }
    }

    private void ShowRealm(World world)
    {
        realmText.text = WorldNames.For(world).Replace(' ', '\n');
        shownBars[0] = shownBars[1] = -2;
    }

    /// <summary>Short message in the middle of the screen.</summary>
    public static void Note(string text)
    {
        if (Instance == null) return;
        Instance.noteText.text = text;
        Instance.note.SetActive(true);
        Instance.noteUntil = Time.unscaledTime + 2.6f;
    }

    // --- Modifiers ---

    private void HandleModifier(ModifierSO modifier) => ShowModifiers();

    private void ShowModifiers()
    {
        foreach (var list in runes)
            for (int i = list.childCount - 1; i >= 0; i--) Destroy(list.GetChild(i).gameObject);
        var manager = GameModifiersManager.Instance;
        if (manager == null) return;
        foreach (var entry in manager.GetModifiers())
        {
            if (entry is not ModifierSO mod) continue;
            // Each rune goes on the side of the realm it improves
            bool shadow = mod.Category is ModifierCategory.OtherWorld or ModifierCategory.LegendaryOther;
            Color tone = ColorOf(mod.Category);
            var item = UiKit.Fill(runes[shadow ? 1 : 0], "Rune");
            UiKit.Size(item, 49.5f, 49.5f);
            UiKit.Box(item, UiKit.PanelColor, true);
            UiKit.Image(UiKit.Rect(item, "Line", Vector2.zero, new Vector2(1f, 0f), new Vector2(4.5f, 0f), new Vector2(-4.5f, 4.5f)), tone);
            var icon = UiKit.Glyph(item, "Core", tone, 30f);
            if (mod.icon != null) icon.sprite = mod.icon;
            item.gameObject.AddComponent<TooltipArea>().text = $"<b>{mod.displayName}</b>\n{mod.description}";
        }
    }

    public static Color ColorOf(ModifierCategory category)
    {
        if (GameModifiersManager.IsLegendary(category)) return UiKit.Gold;
        return category == ModifierCategory.OtherWorld ? UiKit.OtherColor : UiKit.NormalColor;
    }

    // --- Waves ---

    private void ShowBanner(int wave, int enemies)
    {
        waveTotalText.text = $"of {WaveManager.Instance.MaxWaves}";
        bool boss = WaveManager.IsBossWave(wave);
        bannerTitle.text = $"Wave {wave}";
        bannerTitle.color = boss ? UiKit.Error : UiKit.Ink;
        bannerText.text = boss ? "The boss is coming" : $"{enemies} enemies";
        UiKit.Slab(banner.GetComponent<Image>(), boss ? "SlabShadow" : "Slab");
        if (bannerRoutine != null) StopCoroutine(bannerRoutine);
        bannerRoutine = StartCoroutine(BannerRoutine());
    }

    /// <summary>Falls like a tile, stays and goes up again.</summary>
    private IEnumerator BannerRoutine()
    {
        const float duration = 2.1f;
        var group = banner.GetComponent<CanvasGroup>();
        var rest = banner.anchoredPosition;
        rest.y = 0f;
        banner.gameObject.SetActive(true);
        for (float t = 0f; t < duration; t += Time.unscaledDeltaTime)
        {
            float k = t / duration;
            float fall = Mathf.Clamp01(k / 0.13f), leave = Mathf.Clamp01((k - 0.84f) / 0.16f);
            float squash = k is > 0.13f and < 0.21f ? Mathf.Sin((k - 0.13f) / 0.08f * Mathf.PI) * 0.12f : 0f;
            banner.anchoredPosition = rest + new Vector2(0f, (1f - fall * fall) * 390f + leave * leave * 180f);
            banner.localScale = new Vector3(1f + squash * 0.5f, 1f - squash, 1f);
            // It would cover the cards
            bool covered = Choices != null && (Choices.IsTileChoiceActive || Choices.IsTurretChoiceActive);
            group.alpha = covered ? 0f : Mathf.Min(fall, 1f - leave);
            yield return null;
        }
        banner.gameObject.SetActive(false);
        bannerRoutine = null;
    }

    private void Update()
    {
        bool between = nextWaveButton.activeSelf;
        if (countdown.activeSelf && !between) countdown.SetActive(false);
        if (note.activeSelf && Time.unscaledTime > noteUntil) note.SetActive(false);

        runTime += Time.deltaTime;
        int second = Mathf.FloorToInt(runTime);
        if (second != shownSecond)
        {
            shownSecond = second;
            clock.text = $"{second / 60:00}:{second % 60:00}";
        }

        string hint = Choices != null ? Choices.PlacementHint : null;
        if (placementHint.activeSelf != (hint != null)) placementHint.SetActive(hint != null);
        if (hint != null && placementText.text != hint) placementText.text = hint;

        if (mechanic == null) return;
        UpdateBar(0, World.Normal);
        UpdateBar(1, World.Other);

        float total = mechanic.EffectiveCooldownSeconds;
        portal.Show(EffectPaletteSO.Current.Realm(mechanic.CurrentWorld), total > 0f ? 1f - mechanic.CooldownLeft / total : 1f);
        int tenths = Mathf.CeilToInt(mechanic.CooldownLeft * 10f);
        if (tenths == shownCooldown) return;
        shownCooldown = tenths;
        shiftHint.text = tenths > 0 ? $"{tenths / 10f:0.0}s" : "Shift (J)";
        shiftIcon.color = tenths > 0 ? new Color(1f, 1f, 1f, 0.4f) : UiKit.Ink;
    }

    private void UpdateBar(int i, World bar)
    {
        bool ready = mechanic.IsBarWaiting(bar);
        bool placing = ready && Choices != null && Choices.PlacementHint != null;
        float progress = mechanic.GetProgress(bar) / ShiftingWorldMechanic.FullBar;
        barFills[i].Set(ready ? 1f : progress);
        // Two steps, like the voxel animations
        float hop = ready && !placing && Time.unscaledTime % 1.1f > 0.55f ? 4.5f : 0f;
        barRoots[i].anchoredPosition = new Vector2(barRoots[i].anchoredPosition.x, barRestY[i] + hop);

        int value = ready ? (placing ? 1001 : 1000) : Mathf.FloorToInt(progress * 100f);
        if (value == shownBars[i]) return;
        shownBars[i] = value;

        bool active = mechanic.CurrentWorld == bar;
        Color tone = EffectPaletteSO.Current.Realm(bar);
        UiKit.Slab(barPanels[i], ready ? "Gold" : !active ? "Slab" : i == 0 ? "SlabMortal" : "SlabShadow");
        barFills[i].Color = active || ready ? Color.white : new Color(0.62f, 0.62f, 0.62f);
        barIcons[i].color = ready ? UiKit.DarkInk : tone;
        barTitles[i].color = barStates[i].color = ready ? UiKit.DarkInk : active ? UiKit.Ink : UiKit.Ink2;
        barEssences[i].color = ready ? UiKit.DarkInk : UiKit.Ink;
        barStates[i].text = !ready ? $"{value}%" : placing ? "Place it" : "Choose";
    }
}
