using System;
using System.Collections;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;
using static ShiftingWorldMechanic;

// Turret choice (Other world) and turret placement.
public partial class ShiftingWorldUI
{
    public void ShowOtherReached(Action closedCb = null)
    {
        if (TutorialManager.Instance != null && !TutorialManager.Instance.AllowPlaceTurrets)
            return;

        onTurretClosed = closedCb;

        BuildOtherOptions();

        if (turretPanelRoot) turretPanelRoot.SetActive(true);
        TutorialEventHub.RaiseChoiceOpened(World.Other);
    }

    private void BuildOtherOptions()
    {
        currentTurretOptions.Clear();

        var pool = new List<TurretDataSO>();
        foreach (var t in RunLoadout.Turrets) if (t && t.prefab && !pool.Contains(t)) pool.Add(t);
        if (pool.Count == 0)
        {
            if (turretDatabase && turretDatabase.allTurrets != null)
                foreach (var t in turretDatabase.allTurrets) if (t && !pool.Contains(t)) pool.Add(t);
            if (turretPool != null)
                foreach (var t in turretPool) if (t && !pool.Contains(t)) pool.Add(t);
            Debug.LogWarning("[ShiftingWorldUI] The collection has no turrets. Using the turret database");
        }

        if (pool.Count == 0)
        {
            Debug.LogWarning("[ShiftingWorldUI] No turrets in the database or turretPool");
            return;
        }

        int optionsCount = OptionsCount(false);
        pool = OfferDraw.PickTurrets(pool, optionsCount, () => UnityEngine.Random.value);
        int buttonCount = turretButtons != null ? turretButtons.Length : 0;
        for (int i = 0; i < buttonCount; i++)
        {
            if (i >= optionsCount || i >= pool.Count)
            {
                if (turretButtons[i]) turretButtons[i].gameObject.SetActive(false);
                continue;
            }

            var so = pool[i];
            currentTurretOptions.Add(so);

            int idx = i;
            var optionButton = turretButtons[i] ? turretButtons[i].GetComponent<TurretOptionButton>() : null;
            if (optionButton != null)
            {
                optionButton.Bind(so, GetTurretLevel(so), () => OnChooseTurret(idx));
                continue;
            }

            string label = GetTurretDisplayName(so);
            BindButton(turretButtons, turretLabels, i, label, () => OnChooseTurret(idx));
        }
        MarkOptions(turretPanelRoot, turretButtons);
    }

    private void OnChooseTurret(int index)
    {
        if (picking) return;
        var so = (index >= 0 && index < currentTurretOptions.Count) ? currentTurretOptions[index] : null;
        if (!so || !so.prefab)
        {
            Debug.LogWarning("[ShiftingWorldUI] Invalid turret option. The panel stays open");
            return;
        }

        StartCoroutine(PickRoutine(turretButtons, index, () => BeginTurretPlacement(so)));
    }

    private void BeginTurretPlacement(TurretDataSO so)
    {
        selectedTurret = so;

        if (turretPanelRoot) turretPanelRoot.SetActive(false);
        OptionTooltip.HideTooltip();

        if (placeWithUI)
        {
            turretPlacingMode = true;
            if (turretGhost == null) turretGhost = GetComponent<TurretGhostPreview>();
            if (turretGhost == null) turretGhost = gameObject.AddComponent<TurretGhostPreview>();
            turretGhost.Configure(cam, cellLayers);
            turretGhost.Begin(so, GetTurretLevel(so));
        }
        else
        {
            turretPlacingMode = false;
            OnTurretChosen?.Invoke(so);
        }

        Log.Info("ShiftingWorldUI", $"Turret selected: {so.displayName}. Select a cell");
    }

    private TurretLevelData GetTurretLevel(TurretDataSO turret)
    {
        if (!enableDupesSystem || dupeSystem == null || turret == null) return null;
        return dupeSystem.GetTurretLevelData(turret);
    }

    private void HandleTurretPlacementMode()
    {
        if (EventSystem.current && EventSystem.current.IsPointerOverGameObject())
            return;

        if (MouseDrag.Clicked(MouseDrag.Right))
        {
            CancelTurretPlacement();
            return;
        }

        if (Input.GetMouseButtonDown(0))
        {
            Camera c = cam ? cam : Camera.main;
            if (!c) return;

            Ray ray = c.ScreenPointToRay(Input.mousePosition);
            if (Physics.Raycast(ray, out var hit, 500f, cellLayers))
            {
                var slot = hit.collider.GetComponentInParent<CellSlot>();
                if (!slot) return;

                if (!selectedTurret || !selectedTurret.prefab)
                {
                    CancelTurretPlacement();
                    return;
                }

                if (turretGhost != null) turretGhost.End();
                if (slot.TryPlace(selectedTurret.prefab, selectedTurret))
                {
                    Log.Info("ShiftingWorldUI", "Turret placed");
                    HandleDupeSystem(selectedTurret);
                    OnTurretPlacedSuccessfully?.Invoke(World.Other);

                    CloseTurretPanelOnly();
                }
                else
                {
                    if (turretGhost != null) turretGhost.Begin(selectedTurret, GetTurretLevel(selectedTurret));
                    Log.Info("ShiftingWorldUI", "Cell is occupied. Try another one");
                }
            }
        }
    }

    private void EndTurretPlacement()
    {
        turretPlacingMode = false;
        selectedTurret = null;
        if (turretGhost != null) turretGhost.End();
    }

    private void CancelTurretPlacement()
    {
        Log.Info("ShiftingWorldUI", "Turret placement cancelled");
        EndTurretPlacement();
        if (turretPanelRoot) turretPanelRoot.SetActive(true);
    }

    private void CloseTurretPanelOnly()
    {
        if (turretPanelRoot) turretPanelRoot.SetActive(false);
        EndTurretPlacement();

        onTurretClosed?.Invoke();
        onTurretClosed = null;

        currentTurretOptions.Clear();
    }

    public void NotifyTurretPlaced(World world)
    {
        if (selectedTurret != null) HandleDupeSystem(selectedTurret);
        OnTurretPlacedSuccessfully?.Invoke(world);
        CloseTurretPanelOnly();
    }

    public void NotifyTurretPlacementCancelled()
    {
        Log.Info("ShiftingWorldUI", "Turret placement cancelled");
        selectedTurret = null;
        turretPlacingMode = false;
        if (turretPanelRoot && currentTurretOptions.Count > 0) turretPanelRoot.SetActive(true);
    }

    private string GetTurretDisplayName(TurretDataSO turret)
    {
        if (!enableDupesSystem || dupeSystem == null)
            return !string.IsNullOrEmpty(turret.displayName) ? turret.displayName : turret.name;

        var levelData = dupeSystem.GetTurretLevelData(turret);
        return $"{(!string.IsNullOrEmpty(turret.displayName) ? turret.displayName : turret.name)}";
    }

    private void HandleDupeSystem(TurretDataSO turret)
    {
        if (!enableDupesSystem || dupeSystem == null) return;

        var prev = dupeSystem.GetTurretLevelData(turret);
        int prevLevel = prev.currentLevel;

        if (dupeSystem is TurretDupeSystem concrete) concrete.AddPlacementDupe(turret);
        else dupeSystem.AddDupe(turret);

        var cur = dupeSystem.GetTurretLevelData(turret);
        if (cur.currentLevel > prevLevel)
            OnTurretLevelUp?.Invoke(turret, cur);
    }
}
