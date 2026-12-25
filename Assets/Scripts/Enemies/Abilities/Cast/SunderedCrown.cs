using System.Collections.Generic;
using UnityEngine;

/// <summary>At half of its health the king breaks in two, one for each realm. Both halves have to fall.</summary>
public class Ability_SunderedCrown : CastAbility
{
    [SerializeField, Range(0.05f, 0.95f)] private float healthPercent = 0.5f;
    [SerializeField, Min(0f)] private float radiusMeters = 5f;
    [SerializeField, Min(0f)] private float disableSeconds = 6f;
    [Tooltip("Road between the two halves.")]
    [SerializeField, Min(0f)] private float gap = 1.6f;

    private static readonly float[] Times = { 0.8f };
    protected override AbilityVfx Effect => AbilityVfx.SunderedCrown;
    protected override IReadOnlyList<float> Hits => Times;
    private bool broken;

    /// <summary>The king is breaking: his bar waits for the halves.</summary>
    public bool Broken => broken;

    public override void Initialize(AbilityContext ctx)
    {
        base.Initialize(ctx);
        broken = false;
        ctx.Health.OnPreDeath += Survive;
    }

    // It does not wait for a cooldown
    public override void Tick(float dt)
    {
        if (Casting) base.Tick(dt);
        else if (!broken && Ctx.Health.GetCurrentHealth() <= Ctx.Health.GetMaxHealth() * healthPercent) Break();
    }

    private void Break()
    {
        broken = true;
        Ctx.Health.SetInvulnerable(true);
        Begin();
    }

    /// <summary>A blow that takes all that was left breaks it too.</summary>
    private bool Survive()
    {
        if (!broken) Ctx.Health.SetCurrentHealth(1f);
        return true;
    }

    protected override void Hit(int index)
    {
        CameraShake.AddTrauma(0.8f);
        foreach (var turret in Turrets(Ctx.Transform.position, Radius(radiusMeters)))
            if (CanTouch(turret)) turret.DisableFor(disableSeconds);
    }

    protected override void CastFinished()
    {
        float health = Ctx.Health.GetMaxHealth() * (1f - healthPercent);
        SpawnHalf(EnemyType.FinalMortal, gap, health);
        SpawnHalf(EnemyType.FinalShadow, 0f, health);
        Unhook();
        Ctx.Enemy.NotifyDeath();
    }

    private void SpawnHalf(EnemyType type, float ahead, float health)
    {
        var go = EnemyPool.Instance != null ? EnemyPool.Instance.GetEnemy(type) : null;
        if (go == null || !go.TryGetComponent<Enemy>(out var half))
        {
            Debug.LogError($"[{nameof(Ability_SunderedCrown)}] There is no {type} in the pool");
            return;
        }
        half.Init(Ability_LinkedShield.RouteFrom(Ctx.Transform.position, Ctx.GetRoute(), Ctx.GetWaypointIndex(), ahead));
        half.MarkAsSummoned();
        WaveManager.Instance?.RegisterExtraEnemies(1); // the king is still there, so the wave does not end
        half.transform.rotation = Ctx.Transform.rotation;
        half.Health.SetMaxHealth(health);
        half.Health.SetCurrentHealth(health);
    }

    private void Unhook()
    {
        if (Ctx.Health != null) Ctx.Health.OnPreDeath -= Survive;
    }

    protected override void Cancelled() => Unhook();
}
