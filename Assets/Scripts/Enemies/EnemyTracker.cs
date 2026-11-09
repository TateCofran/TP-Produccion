using System.Collections.Generic;
using UnityEngine;

public static class EnemyTracker
{
    private static readonly List<Enemy> enemies = new();

    public static IReadOnlyList<Enemy> Enemies => enemies;

    public static event System.Action<EnemyType> OnEnemyKilled;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetStatics()
    {
        enemies.Clear();
    }

    public static void RegisterEnemy(Enemy enemy)
    {
        if (enemy == null || enemy.TrackerIndex >= 0) return;
        enemy.TrackerIndex = enemies.Count;
        enemies.Add(enemy);
    }

    public static void UnregisterEnemy(Enemy enemy)
    {
        int index = enemy != null ? enemy.TrackerIndex : -1;
        if (index < 0 || index >= enemies.Count || enemies[index] != enemy)
        {
            Debug.LogWarning($"[EnemyTracker] Tried to remove an unregistered enemy: {enemy?.name}");
            return;
        }

        int last = enemies.Count - 1;
        var moved = enemies[last];
        enemies[index] = moved;
        if (moved != null) moved.TrackerIndex = index;
        enemies.RemoveAt(last);
        enemy.TrackerIndex = -1;
    }

    public static int GetEnemiesInRangeNonAlloc(Vector3 center, float radius, List<Enemy> buffer)
    {
        if (buffer == null) return 0;
        buffer.Clear();

        float r2 = radius * radius;

        for (int i = 0; i < enemies.Count; i++)
        {
            var e = enemies[i];
            if (!IsActive(e)) continue;
            if ((e.transform.position - center).sqrMagnitude <= r2)
                buffer.Add(e);
        }

        return buffer.Count;
    }

    private static bool IsActive(Enemy e)
    {
        return e != null && e.gameObject.activeInHierarchy && e.Health != null && !e.Health.IsDead();
    }

    public static int CountEnemiesOfType(EnemyType type)
    {
        int count = 0;
        for (int i = 0; i < enemies.Count; i++)
        {
            var e = enemies[i];
            if (IsActive(e) && e.Type == type) count++;
        }
        return count;
    }

    public static int CountEnemies()
    {
        int count = 0;
        for (int i = 0; i < enemies.Count; i++)
            if (IsActive(enemies[i])) count++;
        return count;
    }

    public static int CountAllEnemies() => enemies.Count;

    public static List<Enemy> GetActiveEnemies()
    {
        var result = new List<Enemy>(enemies.Count);
        GetActiveEnemies(result);
        return result;
    }

    public static int GetActiveEnemies(List<Enemy> buffer)
    {
        if (buffer == null) return 0;
        buffer.Clear();
        for (int i = 0; i < enemies.Count; i++)
        {
            var e = enemies[i];
            if (IsActive(e)) buffer.Add(e);
        }
        return buffer.Count;
    }

    public static void NotifyEnemyKilledGlobal(Enemy enemy)
    {
        if (enemy != null)
        {
            OnEnemyKilled?.Invoke(enemy.Type);
        }
    }
}
