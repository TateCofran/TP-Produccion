using System;
using System.Collections;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;
using static ShiftingWorldMechanic;

// Tile choice (Normal world) and exit-button placement.
public partial class ShiftingWorldUI
{
    private class ExitBtn
    {
        public string label;
        public Vector3 worldPos;
        public RectTransform rect;
        public RectTransform arrow;
        public RectTransform icon;
        public Vector2Int dirOut;
        public List<TilePlacementInfo> turns;
        public int turn;
    }

    private readonly List<ExitBtn> exitBtnInfo = new();

    [SerializeField] private float buttonWorldYOffset = 2.0f;

    [SerializeField] private float buttonScreenYOffset = 24f;

    [SerializeField] private bool buttonPivotBottom = true;
    public void ShowNormalReached(Action closedCb = null)
    {
        if (TutorialManager.Instance != null && !TutorialManager.Instance.AllowPlaceTiles)
            return;

        tileChoiceLocked = false;
        onTileClosed = closedCb;

        tileRerollsLeft = Mathf.Max(0, Mathf.RoundToInt(GameModifiersManager.Stat(ModifierStat.TileRerolls)));
        BuildNormalOptions();
        RefreshRerollButton();

        if (!HasAnyTileOption())
        {
            Debug.LogWarning("[ShiftingWorldUI] No tile fits any open exit. The tile reward is skipped");
            CloseTilePanelOnly();
            return;
        }

        if (tilePanelRoot) tilePanelRoot.SetActive(true);

        HideExitButtons();
        TutorialEventHub.RaiseChoiceOpened(World.Normal);
    }

    /// <summary>A Graft is one of the cards on the screen.</summary>
    public bool OffersGraft => tilePanelRoot && tilePanelRoot.activeSelf && currentTileOptions.Exists(t => t != null && t.isGraft);

    private void BuildNormalOptions()
    {
        currentTileOptions.Clear();
        if (!grid) return;

        int optionsCount = OptionsCount(true);
        var candidates = grid.GetRandomCandidateSet(optionsCount);
        int buttonCount = tileButtons != null ? tileButtons.Length : 0;
        for (int i = 0; i < buttonCount; i++)
        {
            if (i >= optionsCount)
            {
                if (tileButtons[i]) tileButtons[i].gameObject.SetActive(false);
                continue;
            }

            var layout = (i < candidates.Count) ? candidates[i] : null;
            currentTileOptions.Add(layout);

            if (layout == null)
            {
                if (tileButtons != null && i < tileButtons.Length && tileButtons[i])
                    tileButtons[i].gameObject.SetActive(false);
                continue;
            }

            int idx = i;
            var optionButton = tileButtons[i] ? tileButtons[i].GetComponent<TileOptionButton>() : null;
            if (optionButton != null)
            {
                optionButton.Bind(layout, GetTileLevel(layout), () => OnChooseTile(idx));
                continue;
            }

            BindButton(tileButtons, tileLabels, i, GetTileOptionLabel(layout), () => OnChooseTile(idx));
            UpdateTileDupeBar(i, layout);
        }
        MarkOptions(tilePanelRoot, tileButtons);
    }

    public int OptionsCount(bool tiles) => tiles ? GetOptionsCount(ModifierStat.TileOptionsCount, tileButtons) : GetOptionsCount(ModifierStat.TurretOptionsCount, turretButtons);

    private int GetOptionsCount(ModifierStat stat, Button[] buttons)
    {
        int max = buttons != null ? buttons.Length : 0;
        int wanted = baseOptionsCount + Mathf.RoundToInt(GameModifiersManager.Stat(stat));
        return Mathf.Clamp(wanted, 1, Mathf.Max(1, max));
    }

    public void RerollTileOptions()
    {
        if (tileRerollsLeft <= 0 || tileChoiceLocked || tilePlacingMode) return;
        tileRerollsLeft--;
        BuildNormalOptions();
        RefreshRerollButton();
        Log.Info("ShiftingWorldUI", $"Tile options rerolled. Rerolls left: {tileRerollsLeft}");
    }

    private void RefreshRerollButton()
    {
        if (!tileRerollButton) return;

        bool available = tileRerollsLeft > 0;
        tileRerollButton.gameObject.SetActive(available);
        tileRerollButton.onClick.RemoveListener(RerollTileOptions);
        tileRerollButton.onClick.AddListener(RerollTileOptions);
        tileRerollButton.interactable = available;
        if (tileRerollLabel) tileRerollLabel.text = $"Reroll ({tileRerollsLeft})";
    }

