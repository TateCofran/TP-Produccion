#if UNITY_EDITOR
using System;
using UnityEditor;
using UnityEngine;

namespace ShadowRealms.Editor.Voxel
{
    /// <summary>Materials of the turret range, the enemy bars and the damage numbers.</summary>
    public static class WorldUiInstaller
    {
        private const string Dir = "Assets/Materials/Voxel/WorldUI";

        [MenuItem("Shadow Realms/Voxel/Instalar radio, barras de vida y números de daño")]
        public static void Run()
        {
            VoxelUnityInstaller.EnsureDir(Dir);
            var settings = FeedbackSettings.Current;
            settings.rangeMaterial = Mat("M_Range", "Shadow Realms/Voxel Range");
            settings.healthBarMaterial = Mat("M_HealthBar", "Shadow Realms/Voxel Health Bar");
            settings.healthBarMaterial.enableInstancing = true;
            settings.enemyMarkerMaterial = Mat("M_EnemyMarker", "Shadow Realms/Voxel Enemy Marker");
            settings.enemyMarkerMaterial.enableInstancing = true;
            settings.phasedMaterial = Mat("M_EnemyPhased", "Shadow Realms/Ghost Fresnel");

            var font = UiKit.TitleFont;
            var text = Mat("M_DamageNumbers", "TextMeshPro/Distance Field Overlay");
            text.CopyPropertiesFromMaterial(font.material); // atlas and its sizes
            text.EnableKeyword("OUTLINE_ON");
            text.EnableKeyword("UNDERLAY_ON");
            text.SetColor("_FaceColor", Color.white);
            text.SetFloat("_FaceDilate", 0.12f);
            text.SetColor("_OutlineColor", new Color32(0x12, 0x0e, 0x1c, 255));
            text.SetFloat("_OutlineWidth", 0.3f);
            text.SetColor("_UnderlayColor", new Color32(0x12, 0x0e, 0x1c, 255));
            text.SetFloat("_UnderlayOffsetX", 0f);
            text.SetFloat("_UnderlayOffsetY", -0.8f);
            text.SetFloat("_UnderlayDilate", 0.3f);
            text.SetFloat("_UnderlaySoftness", 0f);
            text.renderQueue = 3100; // over the bars
            settings.damageTextMaterial = text;
            EditorUtility.SetDirty(text);
            EditorUtility.SetDirty(settings);

            // The range was a line on each turret
            foreach (var guid in AssetDatabase.FindAssets("t:Prefab", new[] { "Assets/Prefabs/Turrets" }))
            {
                string path = AssetDatabase.GUIDToAssetPath(guid);
                var root = PrefabUtility.LoadPrefabContents(path);
                var range = root.GetComponentInChildren<TurretRangeVisualizer>(true);
                if (range != null && range.TryGetComponent<LineRenderer>(out var line))
                {
                    UnityEngine.Object.DestroyImmediate(line);
                    PrefabUtility.SaveAsPrefabAsset(root, path);
                }
                PrefabUtility.UnloadPrefabContents(root);
            }
            AssetDatabase.SaveAssets();
            Debug.Log("[WorldUiInstaller] Radio, barras de vida y números de daño instalados");
        }

        private static Material Mat(string name, string shaderName)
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
            EditorUtility.SetDirty(m);
            return m;
        }
    }
}
#endif
