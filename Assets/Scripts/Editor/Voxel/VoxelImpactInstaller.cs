#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;
using UnityEngine.Rendering;

namespace ShadowRealms.Editor.Voxel
{
    /// <summary>
    /// Run after exporting from EnemyStudio when node names did not change: refreshes the clips copied from the
    /// GLBs, builds one prefab per impact and fills TurretImpactVfx on the turrets.
    /// It does not rebuild enemy, turret or tile prefabs, the fog material or the scene (VoxelUnityInstaller does).
    /// </summary>
    public static class VoxelImpactInstaller
    {
        private const string ModelsDir = "Assets/Models";
        private const string ImpactModelsDir = "Assets/Models/Impacts";
        private const string ImpactPrefabsDir = "Assets/Prefabs/VFX/VoxelImpacts";
        private const string AbilityModelsDir = "Assets/Models/Abilities";
        private const string AbilityPrefabsDir = "Assets/Prefabs/VFX/VoxelAbilities";
        private const string AbilityAsset = "Assets/Resources/AbilityVfx.asset";
        private const string TurretPrefabsDir = "Assets/Prefabs/Turrets";

        // turret prefab -> hit, strong, max, loop
        private static readonly Dictionary<string, string[]> Sets = new()
        {
            ["TurretBasicPrefab"] = new[] { "BasicImpact", null, null, null },
            ["TurretSniper"] = new[] { "SniperImpact", "SniperCritImpact", null, null },
            ["TurretFirePrefab"] = new[] { "FireImpact", null, null, "FireBurn" },
            ["TurretTeslaPrefab"] = new[] { "TeslaImpact", null, null, "TeslaShock" },
            ["TurretBallistaPrefab"] = new[] { "BallistaImpact", null, null, null },
            ["TurretMortarPrefab"] = new[] { "MortarImpact", null, null, "MortarMarker" },
            ["TurretRiftCannonPrefab"] = new[] { "RiftCannonImpact_1", "RiftCannonImpact_2", "RiftCannonImpact_3", null },
            ["TurretPurifierPrefab"] = new[] { "PurifierImpact", "PurifierShieldBreak", null, "PurifierHit" },
            ["TurretGuillotinePrefab"] = new[] { "GuillotineImpact", "GuillotineHeavyImpact", null, null },
            ["TurretReaperPrefab"] = new[] { "ReaperImpact", "ReaperKill", null, null },
            ["TurretEnergyPrefab"] = new[] { "EnergyPulse", null, null, null },
            ["TurretWarBannerPrefab"] = new[] { "WarBannerPulse", null, null, null },
            ["TurretWardenPrefab"] = new[] { "WardenPulse", null, null, null },
        };

        [MenuItem("Shadow Realms/Voxel/Actualizar clips e impactos (sin rearmar prefabs)")]
        public static void Run()
        {
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
            int clips = RefreshClips();
            int impacts = BuildPrefabs(ImpactModelsDir, ImpactPrefabsDir);
            BuildPrefabs(AbilityModelsDir, AbilityPrefabsDir);
            int abilities = FillAbilityAsset();
            int turrets = Sets.Count(set => WireTurret(set.Key, set.Value));
            AssetDatabase.SaveAssets();
            Debug.Log($"[VoxelImpacts] Clips={clips} | Impactos={impacts}/23 | Habilidades={abilities}/{Enum.GetNames(typeof(AbilityVfx)).Length} | Torretas={turrets}/{Sets.Count}");
        }

        private static int RefreshClips()
        {
            var looping = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "Idle", "Walk", "Run" };
            int count = 0;
            foreach (var path in Glbs($"{ModelsDir}/Enemies").Concat(Glbs($"{ModelsDir}/Turrets")).Concat(Glbs($"{ModelsDir}/Tiles")))
            {
                string id = Path.GetFileNameWithoutExtension(path);
                // Models without a controller are not used by any prefab.
                if (!File.Exists($"Assets/Animations/Voxel/{id}_Controller.controller")) continue;
                count += VoxelUnityInstaller.ExtractGenericClips(id, path, looping).Count;
            }
            return count;
        }

        private static IEnumerable<string> Glbs(string dir) =>
            Directory.GetFiles(dir, "*.glb", SearchOption.AllDirectories).Select(p => p.Replace('\\', '/'));

