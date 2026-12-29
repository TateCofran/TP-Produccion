using UnityEngine;

[DisallowMultipleComponent]
public sealed class CellSlot : MonoBehaviour
{
    [Header("Placement")]
    [SerializeField] private Transform parentForTurrets;
    [SerializeField] private float extraYOffset = 0.01f;

    [Header("State (runtime)")]
    [SerializeField] private bool occupied = false;
    [SerializeField] private GameObject currentTurret;

    [Header("Optional")]
    [Tooltip("If enabled, the range is shown automatically when the turret is placed.")]
    [SerializeField] private bool showRangeOnPlace = false;

    [SerializeReference] private ITurretDupeSystem dupeSystem;

    private Collider _cellCollider;
    private Transform _topAnchor;

    private void Awake()
    {
        _cellCollider = GetComponent<Collider>();
        if (!_cellCollider) _cellCollider = GetComponentInChildren<Collider>();

        var ta = transform.Find("TopAnchor");
        if (ta) _topAnchor = ta;
    }

    private Vector3 GetTopCenter()
    {
        if (_topAnchor) return _topAnchor.position;

        if (_cellCollider)
        {
            var b = _cellCollider.bounds;
            return new Vector3(b.center.x, b.max.y, b.center.z);
        }

        return transform.position;
    }

    private static float GetVisualHalfHeight(GameObject go)
    {
        var rends = go.GetComponentsInChildren<Renderer>();
        if (rends != null && rends.Length > 0)
        {
            Bounds b = rends[0].bounds;
            for (int i = 1; i < rends.Length; i++) b.Encapsulate(rends[i].bounds);
            return b.size.y * 0.5f;
        }

        var cols = go.GetComponentsInChildren<Collider>();
        if (cols != null && cols.Length > 0)
        {
            Bounds b = cols[0].bounds;
            for (int i = 1; i < cols.Length; i++) b.Encapsulate(cols[i].bounds);
            return b.size.y * 0.5f;
        }

        return 0.5f;
    }

    public Pose GetPlacementPose(GameObject turret)
    {
        Vector3 top = GetTopCenter();
        if (turret == null) return new Pose(top, Quaternion.identity);

        var t = turret.transform;
        t.SetPositionAndRotation(top, Quaternion.identity);

        Transform baseAnchor = t.Find("BaseAnchor");
        if (baseAnchor != null)
        {
            float deltaY = (top.y + extraYOffset) - baseAnchor.position.y;
            return new Pose(new Vector3(top.x, t.position.y + deltaY, top.z), Quaternion.identity);
        }

        float halfH = GetVisualHalfHeight(turret);
        return new Pose(new Vector3(top.x, top.y + halfH + extraYOffset, top.z), Quaternion.identity);
    }

    public bool TryPlace(GameObject turretPrefab, TurretDataSO turretData = null)
    {
        return TryPlace(turretPrefab, turretData, out _);
    }

    public static event System.Action<CellSlot, GameObject> OnTurretPlaced;

    public bool TryPlace(GameObject turretPrefab, TurretDataSO turretData, out GameObject instance)
    {
        instance = null;

        if (IsOccupied || !turretPrefab) return false;

        Vector3 top = GetTopCenter();

        Transform parent = parentForTurrets ? parentForTurrets : null;
        GameObject turret = Instantiate(turretPrefab, top, Quaternion.identity, parent);

        var pose = GetPlacementPose(turret);
        turret.transform.SetPositionAndRotation(pose.position, pose.rotation);

        if (turretData != null && turret.TryGetComponent<TurretDataHolder>(out var dataHolder))
        {
            dataHolder.ApplyDataSO(turretData);
        }

        if (turret.TryGetComponent<Turret>(out var turretComp))
        {
            turretComp.Slot = this;
            turretComp.SetPlaced(true);
            if (showRangeOnPlace) turretComp.ShowRange();
        }
        else
        {
            Debug.LogWarning($"[CellSlot] Instance '{turret.name}' has no Turret component");
        }

        currentTurret = turret;
        occupied = true;
        instance = turret;
        if (TryGetComponent<GrassCellVariant>(out var grass)) grass.SetCovered(true);
        OnTurretPlaced?.Invoke(this, turret);

        return true;
    }

    public bool TryRemove()
    {
        if (!occupied || !currentTurret) { occupied = false; currentTurret = null; return false; }

        Destroy(currentTurret);
        currentTurret = null;
        occupied = false;
        if (TryGetComponent<GrassCellVariant>(out var grass)) grass.SetCovered(false);
        return true;
    }

    /// <summary>Takes a turret away whoever does it, so its cell always gets its grass back.</summary>
    public static void Remove(Turret turret)
    {
        if (turret == null) return;
        var slot = turret.Slot;
        if (slot == null || slot.currentTurret != turret.gameObject || !slot.TryRemove()) Destroy(turret.gameObject);
    }

    public bool IsOccupied => occupied && currentTurret != null;
    public GameObject GetCurrentTurret() => currentTurret;
}
