using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Animations;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace VoxelPipeline.Editor
{
    /// <summary>
    /// Turns every .glb in Assets/Models/&lt;Category&gt;/ into a prefab with its clips and its animator.
    /// It can run again at any time: it never removes what was added to a prefab.
    /// </summary>
    public static class VoxelInstaller
    {
        private const string ModelsDir = "Assets/Models";
        private const string PrefabsDir = "Assets/Prefabs/Voxel";
        private const string AnimationsDir = "Assets/Animations/Voxel";
        private const string SettingsDir = "Assets/VoxelPipeline/Settings";
        private const string VisualName = "Visual";
        private const string DeathClip = "Death";
        private static readonly HashSet<string> LoopingClips = new() { "Idle", "Walk", "Run", "Loop", "Active" };

        [MenuItem("Voxel Pipeline/Instalar modelos")]
        public static void InstallAll()
        {
            // glTFast picks its shaders on import: without URP the models stay pink even after it is turned on
            if (GraphicsSettings.currentRenderPipeline is not UniversalRenderPipelineAsset)
            {
                Debug.LogError($"[VoxelInstaller] URP is not active. Assign it in Project Settings > Graphics, reimport {ModelsDir} and try again.");
                return;
            }
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
            if (!Directory.Exists(ModelsDir))
            {
                Debug.LogWarning($"[VoxelInstaller] {ModelsDir} does not exist. Export a model from Voxel Studio first.");
                return;
            }
            var dissolve = DissolveMaterial();
            int count = 0;
            foreach (var path in Directory.GetFiles(ModelsDir, "*.glb", SearchOption.AllDirectories).Select(p => p.Replace('\\', '/')))
                if (Install(path, dissolve)) count++;
            AssetDatabase.SaveAssets();
            Debug.Log($"[VoxelInstaller] {count} models installed in {PrefabsDir}");
        }

        private static bool Install(string glbPath, Material dissolve)
        {
            var glb = AssetDatabase.LoadAssetAtPath<GameObject>(glbPath);
            if (glb == null)
            {
                Debug.LogError($"[VoxelInstaller] Unity could not import {glbPath}. Check that glTFast is installed.");
                return false;
            }
            string id = Path.GetFileNameWithoutExtension(glbPath);
            string folder = Path.GetDirectoryName(glbPath).Replace('\\', '/').Substring(ModelsDir.Length); // "/Characters"
            var clips = CopyClips(id, glbPath, AnimationsDir + folder);
            var controller = clips.Count > 0 ? BuildController($"{AnimationsDir}{folder}/{id}.controller", clips) : null;

            string prefabPath = $"{PrefabsDir}{folder}/{id}.prefab";
            Directory.CreateDirectory(Path.GetDirectoryName(prefabPath));
            bool exists = File.Exists(prefabPath);
            var root = exists ? PrefabUtility.LoadPrefabContents(prefabPath) : new GameObject(id);
            try
            {
                // The visual is an instance of the .glb: a new export reaches the prefab by itself
                var visual = root.transform.Find(VisualName);
                if (visual == null)
                {
                    visual = ((GameObject)PrefabUtility.InstantiatePrefab(glb, root.transform)).transform;
                    visual.name = VisualName;
                }
                if (controller != null)
                {
                    foreach (var legacy in visual.GetComponentsInChildren<Animation>(true)) legacy.enabled = false;
                    if (!visual.TryGetComponent<Animator>(out var animator)) animator = visual.gameObject.AddComponent<Animator>();
                    if (animator.runtimeAnimatorController == null) animator.runtimeAnimatorController = controller;
                }
                if (!exists && clips.ContainsKey(DeathClip))
                {
                    var so = new SerializedObject(root.AddComponent<VoxelDissolve>());
                    so.FindProperty("material").objectReferenceValue = dissolve;
                    so.ApplyModifiedPropertiesWithoutUndo();
                }
                PrefabUtility.SaveAsPrefabAsset(root, prefabPath);
            }
            finally
            {
                if (exists) PrefabUtility.UnloadPrefabContents(root);
                else Object.DestroyImmediate(root);
            }
            return true;
        }

        private static Dictionary<string, AnimationClip> CopyClips(string id, string glbPath, string folder)
        {
            var clips = new Dictionary<string, AnimationClip>();
            foreach (var source in AssetDatabase.LoadAllAssetsAtPath(glbPath).OfType<AnimationClip>())
            {
                string name = source.name;
                if (name.StartsWith("__preview__")) continue;
                Directory.CreateDirectory(folder);
                string path = $"{folder}/{id}_{name}.anim";
                var clip = AssetDatabase.LoadAssetAtPath<AnimationClip>(path);
                bool isNew = clip == null;
                if (isNew) clip = new AnimationClip();
                EditorUtility.CopySerialized(source, clip);
                clip.name = $"{id}_{name}";
                clip.legacy = false;
                var settings = AnimationUtility.GetAnimationClipSettings(clip);
                settings.loopTime = LoopingClips.Contains(name);
                AnimationUtility.SetAnimationClipSettings(clip, settings);
                if (isNew) AssetDatabase.CreateAsset(clip, path);
                else EditorUtility.SetDirty(clip);
                clips[name] = clip;
            }
            return clips;
        }

        /// <summary>
        /// MoveSpeed goes from Idle to Walk or Run, Dead plays Death, and any other clip has a trigger with its name.
        /// The controller is emptied and built again, so the prefabs keep their reference to it.
        /// </summary>
        private static AnimatorController BuildController(string path, Dictionary<string, AnimationClip> clips)
        {
            var controller = AssetDatabase.LoadAssetAtPath<AnimatorController>(path);
            if (controller == null) controller = AnimatorController.CreateAnimatorControllerAtPath(path);
            var machine = controller.layers[0].stateMachine;
            foreach (var t in machine.anyStateTransitions) machine.RemoveAnyStateTransition(t);
            foreach (var s in machine.states) machine.RemoveState(s.state);
            while (controller.parameters.Length > 0) controller.RemoveParameter(0);

            string moveName = clips.ContainsKey("Walk") ? "Walk" : clips.ContainsKey("Run") ? "Run" : null;
            var rest = machine.AddState(clips.ContainsKey("Idle") ? "Idle" : "Rest");
            rest.motion = clips.GetValueOrDefault("Idle");
            machine.defaultState = rest;

            if (moveName != null)
            {
                controller.AddParameter("MoveSpeed", AnimatorControllerParameterType.Float);
                var move = machine.AddState(moveName);
                move.motion = clips[moveName];
                Link(rest.AddTransition(move), 0.12f).AddCondition(AnimatorConditionMode.Greater, 0.1f, "MoveSpeed");
                Link(move.AddTransition(rest), 0.12f).AddCondition(AnimatorConditionMode.Less, 0.1f, "MoveSpeed");
            }

            bool dies = clips.TryGetValue(DeathClip, out var deathClip);
            if (dies)
            {
                controller.AddParameter("Dead", AnimatorControllerParameterType.Bool);
                var death = machine.AddState(DeathClip);
                death.motion = deathClip;
                Link(machine.AddAnyStateTransition(death), 0.05f).AddCondition(AnimatorConditionMode.If, 0f, "Dead");
                Link(death.AddTransition(rest), 0f).AddCondition(AnimatorConditionMode.IfNot, 0f, "Dead");
            }

            foreach (var (name, clip) in clips)
            {
                if (name == "Idle" || name == moveName || name == DeathClip) continue;
                controller.AddParameter(name, AnimatorControllerParameterType.Trigger);
                var state = machine.AddState(name);
                state.motion = clip;
                var enter = Link(machine.AddAnyStateTransition(state), 0.06f);
                enter.canTransitionToSelf = true;
                enter.AddCondition(AnimatorConditionMode.If, 0f, name);
                if (dies) enter.AddCondition(AnimatorConditionMode.IfNot, 0f, "Dead");
                var back = Link(state.AddTransition(rest), 0.1f);
                back.hasExitTime = true;
                back.exitTime = 0.92f;
            }
            EditorUtility.SetDirty(controller);
            return controller;
        }

        private static AnimatorStateTransition Link(AnimatorStateTransition transition, float seconds)
        {
            transition.hasExitTime = false;
            transition.hasFixedDuration = true;
            transition.duration = seconds;
            transition.canTransitionToSelf = false;
            return transition;
        }

        private static Material DissolveMaterial()
        {
            string path = $"{SettingsDir}/M_VoxelDissolve.mat";
            var material = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (material != null) return material;
            Directory.CreateDirectory(SettingsDir);
            material = new Material(AssetDatabase.LoadAssetAtPath<Shader>("Assets/VoxelPipeline/Shaders/VoxelDissolve.shader"));
            AssetDatabase.CreateAsset(material, path);
            return material;
        }

        /// <summary>Adds to the open scene the lights, tone and glow that the models were made with.</summary>
        [MenuItem("Voxel Pipeline/Agregar luz y color a la escena")]
        public static void AddLook()
        {
            if (GameObject.Find("Voxel Look") != null)
            {
                Debug.LogWarning("[VoxelInstaller] The scene already has a Voxel Look object.");
                return;
            }
            var others = Object.FindObjectsByType<Light>(FindObjectsSortMode.None).Where(l => l.type == LightType.Directional).Select(l => l.name).ToArray();
            if (others.Length > 0) Debug.LogWarning($"[VoxelInstaller] The scene already had directional lights, turn them off to match the Studio: {string.Join(", ", others)}");

            var look = new GameObject("Voxel Look");
            AddSun(look.transform, "Sun", new Color32(0xff, 0xf5, 0xe4, 255), 1.6f, new Vector3(6f, 11f, 8f), LightShadows.Soft);
            AddSun(look.transform, "Rim", new Color32(0x7a, 0xa8, 0xff, 255), 0.5f, new Vector3(-14f, 10f, -16f), LightShadows.None);

            var volume = look.AddComponent<Volume>();
            volume.sharedProfile = LookProfile();
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.62f, 0.68f, 0.78f);
            RenderSettings.ambientEquatorColor = new Color(0.4f, 0.44f, 0.52f);
            RenderSettings.ambientGroundColor = new Color(0.16f, 0.18f, 0.23f);

            var camera = Camera.main;
            if (camera != null) camera.GetUniversalAdditionalCameraData().renderPostProcessing = true;
            else Debug.LogWarning("[VoxelInstaller] No main camera: turn on Post Processing in yours.");
            Undo.RegisterCreatedObjectUndo(look, "Add Voxel Look");
            EditorSceneManager.MarkSceneDirty(look.scene);
        }

        private static void AddSun(Transform parent, string name, Color color, float intensity, Vector3 from, LightShadows shadows)
        {
            var light = new GameObject(name).AddComponent<Light>();
            light.transform.SetParent(parent);
            light.transform.rotation = Quaternion.LookRotation(-from);
            light.type = LightType.Directional;
            light.color = color;
            light.intensity = intensity;
            light.shadows = shadows;
        }

        private static VolumeProfile LookProfile()
        {
            string path = $"{SettingsDir}/VoxelLook.asset";
            var profile = AssetDatabase.LoadAssetAtPath<VolumeProfile>(path);
            if (profile != null) return profile;
            Directory.CreateDirectory(SettingsDir);
            profile = ScriptableObject.CreateInstance<VolumeProfile>();
            AssetDatabase.CreateAsset(profile, path);
            var tone = profile.Add<Tonemapping>();
            tone.mode.Override(TonemappingMode.ACES);
            var bloom = profile.Add<Bloom>();
            bloom.threshold.Override(1f);
            bloom.intensity.Override(0.6f);
            foreach (var component in profile.components) AssetDatabase.AddObjectToAsset(component, profile);
            AssetDatabase.SaveAssets();
            return profile;
        }
    }
}
