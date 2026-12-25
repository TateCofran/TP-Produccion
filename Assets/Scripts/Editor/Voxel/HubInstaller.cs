#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using ShadowRealms.Hub;
using Unity.Cinemachine;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.UI;
using TMPro;

namespace ShadowRealms.Editor.Voxel
{
    /// <summary>
    /// Puts the voxel entrance and hub in the Menu scene. Run it once, or again after changing the lights or the wiring:
    /// re-exporting Hub.glb from Enemy Studio ("Exportar a Unity") does not need it.
    /// </summary>
    public static class HubInstaller
    {
        private const string ScenePath = "Assets/Scenes/Menu.unity";
        private const string ModelPath = "Assets/Models/Hub/Hub.glb";
        private const string ProfilePath = "Assets/Settings/HubVolumeProfile.asset";
        private const string RootName = "Hub";
        private const string OldName = "Decorado anterior (apagado)";

        private static readonly string[] OldRoots =
        {
            "Directional Light (1)", "Directional Light", "BlackCube", "Cube", "MapAnimationLab", "Plane",
            "MapAnimationWorkshop", "SceneTower", "MenuScenes", "SM_SkyDome", "SM_Generic_CloudRing_01",
        };

        [MenuItem("Shadow Realms/Voxel/Instalar entrada y hub en el menú")]
        public static void Run()
        {
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
            var asset = AssetDatabase.LoadAssetAtPath<GameObject>(ModelPath);
            if (asset == null) throw new InvalidOperationException($"No se pudo importar {ModelPath}");

            var scene = EditorSceneManager.OpenScene(ScenePath, OpenSceneMode.Single);
            var roots = scene.GetRootGameObjects().ToList();
            var previous = roots.Find(r => r.name == RootName);
            if (previous != null) UnityEngine.Object.DestroyImmediate(previous);
            roots.RemoveAll(r => r == null);
            PutAwayOldScenery(roots);

            var root = new GameObject(RootName);
            var model = (GameObject)PrefabUtility.InstantiatePrefab(asset, root.transform);
            model.transform.SetLocalPositionAndRotation(Vector3.zero, Quaternion.identity);
            foreach (var r in model.GetComponentsInChildren<Renderer>(true))
                if (r.sharedMaterial != null && r.sharedMaterial.renderQueue >= (int)RenderQueue.Transparent) r.shadowCastingMode = ShadowCastingMode.Off;
            // glTFast puts the exported scene under one node
            var hub = model.GetComponentsInChildren<Transform>(true).First(t => t.Find("Static_Center") != null);
            int lights = AddPointLights(hub);

            var sun = AddSun(root.transform, "Sun", new Vector3(-14f, 24f, 18f), true);
            var rim = AddSun(root.transform, "Rim", new Vector3(14f, 10f, -16f), false);
            RenderSettings.sun = sun;
            RenderSettings.skybox = null;
            RenderSettings.defaultReflectionMode = DefaultReflectionMode.Custom;
            RenderSettings.customReflectionTexture = null;
            RenderSettings.reflectionIntensity = 0f;

            var volume = new GameObject("Volume").AddComponent<Volume>();
            volume.transform.SetParent(root.transform, false);
            volume.sharedProfile = Profile();

            var manager = UnityEngine.Object.FindFirstObjectByType<CameraPanelManager>(FindObjectsInactive.Include);
            var brain = UnityEngine.Object.FindFirstObjectByType<CinemachineBrain>(FindObjectsInactive.Include);
            var cam = brain.GetComponent<Camera>();
            SetUpCamera(brain, cam);

            var stage = root.AddComponent<HubStage>();
            var so = new SerializedObject(stage);
            so.FindProperty("model").objectReferenceValue = hub;
            so.FindProperty("cam").objectReferenceValue = cam;
            so.FindProperty("sun").objectReferenceValue = sun;
            so.FindProperty("rim").objectReferenceValue = rim;
            so.ApplyModifiedPropertiesWithoutUndo();

            Wire(manager, stage);
            StyleButtons();
            EditorSceneManager.MarkSceneDirty(scene);
            EditorSceneManager.SaveScene(scene);
            AssetDatabase.SaveAssets();
            Debug.Log($"[HubInstaller] Hub instalado: {lights} luces, {model.GetComponentsInChildren<Renderer>(true).Length} mallas");
        }

