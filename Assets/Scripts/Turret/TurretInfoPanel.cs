using TMPro;
using UnityEngine;
using UnityEngine.UI;

public class TurretInfoPanel : MonoBehaviour
{
    public static TurretInfoPanel Instance { get; private set; }

    [Header("Root")]
    [SerializeField] private GameObject panelRoot;

    [Header("Texts")]
    [SerializeField] private TMP_Text nameText;
    [SerializeField] private TMP_Text damageText;

    [SerializeField] private TMP_Text rangeText;
    [SerializeField] private TMP_Text fireRateText;
    [SerializeField] private TMP_Text levelText;
    [SerializeField] private TMP_Text realmText;

    [Header("Damage by realm (0 = Mortal, 1 = Shadow)")]
    [SerializeField] private Image[] realmBoxes;
    [SerializeField] private Image[] realmIcons;
    [SerializeField] private TMP_Text[] realmDamage;
    [SerializeField] private TMP_Text[] realmDealt;
    [SerializeField] private Button closeButton;
    [SerializeField] private Image icon;
    [SerializeField] private CopiesBarUI copies;

    [Header("Buttons")]
    [Tooltip("One per TurretTargeting.TargetingMode, in the same order.")]
    [SerializeField] private Button[] targetModeButtons;
    [Tooltip("Hidden for turrets that do not pick a target.")]
    [SerializeField] private GameObject targetSection;
    [SerializeField] private Button removeButton;

    [Header("Optional Refs")]
    [Tooltip("If empty, it is searched in the scene.")]
    [SerializeField] private TurretDupeSystem dupeSystem;

    [Header("Extra Info")]
    [Tooltip("Buffs, synergies, charge and special effects.")]
    [SerializeField] private TMP_Text extraInfoText;
    [SerializeField, Min(0.05f)] private float refreshInterval = 0.25f;

    private float nextRefresh;
    private readonly System.Text.StringBuilder infoBuilder = new System.Text.StringBuilder();

    private Turret _current;
    public Turret Current => _current;
    /// <summary>Called with null when it closes.</summary>
    public static event System.Action<Turret> OnShown;
    private TurretStats _stats;
    private TurretDataHolder _holder;
    private TurretTargeting _targeting;

    private TurretDataSO _currentSO;

    void Awake()
    {
        Instance = this;
        if (!dupeSystem) dupeSystem = FindFirstObjectByType<TurretDupeSystem>();
        Hide();
    }

    void OnEnable()
    {
        if (dupeSystem != null) dupeSystem.OnTurretLevelUp += HandleLevelUpEvent;
    }

    void OnDisable()
    {
        if (dupeSystem != null) dupeSystem.OnTurretLevelUp -= HandleLevelUpEvent;
    }

    public void Show(Turret t)
    {
        if (!t) { Hide(); return; }

        _current = t;
        _stats = t.GetComponent<TurretStats>();
        _holder = t.GetComponent<TurretDataHolder>();
        _targeting = t.GetComponent<TurretTargeting>();
        _currentSO = (_holder != null) ? _holder.turretDataSO : null;

        if (panelRoot) panelRoot.SetActive(true);
        OnShown?.Invoke(t);
        RefreshAll();
        if (closeButton)
        {
            closeButton.onClick.RemoveAllListeners();
            closeButton.onClick.AddListener(() =>
            {
                if (TurretSelector.Instance != null) TurretSelector.Instance.Deselect();
                else Hide();
                GameHud.Unfocus();
            });
        }

        for (int i = 0; i < targetModeButtons.Length; i++)
        {
            var mode = (TurretTargeting.TargetingMode)i;
            targetModeButtons[i].onClick.RemoveAllListeners();
            targetModeButtons[i].onClick.AddListener(() =>
            {
                if (_targeting) _targeting.mode = mode;
                RefreshTargetMode();
                GameHud.Unfocus();
            });
        }

        if (removeButton)
        {
            removeButton.onClick.RemoveAllListeners();
            removeButton.onClick.AddListener(() =>
            {
                if (!_current) return;

                var slot = _current.GetComponentInParent<CellSlot>();
                bool removed = false;

                if (slot && slot.IsOccupied && slot.GetCurrentTurret() == _current.gameObject)
                    removed = slot.TryRemove();
                else
                {
                    Destroy(_current.gameObject);
                    removed = true;
                }

                if (removed) Hide();
            });
        }
    }

    public void Hide()
    {
        if (panelRoot) panelRoot.SetActive(false);
        _current = null;
        OnShown?.Invoke(null);
        _stats = null;
        _holder = null;
        _targeting = null;
        _currentSO = null;
    }

    private void RefreshAll()
    {
        if (!_current) { Hide(); return; }

        string display = (_holder && _holder.turretDataSO && !string.IsNullOrEmpty(_holder.turretDataSO.displayName))
            ? _holder.turretDataSO.displayName
            : _current.name.Replace("(Clone)", "").Trim();
        if (nameText) nameText.text = display;
        if (icon)
        {
            icon.sprite = _currentSO != null ? _currentSO.icon : null;
            icon.enabled = icon.sprite != null;
        }

        RefreshNumbers();
        RefreshTargetMode();
        RefreshLevel();
    }

