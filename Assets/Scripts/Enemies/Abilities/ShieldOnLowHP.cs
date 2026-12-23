using UnityEngine;

public class Ability_ShieldOnLowHP : MonoBehaviour, IEnemyAbility
{
    [Header("Config")]
    [SerializeField, Range(0.05f, 0.9f)]
    private float thresholdPercent = 0.25f;

    [SerializeField, Range(1.0f, 3.0f)]
    private float hpMultiplier = 1.5f;

    [SerializeField]
    private bool onlyOnce = true;

    private AbilityContext _ctx;
    private bool _used;

    public void Initialize(AbilityContext ctx)
    {
        _ctx = ctx;
        _used = false;
    }

    public void OnDamaged(float dmg, float currentHP, object source)
    {
        if (_used && onlyOnce) return;
        if (_ctx.Health == null || currentHP <= 0f) return; // a killing blow leaves no time for the shield

        float max = _ctx.Health.GetMaxHealth();
        if (max <= 0f) return;

        if (currentHP <= max * thresholdPercent)
        {
            bool applied = _ctx.Health.TryApplyShieldAuraBoost(hpMultiplier);
            if (!applied) return;
            if (_ctx.Enemy != null) _ctx.Enemy.PlayAbilityVisual();

            _used = true; // EnemyStatusVfx draws the shield
        }
    }

    public void Tick(float dt) { }
    public void OnDeath() { }
    public void OnArrivedToCore() { }
    public void OnWaypoint(int index) { }

    public void ResetRuntime()
    {
        _used = false;
    }
}
