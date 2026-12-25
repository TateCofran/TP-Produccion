using System.Collections.Generic;
using UnityEngine;

/// <summary>Three hammer blows. Each wave reaches further and turns off the turrets it touches.</summary>
public class Ability_AnvilQuake : CastAbility
{
    [SerializeField] private float[] radiusMeters = { 4f, 7f, 10.5f };
    [SerializeField, Min(0f)] private float disableSeconds = 5f;
    [SerializeField, Range(0f, 1f)] private float shake = 0.3f;

    private static readonly float[] Times = { 0.45f, 0.95f, 1.5f };
    protected override AbilityVfx Effect => AbilityVfx.AnvilQuake;
    protected override IReadOnlyList<float> Hits => Times;
    protected override bool CanCast() => Turrets(Ctx.Transform.position, Radius(radiusMeters[^1])).Count > 0;

    protected override void Hit(int index)
    {
        CameraShake.AddTrauma(shake);
        float inner = index > 0 ? Radius(radiusMeters[index - 1]) : 0f;
        foreach (var turret in Turrets(Ctx.Transform.position, Radius(radiusMeters[index])))
            if (FlatDistance(Ctx.Transform.position, turret) >= inner && CanTouch(turret)) turret.DisableFor(disableSeconds);
    }
}
