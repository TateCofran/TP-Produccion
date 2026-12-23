using System.Collections.Generic;
using UnityEngine;

public class Ability_LinkedShield : MonoBehaviour, IEnemyAbility
{
    [Header("Linked Minions")]
    [SerializeField] private EnemyType linkedMinionType = EnemyType.Minion;
    [SerializeField, Min(1)] private int minionCount = 5;
    [SerializeField, Min(0f)] private float spawnSpreadRadius = 1.5f;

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

        List<Vector3> MakeChildRoute(Vector3 start)
        {
            var route = new List<Vector3>(8);
            route.Add(start);

            if (baseRoute != null && baseRoute.Count > 0)
            {
                int from = Mathf.Clamp(wpIndex, 0, baseRoute.Count - 1);
                for (int i = from; i < baseRoute.Count; i++)
                    route.Add(baseRoute[i]);
            }

            return route;
        }

        float angleStep = Mathf.PI * 2f / Mathf.Max(1, minionCount);

        for (int i = 0; i < minionCount; i++)
        {
            float angle = angleStep * i;
            Vector3 offset = new Vector3(Mathf.Cos(angle), 0f, Mathf.Sin(angle)) * spawnSpreadRadius;
            Vector3 spawnPos = bossPos + offset;

            GameObject go = EnemyPool.Instance.GetEnemy(linkedMinionType);
            if (go == null) continue;

            Enemy enemy = go.GetComponent<Enemy>();
            if (enemy != null)
            {
                var route = MakeChildRoute(spawnPos);
                enemy.Init(route);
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
