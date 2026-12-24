using NUnit.Framework;
using ShadowRealms.Editor.Voxel;
using UnityEditor;
using UnityEngine;

// The ground must use the realm shader everywhere: a cell left out would stay green in the Shadow realm.
public class RealmTerrainTests
{
    [Test]
    public void Shader_Compiles()
    {
        var shader = Shader.Find(TerrainInstaller.ShaderName);
        Assert.IsNotNull(shader);
        Assert.IsFalse(ShaderUtil.ShaderHasError(shader));
    }

    [Test]
    public void EveryCell_UsesTheRealmGround()
    {
        foreach (var (path, keyword) in TerrainInstaller.Prefabs)
        {
            int found = 0;
            foreach (var r in AssetDatabase.LoadAssetAtPath<GameObject>(path).GetComponentsInChildren<Renderer>(true))
                foreach (var m in r.sharedMaterials)
                {
                    if (m == null) continue;
                    Assert.AreNotEqual("Mat_ShadowRealmsTileVoxel", m.name, path);
                    if (m.shader.name != TerrainInstaller.ShaderName) continue;
                    found++;
                    Assert.IsNotNull(m.GetTexture("_BaseMap"), path);
                    if (keyword != null) Assert.IsTrue(m.IsKeywordEnabled(keyword), path);
                }
            Assert.GreaterOrEqual(found, 1, path);
        }
    }

    [TestCase(10, 10, 0f)]
    [TestCase(1, 10, 1f)]
    [TestCase(0, 10, 1f)]
    [TestCase(1, 1, 0f)]
    public void CoreDamage_GoesFromFullToAboutToBreak(int health, int max, float expected) =>
        Assert.AreEqual(expected, CoreVisual.DamageOf(health, max), 0.001f);

    [Test]
    public void Core_LosesOneShardPerPoint()
    {
        for (int health = 10; health >= 1; health--)
            Assert.AreEqual(Mathf.Min(8, 10 - health), CoreVisual.LostShards(CoreVisual.DamageOf(health, 10), 8), $"{health}");
        Assert.AreEqual(4, CoreVisual.LostPillars(1f, 4));
    }

    [Test]
    public void CorePrefab_HasEveryPieceOfTheModel()
    {
        var core = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Prefabs/CorePrefab.prefab");
        Assert.IsNotNull(core.GetComponent<CoreVisual>());
        var names = new System.Collections.Generic.HashSet<string>();
        foreach (var t in core.GetComponentsInChildren<Transform>(true)) names.Add(t.name);
        foreach (var (prefix, count) in new[] { ("Shard_", 8), ("Pillar_", 4), ("Rubble_", 4), ("Fill_Mortal_", 10), ("Fill_Shadow_", 10), ("Flow_Mortal_", 2), ("Flow_Shadow_", 2) })
            for (int i = 0; i < count; i++) Assert.IsTrue(names.Contains(prefix + i), prefix + i);
        Assert.IsFalse(names.Contains("coreTubeBlue"));
        Assert.IsFalse(names.Contains("coreTubeRed"));
    }
}
