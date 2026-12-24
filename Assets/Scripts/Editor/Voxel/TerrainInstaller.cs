#if UNITY_EDITOR
using System;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace ShadowRealms.Editor.Voxel
{
    /// <summary>Ground materials (realms and wind) on the cell prefabs, and their controllers in GameScene.</summary>
    public static class TerrainInstaller
    {
        public const string Dir = "Assets/Materials/Voxel/Terrain";
        public const string ShaderName = "Shadow Realms/Voxel Terrain";
        private const string ScenePath = "Assets/Scenes/GameScene.unity";
        private const string PaletteModel = "Assets/Models/Tiles/CellGrass_Full.glb";
        private const string PaletteMaterial = "Mat_ShadowRealmsTileVoxel";
        private const string CoreModel = "Assets/Models/Tiles/TileCore.glb";
        private const string CoreMaterial = "Mat_CoreStone";

        /// <summary>Prefab and what its ground does.</summary>
        public static readonly (string path, string keyword)[] Prefabs =
        {
            ("Assets/Prefabs/CellPrefab.prefab", "_GRASS"),
            ("Assets/Prefabs/PortalEnemigos.prefab", "_GRASS"),
            ("Assets/Prefabs/CorePrefab.prefab", null),
            ("Assets/Prefabs/PathPrefab.prefab", null),
            ("Assets/Prefabs/PathDps.prefab", null),
            ("Assets/Prefabs/PathSlow.prefab", null),
            ("Assets/Prefabs/PathStun.prefab", null),
            ("Assets/Prefabs/PathExposure.prefab", null),
            ("Assets/Prefabs/PathAntiHeal.prefab", null),
        };

        [MenuItem("Shadow Realms/Voxel/Instalar terreno de los reinos")]
        public static void Run()
        {
            ApplyToPrefabs();
            InstallScene();
            AssetDatabase.SaveAssets();
            Debug.Log("[TerrainInstaller] Terreno de los reinos instalado");
        }

        public static void ApplyToPrefabs()
        {
            VoxelUnityInstaller.EnsureDir(Dir);
            var palette = Palette(PaletteModel, PaletteMaterial);

            var path = Mat("M_Terrain_Path", null, palette, 0.14f, 0.08f);
            var grass = Mat("M_Terrain_Grass", "_GRASS", palette, 0.14f, 0.08f);
            var core = Mat("M_Terrain_Core", null, Palette(CoreModel, CoreMaterial), 0.18f, 0.08f);

            foreach (var (prefabPath, keyword) in Prefabs)
            {
                var ground = keyword == "_GRASS" ? grass : path;
                var root = PrefabUtility.LoadPrefabContents(prefabPath);
                try
                {
                    int changed = 0;
                    foreach (var r in root.GetComponentsInChildren<Renderer>(true))
                    {
                        var mats = r.sharedMaterials;
                        bool dirty = false;
                        for (int i = 0; i < mats.Length; i++)
                        {
                            if (mats[i] == null) continue;
                            var next = mats[i].name == PaletteMaterial ? ground : mats[i].name == CoreMaterial ? core : null;
                            if (next == null) continue;
                            mats[i] = next;
                            dirty = true;
                        }
                        if (!dirty) continue;
                        r.sharedMaterials = mats;
                        changed++;
                    }
                    if (changed > 0) PrefabUtility.SaveAsPrefabAsset(root, prefabPath);
                }
                finally
                {
                    PrefabUtility.UnloadPrefabContents(root);
                }
            }
        }

        /// <summary>Texture that a material of the model uses: the core has more than one.</summary>
        private static Texture Palette(string model, string material)
        {
            foreach (var asset in AssetDatabase.LoadAllAssetsAtPath(model))
                if (asset is Material m && m.name == material)
                    foreach (var property in m.GetTexturePropertyNames())
                        if (m.GetTexture(property) != null) return m.GetTexture(property);
            throw new InvalidOperationException($"No se encontró la paleta de {material} en {model}");
        }

        private static void InstallScene()
        {
            var scene = EditorSceneManager.OpenScene(ScenePath, OpenSceneMode.Single);
            var terrain = UnityEngine.Object.FindFirstObjectByType<RealmTerrain>(FindObjectsInactive.Include);
            var go = terrain != null ? terrain.gameObject : new GameObject("RealmTerrain");
            if (terrain == null) terrain = go.AddComponent<RealmTerrain>();
            if (!go.TryGetComponent<BattleRemains>(out var remains)) remains = go.AddComponent<BattleRemains>();

            var so = new SerializedObject(terrain);
            so.FindProperty("fog").objectReferenceValue = UnityEngine.Object.FindFirstObjectByType<FogVoxelRenderer>(FindObjectsInactive.Include);
            so.ApplyModifiedPropertiesWithoutUndo();
            so = new SerializedObject(remains);
            so.FindProperty("material").objectReferenceValue = Mat("M_BattleRemains", null, null, 0.1f, 0f);
            so.ApplyModifiedPropertiesWithoutUndo();

            EditorSceneManager.MarkSceneDirty(scene);
            EditorSceneManager.SaveScene(scene);
        }

        private static Material Mat(string name, string keyword, Texture map, float smoothness, float metallic)
        {
            var shader = Shader.Find(ShaderName);
            if (shader == null) throw new InvalidOperationException($"No se encontró el shader {ShaderName}");
            string path = $"{Dir}/{name}.mat";
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m == null)
            {
                m = new Material(shader);
                AssetDatabase.CreateAsset(m, path);
            }
            m.shader = shader;
            m.shaderKeywords = keyword != null ? new[] { keyword, "_EMISSION" } : new[] { "_EMISSION" }; // LevelUpFeedback looks for _EMISSION
            m.enableInstancing = true;
            m.SetTexture("_BaseMap", map);
            m.SetFloat("_Smoothness", smoothness);
            m.SetFloat("_Metallic", metallic);
            EditorUtility.SetDirty(m);
            return m;
        }
    }
}
#endif
