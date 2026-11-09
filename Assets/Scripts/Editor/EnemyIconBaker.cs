using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

public static class EnemyIconBaker
{
    private const string OutputFolder = "Assets/Sprites/EnemyIcons";

    [MenuItem("Tools/Shadow Realms/Bake Enemy Icons")]
    public static void BakeMenu() => Bake(false);

    [MenuItem("Tools/Shadow Realms/Bake Enemy Icons (Force)")]
    public static void BakeForceMenu() => Bake(true);

    private static void HideEffects(GameObject instance)
    {
        foreach (var r in instance.GetComponentsInChildren<Renderer>(true))
        {
            if (r is SkinnedMeshRenderer) continue;
            var size = r.bounds.size;
            float flat = Mathf.Max(size.x, size.z);
            bool isDisc = size.y < flat * 0.25f && flat > 1.2f;
            string n = r.gameObject.name.ToLowerInvariant();
            bool isEffect = n.Contains("aura") || n.Contains("shield") || n.Contains("range") || n.Contains("ring") || n.Contains("bar");
            if (isDisc || isEffect) r.enabled = false;
        }
        foreach (var c in instance.GetComponentsInChildren<Canvas>(true)) c.gameObject.SetActive(false);
    }

    public static int Bake(bool force)
    {
        var prefabsByData = new Dictionary<EnemyData, GameObject>();
        foreach (var guid in AssetDatabase.FindAssets("t:Prefab"))
        {
            var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(AssetDatabase.GUIDToAssetPath(guid));
            if (prefab == null) continue;
            var enemy = prefab.GetComponent<Enemy>();
            if (enemy == null || enemy.Data == null || prefabsByData.ContainsKey(enemy.Data)) continue;
            prefabsByData[enemy.Data] = prefab;
        }

        if (!Directory.Exists(OutputFolder)) Directory.CreateDirectory(OutputFolder);

        int baked = 0;
        var missing = new List<string>();
        Scene preview = EditorSceneManager.NewPreviewScene();
        try
        {
            foreach (var guid in AssetDatabase.FindAssets("t:EnemyData"))
            {
                var data = AssetDatabase.LoadAssetAtPath<EnemyData>(AssetDatabase.GUIDToAssetPath(guid));
                if (data == null || (data.icon != null && !force)) continue;
                if (!prefabsByData.TryGetValue(data, out var prefab))
                {
                    missing.Add(data.name);
                    continue;
                }

                string path = $"{OutputFolder}/{data.type}.png";
                if (!TurretIconBaker.RenderIcon(preview, prefab, path, HideEffects)) continue;
                AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceUpdate);
                TurretIconBaker.ConfigureImporter(path);
                data.icon = AssetDatabase.LoadAssetAtPath<Sprite>(path);
                EditorUtility.SetDirty(data);
                baked++;
            }
        }
        finally
        {
            EditorSceneManager.ClosePreviewScene(preview);
        }

        AssetDatabase.SaveAssets();
        if (missing.Count > 0) Debug.LogWarning("[EnemyIconBaker] No prefab found for: " + string.Join(", ", missing));
        Debug.Log($"[EnemyIconBaker] Baked {baked} enemy icons into {OutputFolder}");
        return baked;
    }
}
