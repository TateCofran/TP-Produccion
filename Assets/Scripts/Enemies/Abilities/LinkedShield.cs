using System.Collections.Generic;
using UnityEngine;

public class Ability_LinkedShield : MonoBehaviour, IEnemyAbility
{
    [Header("Linked Minions")]
    [SerializeField] private EnemyType linkedMinionType = EnemyType.Minion;
    [SerializeField, Min(1)] private int minionCount = 5;
    [Tooltip("Distance on the road from the boss to the first minion: it must clear the boss's body.")]
    [SerializeField, Min(0f)] private float firstMinionDistance = 1.3f;
    [SerializeField, Min(0f)] private float minionSpacing = 0.7f;

    private AbilityContext _ctx;
    private readonly HashSet<Enemy> _linkedMinions = new HashSet<Enemy>();
    private readonly Dictionary<Enemy, GameObject> _links = new Dictionary<Enemy, GameObject>();
    private bool _shieldActive;
    private GameObject _shieldVfxInstance;

    public void Initialize(AbilityContext ctx)
    {
        _ctx = ctx;
        _linkedMinions.Clear();
        _shieldActive = false;

        if (_ctx.Health != null)
        {
            _ctx.Health.SetInvulnerable(true);
            _shieldActive = true;
        }

        SpawnLinkedMinions();

        Enemy.OnAnyEnemyKilled += OnAnyEnemyKilled;

        if (_ctx.Enemy != null) _shieldVfxInstance = AbilityVfxSO.HoldBody(AbilityVfx.LinkedShieldActive, _ctx.Enemy);
    }

    public void Tick(float dt)
    {
    }

    public void OnDamaged(float dmg, float currentHP, object source)
    {
    }

    public void OnDeath()
    {
        Cleanup();
    }

    public void OnArrivedToCore()
    {
        Cleanup();
    }

    public void OnWaypoint(int index)
    {
    }

    public void ResetRuntime()
    {
        Cleanup();
    }

    private void Cleanup()
    {
        Enemy.OnAnyEnemyKilled -= OnAnyEnemyKilled;

        if (_ctx.Health != null)
            _ctx.Health.SetInvulnerable(false);

        ReleaseVfx();
        _linkedMinions.Clear();
        _shieldActive = false;
    }

    private void OnDisable() => ReleaseVfx();

    private void ReleaseVfx()
    {
        if (_shieldVfxInstance != null) VfxPool.Release(_shieldVfxInstance);
        _shieldVfxInstance = null;
        foreach (var link in _links.Values) VfxPool.Release(link);
        _links.Clear();
    }

    /// <summary>One beam from the boss to each minion that keeps its shield up.</summary>
    private void LateUpdate()
    {
        if (!_shieldActive || _ctx.Enemy == null) return;
        Vector3 from = AbilityVfxSO.Chest(_ctx.Enemy);
        foreach (var minion in _linkedMinions)
        {
            if (minion == null) continue;
            Vector3 to = AbilityVfxSO.Chest(minion);
            if (_links.TryGetValue(minion, out var link) && link != null) AbilityVfxSO.Stretch(link, from, to);
            else if ((link = AbilityVfxSO.PlayBetween(AbilityVfx.ShieldLink, from, to, loop: true)) != null) _links[minion] = link;
        }
    }

    private void SpawnLinkedMinions()
    {
        if (EnemyPool.Instance == null || _ctx.Transform == null) return;

        Vector3 bossPos = _ctx.Transform.position;
        var baseRoute = _ctx.GetRoute != null ? _ctx.GetRoute() : null;
        int wpIndex = _ctx.GetWaypointIndex != null ? _ctx.GetWaypointIndex() : 0;

        // In a line on the road, ahead of the boss, so they and their beams can be seen
        for (int i = 0; i < minionCount; i++)
        {
            var route = RouteFrom(bossPos, baseRoute, wpIndex, firstMinionDistance + minionSpacing * i);
            Vector3 spawnPos = route[0];

            GameObject go = EnemyPool.Instance.GetEnemy(linkedMinionType);
            if (go == null) continue;

            Enemy enemy = go.GetComponent<Enemy>();
            if (enemy != null)
            {
                enemy.Init(route);
                enemy.MarkAsSummoned();
                WaveManager.Instance?.RegisterExtraEnemies(1);
                _linkedMinions.Add(enemy);
            }
            else
            {
                go.transform.position = spawnPos;
            }

            AbilityVfxSO.PlayOnRoad(AbilityVfx.LinkedShieldSpawn, spawnPos);
        }
    }

    /// <summary>What is left of the route, starting <paramref name="distance"/> ahead of a point. It never skips the last stretch.</summary>
    public static List<Vector3> RouteFrom(Vector3 point, IReadOnlyList<Vector3> route, int nextIndex, float distance)
    {
        var result = new List<Vector3>(8);
        int count = route != null ? route.Count : 0;
        int next = Mathf.Max(0, nextIndex);

        while (next < count - 1)
        {
            float step = Vector3.Distance(point, route[next]);
            if (step > distance) break;
            distance -= step;
            point = route[next++];
        }
        if (next < count)
            point = Vector3.MoveTowards(point, route[next], Mathf.Min(distance, Vector3.Distance(point, route[next]) * 0.5f));

        result.Add(point);
        for (int i = next; i < count; i++) result.Add(route[i]);
        return result;
    }

    private void OnAnyEnemyKilled(Enemy e)
    {
        if (!_shieldActive || e == null) return;
        if (!_linkedMinions.Contains(e)) return;

        _linkedMinions.Remove(e);
        if (_links.Remove(e, out var link)) VfxPool.Release(link);

        if (_linkedMinions.Count == 0)
        {
            _shieldActive = false;

            if (_ctx.Health != null)
                _ctx.Health.SetInvulnerable(false);

            ReleaseVfx();
            AbilityVfxSO.PlayBody(AbilityVfx.ShieldBreak, _ctx.Enemy);
        }
    }
}
