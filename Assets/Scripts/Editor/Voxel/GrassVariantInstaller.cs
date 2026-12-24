#if UNITY_EDITOR
using System.Collections.Generic;
using UnityEditor;
using UnityEngine;

namespace ShadowRealms.Editor.Voxel
{
    /// <summary>Gives the grass cell its variants: every CellGrass_*.glb of the tiles folder.</summary>
    public static class GrassVariantInstaller
    {
        public const string PrefabPath = "Assets/Prefabs/CellPrefab.prefab";
        private const string ModelsDir = "Assets/Models/Tiles";
        private const string PlainName = "CellGrass_Full";

        [MenuItem("Shadow Realms/Voxel/Instalar variaciones de pasto")]
        public static void Run()
        {
            var paths = new List<string>();
            foreach (var guid in AssetDatabase.FindAssets("CellGrass_", new[] { ModelsDir }))
            {
                string path = AssetDatabase.GUIDToAssetPath(guid);
                if (!path.EndsWith(".glb") || path.EndsWith($"/{PlainName}.glb")) continue;
                paths.Add(path);
            }
            paths.Sort(string.CompareOrdinal);
            var meshes = paths.ConvertAll(LoadMesh);
            meshes.RemoveAll(m => m == null);

            var root = PrefabUtility.LoadPrefabContents(PrefabPath);
            try
            {
                var visual = root.transform.Find("Visual_Voxel");
                var filter = visual != null ? visual.GetComponentInChildren<MeshFilter>(true) : null;
                var plain = LoadMesh($"{ModelsDir}/{PlainName}.glb");
                if (filter == null || plain == null)
                {
                    Debug.LogError("[GrassVariants] Falta Visual_Voxel en CellPrefab o el modelo CellGrass_Full");
                    return;
                }
                VoxelUnityInstaller.EnsureComponent<GrassCellVariant>(root).EditorSetup(filter, visual, plain, meshes.ToArray());
                PrefabUtility.SaveAsPrefabAsset(root, PrefabPath);
                Debug.Log($"[GrassVariants] {meshes.Count} variaciones instaladas en CellPrefab");
            }
            finally
            {
                PrefabUtility.UnloadPrefabContents(root);
            }
        }

        private static Mesh LoadMesh(string path)
        {
            foreach (var asset in AssetDatabase.LoadAllAssetsAtPath(path))
                if (asset is Mesh mesh) return mesh;
            return null;
        }
    }
}
#endif
