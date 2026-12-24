#if UNITY_EDITOR
using System;
using UnityEditor;
using UnityEngine;

namespace ShadowRealms.Editor.Voxel
{
    /// <summary>Materials of the joined tiles, and their place in the synergy table.</summary>
    public static class SynergyInstaller
    {
        private const string Dir = "Assets/Materials/Voxel/Synergy";
        private const string TablePath = "Assets/Scriptable Object/Synergy/SynergyTable.asset";

        [MenuItem("Shadow Realms/Voxel/Instalar sinergias")]
        public static void Run()
        {
            VoxelUnityInstaller.EnsureDir(Dir);
            var table = AssetDatabase.LoadAssetAtPath<SynergyTableSO>(TablePath);
            if (table == null) throw new InvalidOperationException($"No se encontró {TablePath}");
            table.grassMaterial = Load($"{TerrainInstaller.Dir}/M_Terrain_Grass.mat");
            table.groundMaterial = Load($"{TerrainInstaller.Dir}/M_Terrain_Path.mat");
            table.glowMaterial = Mat("M_SynergyGlow", "Shadow Realms/Voxel Synergy");
            table.sparkMaterial = Mat("M_SynergySpark", "Universal Render Pipeline/Particles/Unlit");
            EditorUtility.SetDirty(table);
            AssetDatabase.SaveAssets();
            Debug.Log("[SynergyInstaller] Materiales de sinergias instalados");
        }

        private static Material Load(string path)
        {
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            return m != null ? m : throw new InvalidOperationException($"No se encontró {path}");
        }

        private static Material Mat(string name, string shaderName)
        {
            string path = $"{Dir}/{name}.mat";
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m != null) return m;
            var shader = Shader.Find(shaderName);
            if (shader == null) throw new InvalidOperationException($"No se encontró el shader {shaderName}");
            m = new Material(shader) { enableInstancing = true };
            AssetDatabase.CreateAsset(m, path);
            return m;
        }
    }
}
#endif
