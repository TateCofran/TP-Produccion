using System.Collections.Generic;
using UnityEngine;

/// <summary>Swallows what it has in front: the turrets of the cone lose range for a while.</summary>
public class Ability_VoidMaw : CastAbility
{
    [SerializeField, Min(0f)] private float radiusMeters = 10f;
    [Tooltip("Half of the cone.")]
    [SerializeField, Range(1f, 180f)] private float coneDegrees = 38f;
    [SerializeField, Range(0.1f, 1f)] private float rangeMultiplier = 0.6f;
    [SerializeField, Min(0f)] private float seconds = 5f;

    private static readonly float[] Times = { 0.95f };
    protected override AbilityVfx Effect => AbilityVfx.VoidMaw;
    protected override IReadOnlyList<float> Hits => Times;
    private Vector3 aim;

    protected override Vector3? Facing => aim;

    protected override bool CanCast()
    {
        var near = Turrets(Ctx.Transform.position, Radius(radiusMeters));
        if (near.Count == 0) return false;
        aim = near[0].transform.position - Ctx.Transform.position;
        aim.y = 0f;
        return aim.sqrMagnitude > 0.01f;
    }

    protected override void Hit(int index)
    {
        foreach (var turret in Turrets(Ctx.Transform.position, Radius(radiusMeters)))
        {
            var to = turret.transform.position - Ctx.Transform.position;
            to.y = 0f;
            if (Vector3.Angle(aim, to) > coneDegrees || turret.Stats == null || !CanTouch(turret)) continue;
            turret.Stats.DrainRange(rangeMultiplier, seconds);
            AbilityVfxSO.PlayTurret(AbilityVfx.RangeDrained, turret.transform, seconds);
        }
    }
}