        public static void RunBatch()
        {
            try { Run(); }
            catch (Exception e)
            {
                Debug.LogException(e);
                EditorApplication.Exit(1);
            }
        }

        private static void PutAwayOldScenery(List<GameObject> roots)
        {
            var old = roots.Find(r => r.name == OldName);
            if (old == null) old = new GameObject(OldName);
            foreach (var r in roots)
                if (r != old && OldRoots.Contains(r.name)) r.transform.SetParent(old.transform, true);
            old.SetActive(false);
        }

        /// <summary>Empty nodes named Light_color_intensity x10_range_index.</summary>
        private static int AddPointLights(Transform hub)
        {
            int count = 0;
            foreach (var t in hub.GetComponentsInChildren<Transform>(true).Where(t => t.name.StartsWith("Light_")))
            {
                var p = t.name.Split('_');
                var light = t.gameObject.AddComponent<Light>();
                light.type = LightType.Point;
                ColorUtility.TryParseHtmlString("#" + p[1], out var color);
                light.color = color;
                light.intensity = float.Parse(p[2], CultureInfo.InvariantCulture) / 10f;
                light.range = float.Parse(p[3], CultureInfo.InvariantCulture);
                light.shadows = LightShadows.None;
                count++;
            }
            return count;
        }

        private static Light AddSun(Transform parent, string name, Vector3 from, bool shadows)
        {
            var light = new GameObject(name).AddComponent<Light>();
            light.transform.SetParent(parent, false);
            light.transform.SetPositionAndRotation(from, Quaternion.LookRotation(-from));
            light.type = LightType.Directional;
            light.shadows = shadows ? LightShadows.Soft : LightShadows.None;
            return light;
        }

        private static VolumeProfile Profile()
        {
            var profile = AssetDatabase.LoadAssetAtPath<VolumeProfile>(ProfilePath);
            if (profile == null)
            {
                profile = ScriptableObject.CreateInstance<VolumeProfile>();
                AssetDatabase.CreateAsset(profile, ProfilePath);
            }
            foreach (var c in profile.components.ToArray()) UnityEngine.Object.DestroyImmediate(c, true);
            profile.components.Clear();
            Add<Tonemapping>(profile).mode.Override(TonemappingMode.ACES);
            Add<ColorAdjustments>(profile).postExposure.Override(0.95f);
            var bloom = Add<Bloom>(profile);
            bloom.threshold.Override(1.1f);
            bloom.intensity.Override(0.35f);
            EditorUtility.SetDirty(profile);
            return profile;
        }

        private static T Add<T>(VolumeProfile profile) where T : VolumeComponent
        {
            var c = profile.Add<T>();
            c.name = typeof(T).Name;
            AssetDatabase.AddObjectToAsset(c, profile);
            return c;
        }

        private static void SetUpCamera(CinemachineBrain brain, Camera cam)
        {
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color32(0x2e, 0x82, 0xc8, 255);
            var data = cam.GetUniversalAdditionalCameraData();
            data.renderPostProcessing = true;
            data.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;
            // HubStage moves the active virtual camera, so switching between them is a cut
            brain.DefaultBlend = new CinemachineBlendDefinition(CinemachineBlendDefinition.Styles.Cut, 0f);
            EditorUtility.SetDirty(brain);
            EditorUtility.SetDirty(data);
        }

        [MenuItem("Shadow Realms/Voxel/Rearmar solo la UI del menú")]
        public static void StyleMenu()
        {
            var scene = EditorSceneManager.OpenScene(ScenePath, OpenSceneMode.Single);
            StyleButtons();
            EditorSceneManager.MarkSceneDirty(scene);
            EditorSceneManager.SaveScene(scene);
            Debug.Log("[HubInstaller] UI del menú instalada");
        }

        /// <summary>El panel vive en un objeto que pasa de escena en escena: el botón le habla a MainMenuController, que sabe cuál quedó.</summary>
        private static void ConnectOptions(Button button)
        {
            var click = button.onClick;
            for (int i = click.GetPersistentEventCount() - 1; i >= 0; i--)
                if (click.GetPersistentTarget(i) is OptionsMenu or MainMenuController) UnityEditor.Events.UnityEventTools.RemovePersistentListener(click, i);
            var menu = UnityEngine.Object.FindFirstObjectByType<MainMenuController>(FindObjectsInactive.Include);
            UnityEditor.Events.UnityEventTools.AddPersistentListener(click, menu.OnOptionsButton);
            EditorUtility.SetDirty(button);
        }

