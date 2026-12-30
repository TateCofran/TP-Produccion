using NUnit.Framework;
using UnityEditor;
using UnityEngine;

// What came out of the first test with a player: turret descriptions and dragging the camera.
public class PlaytestFeedbackTests
{
    [Test]
    public void EveryTurret_SaysWhatItDoes_InBothLanguages()
    {
        string spanish = Resources.Load<TextAsset>("Localization/es").text;
        foreach (string guid in AssetDatabase.FindAssets("t:TurretDataSO"))
        {
            var turret = AssetDatabase.LoadAssetAtPath<TurretDataSO>(AssetDatabase.GUIDToAssetPath(guid));
            Assert.IsNotEmpty(turret.description, turret.name);
            StringAssert.Contains(turret.description + " => ", spanish, turret.name);
        }
    }

    [Test]
    public void ManyTurrets_SlowTheirBar_ButTheFirstOnesDoNot()
    {
        Assert.AreEqual(1f, ShiftingWorldMechanic.PaceFor(0, 20, 0.08f));
        Assert.AreEqual(1f, ShiftingWorldMechanic.PaceFor(20, 20, 0.08f));
        Assert.Less(ShiftingWorldMechanic.PaceFor(21, 20, 0.08f), 1f);
        Assert.AreEqual(0.5f, ShiftingWorldMechanic.PaceFor(30, 20, 0.1f), 0.001f);
    }

    [Test]
    public void AShakyClick_IsNotADrag()
    {
        Assert.IsFalse(MouseDrag.IsDrag(Vector2.zero, new Vector2(4f, 4f), 1080f));
        Assert.IsTrue(MouseDrag.IsDrag(Vector2.zero, new Vector2(12f, 0f), 1080f));
        Assert.IsFalse(MouseDrag.IsDrag(Vector2.zero, new Vector2(12f, 0f), 2160f));
    }
}
