using UnityEngine;

/// <summary>Loops that show the state of an enemy while it lasts: shield, sprint and speed buff.</summary>
[DisallowMultipleComponent]
public sealed class EnemyStatusVfx : MonoBehaviour
{
    private Enemy enemy;
    private int spawnId;
    private bool hadShield;
    private GameObject shield, sprint, buff;
    private float sprintUntil, buffUntil;

    private void Awake() => enemy = GetComponent<Enemy>();

    /// <summary>The enemy comes out of the pool.</summary>
    public void Clear()
    {
        Release(ref shield);
        Release(ref sprint);
        Release(ref buff);
        sprintUntil = buffUntil = 0f;
        hadShield = false;
        spawnId = enemy.SpawnId;
    }

    public void Sprint(float seconds) => sprintUntil = Time.time + seconds;
    public void StopSprint() => sprintUntil = 0f;

    /// <summary>Call it again to extend it.</summary>
    public void SpeedBuff(float seconds) => buffUntil = Time.time + seconds;

    private void LateUpdate()
    {
        bool alive = enemy.IsSameSpawn(spawnId);
        UpdateShield(alive);
        // Its own sprint already says it is fast
        Keep(ref sprint, AbilityVfx.Sprint, alive && Time.time < sprintUntil);
        Keep(ref buff, AbilityVfx.SpeedBuff, alive && Time.time < buffUntil && sprint == null);
        if (sprint != null) sprint.transform.rotation = transform.rotation;
    }

    private void UpdateShield(bool alive)
    {
        bool has = alive && enemy.Health != null && enemy.Health.HasHealthShield;
        if (has && !hadShield) AbilityVfxSO.PlayBody(AbilityVfx.ShieldUp, enemy);
        else if (!has && hadShield) AbilityVfxSO.PlayBody(AbilityVfx.ShieldBreak, enemy);
        hadShield = has;
        Keep(ref shield, AbilityVfx.ShieldActive, has);
    }

    private void Keep(ref GameObject vfx, AbilityVfx id, bool on)
    {
        if (on && vfx == null) vfx = AbilityVfxSO.HoldBody(id, enemy);
        else if (!on) Release(ref vfx);
    }

    private static void Release(ref GameObject vfx)
    {
        if (vfx != null) VfxPool.Release(vfx);
        vfx = null;
    }

    private void OnDisable()
    {
        Release(ref shield);
        Release(ref sprint);
        Release(ref buff);
    }
}