        /// <summary>Same look as Enemy Studio. The sprites come from GameUiInstaller.</summary>
        private static void StyleButtons()
        {
            var ui = GameObject.Find("UI").transform;
            var center = new Vector2(0.5f, 0.5f);

            var splash = ui.Find("SplashScreen");
            splash.Find("Image").gameObject.SetActive(false);
            var hero = Fresh(splash, "VoxelTitle", center, new Vector2(0f, 373f), new Vector2(1185f, 134f));
            var logo = UiKit.Image(hero, Color.white);
            logo.sprite = UiKit.Sprite("Logo");
            logo.preserveAspect = true;
            var motto = UiKit.Rect(hero, "Motto", new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(-150f, -78f), new Vector2(150f, -24f));
            UiKit.Box(motto, new Color32(0x0f, 0x0e, 0x17, 0xe6));
            UiKit.Title(motto, "Text", "Between 2 worlds", 39f, TextAlignmentOptions.Center, UiKit.Ink);

            var start = (RectTransform)splash.Find("Panel-Buttons");
            var row = start.GetComponent<HorizontalLayoutGroup>();
            row.spacing = 18f;
            row.childAlignment = TextAnchor.MiddleCenter;
            row.childForceExpandWidth = row.childForceExpandHeight = false;
            Put(start, center, center, new Vector2(0f, -421f), new Vector2(620f, 100f));
            var big = new Vector2(270f, 90f);
            Style(start.Find("Button (2)"), big, true);
            Style(start.Find("Button (1)"), big, false);

            var tabs = (RectTransform)ui.Find("TogglePanel/Top - Panel");
            Put(tabs, new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(0f, -27f), new Vector2(774f, 72f));
            var tabRow = tabs.GetComponent<HorizontalLayoutGroup>();
            tabRow.spacing = 4.5f;
            tabRow.childForceExpandWidth = false;
            string[] names = { "LabButton", "PlayButton", "WorkshopButton" }, icons = { "Crown", "Play", "Cards" };
            var buttons = new Button[3];
            for (int i = 0; i < 3; i++)
            {
                buttons[i] = Style(tabs.Find(names[i]), new Vector2(255f, 72f), false);
                var icon = Fresh(buttons[i].transform, "TabIcon", new Vector2(0f, 0.5f), new Vector2(40f, 3f), new Vector2(30f, 30f));
                UiKit.Image(icon, UiKit.Ink2).sprite = UiKit.Sprite(icons[i]);
                buttons[i].GetComponentInChildren<TMP_Text>(true).margin = new Vector4(48f, 0f, 0f, 9f);
            }

            buttons[2].GetComponentInChildren<TMP_Text>(true).text = "Collection";

            var options = (RectTransform)ui.Find("TogglePanel/Options - Panel ");
            Put(options, Vector2.one, Vector2.one, new Vector2(-27f, -27f), new Vector2(160f, 72f));
            foreach (var (name, glyph, x) in new[] { ("OptionsButton", "Gear", -81f), ("ExitButton", "Exit", 0f) })
            {
                var button = options.Find(name);
                Style(button, new Vector2(72f, 72f), false);
                Put((RectTransform)button, Vector2.one, Vector2.one, new Vector2(x, 0f), new Vector2(72f, 72f));
                var icon = button.Cast<Transform>().Select(t => t.GetComponent<Image>()).First(g => g != null);
                icon.sprite = UiKit.Sprite(glyph);
                icon.color = UiKit.Ink;
                icon.preserveAspect = true;
                Put(icon.rectTransform, center, center, new Vector2(0f, 4f), new Vector2(33f, 33f));
            }

            ConnectOptions(options.Find("OptionsButton").GetComponent<Button>());

            var play = ui.Find("PlayPanel ");
            var bottom = new Vector2(0.5f, 0f);
            Put((RectTransform)Style(play.Find("Button"), big, true).transform, bottom, bottom, new Vector2(-110f, 36f), big);
            Put((RectTransform)Style(play.Find("TutBttn"), new Vector2(204f, 90f), false).transform, bottom, bottom, new Vector2(140f, 36f), new Vector2(204f, 90f));
            var strip = Fresh(play, "LoadoutStrip", bottom, new Vector2(0f, 140f), new Vector2(0f, 132f));
            strip.pivot = bottom;
            strip.anchoredPosition = new Vector2(0f, 140f);
            UiKit.Slab(strip, "Slab", true);
            UiKit.Row(strip, 18f, TextAnchor.MiddleCenter, 22, 14).padding.bottom = 24;
            strip.gameObject.AddComponent<ContentSizeFitter>().horizontalFit = ContentSizeFitter.FitMode.PreferredSize;
            var stripUi = new SerializedObject(strip.gameObject.AddComponent<LoadoutStripUI>());
            stripUi.FindProperty("loadoutTab").objectReferenceValue = buttons[2];
            stripUi.ApplyModifiedPropertiesWithoutUndo();

            var manager = UnityEngine.Object.FindFirstObjectByType<CameraPanelManager>(FindObjectsInactive.Include);
            if (!tabs.TryGetComponent<HubTabs>(out var marker)) marker = tabs.gameObject.AddComponent<HubTabs>();
            var so = new SerializedObject(marker);
            so.FindProperty("manager").objectReferenceValue = manager;
            var tabList = so.FindProperty("tabs");
            var keyList = so.FindProperty("keys");
            tabList.arraySize = keyList.arraySize = 3;
            for (int i = 0; i < 3; i++)
            {
                tabList.GetArrayElementAtIndex(i).objectReferenceValue = buttons[i];
                keyList.GetArrayElementAtIndex(i).stringValue = KeyOf(buttons[i]);
            }
            so.ApplyModifiedPropertiesWithoutUndo();

            var optionsCanvas = GameObject.Find("Canvas");
            optionsCanvas.GetComponent<Canvas>().sortingOrder = 10; // sobre los paneles de las salas, que son otro canvas
            GameUiInstaller.InstallOptions(optionsCanvas.transform, null);
        }

