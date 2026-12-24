using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;

[DisallowMultipleComponent]
public class TurretGhostPreview : MonoBehaviour
{
    [Header("Refs")]
    [SerializeField] private Camera cam;
    [SerializeField] private LayerMask cellLayers = ~0;

    [Header("Look")]
    [SerializeField] private Material ghostMaterial;
    [SerializeField] private string ghostLayerName = GhostVisuals.DefaultLayerName;
    [SerializeField] private Color freeColor = new Color(0.3f, 1f, 0.4f, 1f);
    [SerializeField] private Color occupiedColor = new Color(1f, 0.3f, 0.3f, 1f);
    [SerializeField, Range(0f, 1f)] private float alpha = 0.55f;

    private readonly Dictionary<GameObject, GameObject> ghostsByPrefab = new();
    private GameObject currentGhost;
    private TurretDataSO currentTurret;
    private readonly RangeDisc range = new();
    private Vector3 rangeCenter;
    private float currentRange;
    private bool active;
    private int ghostLayer;
    private CellSlot lastSlot;
    private bool lastFree;

    private SynergyOverlay synergy;

    public string LastSynergyText { get; private set; } = string.Empty;
    public int LastSynergyCells { get; private set; }

    public bool IsActive => active;

    private void Awake()
    {
        ghostLayer = GhostVisuals.ResolveLayer(ghostLayerName);
        synergy = new SynergyOverlay(transform, ghostLayer);
    }

    public void Configure(Camera camera, LayerMask layers)
    {
        if (camera != null) cam = camera;
        cellLayers = layers;
    }

    public void Begin(TurretDataSO turret, TurretLevelData level)
    {
        End();
        if (turret == null || turret.prefab == null) return;

        currentTurret = turret;
        currentGhost = GetOrBuild(turret.prefab);
        TurretOptionButton.ComputeStats(turret, level, out _, out currentRange, out _);
        active = currentGhost != null;
        lastSlot = null;
    }

    public void End()
    {
        active = false;
        currentTurret = null;
        lastSlot = null;
        if (currentGhost != null) currentGhost.SetActive(false);
        currentGhost = null;
        range.Hide();
        HideSynergy();
    }

    private void Update()
    {
        if (!active) return;

        var slot = RaycastSlot();
        if (slot == null)
        {
            SetVisible(false);
            return;
        }

        bool free = !slot.IsOccupied && slot.enabled;
        if (slot != lastSlot || free != lastFree || !currentGhost.activeSelf)
        {
            currentGhost.SetActive(true);
            var pose = slot.GetPlacementPose(currentGhost);
            currentGhost.transform.SetPositionAndRotation(pose.position, pose.rotation);
            GhostVisuals.SetTint(currentGhost, free ? freeColor : occupiedColor, alpha);
            rangeCenter = pose.position;
            range.Show(currentRange);
            ShowSynergy(slot, pose.position, free);
            lastSlot = slot;
            lastFree = free;
        }
    }

    private void LateUpdate()
    {
        range.Draw(rangeCenter, lastFree ? freeColor : occupiedColor, 1f);
        synergy?.Layout(cam ? cam : Camera.main);
    }

    private CellSlot RaycastSlot()
    {
        var c = cam ? cam : Camera.main;
        if (c == null) return null;
        if (EventSystem.current && EventSystem.current.IsPointerOverGameObject()) return null;

        Ray ray = c.ScreenPointToRay(Input.mousePosition);
        if (!Physics.Raycast(ray, out var hit, 500f, cellLayers)) return null;
        return hit.collider.GetComponentInParent<CellSlot>();
    }

    private void SetVisible(bool visible)
    {
        if (currentGhost != null && currentGhost.activeSelf != visible) currentGhost.SetActive(visible);
        if (!visible)
        {
            range.Hide();
            lastSlot = null;
            HideSynergy();
        }
    }

    private void ShowSynergy(CellSlot slot, Vector3 ghostPosition, bool free)
    {
        HideSynergy();
        var service = SynergyService.Instance;
        if (!free || service == null || currentTurret == null) return;

        var found = service.Evaluate(service.CellOf(slot.transform.position), currentTurret, service.Zones);
        if (found.Count == 0) return;

        var palette = EffectPaletteSO.Current;
        var sb = new System.Text.StringBuilder("Synergy");
        foreach (var s in found)
        {
            sb.Append('\n').Append(s.Label);
            LastSynergyCells += s.zone.cells.Count;
            foreach (var cell in s.zone.cells) synergy.Frame(service.Paths[cell].transform.position, palette.For(s.zone.kind));
        }
        LastSynergyText = sb.ToString();
        synergy.Label(ghostPosition + Vector3.up * 2.2f, LastSynergyText, palette.For(found[0].zone.kind));
    }

    private void HideSynergy()
    {
        LastSynergyText = string.Empty;
        LastSynergyCells = 0;
        synergy?.Clear();
    }

    public void PreviewAt(CellSlot slot)
    {
        if (!active || slot == null || currentGhost == null) return;
        bool free = !slot.IsOccupied && slot.enabled;
        currentGhost.SetActive(true);
        var pose = slot.GetPlacementPose(currentGhost);
        currentGhost.transform.SetPositionAndRotation(pose.position, pose.rotation);
        ShowSynergy(slot, pose.position, free);
        lastSlot = slot;
        lastFree = free;
    }

    private GameObject GetOrBuild(GameObject prefab)
    {
        if (ghostsByPrefab.TryGetValue(prefab, out var existing) && existing != null) return existing;

        var ghost = GhostVisuals.InstantiateInert(prefab, Vector3.zero, Quaternion.identity, transform);
        if (ghost == null) return null;
        ghost.name = $"TurretGhost_{prefab.name}";
        GhostVisuals.ApplyGhost(ghost, GhostVisuals.ResolveMaterial(ghostMaterial), ghostLayer);
        ghost.SetActive(false);
        ghostsByPrefab[prefab] = ghost;
        return ghost;
    }
}
