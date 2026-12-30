using System;
using System.Collections;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;
using static ShiftingWorldMechanic;

public partial class ShiftingWorldUI : MonoBehaviour
{
    [Header("Grid (para tiles)")]
    [SerializeField] private GridGenerator grid;

    [Header("Tile Selection (Normal)")]
    [SerializeField] private GameObject tilePanelRoot;
    [SerializeField] private Button[] tileButtons;
    [SerializeField] private TMP_Text[] tileLabels;
    [Tooltip("Optional button that rerolls the tile options (Reroll modifier).")]
    [SerializeField] private Button tileRerollButton;
    [SerializeField] private TMP_Text tileRerollLabel;
    [SerializeField, Min(1)] private int baseOptionsCount = 3;
    private bool tileChoiceLocked = false;
    private int tileRerollsLeft;

    [Header("Turret Selection (Other)")]
    [SerializeField] private GameObject turretPanelRoot;
    [SerializeField] private Button[] turretButtons;
    [SerializeField] private TMP_Text[] turretLabels;

    [Header("Exit Buttons (para tiles)")]
    [SerializeField] private GameObject exitButtonPrefab;
    [SerializeField] private Canvas exitButtonsCanvas;
    [SerializeField, Min(8f)] private float exitArrowSize = 36f;
    [SerializeField, Min(8f)] private float exitIconSize = 40f;
    [SerializeField] private Color exitArrowColor = Color.white;
    [SerializeField, Min(1f)] private float exitSelectedScale = 1.2f;
    private readonly List<Button> exitButtons = new();
    private int keyboardExitIndex = -1;

    [Header("Previews")]
    [SerializeField] private TileIconPalette tileIconPalette;
    [SerializeField] private TileGhostPreview tileGhost;
    [SerializeField] private TurretGhostPreview turretGhost;

    [Header("Turrets (source)")]
    [SerializeField] private TurretDatabaseSO turretDatabase;
    [SerializeField] private List<TurretDataSO> turretPool = new();

    [Header("Placement")]
    [SerializeField] private Camera cam;
    [SerializeField] private LayerMask cellLayers = ~0;
    [Tooltip("If enabled, the UI places the turret. Otherwise placement is delegated to an external TurretPlacer.")]
    [SerializeField] private bool placeWithUI = false;

    [Header("Dupe System")]
    [SerializeField] private bool enableDupesSystem = true;

    public event Action<World> OnTurretPlacedSuccessfully;
    public event Action<TurretDataSO, TurretLevelData> OnTurretLevelUp;

    private bool tilePlacingMode = false;
    private bool turretPlacingMode = false;

    private TileLayout selectedTileLayout;
    private TurretDataSO selectedTurret;

    public event Action<TurretDataSO> OnTurretChosen;

    private Action onTileClosed;
    private Action onTurretClosed;

    private ITurretDupeSystem dupeSystem;
    private TileDupeSystem tileDupeSystem;

    private readonly List<TileLayout> currentTileOptions = new();
    private readonly List<TurretDataSO> currentTurretOptions = new();


    private void OnValidate()
    {
        if (!grid) grid = FindFirstObjectByType<GridGenerator>();
        if (!cam) cam = Camera.main;

        TryInitMeterMaterial();
        ApplyMeterValueToMaterial();
    }


    void Awake()
    {
        if (tileIconPalette != null) TileIconGenerator.SetPalette(tileIconPalette);
        foreach (var b in tileButtons) UiMotion.Add(b, 1.06f, true, true);
        foreach (var b in turretButtons) UiMotion.Add(b, 1.06f, true, true);
        UiMotion.Add(tileRerollButton);
        HideAll();
    }

    private TileGhostPreview TileGhost
    {
        get
        {
            if (tileGhost != null) return tileGhost;
            tileGhost = TileGhostPreview.Instance != null ? TileGhostPreview.Instance : FindFirstObjectByType<TileGhostPreview>();
            if (tileGhost == null)
            {
                var go = new GameObject("TileGhostPreview");
                tileGhost = go.AddComponent<TileGhostPreview>();
            }
            return tileGhost;
        }
    }

    private void OnEnable()
    {
        EscapeRouter.Register(HandleEscape, EscapeRouter.PriorityPlacement);
    }

    private void OnDisable()
    {
        EscapeRouter.Unregister(HandleEscape);
    }

    private bool HandleEscape()
    {
        if (tilePlacingMode)
        {
            CancelTilePlacement();
            return true;
        }

        if (!placeWithUI || !turretPlacingMode) return false;
        CancelTurretPlacement();
        return true;
    }

    private void OnDestroy()
    {
        if (GameModifiersManager.Instance != null) GameModifiersManager.Instance.OnModifierApplied -= HandleModifierApplied;
    }

    /// <summary>A rune that adds options also counts for the choice that is already open.</summary>
    private void HandleModifierApplied(ModifierSO modifier)
    {
        if (picking) return;
        if (IsTileChoiceActive && !tilePlacingMode && currentTileOptions.Count > 0 && OptionsCount(true) > currentTileOptions.Count) BuildNormalOptions();
        if (turretPanelRoot && turretPanelRoot.activeSelf && currentTurretOptions.Count > 0 && OptionsCount(false) > currentTurretOptions.Count) BuildOtherOptions();
    }

