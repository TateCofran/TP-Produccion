using System.Collections;
using System.Collections.Generic;
using UnityEngine;

/// <summary>With little health, once: a slash that destroys the nearest turret.</summary>
public class Ability_ExecutionerWhirl : CastAbility
{
    [SerializeField, Range(0.05f, 1f)] private float healthPercent = 0.35f;
    [SerializeField, Min(0f)] private float radiusMeters = 6.5f;
    [SerializeField, Min(0.1f)] private float slashMetersPerSecond = 10f;

    private static readonly float[] Times = { 0.85f };
    protected override AbilityVfx Effect => AbilityVfx.ExecutionerWhirl;
    protected override IReadOnlyList<float> Hits => Times;
    private bool used;
    private Turret target;

    public override void Initialize(AbilityContext ctx)
    {
        base.Initialize(ctx);
        used = false;
        target = null;
    }

    protected override Vector3? Facing => target != null ? target.transform.position - Ctx.Transform.position : null;

    protected override bool CanCast()
    {
        if (used || Ctx.Health.GetCurrentHealth() > Ctx.Health.GetMaxHealth() * healthPercent) return false;
        var near = Turrets(Ctx.Transform.position, Radius(radiusMeters));
        target = near.Find(t => !WardenRegistry.IsProtected(t));
        if (target == null && near.Count > 0) target = near[0]; // the Warden wastes the slash
        return target != null;
    }

    protected override void Hit(int index)
    {
        used = true;
        if (target != null) target.StartCoroutine(Slash(target, FlatDistance(Ctx.Transform.position, target) / Radius(slashMetersPerSecond)));
    }

    // It runs in the turret: killing the executioner does not stop a slash already thrown
    private static IEnumerator Slash(Turret turret, float seconds)
    {
        yield return new WaitForSeconds(seconds);
        if (!CanTouch(turret)) yield break;
        AbilityVfxSO.PlayTurret(AbilityVfx.TurretDestroyed, turret.transform);
        Destroy(turret.gameObject);
    }
}
