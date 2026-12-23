using System.Collections;
using UnityEngine;

[RequireComponent(typeof(TurretStats))]
public class Turret : MonoBehaviour
{
    [SerializeField] private TurretStats stats;
    public TurretStats Stats => stats;

    private TurretDataHolder dataHolder;
    private IShootingBehavior shooter;
    private ITargetingBehavior targeting;
    private IRangeDisplay rangeDisplay;

    [Header("Range Display")]
    [SerializeField] private bool showRangeOnStart = false;

    [Header("Placement Gate")]
    [SerializeField] private bool isPlaced = false;
    public bool IsPlaced => isPlaced;
    public CellSlot Slot { get; set; }
    public TurretSynergy Synergy { get; set; }

    public static TurretSynergy SynergyOf(Turret turret) => turret != null ? turret.Synergy : null;

    private void Awake()
    {
        if (!stats) stats = GetComponent<TurretStats>();
        dataHolder = GetComponent<TurretDataHolder>();

        rangeDisplay = GetComponent<IRangeDisplay>();
        if (rangeDisplay == null)
            rangeDisplay = GetComponentInChildren<IRangeDisplay>(true);

        shooter = GetComponent<IShootingBehavior>();
        targeting = GetComponent<ITargetingBehavior>();

        string type = (dataHolder && dataHolder.turretDataSO) ? dataHolder.turretDataSO.type : null;
        if (RequiresCombatBehaviors(type))
        {
            if (shooter == null)
                Debug.LogWarning($"[Turret] {name} has no IShootingBehavior and cannot shoot");
            if (targeting == null)
                Debug.LogWarning($"[Turret] {name} has no ITargetingBehavior and cannot detect enemies");
        }

        ToggleCombat(isPlaced);
    }

    private void OnEnable()
    {
        if (stats != null)
            stats.OnStatsChanged += HandleStatsChanged;
        if (isPlaced && TurretManager.Instance != null) TurretManager.Instance.RegisterTurret(this);
    }

    private void OnDisable()
    {
        if (stats != null)
            stats.OnStatsChanged -= HandleStatsChanged;
        if (TurretManager.Existing != null) TurretManager.Existing.UnregisterTurret(this);
        if (_disableVfx != null) VfxPool.Release(_disableVfx);
        _disableVfx = null;
    }

    private void Start()
    {
        RefreshRangeDisplay(silent: true);

        if (showRangeOnStart) ShowRange();
        else HideRange();
    }

    private void HandleStatsChanged()
    {
        RefreshRangeDisplay(silent: !IsRangeVisible());
    }

    private void RefreshRangeDisplay(bool silent)
    {
        if (rangeDisplay == null || stats == null) return;

        float r = stats.Range;

        if (IsRangeVisible())
        {
            rangeDisplay.Show(r);
        }
        else if (silent)
        {
            if (rangeDisplay is TurretRangeVisualizer viz)
                viz.SetRadius(r, forceRedraw: false);
        }
    }

    public void ShowRange()
    {
        if (rangeDisplay == null || stats == null) return;
        rangeDisplay.Show(stats.Range);
    }

    public void HideRange()
    {
        rangeDisplay?.Hide();
    }

    private bool IsRangeVisible() => rangeDisplay != null && rangeDisplay.IsVisible();

    private static bool RequiresCombatBehaviors(string type)
    {
        if (string.IsNullOrEmpty(type)) return true;
        type = type.ToLowerInvariant();
        return type == "attack" || type == "aoe" || type == "slow";
    }

    public void SetPlaced(bool placed)
    {
        if (isPlaced == placed) return;
        isPlaced = placed;
        ToggleCombat(isPlaced);
        if (isPlaced && isActiveAndEnabled)
        {
            TurretManager.Instance?.RegisterTurret(this);
            if (TryGetComponent(out TurretVisualAnimator visualAnim)) visualAnim.PlayBuild();
        }
        else if (TurretManager.Existing != null) TurretManager.Existing.UnregisterTurret(this);
    }

    private void ToggleCombat(bool enabledCombat)
    {
        if (targeting is MonoBehaviour mbT) mbT.enabled = enabledCombat;
        if (shooter is MonoBehaviour mbS) mbS.enabled = enabledCombat;

        var turretShooter = GetComponent<TurretShooter>();
        if (turretShooter) turretShooter.SetCombatEnabled(enabledCombat);
    }

    public void SetCombatEnabled(bool value)
    {
        ToggleCombat(value);
    }

    private Coroutine _disableCo;
    private GameObject _disableVfx;
    public bool IsTemporarilyDisabled => _disableCo != null;

    public void DisableFor(float seconds)
    {
        if (!isActiveAndEnabled) return;
        if (_disableCo != null) StopCoroutine(_disableCo);
        _disableCo = StartCoroutine(DisableRoutine(seconds));
        if (_disableVfx != null) VfxPool.Release(_disableVfx);
        _disableVfx = AbilityVfxSO.PlayTurret(AbilityVfx.TurretDisabled, transform, seconds);
    }

    private IEnumerator DisableRoutine(float seconds)
    {
        ToggleCombat(false);
        yield return new WaitForSeconds(seconds);
        _disableCo = null;
        _disableVfx = null; // the pool already took it back
        ToggleCombat(isPlaced);
    }
}
