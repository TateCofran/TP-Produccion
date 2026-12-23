using NUnit.Framework;
using UnityEngine;

// State of the enemy bars and text of the damage numbers.
public class EnemyHealthBarTests
{
    private GameObject go;
    private EnemyHealthBar bar;

    [SetUp]
    public void SetUp()
    {
        go = new GameObject("Enemy");
        bar = go.AddComponent<EnemyHealthBar>();
        bar.Initialize(go.transform, 100f);
    }

    [TearDown]
    public void TearDown() => Object.DestroyImmediate(go);

    [Test]
    public void Hit_DropsAtOnce_AndTheTrailDrainsLater()
    {
        bar.UpdateHealthBar(40f, 100f);
        Assert.AreEqual(0.4f, bar.Fill, 0.001f);
        bar.Tick(0.1f, 0f, out var look);
        Assert.AreEqual(1f, look.value.y, 0.001f, "what was lost stays for a moment");
        for (int i = 0; i < 200; i++) bar.Tick(0.02f, i * 0.02f, out look);
        Assert.AreEqual(0.4f, look.value.x, 0.001f);
        Assert.AreEqual(0.4f, look.value.y, 0.001f);
    }

    [Test]
    public void Heal_RaisesTheBarAgain()
    {
        bar.UpdateHealthBar(40f, 100f);
        bar.UpdateHealthBar(80f, 100f);
        EnemyHealthBar.Look look = default;
        for (int i = 0; i < 200; i++) bar.Tick(0.02f, i * 0.02f, out look);
        Assert.AreEqual(0.8f, look.value.x, 0.005f);
        Assert.GreaterOrEqual(look.value.y, look.value.x, "the trail is never behind the health");
    }

    [TestCase(0.2f, "1")]
    [TestCase(9.1f, "9")]
    [TestCase(999.4f, "999")]
    [TestCase(1000f, "1k")]
    [TestCase(1290f, "1.2k")]
    public void Numbers_AreShort(float damage, string text) => Assert.AreEqual(text, DamageNumbers.Format(damage));
}
