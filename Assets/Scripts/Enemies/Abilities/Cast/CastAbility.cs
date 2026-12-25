using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// Ability in which the enemy stops, plays its Ability clip with an effect and hits at given seconds.
/// The times and distances are the ones of EnemyStudio (powers.js): one unit there is <see cref="bodyScale"/> units here.
/// </summary>
public abstract class CastAbility : MonoBehaviour, IEnemyAbility
{
    [Header("Cast")]
    [Tooltip("Scale of the model of this enemy. The effect and its distances use the same one.")]
    [SerializeField, Min(0.05f)] protected float bodyScale = 1f;
    [Tooltip("Length of the Ability clip.")]
    [SerializeField, Min(0.1f)] protected float castSeconds = 1.5f;
    [SerializeField, Min(0f)] protected float cooldown = 9f;
    [Tooltip("Seconds of walking before the first cast.")]
    [SerializeField, Min(0f)] protected float firstDelay = 4f;

    protected AbilityContext Ctx { get; private set; }
    protected bool Casting { get; private set; }
    /// <summary>Seconds since the cast started, with the held ones.</summary>
    protected float CastTime { get; private set; }

    private float wait, keepLeft, moved;
    private int nextHit;
    private bool keeping;
    private GameObject vfx;
    private float vfxEnd;

    // --- What each ability says ---

    protected abstract AbilityVfx Effect { get; }
    /// <summary>Second of each hit.</summary>
    protected abstract IReadOnlyList<float> Hits { get; }
    protected abstract void Hit(int index);
    /// <summary>There is somebody to help or something to break.</summary>
    protected virtual bool CanCast() => true;
    /// <summary>The body freezes at this second, for that long.</summary>
    protected virtual (float at, float seconds) Hold => (0f, 0f);
    /// <summary>The effect stays in its loop for this long after its first clip.</summary>
    protected virtual float Keep => 0f;
    protected virtual (float from, float to, float distance) Travel => (0f, 0f, 0f);
    /// <summary>Seconds in which shots miss it.</summary>
    protected virtual (float from, float to) Untouchable => (0f, 0f);
    protected virtual bool HidesInHold => false;
    /// <summary>Where the body and the effect look during the cast. Null keeps the road.</summary>
    protected virtual Vector3? Facing => null;
    protected virtual void KeepStarted() { }
    protected virtual void KeepEnded() { }
    protected virtual bool KeepBroken => false;

    protected float Radius(float studioMeters) => studioMeters * bodyScale;

    // --- Timeline ---

    public virtual void Initialize(AbilityContext ctx)
    {
        Ctx = ctx;
        wait = firstDelay * Random.Range(0.8f, 1.3f); // a group does not cast at once
    }

    public virtual void ResetRuntime() => Cancel();

    public virtual void Tick(float dt)
    {
        if (keeping)
        {
            keepLeft -= dt;
            if (keepLeft <= 0f || KeepBroken) EndKeep();
        }
        if (Casting)
        {
            Advance(dt);
            return;
        }
        if (Ctx.Enemy.IsCasting) return; // another ability has the body
        wait -= dt;
        if (wait > 0f || keeping || Ctx.Enemy.RemainingDistance < Radius(Travel.distance) + 1.5f) return;
        if (!CanCast())
        {
            wait = 0.25f;
            return;
        }
        Begin();
    }

    protected void Begin()
    {
        Casting = true;
        CastTime = moved = 0f;
        nextHit = 0;
        Ctx.Enemy.BeginCast();
        var forward = Ctx.Transform.forward;
        if (Facing is Vector3 look)
        {
            forward = look;
            Ctx.Enemy.FaceWhileCasting(look);
        }
        bool keep = Keep > 0f;
        // The ones that move the body leave their mark where they started
        vfx = AbilityVfxSO.PlayCast(Effect, VoxelVfx.Feet(Ctx.Enemy), forward, bodyScale, keep, keep ? Ctx.Transform : null);
        vfxEnd = keep || vfx == null ? float.PositiveInfinity : Time.time + VoxelVfx.DurationOf(vfx.GetComponent<PooledVfx>().Prefab);
        if (!keep) return;
        keeping = true;
        keepLeft = Keep + AbilityVfxSO.PlaySeconds(vfx);
        KeepStarted();
    }

