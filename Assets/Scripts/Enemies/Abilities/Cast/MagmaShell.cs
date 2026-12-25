using System.Collections.Generic;
using UnityEngine;

/// <summary>Plates of the ground turn around it and take damage until they break.</summary>
public class Ability_MagmaShell : CastAbility
{
    [SerializeField, Range(0f, 1f)] private float absorbPercent = 0.3f;
    [SerializeField, Min(0f)] private float seconds = 4.8f;

    private static readonly float[] Times = { 1.04f };
    protected override AbilityVfx Effect => AbilityVfx.MagmaShell;
    protected override IReadOnlyList<float> Hits => Times;
    protected override float Keep => seconds;
    private bool up;

    protected override bool CanCast() => Ctx.Health.GetCurrentHealth() < Ctx.Health.GetMaxHealth();
    protected override bool KeepBroken => up && Ctx.Health.Absorb <= 0f;

    protected override void Hit(int index)
    {
        up = true;
        Ctx.Health.SetAbsorb(Ctx.Health.GetMaxHealth() * absorbPercent);
    }

    protected override void KeepEnded()
    {
        up = false;
        if (Ctx.Health != null && !Ctx.Health.IsDead()) Ctx.Health.SetAbsorb(0f);
    }
}