    private TileLevelData GetTileLevel(TileLayout layout)
    {
        if (tileDupeSystem == null) tileDupeSystem = FindFirstObjectByType<TileDupeSystem>();
        return tileDupeSystem != null ? tileDupeSystem.GetTileLevelData(layout) : null;
    }

    private string GetTileOptionLabel(TileLayout layout)
    {
        if (tileDupeSystem == null) tileDupeSystem = FindFirstObjectByType<TileDupeSystem>();
        if (tileDupeSystem == null) return layout.name;

        if (!TileDupeSystem.IsLevelable(layout)) return layout.name;
        var data = tileDupeSystem.GetTileLevelData(layout);
        return $"{layout.name}  {data.GetStatusText()}";
    }

    private void UpdateTileDupeBar(int index, TileLayout layout)
    {
        if (tileButtons == null || index < 0 || index >= tileButtons.Length || !tileButtons[index]) return;
        var bar = tileButtons[index].GetComponentInChildren<TileDupeBarUI>(true);
        if (bar != null) bar.SetLayout(layout);
    }

    private bool HasAnyTileOption()
    {
        for (int i = 0; i < currentTileOptions.Count; i++)
            if (currentTileOptions[i] != null) return true;
        return false;
    }

    private void CancelTilePlacement()
    {
        Log.Info("ShiftingWorldUI", "Tile placement cancelled");
        tilePlacingMode = false;
        selectedTileLayout = null;
        tileChoiceLocked = false;
        HideExitButtons();

        if (tilePanelRoot) tilePanelRoot.SetActive(true);
    }

    private void OnChooseTile(int index)
    {
        if (tileChoiceLocked) return;

        var chosen = (index >= 0 && index < currentTileOptions.Count) ? currentTileOptions[index] : null;
        if (!chosen)
        {
            Debug.LogWarning("[ShiftingWorldUI] Invalid tile option. The panel stays open");
            return;
        }

        tileChoiceLocked = true;
        selectedTileLayout = chosen;
        StartCoroutine(PickRoutine(tileButtons, index, EnterTilePlacementMode));
    }

    private void EnterTilePlacementMode()
    {
        tilePlacingMode = true;

        if (tilePanelRoot) tilePanelRoot.SetActive(false);
        CreateExitButtons();
    }

    private void CreateExitButtons()
    {
        ClearExitButtons();
        exitBtnInfo.Clear();

        var exits = grid.GetAvailableExitsFor(selectedTileLayout);
        if (!exitButtonPrefab || !exitButtonsCanvas) return;

        Camera camToUse = cam ? cam : Camera.main;
        var canvasRect = exitButtonsCanvas.transform as RectTransform;

        keyboardExitIndex = -1;
        var tileIcon = TileIconGenerator.GetIcon(selectedTileLayout);

        foreach (var (label, worldPos) in exits)
        {
            var go = Instantiate(exitButtonPrefab, exitButtonsCanvas.transform);
            var btn = go.GetComponent<Button>();
            var rect = go.GetComponent<RectTransform>();
            var txt = go.GetComponentInChildren<TMPro.TMP_Text>();
            if (txt) txt.text = string.Empty;

            if (buttonPivotBottom)
            {
                rect.pivot = new Vector2(0.5f, 0f);
                rect.anchorMin = rect.anchorMax = new Vector2(0.5f, 0.5f);
            }

            var info = new ExitBtn { label = label, worldPos = worldPos, rect = rect, turns = grid.GetPlacementsForExit(selectedTileLayout, label) };
            if (info.turns.Count > 0) info.dirOut = info.turns[0].dirOut;
            info.arrow = BuildExitVisuals(rect, tileIcon, out info.icon);
            TurnIcon(info);
            exitBtnInfo.Add(info);

            var hover = go.GetComponent<ExitButtonHover>();
            if (hover == null) hover = go.AddComponent<ExitButtonHover>();
            int exitIndex = exitBtnInfo.Count - 1;
            hover.Bind(() => SelectExit(exitIndex), () => DeselectExit(exitIndex));

            SetExitButtonPosition(
                rect,
                worldPos + Vector3.up * GetWorldYOffset(),
                exitButtonsCanvas,
                canvasRect,
                camToUse
            );

            UpdateExitArrow(info, camToUse);

            string captured = label;
            btn.onClick.AddListener(() => OnExitButtonClicked(captured));
        }

        exitButtonsCanvas.gameObject.SetActive(true);
    }

