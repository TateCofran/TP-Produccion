using System.Collections.Generic;
using UnityEngine;

/// <summary>Howls: it and the allies around run faster for a while.</summary>
public class Ability_PackHowl : CastAbility
{
    [SerializeField, Min(0f)] private float radiusMeters = 5f;
    [SerializeField, Min(1f)] private float speedMultiplier = 1.6f;
    [SerializeField, Min(0f)] private float seconds = 4f;

    private static readonly float[] Times = { 0.88f };
    protected override AbilityVfx Effect => AbilityVfx.PackHowl;
    protected override IReadOnlyList<float> Hits => Times;
    protected override bool CanCast() => Allies(Radius(radiusMeters)).Count > 0;

    protected override void Hit(int index)
    {
        foreach (var ally in Allies(Radius(radiusMeters))) Hurry(ally);
        Hurry(Ctx.Enemy);
    }

    // The key is the type: several hounds do not add up
    private void Hurry(Enemy enemy)
    {
        if (enemy.Effects != null) enemy.Effects.AddSpeedMultiplier(typeof(Ability_PackHowl), speedMultiplier, seconds);
        enemy.StatusVfx.SpeedBuff(seconds);
    }
}
