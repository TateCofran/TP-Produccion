using UnityEngine;

[DisallowMultipleComponent]
[RequireComponent(typeof(Turret))]
public sealed class TurretEnergy : MonoBehaviour, IWorldEnergySource
{
    [Header("Energy Settings")]
    [Tooltip("Base extra energy per second that this turret contributes at level 1.")]
    [SerializeField] private float baseEnergyPerSecond = 2f;

    [Tooltip("Additional multiplier per level above 1. For example 0.5 means +50% per extra level.")]
    [SerializeField] private float perLevelMultiplier = 0.5f;

    [Header("Visual")]
    [SerializeField, Min(0.5f)] private float pulseInterval = 2.5f;
    [SerializeField, Min(0f)] private float pulseHeight = 0.7f;

    private TurretImpactVfx impactFx;
    private float nextPulse;
    private Turret turret;
    private TurretStats stats;
    private bool isRegistered;

    private void Awake()
    {
        turret = GetComponent<Turret>();
        stats = GetComponent<TurretStats>();
        impactFx = GetComponent<TurretImpactVfx>();

        if (turret == null)
        {
            Debug.LogError("[TurretEnergy] Missing Turret component.", this);
        }

        if (stats == null)
        {
            Debug.LogError("[TurretEnergy] Missing TurretStats component.", this);
        }
    }

    private void OnEnable()
    {
        UpdateRegistration();
    }

    private void OnDisable()
    {
        if (isRegistered)
        {
            WorldEnergyRegistry.Unregister(this);
            isRegistered = false;
        }
    }

    private void Update()
    {
        UpdateRegistration();
        if (!isRegistered || impactFx == null || Time.time < nextPulse) return;
        nextPulse = Time.time + pulseInterval;
        impactFx.PlayHit(null, transform.position + Vector3.up * pulseHeight, Vector3.forward);
    }

    private void UpdateRegistration()
    {
        if (turret == null)
            return;

        bool shouldBeRegistered = turret.IsPlaced && isActiveAndEnabled;

        if (shouldBeRegistered == isRegistered)
            return;

        if (shouldBeRegistered)
        {
            WorldEnergyRegistry.Register(this);
            isRegistered = true;
        }
        else
        {
            WorldEnergyRegistry.Unregister(this);
            isRegistered = false;
        }
    }


    public float GetChargePerSecond()
    {
        if (!isActiveAndEnabled || stats == null)
            return 0f;

        int level = Mathf.Max(1, stats.UpgradeLevel);

        float factor = 1f + perLevelMultiplier * (level - 1);
        var synergy = Turret.SynergyOf(turret);
        float synergyMult = 1f + (synergy != null ? synergy.Get(SynergyStat.EnergyOutput) : 0f);
        return baseEnergyPerSecond * factor * GameModifiersManager.Multiplier(ModifierStat.EnergyOutput) * synergyMult;
    }
}