    private RectTransform BuildExitVisuals(RectTransform button, Texture2D tileIcon, out RectTransform icon)
    {
        icon = null;
        var arrowGo = new GameObject("ExitArrow", typeof(RectTransform), typeof(Image));
        var arrow = (RectTransform)arrowGo.transform;
        arrow.SetParent(button, false);
        arrow.anchorMin = arrow.anchorMax = new Vector2(0.5f, 0.5f);
        arrow.sizeDelta = new Vector2(exitArrowSize, exitArrowSize);
        arrow.anchoredPosition = new Vector2(exitIconSize * 0.5f + 2f, 0f);
        var arrowImg = arrowGo.GetComponent<Image>();
        arrowImg.sprite = ExitArrowSprite.Get();
        arrowImg.color = exitArrowColor;
        arrowImg.raycastTarget = false;

        if (tileIcon != null)
        {
            var iconGo = new GameObject("ExitTileIcon", typeof(RectTransform), typeof(RawImage));
            icon = (RectTransform)iconGo.transform;
            icon.SetParent(button, false);
            icon.anchorMin = icon.anchorMax = new Vector2(0.5f, 0.5f);
            float aspect = selectedTileLayout != null ? (float)selectedTileLayout.gridWidth / Mathf.Max(1, selectedTileLayout.gridHeight) : 1f;
            icon.sizeDelta = new Vector2(exitIconSize * aspect, exitIconSize);
            icon.anchoredPosition = new Vector2(-exitArrowSize * 0.5f - 2f, 0f);
            var raw = iconGo.GetComponent<RawImage>();
            raw.texture = tileIcon;
            raw.raycastTarget = false;
        }

        return arrow;
    }

    private void UpdateExitArrow(ExitBtn e, Camera camToUse)
    {
        if (e.arrow == null || camToUse == null || e.dirOut == Vector2Int.zero) return;

        Vector3 dirWorld = new Vector3(e.dirOut.x, 0f, e.dirOut.y);
        Vector3 a = camToUse.WorldToScreenPoint(e.worldPos);
        Vector3 b = camToUse.WorldToScreenPoint(e.worldPos + dirWorld);
        Vector2 screenDir = new Vector2(b.x - a.x, b.y - a.y);
        if (screenDir.sqrMagnitude < 0.0001f) return;

        float angle = Mathf.Atan2(screenDir.y, screenDir.x) * Mathf.Rad2Deg - 90f;
        e.arrow.localRotation = Quaternion.Euler(0f, 0f, angle);
    }

    private void SelectExit(int index)
    {
        if (!tilePlacingMode || index < 0 || index >= exitBtnInfo.Count) return;

        keyboardExitIndex = index;
        for (int i = 0; i < exitBtnInfo.Count; i++)
            if (exitBtnInfo[i].rect) exitBtnInfo[i].rect.localScale = Vector3.one * (i == index ? exitSelectedScale : 1f);

        var e = exitBtnInfo[index];
        if (e.turns.Count > 0) TileGhost.Show(e.turns[e.turn]);
        else TileGhost.Hide();
    }

    private bool CanTurnTile => exitBtnInfo.Exists(e => e.turns.Count > 1);

    /// <summary>Next way to place the tile on the arrow that is being looked at. Without one, it shows the first arrow.</summary>
    private void TurnTile()
    {
        if (keyboardExitIndex < 0)
        {
            SelectExit(0);
            return;
        }
        var e = exitBtnInfo[keyboardExitIndex];
        if (e.turns.Count < 2) return;
        e.turn = (e.turn + 1) % e.turns.Count;
        TurnIcon(e);
        TileGhost.Show(e.turns[e.turn], true);
    }

    /// <summary>The drawing on the arrow looks the way the tile will be placed.</summary>
    private static void TurnIcon(ExitBtn e)
    {
        if (e.icon == null || e.turns.Count == 0) return;
        var info = e.turns[e.turn];
        e.icon.localScale = new Vector3(info.flip ? -1f : 1f, 1f, 1f);
        e.icon.localRotation = Quaternion.Euler(0f, 0f, -90f * info.rotSteps);
    }

    private void DeselectExit(int index)
    {
        if (index != keyboardExitIndex) return;
        if (index >= 0 && index < exitBtnInfo.Count && exitBtnInfo[index].rect)
            exitBtnInfo[index].rect.localScale = Vector3.one;
        keyboardExitIndex = -1;
        if (tileGhost != null) tileGhost.Hide();
    }