    private void Advance(float dt)
    {
        CastTime += dt;
        var hold = Hold;
        bool held = hold.seconds > 0f && CastTime >= hold.at && CastTime < hold.at + hold.seconds;
        Ctx.Enemy.SetCastSpeed(held ? 0f : 1f);
        if (HidesInHold) Ctx.Enemy.SetBodyHidden(held);

        var travel = Travel;
        if (travel.distance > 0f)
        {
            float to = Radius(travel.distance) * Mathf.SmoothStep(0f, 1f, Mathf.InverseLerp(travel.from, travel.to, CastTime));
            Ctx.Enemy.AdvanceAlongRoute(to - moved);
            moved = to;
        }
        var safe = Untouchable;
        Ctx.Enemy.SetUntouchable(safe.to > safe.from && CastTime >= safe.from && CastTime < safe.to);

        while (Casting && nextHit < Hits.Count && CastTime >= Hits[nextHit]) Hit(nextHit++);
        if (Casting && CastTime >= castSeconds + hold.seconds) Finish();
    }

    private void Finish()
    {
        Casting = false;
        wait = cooldown;
        Ctx.Enemy.EndCast();
        CastFinished();
    }

    protected virtual void CastFinished() { }

    private void EndKeep()
    {
        keeping = false;
        KeepEnded();
        AbilityVfxSO.EndCast(vfx);
        vfx = null;
    }

    /// <summary>Death, the core or the pool: nothing of the cast stays.</summary>
    public void Cancel()
    {
        if (keeping) EndKeep();
        // An effect that already hit finishes by itself
        else if (Casting && vfx != null && Time.time < vfxEnd && nextHit < Hits.Count) VfxPool.Release(vfx);
        vfx = null;
        if (Casting && Ctx.Enemy != null) Ctx.Enemy.EndCast();
        Casting = false;
        Cancelled();
    }

    protected virtual void Cancelled() { }

    public virtual void OnDamaged(float damage, float currentHP, object source) { }
    public virtual void OnDeath() => Cancel();
    public virtual void OnArrivedToCore() => Cancel();
    public void OnWaypoint(int index) { }

    // --- Shared searches ---

    protected static readonly List<Enemy> Near = new();

    /// <summary>Living allies around, without itself.</summary>
    protected List<Enemy> Allies(float radius)
    {
        EnemyTracker.GetEnemiesInRangeNonAlloc(Ctx.Transform.position, radius, Near);
        Near.RemoveAll(e => e == null || e == Ctx.Enemy || e.Health == null || e.Health.IsDead());
        return Near;
    }

    protected static readonly List<Turret> NearTurrets = new();

    /// <summary>Placed turrets around, the nearest first.</summary>
    protected static List<Turret> Turrets(Vector3 center, float radius)
    {
        NearTurrets.Clear();
        if (TurretManager.Existing == null) return NearTurrets;
        foreach (var turret in TurretManager.Existing.GetAllTurrets())
            if (turret != null && turret.isActiveAndEnabled && FlatDistance(center, turret) <= radius) NearTurrets.Add(turret);
        NearTurrets.Sort((a, b) => FlatDistance(center, a).CompareTo(FlatDistance(center, b)));
        return NearTurrets;
    }

    protected static float FlatDistance(Vector3 from, Turret turret)
    {
        var d = turret.transform.position - from;
        return new Vector2(d.x, d.z).magnitude;
    }

    /// <summary>False, with its sign, when a Warden protects it.</summary>
    protected static bool CanTouch(Turret turret)
    {
        if (!WardenRegistry.IsProtected(turret)) return true;
        WardenRegistry.ShowBlocked(turret);
        return false;
    }
}
