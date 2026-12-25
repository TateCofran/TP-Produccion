using System.Collections.Generic;
using UnityEngine;

/// <summary>Plants itself as a wall: it does not move and takes much less damage.</summary>
public class Ability_CrystalBulwark : CastAbility
{
    [SerializeField, Range(0f, 1f)] private float damageShare = 0.25f;
    [SerializeField, Min(0f)] private float seconds = 3.6f;

    private static readonly float[] Times = { 0.7f };
    protected override AbilityVfx Effect => AbilityVfx.CrystalBulwark;
    protected override IReadOnlyList<float> Hits => Times;
    protected override (float, float) Hold => (1.15f, seconds);
    protected override float Keep => seconds;
    protected override bool CanCast() => Ctx.Health.GetCurrentHealth() < Ctx.Health.GetMaxHealth();
    protected override void Hit(int index) => Ctx.Health.SetGuard(damageShare);
    protected override void KeepEnded() { if (Ctx.Health != null) Ctx.Health.SetGuard(1f); }
}