    private void RefreshNumbers()
    {
        if (!_stats) { PutNumbersNA(); return; }

        TurretOptionButton.ComputeStats(_currentSO, LevelData(), out float baseDamage, out float baseRange, out float baseRate);
        ShowStat(damageText, _stats.Damage, baseDamage, "0.#", string.Empty);
        ShowStat(rangeText, _stats.Range, baseRange, "0.#", string.Empty);
        ShowStat(fireRateText, _stats.FireRate, baseRate, "0.##", "/s");
        RefreshRealm();

        if (!extraInfoText) return;
        string extra = BuildExtraInfo();
        extraInfoText.text = extra;
        if (extraInfoText.gameObject.activeSelf != extra.Length > 0) extraInfoText.gameObject.SetActive(extra.Length > 0);
    }

    private static void ShowStat(TMP_Text text, float value, float normal, string format, string unit)
    {
        if (!text) return;
        text.text = value > 0f ? value.ToString(format) + unit : "-";
        text.color = normal > 0f && value > normal * 1.015f ? UiKit.Good : value < normal * 0.985f ? UiKit.Penalty : UiKit.Ink;
    }

    private void RefreshRealm()
    {
        RefreshRealmBoxes();
        if (!realmText) return;
        if (_stats.Affinity == WorldAffinity.Neutral)
        {
            realmText.text = "Same in both realms";
            realmText.color = UiKit.Ink2;
            return;
        }
        float change = (_stats.AffinityMultiplier - 1f) * 100f;
        realmText.text = $"{WorldNames.For(WorldState.Current)}: {change:+0;-0}% damage";
        realmText.color = change >= 0f ? EffectPaletteSO.Current.Realm(WorldState.Current) : UiKit.Penalty;
    }

    /// <summary>Damage in each realm side by side: it is what decides when to switch.</summary>
    private void RefreshRealmBoxes()
    {
        if (realmBoxes == null || realmBoxes.Length < 2) return;
        var dealt = RunStats.DealtBy(_current);
        for (int i = 0; i < 2; i++)
        {
            var realm = i == 0 ? ShiftingWorldMechanic.World.Normal : ShiftingWorldMechanic.World.Other;
            bool now = WorldState.Current == realm;
            Color tone = EffectPaletteSO.Current.Realm(realm);
            realmBoxes[i].color = now ? Color.Lerp(UiKit.Well, tone, 0.3f) : UiKit.Well;
            realmIcons[i].color = now ? UiKit.Ink : UiKit.Ink2;
            float multiplier = _stats.MultiplierIn(realm);
            float damage = _stats.Damage / Mathf.Max(0.01f, _stats.AffinityMultiplier) * multiplier;
            realmDamage[i].text = damage > 0f ? damage.ToString("0.#") : "Aura";
            realmDamage[i].color = damage <= 0f || Mathf.Approximately(multiplier, 1f) ? UiKit.Ink : multiplier > 1f ? UiKit.Good : UiKit.Penalty;
            realmDealt[i].text = $"{dealt[i]:0} dealt";
        }
    }

    public string BuildExtraInfo()
    {
        infoBuilder.Clear();
        if (_current == null) return string.Empty;

        if (_stats != null && _stats.HasExternalBuff)
            infoBuilder.Append($"Banner: +{(_stats.ExternalDamageMultiplier - 1f) * 100f:0}% damage, +{(_stats.ExternalFireRateMultiplier - 1f) * 100f:0}% fire rate\n");

        if (_stats != null) infoBuilder.Append(_stats.ShrineInfo);

        if (WardenRegistry.IsProtected(_current))
            infoBuilder.Append("Protected by a Warden\n");

        foreach (var provider in _current.GetComponents<ITurretInfoProvider>())
        {
            string line = provider.GetInfoLine();
            if (!string.IsNullOrEmpty(line)) infoBuilder.Append(line).Append('\n');
        }

        return infoBuilder.ToString().TrimEnd();
    }

    private void Update()
    {
        if (_current == null || Time.unscaledTime < nextRefresh) return;
        nextRefresh = Time.unscaledTime + refreshInterval;
        RefreshNumbers();
    }

    private void PutNumbersNA()
    {
        if (damageText) damageText.text = "-";
        if (rangeText) rangeText.text = "-";
        if (fireRateText) fireRateText.text = "-";
    }

    private void RefreshTargetMode()
    {
        if (targetSection) targetSection.SetActive(_targeting != null);
        if (_targeting == null) return;
        for (int i = 0; i < targetModeButtons.Length; i++)
        {
            bool on = (int)_targeting.mode == i;
            UiKit.Skin(targetModeButtons[i], on ? "Bone" : "Block", on ? "Bone" : "BlockHover");
            targetModeButtons[i].GetComponentInChildren<TMP_Text>().color = on ? UiKit.DarkInk : UiKit.Ink2;
        }
    }

    private TurretLevelData LevelData() => dupeSystem != null && _currentSO != null ? dupeSystem.GetTurretLevelData(_currentSO) : null;

    private void RefreshLevel()
    {
        var data = LevelData();
        if (levelText) levelText.text = $"Lv {(data != null ? Mathf.Max(1, data.currentLevel) : 1)}";
        if (copies) copies.Show(data != null ? data.currentDupes : 0, data != null ? data.dupesRequiredForNextLevel : 0, data != null ? data.currentLevel : 1, false);
    }

    private void HandleLevelUpEvent(TurretDataSO so, TurretLevelData data)
    {
        if (!_currentSO || so != _currentSO) return;
        RefreshLevel();
    }
}