    private void HandleExitKeyboard()
    {
        if (exitBtnInfo.Count == 0) return;

        if (GameKeys.Down(GameKey.TurnTile) && CanTurnTile) TurnTile();
        else if (GameKeys.Down(GameKey.NextPlace))
        {
            int step = (Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift)) ? -1 : 1;
            int next = keyboardExitIndex < 0 ? (step > 0 ? 0 : exitBtnInfo.Count - 1)
                : (keyboardExitIndex + step + exitBtnInfo.Count) % exitBtnInfo.Count;
            SelectExit(next);
        }
        else if ((GameKeys.Down(GameKey.PlaceTile) || Input.GetKeyDown(KeyCode.KeypadEnter))
                 && keyboardExitIndex >= 0 && keyboardExitIndex < exitBtnInfo.Count)
        {
            OnExitButtonClicked(exitBtnInfo[keyboardExitIndex].label);
        }
    }

    private void SetExitButtonPosition(
        RectTransform rect,
        Vector3 world,
        Canvas canvas,
        RectTransform canvasRect,
        Camera camToUse)
    {
        switch (canvas.renderMode)
        {
            case RenderMode.WorldSpace:
                rect.position = world;
                break;

            case RenderMode.ScreenSpaceCamera:
                {
                    Vector2 screen = RectTransformUtility.WorldToScreenPoint(camToUse, world);
                    RectTransformUtility.ScreenPointToLocalPointInRectangle(
                        canvasRect, screen, camToUse, out Vector2 local);
                    local.y += buttonScreenYOffset;
                    rect.anchoredPosition = local;
                    break;
                }

            case RenderMode.ScreenSpaceOverlay:
            default:
                {
                    Vector2 screen = RectTransformUtility.WorldToScreenPoint(camToUse, world);
                    RectTransformUtility.ScreenPointToLocalPointInRectangle(
                        canvasRect, screen, null, out Vector2 local);
                    local.y += buttonScreenYOffset;
                    rect.anchoredPosition = local;
                    break;
                }
        }
    }

    private float GetWorldYOffset()
    {
        var layout = grid ? grid.CurrentLayout : null;
        float cs = layout ? layout.cellSize : 1f;
        return buttonWorldYOffset * cs;
    }

    private void OnExitButtonClicked(string exitLabel)
    {
        if (!selectedTileLayout) return;

        if (tileGhost != null) tileGhost.Hide();

        bool ok;
        if (selectedTileLayout.isGraft) ok = grid.PlaceGraft(exitLabel);
        else
        {
            var exit = exitBtnInfo.Find(e => e.label == exitLabel);
            ok = exit != null && exit.turns.Count > 0 && grid.PlaceTurned(selectedTileLayout, exit.turns[exit.turn]);
        }

        HideExitButtons();
        CreateExitButtons();

        if (ok)
        {
            Log.Info("ShiftingWorldUI", $"Tile {selectedTileLayout.name} placed on exit {exitLabel}");

            PlacementEvents.RaiseTileApplied(new PlacementEvents.TileAppliedInfo
            {
                tileGridCoord = Vector2Int.zero,
                tileId = selectedTileLayout.name,
                expandedGrid = false
            });

            ExitTilePlacementMode();
            CloseTilePanelOnly();
        }
        else
        {
            Debug.LogWarning($"[ShiftingWorldUI] Could not place tile {selectedTileLayout.name}. Try another exit");
        }
    }

    private int FindExitIndexByLabel(string label)
    {
        var exits = grid.GetAvailableExits();
        for (int i = 0; i < exits.Count; i++)
            if (exits[i].label == label) return i;
        return -1;
    }

    private void ExitTilePlacementMode()
    {
        tilePlacingMode = false;
        selectedTileLayout = null;
        HideExitButtons();
        tileChoiceLocked = false;
    }

    private void CloseTilePanelOnly()
    {
        if (tilePanelRoot) tilePanelRoot.SetActive(false);
        ExitTilePlacementMode();

        onTileClosed?.Invoke();
        onTileClosed = null;

        currentTileOptions.Clear();
    }

    private void ClearExitButtons()
    {
        if (!exitButtonsCanvas) return;
        for (int i = exitButtonsCanvas.transform.childCount - 1; i >= 0; i--)
            Destroy(exitButtonsCanvas.transform.GetChild(i).gameObject);

        exitButtons.Clear();
        exitBtnInfo.Clear();
    }

    private void HideExitButtons()
    {
        if (tileGhost != null) tileGhost.Hide();
        keyboardExitIndex = -1;
        if (exitButtonsCanvas) exitButtonsCanvas.gameObject.SetActive(false);
        ClearExitButtons();
    }

    public void ForceOpenTilePanel()
    {
        tileChoiceLocked = false;
        onTileClosed = null;
        BuildNormalOptions();
        if (tilePanelRoot) tilePanelRoot.SetActive(true);
    }
}
