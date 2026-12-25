using System.Collections.Generic;
using UnityEngine;

/// <summary>Closes, gathers light and lets it go: heals the allies around.</summary>
public class Ability_VoidBloom : CastAbility
{
    [SerializeField, Min(0f)] private float radiusMeters = 5f;
    [SerializeField, Range(0f, 1f)] private float healPercent = 0.2f;

    private static readonly float[] Times = { 0.76f };
    protected override AbilityVfx Effect => AbilityVfx.VoidBloom;
    protected override IReadOnlyList<float> Hits => Times;

    protected override bool CanCast() =>
        Allies(Radius(radiusMeters)).Exists(e => e.Health.GetCurrentHealth() < e.Health.GetMaxHealth() && !(e.Effects != null && e.Effects.IsHealBlocked));

    protected override void Hit(int index)
    {
        foreach (var ally in Allies(Radius(radiusMeters)))
            if (ally.Health.Heal(ally.Health.GetMaxHealth() * healPercent)) AbilityVfxSO.PlayBody(AbilityVfx.HealReceived, ally);
    }
}
