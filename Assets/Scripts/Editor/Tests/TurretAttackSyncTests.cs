using NUnit.Framework;

public class TurretAttackSyncTests
{
    [TestCase(0.9f, 1f, 1f)]          // Basic: clip fits in the interval, normal speed
    [TestCase(0.9f, 0.2f, 4.7368f)]   // clip must squeeze into a 0.2 s interval
    [TestCase(0f, 1f, 1f)]            // no Fire clip
    [TestCase(1.15f, 0f, 1f)]         // invalid interval
    public void FireSpeed_FitsClipInFireInterval(float clip, float interval, float expected)
    {
        Assert.That(TurretAttackSync.FireSpeedFor(clip, interval), Is.EqualTo(expected).Within(0.001f));
    }

    [Test]
    public void FireSpeed_NeverSlowsTheClipDown()
    {
        Assert.That(TurretAttackSync.FireSpeedFor(0.5f, 4f), Is.EqualTo(1f));
    }
}

public class TurretAttackSyncFlightTests
{
    [Test]
    public void FlightTime_MatchesVoxelShotSpeed()
    {
        var go = new UnityEngine.GameObject("sync");
        try
        {
            var sync = go.AddComponent<TurretAttackSync>();
            sync.ApplyPreset(TurretType.Basic); // flies at 14 u/s
            Assert.That(sync.FlightTime(UnityEngine.Vector3.zero, new UnityEngine.Vector3(7f, 0f, 0f)), Is.EqualTo(0.5f).Within(0.001f));
            Assert.That(sync.FlightTime(UnityEngine.Vector3.zero, UnityEngine.Vector3.zero), Is.EqualTo(0.03f).Within(0.001f));

            sync.ApplyPreset(TurretType.Tesla); // lightning hits at once
            Assert.That(sync.FlightTime(UnityEngine.Vector3.zero, new UnityEngine.Vector3(7f, 0f, 0f)), Is.EqualTo(0f));
        }
        finally { UnityEngine.Object.DestroyImmediate(go); }
    }
}
