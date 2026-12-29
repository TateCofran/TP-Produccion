using System;
using System.Linq;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;

// The body of a killed enemy falls apart in a way that depends on the attack (DeathLook, EnemyDissolve).
public class EnemyDeathTests
{
    [Test]
    public void EveryStyle_HasALook()
    {
        foreach (DeathStyle style in Enum.GetValues(typeof(DeathStyle))) Assert.Greater(DeathLook.Of(style).time, 0f, style.ToString());
    }

    [Test]
    public void EveryTurretThatAttacks_HasItsOwnDeath()
    {
        var turrets = new[] { TurretType.Basic, TurretType.Sniper, TurretType.Ballista, TurretType.Mortar, TurretType.Fire, TurretType.Tesla, TurretType.RiftCannon, TurretType.Purifier, TurretType.Guillotine, TurretType.Reaper };
        Assert.AreEqual(turrets.Length, turrets.Select(DeathLook.StyleOf).Distinct().Count());
        Assert.AreEqual(DeathStyle.Basic, DeathLook.StyleOf((Component)null));
    }

    [Test]
    public void EveryEnemy_CanFallApart()
    {
        int count = 0;
        foreach (string guid in AssetDatabase.FindAssets("t:Prefab", new[] { "Assets/Prefabs/Enemies" }))
        {
            var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(AssetDatabase.GUIDToAssetPath(guid));
            if (!prefab.TryGetComponent<Enemy>(out _)) continue;
            count++;
            var infos = prefab.GetComponentsInChildren<MeshRenderer>(true)
                .Where(r => r.sharedMaterial != null && r.sharedMaterial.HasProperty("baseColorFactor"))
                .Select(r => VoxelMeshInfo.Of(r.GetComponent<MeshFilter>().sharedMesh)).ToArray();
            Assert.IsNotEmpty(infos, prefab.name);
            foreach (var info in infos)
            {
                Assert.IsNotNull(info, prefab.name + ": a mesh cannot be read");
                Assert.That(info.voxel, Is.InRange(0.004f, 0.5f), prefab.name);
                Assert.Greater(info.area, 0f, prefab.name);
            }
        }
        Assert.Greater(count, 20);
    }

    [Test]
    public void Materials_AreInTheBuild()
    {
        foreach (string name in new[] { "Vfx/M_VoxelDeath", "Vfx/M_VoxelDeathBits" })
        {
            var material = Resources.Load<Material>(name);
            Assert.IsNotNull(material, name);
            Assert.IsTrue(material.shader.isSupported, name);
        }
    }
}
