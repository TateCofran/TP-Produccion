using UnityEngine;

public class Ability_HealOnAllyDeath : MonoBehaviour, IEnemyAbility
{
    [Header("Heal settings")]
    [SerializeField, Min(0f)] private float radius = 2.5f;
    [SerializeField, Range(0f, 1f)] private float healPercent = 0.15f;

    private AbilityContext _ctx;
    private bool _active;
    private bool _subscribed;

    public void Initialize(AbilityContext ctx)
    {
        _ctx = ctx;
        _active = true;
        Subscribe();
    }

    public void Tick(float dt) { }

    public void OnDamaged(float dmg, float currentHP, object source) { }

    public void OnDeath()
    {
        _active = false;
        Unsubscribe();
    }

    public void OnArrivedToCore()
    {
        _active = false;
        Unsubscribe();
    }

    public void OnWaypoint(int index) { }

    public void ResetRuntime()
    {
        _active = true;
        Subscribe();
    }

    private void OnDisable()
    {
        Unsubscribe();
    }

    private void Subscribe()
    {
        if (_subscribed) return;
        Enemy.OnAnyEnemyKilled += HandleEnemyKilled;
        _subscribed = true;
    }

    private void Unsubscribe()
    {
        if (!_subscribed) return;
        Enemy.OnAnyEnemyKilled -= HandleEnemyKilled;
        _subscribed = false;
    }

    private void HandleEnemyKilled(Enemy killed)
    {
        if (!_active || killed == null || killed == _ctx.Enemy || killed.ReachedCore) return;
        if (_ctx.Health == null || _ctx.Health.IsDead() || _ctx.Transform == null) return;
        if (_ctx.Effects != null && _ctx.Effects.IsHealBlocked) return;

        Vector3 offset = killed.transform.position - _ctx.Transform.position;
        offset.y = 0f;
        if (offset.sqrMagnitude > radius * radius) return;

        float max = _ctx.Health.GetMaxHealth();
        float amount = max * healPercent;
        if (amount <= 0f || _ctx.Health.GetCurrentHealth() >= max) return;

        _ctx.Health.Heal(amount);

        AbilityVfxSO.PlayBetween(AbilityVfx.SoulDrain, AbilityVfxSO.Chest(killed), AbilityVfxSO.Chest(_ctx.Enemy), loop: false);
        AbilityVfxSO.PlayBody(AbilityVfx.HealReceived, _ctx.Enemy);
    }
}
