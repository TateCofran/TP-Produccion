using System.Collections.Generic;
using UnityEngine;

/// <summary>Goes into the rift, passes under the road and comes out further ahead.</summary>
public class Ability_RiftStep : CastAbility
{
    [SerializeField, Min(0f)] private float stepMeters = 4f;

    private static readonly float[] Times = { 1.24f };
    protected override AbilityVfx Effect => AbilityVfx.RiftStep;
    protected override IReadOnlyList<float> Hits => Times;
    protected override (float, float) Hold => (0.52f, 0.6f);
    protected override bool HidesInHold => true;
    protected override (float, float, float) Travel => (0.56f, 1.06f, stepMeters);
    protected override (float, float) Untouchable => (0.52f, 1.12f);
    protected override void Hit(int index) { }
}
