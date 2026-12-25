using System.Collections.Generic;
using UnityEngine;

/// <summary>Jumps ahead on the road. Shots miss it in the air.</summary>
public class Ability_EmberLeap : CastAbility
{
    [SerializeField, Min(0f)] private float leapMeters = 3f;

    private static readonly float[] Times = { 0.74f };
    protected override AbilityVfx Effect => AbilityVfx.EmberLeap;
    protected override IReadOnlyList<float> Hits => Times;
    protected override (float, float, float) Travel => (0.42f, 0.74f, leapMeters);
    protected override (float, float) Untouchable => (0.42f, 0.74f);
    protected override void Hit(int index) { }
}
