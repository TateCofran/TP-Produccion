using System.Reflection;
using NUnit.Framework;
using UnityEngine;

public class TurretTargetingTests
{
    private static void Call(object on, string method) =>
        typeof(TurretTargeting).GetMethod(method, BindingFlags.NonPublic | BindingFlags.Instance).Invoke(on, null);

    [Test]
    public void WithNobodyInRange_ItWaitsBetweenSearches()
    {
        var go = new GameObject("turret", typeof(TurretStats), typeof(TurretShooter));
        try
        {
            var targeting = go.AddComponent<TurretTargeting>();
            Call(targeting, "Awake");
            // The time does not move inside a test: every call is in the same instant
            for (int i = 0; i < 5; i++) Call(targeting, "Update");
            Assert.AreEqual(1, targeting.SearchCount);
        }
        finally { Object.DestroyImmediate(go); }
    }

    [Test]
    public void ALostTarget_IsReplacedAtOnce()
    {
        var go = new GameObject("turret", typeof(TurretStats), typeof(TurretShooter));
        var enemy = new GameObject("enemy", typeof(Enemy));
        try
        {
            var targeting = go.AddComponent<TurretTargeting>();
            Call(targeting, "Awake");
            Call(targeting, "Update");
            enemy.SetActive(false); // dead: back in the pool
            typeof(TurretTargeting).GetField("current", BindingFlags.NonPublic | BindingFlags.Instance).SetValue(targeting, enemy.GetComponent<Enemy>());
            Call(targeting, "Update");
            Assert.AreEqual(2, targeting.SearchCount);
            Assert.IsNull(targeting.CurrentEnemy);
        }
        finally
        {
            Object.DestroyImmediate(go);
            Object.DestroyImmediate(enemy);
        }
    }
}