        /// <summary>The camera key is the text argument of the click.</summary>
        private static string KeyOf(Button button)
        {
            var calls = new SerializedObject(button).FindProperty("m_OnClick.m_PersistentCalls.m_Calls");
            for (int i = 0; i < calls.arraySize; i++)
            {
                string key = calls.GetArrayElementAtIndex(i).FindPropertyRelative("m_Arguments.m_StringArgument").stringValue;
                if (!string.IsNullOrEmpty(key)) return key;
            }
            throw new InvalidOperationException($"La pestaña {button.name} no abre ninguna sala");
        }

        private static RectTransform Fresh(Transform parent, string name, Vector2 anchor, Vector2 position, Vector2 size)
        {
            var old = parent.Find(name);
            if (old != null) UnityEngine.Object.DestroyImmediate(old.gameObject);
            var rt = UiKit.Fill(parent, name);
            Put(rt, anchor, new Vector2(0.5f, 0.5f), position, size);
            return rt;
        }

        private static void Put(RectTransform rt, Vector2 anchor, Vector2 pivot, Vector2 position, Vector2 size)
        {
            rt.anchorMin = rt.anchorMax = anchor;
            rt.pivot = pivot;
            rt.sizeDelta = size;
            rt.anchoredPosition = position;
        }

        private static Button Style(Transform t, Vector2 size, bool main)
        {
            ((RectTransform)t).sizeDelta = size;
            var button = t.GetComponent<Button>();
            GameUiInstaller.Style(button, main);
            var label = t.GetComponentInChildren<TMP_Text>(true);
            if (label != null)
            {
                UiKit.SetTitle(label, size.y > 80f ? 45f : 37f);
                label.enableAutoSizing = false;
                label.alignment = TextAlignmentOptions.Center;
                label.margin = new Vector4(0f, 0f, 0f, 9f);
                label.textWrappingMode = TextWrappingModes.NoWrap;
            }
            return button;
        }

        private static void Wire(CameraPanelManager manager, HubStage stage)
        {
            var so = new SerializedObject(manager);
            so.FindProperty("hub").objectReferenceValue = stage;
            var entries = so.FindProperty("entries");
            for (int i = 0; i < entries.arraySize; i++)
            {
                var e = entries.GetArrayElementAtIndex(i);
                e.FindPropertyRelative("alembic").objectReferenceValue = null;
                e.FindPropertyRelative("panelAnimator").objectReferenceValue = null; // the old doors
                if (e.FindPropertyRelative("camera").objectReferenceValue is not CinemachineCamera vcam) continue;
                vcam.Lens.FieldOfView = 45f;
                EditorUtility.SetDirty(vcam);
            }
            so.ApplyModifiedPropertiesWithoutUndo();
        }
    }
}
#endif