        private static int BuildPrefabs(string modelsDir, string prefabsDir)
        {
            VoxelUnityInstaller.EnsureDir(prefabsDir);
            AssetDatabase.Refresh();
            var looping = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "Loop" };
            int count = 0;
            foreach (var path in Glbs(modelsDir))
            {
                string id = Path.GetFileNameWithoutExtension(path);
                var model = AssetDatabase.LoadAssetAtPath<GameObject>(path);
                if (model == null) { Debug.LogError($"[VoxelImpacts] No se pudo importar {path}"); continue; }
                var clips = VoxelUnityInstaller.ExtractGenericClips(id, path, looping);
                var controller = clips.ContainsKey("Play") && clips.ContainsKey("Loop") ? BuildCastController(id, clips) : null;
                if (clips.ContainsKey("Loop")) clips.Remove("End"); // the shield has its own break effect
                if (controller == null) controller = VoxelUnityInstaller.BuildSimpleLoopController(id, clips);

                var root = new GameObject(id);
                try
                {
                    var visual = (GameObject)PrefabUtility.InstantiatePrefab(model, root.transform);
                    visual.name = "Visual_Voxel";
                    VoxelUnityInstaller.DisableLegacyAnimationComponents(visual);
                    foreach (var r in visual.GetComponentsInChildren<Renderer>(true))
                    {
                        r.shadowCastingMode = ShadowCastingMode.Off;
                        r.receiveShadows = false;
                    }
                    var animator = VoxelUnityInstaller.EnsureComponent<Animator>(visual);
                    animator.runtimeAnimatorController = controller;
                    animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;
                    PrefabUtility.SaveAsPrefabAsset(root, $"{prefabsDir}/{id}.prefab");
                    count++;
                }
                finally { UnityEngine.Object.DestroyImmediate(root); }
            }
            return count;
        }

        /// <summary>Effects that a cast keeps: Play, Loop while it lasts, and End when the ability asks for it.</summary>
        private static AnimatorController BuildCastController(string id, Dictionary<string, AnimationClip> clips)
        {
            string path = $"Assets/Animations/Voxel/{id}_Controller.controller";
            if (File.Exists(path)) AssetDatabase.DeleteAsset(path);
            var controller = AnimatorController.CreateAnimatorControllerAtPath(path);
            var machine = controller.layers[0].stateMachine;
            var play = machine.AddState("Play");
            play.motion = clips["Play"];
            machine.defaultState = play;
            var loop = machine.AddState("Loop");
            loop.motion = clips["Loop"];
            var next = play.AddTransition(loop);
            next.hasExitTime = true;
            next.exitTime = 1f;
            next.duration = 0f;
            if (clips.TryGetValue("End", out var end)) machine.AddState("End").motion = end;
            EditorUtility.SetDirty(controller);
            return controller;
        }

        private static int FillAbilityAsset()
        {
            var asset = AssetDatabase.LoadAssetAtPath<AbilityVfxSO>(AbilityAsset);
            if (asset == null)
            {
                asset = ScriptableObject.CreateInstance<AbilityVfxSO>();
                AssetDatabase.CreateAsset(asset, AbilityAsset);
            }
            var names = Enum.GetNames(typeof(AbilityVfx));
            var so = new SerializedObject(asset);
            var list = so.FindProperty("prefabs");
            list.arraySize = names.Length;
            int count = 0;
            for (int i = 0; i < names.Length; i++)
            {
                var prefab = AssetDatabase.LoadAssetAtPath<GameObject>($"{AbilityPrefabsDir}/{names[i]}.prefab");
                if (prefab == null) Debug.LogError($"[VoxelImpacts] Falta la habilidad {names[i]}");
                else count++;
                list.GetArrayElementAtIndex(i).objectReferenceValue = prefab;
            }
            so.ApplyModifiedPropertiesWithoutUndo();
            HideOldSpeedAura();
            return count;
        }

        /// <summary>The fixed ring of the Big Goblin: SpeedAuraPulse replaces it.</summary>
        private static void HideOldSpeedAura()
        {
            const string path = "Assets/Prefabs/Enemies/EnemyHeavyPrefab.prefab";
            var root = PrefabUtility.LoadPrefabContents(path);
            try
            {
                var old = root.transform.Find("Speed Aura");
                if (old == null || !old.gameObject.activeSelf) return;
                old.gameObject.SetActive(false);
                PrefabUtility.SaveAsPrefabAsset(root, path);
            }
            finally { PrefabUtility.UnloadPrefabContents(root); }
        }

        private static bool WireTurret(string prefabName, string[] ids)
        {
            string path = $"{TurretPrefabsDir}/{prefabName}.prefab";
            if (!File.Exists(path)) { Debug.LogError($"[VoxelImpacts] Falta {path}"); return false; }
            var root = PrefabUtility.LoadPrefabContents(path);
            try
            {
                var so = new SerializedObject(VoxelUnityInstaller.EnsureComponent<TurretImpactVfx>(root));
                string[] slots = { "hit", "strong", "max", "loop" };
                for (int i = 0; i < slots.Length; i++)
                {
                    var prefab = ids[i] != null ? AssetDatabase.LoadAssetAtPath<GameObject>($"{ImpactPrefabsDir}/{ids[i]}.prefab") : null;
                    if (ids[i] != null && prefab == null) Debug.LogError($"[VoxelImpacts] Falta el impacto {ids[i]}");
                    so.FindProperty(slots[i]).objectReferenceValue = prefab;
                }
                so.ApplyModifiedPropertiesWithoutUndo();
                PrefabUtility.SaveAsPrefabAsset(root, path);
                return true;
            }
            finally { PrefabUtility.UnloadPrefabContents(root); }
        }
    }
}
#endif