    private bool picking;

    /// <summary>Shows which card was picked before the panel leaves.</summary>
    private IEnumerator PickRoutine(Button[] cards, int index, Action then)
    {
        picking = true;
        OptionTooltip.HideTooltip();
        yield return UiMotion.Pick(cards, index);
        picking = false;
        then();
    }

    /// <summary>Says how many cards there are and which ones come from a rune.</summary>
    private void MarkOptions(GameObject root, Button[] cards)
    {
        int shown = 0;
        for (int i = 0; i < cards.Length; i++)
        {
            if (cards[i] == null) continue;
            if (cards[i].gameObject.activeSelf) shown++;
            if (cards[i].TryGetComponent<UiMotion>(out var motion)) motion.SetTag(i >= baseOptionsCount ? "Extra option" : null);
        }
        if (root == null) return;
        foreach (var text in root.GetComponentsInChildren<TMP_Text>(true))
            if (text.name == "Keys") text.text = $"Keys 1 to {shown}";
    }

    private void Start()
    {
        if (GameModifiersManager.Instance != null) GameModifiersManager.Instance.OnModifierApplied += HandleModifierApplied;
        dupeSystem = FindFirstObjectByType<TurretDupeSystem>() as ITurretDupeSystem;
        if (TurretDupeUI.Instance != null)
        {
            TurretDupeUI.Instance.ConnectToSystem((TurretDupeSystem)dupeSystem);
        }

        TryInitMeterMaterial();
        ApplyMeterValueToMaterial();
    }

    void Update()
    {
        if (placeWithUI && turretPlacingMode)
            HandleTurretPlacementMode();

        if (tilePlacingMode && !GameTime.IsPaused && MouseDrag.Clicked(MouseDrag.Right))
            CancelTilePlacement();

        if (tilePlacingMode && !GameTime.IsPaused)
            HandleExitKeyboard();

        if (tilePlacingMode && exitButtonsCanvas && (cam || Camera.main))
        {
            // Its canvas is drawn over the pause panel
            exitButtonsCanvas.enabled = GameManager.Instance == null || !GameManager.Instance.IsPauseMenuOpen;
            var camToUse = cam ? cam : Camera.main;

            if (exitButtonsCanvas.renderMode == RenderMode.WorldSpace)
            {
                var toCam = camToUse.transform.position - exitButtonsCanvas.transform.position;
                exitButtonsCanvas.transform.rotation = Quaternion.LookRotation(toCam);
            }

            var canvasRect = exitButtonsCanvas.transform as RectTransform;

            foreach (var e in exitBtnInfo)
            {
                SetExitButtonPosition(
                    e.rect,
                    e.worldPos + Vector3.up * GetWorldYOffset(),
                    exitButtonsCanvas,
                    canvasRect,
                    camToUse
                );
                UpdateExitArrow(e, camToUse);
            }
        }
    }

    /// <summary>A tile is chosen and the arrows are waiting for a place.</summary>
    public bool IsPlacingTile => tilePlacingMode;

    /// <summary>What to do with the tile or turret already chosen. Null when nothing is being placed.</summary>
    public string PlacementHint =>
        tilePlacingMode ? CanTurnTile
            ? "Click an arrow to place the tile   <b>{key:TurnTile}</b> Turn   <b>{key:NextPlace}</b> Next   <b>{key:PlaceTile}</b> Place   <b>Esc</b> Cancel"
            : "Click an arrow to place the tile   <b>{key:NextPlace}</b> Next   <b>{key:PlaceTile}</b> Place   <b>Esc</b> Cancel"
        : onTurretClosed != null && selectedTurret != null ? "Click a free cell to place the turret   <b>Esc</b> Cancel"
        : null;

    /// <summary>Picks a card of the open choice with its number key.</summary>
    public bool PickOption(int index)
    {
        var open = tilePanelRoot && tilePanelRoot.activeSelf ? tileButtons : turretPanelRoot && turretPanelRoot.activeSelf ? turretButtons : null;
        if (open == null) return false;
        if (picking) return true;
        if (index < open.Length && open[index] && open[index].gameObject.activeSelf) open[index].onClick.Invoke();
        return true;
    }

    public bool IsTileChoiceActive => onTileClosed != null || tilePlacingMode || (tilePanelRoot && tilePanelRoot.activeSelf);
    public bool IsTurretChoiceActive => onTurretClosed != null || turretPlacingMode || (turretPanelRoot && turretPanelRoot.activeSelf);

    private void BindButton(Button[] buttons, TMP_Text[] labels, int index, string label, Action onClick)
    {
        if (buttons == null || index < 0 || index >= buttons.Length) return;
        var btn = buttons[index];
        if (!btn) return;

        btn.onClick.RemoveAllListeners();
        btn.onClick.AddListener(() => onClick());
        btn.interactable = true;
        btn.gameObject.SetActive(true);

        TMP_Text tmp = (labels != null && index < labels.Length) ? labels[index] : null;
        if (tmp == null) tmp = btn.GetComponentInChildren<TMP_Text>(true);
        if (tmp) tmp.text = label;
    }

    private void HideAll()
    {
        if (tilePanelRoot) tilePanelRoot.SetActive(false);
        if (turretPanelRoot) turretPanelRoot.SetActive(false);
        HideExitButtons();
    }
}
