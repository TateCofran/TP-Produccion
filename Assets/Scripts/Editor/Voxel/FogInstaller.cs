#if UNITY_EDITOR
using System;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

namespace ShadowRealms.Editor.Voxel
{
    /// <summary>Creates the voxel fog materials and adds FogVoxelRenderer next to FogOfWarSystem in GameScene.</summary>
    public static class FogInstaller
    {
        private const string ScenePath = "Assets/Scenes/GameScene.unity";
        private const string Dir = "Assets/Materials/Voxel/Fog";

        [MenuItem("Shadow Realms/Voxel/Instalar niebla voxel")]
        public static void Run()
        {
            VoxelUnityInstaller.EnsureDir(Dir);
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
            const string fogShader = "Shadow Realms/Voxel Fog Of War";
            const string bitShader = "Shadow Realms/Voxel Fog Bits";

            var solid = Mat("M_VoxelFog", fogShader, BlendMode.One, BlendMode.Zero, true, 0);
            var low = Mat("M_VoxelFog_VeilLow", fogShader, BlendMode.SrcAlpha, BlendMode.OneMinusSrcAlpha, false, 1);
            var high = Mat("M_VoxelFog_VeilHigh", fogShader, BlendMode.SrcAlpha, BlendMode.OneMinusSrcAlpha, false, 2);
            var wisps = Mat("M_VoxelFog_Wisps", "Shadow Realms/Voxel Fog Wisps", BlendMode.One, BlendMode.Zero, false, 0);
            var bits = Mat("M_VoxelFog_Bits", bitShader, BlendMode.One, BlendMode.Zero, true, 0);
            var beam = Mat("M_VoxelFog_Beam", bitShader, BlendMode.SrcAlpha, BlendMode.One, false, 1);

            var scene = EditorSceneManager.OpenScene(ScenePath, OpenSceneMode.Single);
            var fog = UnityEngine.Object.FindFirstObjectByType<FogOfWarSystem>(FindObjectsInactive.Include);
            if (fog == null) throw new InvalidOperationException("No hay FogOfWarSystem en GameScene");
            if (!fog.TryGetComponent<FogVoxelRenderer>(out var renderer)) renderer = fog.gameObject.AddComponent<FogVoxelRenderer>();
            int layer = LayerMask.NameToLayer("Fog");
            if (layer >= 0) fog.gameObject.layer = layer;

            var so = new SerializedObject(renderer);
            so.FindProperty("solid").objectReferenceValue = solid;
            so.FindProperty("veilLow").objectReferenceValue = low;
            so.FindProperty("veilHigh").objectReferenceValue = high;
            so.FindProperty("wispMaterial").objectReferenceValue = wisps;
            so.FindProperty("bitMaterial").objectReferenceValue = bits;
            so.FindProperty("beamMaterial").objectReferenceValue = beam;
            so.ApplyModifiedPropertiesWithoutUndo();
            var fo = new SerializedObject(fog);
            fo.FindProperty("voxels").objectReferenceValue = renderer;
            fo.ApplyModifiedPropertiesWithoutUndo();

            EditorSceneManager.MarkSceneDirty(scene);
            EditorSceneManager.SaveScene(scene);
            AssetDatabase.SaveAssets();
            Debug.Log("[FogInstaller] Niebla voxel instalada");
        }

        /// <summary>Hub and fog in one go.</summary>
        public static void RunAllBatch()
        {
            try
            {
                HubInstaller.Run();
                Run();
            }
            catch (Exception e)
            {
                Debug.LogException(e);
                EditorApplication.Exit(1);
            }
        }

        private static Material Mat(string name, string shaderName, BlendMode src, BlendMode dst, bool zWrite, int step)
        {
            var shader = Shader.Find(shaderName);
            if (shader == null) throw new InvalidOperationException($"No se encontró el shader {shaderName}");
            string path = $"{Dir}/{name}.mat";
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m == null)
            {
                m = new Material(shader);
                AssetDatabase.CreateAsset(m, path);
            }
            m.shader = shader;
            m.enableInstancing = true;
            m.SetFloat("_SrcBlend", (float)src);
            m.SetFloat("_DstBlend", (float)dst);
            m.SetFloat("_ZWrite", zWrite ? 1f : 0f);
            m.SetFloat("_Veil", step);
            m.renderQueue = shader.renderQueue + step; // veils over the solid fog, beams over the icons
            EditorUtility.SetDirty(m);
            return m;
        }
    }
}
#endif
