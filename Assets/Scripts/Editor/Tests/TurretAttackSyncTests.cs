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

public class TurretFireRateTests
{
    [TestCase(1f)]
    [TestCase(5f)]    // Purifier
    [TestCase(5.5f)]
    [TestCase(7f)]
    public void FireRate_IsTheSame_AtAnyFpsAndGameSpeed(float rate)
    {
        const float seconds = 30f;
        foreach (float speed in new[] { 1f, 2f, 3f })
            foreach (int fps in new[] { 30, 60, 120, 240 })
            {
                float dt = speed / fps, countdown = 0f;
                int shots = 0, frames = UnityEngine.Mathf.RoundToInt(seconds / dt);
                for (int i = 0; i < frames; i++)
                    if (TurretShooter.TickFire(ref countdown, dt, rate)) shots++;
                Assert.That(shots, Is.EqualTo(rate * seconds).Within(1.01f), $"x{speed} at {fps} FPS");
            }
    }

    [Test]
    public void ALongFrame_DoesNotLeaveABurst()
    {
        float countdown = 0f;
        Assert.IsTrue(TurretShooter.TickFire(ref countdown, 2f, 5f));
        int shots = 0;
        for (int i = 0; i < 60; i++)
            if (TurretShooter.TickFire(ref countdown, 1f / 60f, 5f)) shots++;
        Assert.That(shots, Is.InRange(5, 6), "one second later");
    }
}
