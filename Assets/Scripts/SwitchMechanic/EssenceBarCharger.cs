using UnityEngine;

[DisallowMultipleComponent]
public class EssenceBarCharger : MonoBehaviour
{
    [Header("Refs")]
    [SerializeField] private WorldSwitchPoints essences;
    [SerializeField] private ShiftingWorldMechanic mechanic;

    [Header("Charge")]
    [Tooltip("Bar charge per essence, in the same units as N15 Shift Charge (15 = 15% of the bar).")]
    [SerializeField, Min(0f)] private float chargePerEssence = 0.4f;
    [Tooltip("Charge kept while a bar is full and its panel is open. Applied when the panel closes.")]
    [SerializeField, Min(0f)] private float maxBankedCharge = 100f;

    private float bankedNormal;
    private float bankedOther;
    private bool subscribed;

    public float ChargePerEssence => chargePerEssence;
    public float TotalChargeGranted { get; private set; }
    public float BankedNormal => bankedNormal;
    public float BankedOther => bankedOther;

    private void Awake()
    {
        if (essences == null) essences = FindFirstObjectByType<WorldSwitchPoints>();
        if (mechanic == null) mechanic = FindFirstObjectByType<ShiftingWorldMechanic>();
    }

    private void OnEnable()
    {
        Subscribe();
    }

    private void Start()
    {
        Subscribe();
        if (essences == null || mechanic == null)
            Debug.LogWarning("[EssenceBarCharger] Missing WorldSwitchPoints or ShiftingWorldMechanic. Essences will not charge the bars");
    }

    private void OnDisable()
    {
        if (!subscribed) return;
        subscribed = false;
        if (essences != null)
        {
            essences.OnBlueEssenceGained.RemoveListener(HandleBlueGained);
            essences.OnRedEssenceGained.RemoveListener(HandleRedGained);
        }
        if (mechanic != null) mechanic.OnBarReset -= HandleBarReset;
    }

    private void Subscribe()
    {
        if (subscribed || essences == null || mechanic == null) return;
        subscribed = true;
        essences.OnBlueEssenceGained.AddListener(HandleBlueGained);
        essences.OnRedEssenceGained.AddListener(HandleRedGained);
        mechanic.OnBarReset += HandleBarReset;
    }

    private void HandleBlueGained(int amount, int total)
    {
        Charge(ShiftingWorldMechanic.World.Normal, amount);
    }

    private void HandleRedGained(int amount, int total)
    {
        Charge(ShiftingWorldMechanic.World.Other, amount);
    }

    private void Charge(ShiftingWorldMechanic.World bar, int amount)
    {
        if (amount <= 0 || chargePerEssence <= 0f) return;
        float charge = amount * chargePerEssence;
        if (bar == ShiftingWorldMechanic.World.Other) charge *= mechanic.TurretPace;
        TotalChargeGranted += charge;
        float overflow = mechanic.AddCharge(bar, charge);
        if (overflow > 0f) Bank(bar, overflow);
    }

    private void Bank(ShiftingWorldMechanic.World bar, float amount)
    {
        if (bar == ShiftingWorldMechanic.World.Normal) bankedNormal = Mathf.Min(maxBankedCharge, bankedNormal + amount);
        else bankedOther = Mathf.Min(maxBankedCharge, bankedOther + amount);
    }

    private void HandleBarReset(ShiftingWorldMechanic.World bar)
    {
        float banked = bar == ShiftingWorldMechanic.World.Normal ? bankedNormal : bankedOther;
        if (banked <= 0f) return;

        if (bar == ShiftingWorldMechanic.World.Normal) bankedNormal = 0f;
        else bankedOther = 0f;

        float overflow = mechanic.AddCharge(bar, banked);
        if (overflow > 0f) Bank(bar, overflow);
        Log.Info(nameof(EssenceBarCharger), $"Applied {banked - overflow:0.#} banked charge to the {bar} bar");
    }
}
