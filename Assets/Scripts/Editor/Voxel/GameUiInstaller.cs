#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using TMPro;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.UI;

namespace ShadowRealms.Editor.Voxel
{
    /// <summary>
    /// Builds the run HUD designed in EnemyStudio inside GameScene and wires it to the scripts that already fill it.
    /// It can run again: it replaces the HUD it built and leaves the old one disabled under "UI vieja".
    /// </summary>
    public static class GameUiInstaller
    {
        private const string ScenePath = "Assets/Scenes/GameScene.unity";
        private const string IconsDir = "Assets/UI/Icons/Voxel";
        private const string CardPrefabPath = "Assets/Prefabs/UI/ModifierCard.prefab";
        private const string FontSource = "Assets/Buttons/Inter Font/static/Inter_24pt-{0}.ttf";
        private const string TitleSource = "Assets/UI/Fonts/Jersey15-Regular.ttf";
        private const string FontPath = "Assets/UI/Fonts/Hud {0} SDF.asset";
        private const string HudName = "HUD";
        private const string OldName = "UI vieja";
        private static readonly string[] OldParts = { "ShiftWorld", "Panels Selection", "Top", "Panel - StartWave", "Turret - Info", "Enemy - Info" };

        [MenuItem("Shadow Realms/Voxel/Instalar UI de la partida")]
        public static void Run()
        {
            ImportSprites();
            RenderIcons();
            BuildScene();
        }

        [MenuItem("Shadow Realms/Voxel/Rehacer íconos de torretas y enemigos")]
        public static void RenderIcons()
        {
            Directory.CreateDirectory(IconsDir);
            EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            RenderSettings.ambientMode = AmbientMode.Flat;
            RenderSettings.ambientLight = new Color(0.62f, 0.62f, 0.7f);
            RenderSettings.fog = false;
            var sun = new GameObject("Sun").AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.intensity = 1.6f;
            sun.color = new Color(1f, 0.95f, 0.86f);
            sun.transform.rotation = Quaternion.LookRotation(new Vector3(-3f, -5f, 4f));

            int count = 0;
            foreach (var so in Assets<TurretDataSO>())
                if (so.prefab != null) count += SetIcon(so, so.prefab);
            var enemies = AssetDatabase.FindAssets("t:Prefab", new[] { "Assets/Prefabs" })
                .Select(g => AssetDatabase.LoadAssetAtPath<GameObject>(AssetDatabase.GUIDToAssetPath(g)))
                .Where(p => p.TryGetComponent<Enemy>(out var e) && e.Data != null)
                .GroupBy(p => p.GetComponent<Enemy>().Data).ToList();
            foreach (var g in enemies) count += SetIcon(g.Key, g.First());
            AssetDatabase.SaveAssets();
            Debug.Log($"[GameUI] Íconos: {count}");
        }

        private static IEnumerable<T> Assets<T>() where T : UnityEngine.Object =>
            AssetDatabase.FindAssets("t:" + typeof(T).Name).Select(g => AssetDatabase.LoadAssetAtPath<T>(AssetDatabase.GUIDToAssetPath(g)));

        private static int SetIcon(ScriptableObject data, GameObject prefab)
        {
            string path = $"{IconsDir}/{data.name}.png";
            var go = (GameObject)PrefabUtility.InstantiatePrefab(prefab);
            go.transform.SetPositionAndRotation(Vector3.zero, Quaternion.identity);
            foreach (var c in go.GetComponentsInChildren<Canvas>(true)) c.gameObject.SetActive(false);
            var meshes = go.GetComponentsInChildren<Renderer>().Where(r => r.enabled && r.sharedMaterial != null && r.sharedMaterial.renderQueue < 2900 && (r is MeshRenderer || r is SkinnedMeshRenderer)).ToList();
            foreach (var r in go.GetComponentsInChildren<Renderer>().Except(meshes)) r.enabled = false;
            if (meshes.Count == 0)
            {
                Debug.LogWarning($"[GameUI] {prefab.name} no tiene mallas para el ícono");
                UnityEngine.Object.DestroyImmediate(go);
                return 0;
            }
            var bounds = meshes[0].bounds;
            foreach (var r in meshes) bounds.Encapsulate(r.bounds);

            var cam = new GameObject("IconCamera").AddComponent<Camera>();
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = Color.clear;
            cam.allowHDR = false;
            cam.fieldOfView = 28f;
            cam.nearClipPlane = 0.01f;
            float distance = bounds.extents.magnitude / Mathf.Sin(14f * Mathf.Deg2Rad) * 0.95f;
            cam.transform.position = bounds.center + new Vector3(0.55f, 0.42f, 1f).normalized * distance;
            cam.transform.LookAt(bounds.center);

            var rt = new RenderTexture(256, 256, 24, RenderTextureFormat.ARGB32) { antiAliasing = 4 };
            cam.targetTexture = rt;
            cam.Render();
            RenderTexture.active = rt;
            var tex = new Texture2D(256, 256, TextureFormat.RGBA32, false);
            tex.ReadPixels(new Rect(0, 0, 256, 256), 0, 0);
            RenderTexture.active = null;
            File.WriteAllBytes(path, tex.EncodeToPNG());
            cam.targetTexture = null;
            UnityEngine.Object.DestroyImmediate(tex);
            UnityEngine.Object.DestroyImmediate(rt);
            UnityEngine.Object.DestroyImmediate(cam.gameObject);
            UnityEngine.Object.DestroyImmediate(go);

            AssetDatabase.ImportAsset(path);
            AsSprite(path, Vector4.zero);
            Set(data, "icon", AssetDatabase.LoadAssetAtPath<Sprite>(path));
            return 1;
        }

        private static void ImportSprites()
        {
            UiSpriteBaker.Bake();
            var regular = CreateFont("Regular", string.Format(FontSource, "Regular"));
            regular.fontWeightTable[7].regularTypeface = CreateFont("Bold", string.Format(FontSource, "Bold"));
            EditorUtility.SetDirty(regular);
            Set(ProgressionSettingsSO.Instance, "uiFont", regular);
            if (File.Exists(TitleSource)) Set(ProgressionSettingsSO.Instance, "titleFont", CreateFont("Title", TitleSource));
            else Debug.LogWarning($"[GameUI] Falta {TitleSource}: los títulos usan la fuente de los textos");
            foreach (var mod in Assets<ModifierSO>())
            {
                Set(mod, "icon", UiKit.Sprite(ModifierGlyphs.TryGetValue(mod.id ?? string.Empty, out var glyph) ? glyph : "Core"));
                FillCard(mod);
            }
            AssetDatabase.SaveAssets();
        }

        private static readonly Dictionary<string, string> ModifierGlyphs = new()
        {
            ["N01"] = "Clock", ["N02"] = "Cards", ["N03"] = "Swap", ["N04"] = "Fire", ["N05"] = "Snow", ["N06"] = "Bolt", ["N07"] = "Poison", ["N08"] = "Skull",
            ["N09"] = "Cards", ["N10"] = "Boot", ["N11"] = "Fog", ["N12"] = "Eye", ["N13"] = "Core", ["N14"] = "Cards", ["N15"] = "Swap",
            ["O01"] = "Clock", ["O02"] = "Cards", ["O03"] = "Sword", ["O04"] = "Bolt", ["O05"] = "Eye", ["O06"] = "Fire", ["O07"] = "Bolt", ["O08"] = "Target",
            ["O09"] = "Bolt", ["O10"] = "Cards", ["O11"] = "Skull", ["O12"] = "Crown", ["O13"] = "Core", ["O14"] = "Sword", ["O15"] = "Skull",
            ["LN1"] = "Tile", ["LN2"] = "Fog", ["LN3"] = "Tile", ["LO1"] = "Crown", ["LO2"] = "Swap", ["LO3"] = "Turret",
            ["N16"] = "Fire", ["N17"] = "Snow", ["N18"] = "Bolt", ["N19"] = "Fork", ["LN4"] = "Fork", ["O16"] = "Target", ["O17"] = "Turret", ["O18"] = "Turret", ["LO4"] = "Crown",
        };

        // Number, label, what does not fit in the number, cost and whether it improves every turret. {0} is the value of the first entry.
        private const string Percent = "{0:+0%;-0%}", Whole = "{0:+0;-0}";
        private static readonly Dictionary<string, (string number, string label, string more, string cost, bool turrets)> ModifierCards = new()
        {
            ["N01"] = (Percent, "Tile bar speed", null, null, false),
            ["N02"] = (Whole, "Tile option per choice", null, null, false),
            ["N03"] = ("{0:0}x", "Reroll per tile choice", null, null, false),
            ["N04"] = (Percent, "Damage tile power", null, null, false),
            ["N05"] = (Percent, "Slow tile power", null, null, false),
            ["N06"] = ("{0:+0.#;-0.#}s", "Stun tile duration", null, null, false),
            ["N07"] = (Whole, "Damage per hit on basic paths", null, null, false),
            ["N08"] = ("{0:+0.#;-0.#}s", "Slow and stun after leaving the tile", null, null, false),
            ["N09"] = ("{0:0%}", "Chance of an extra copy when placing a tile", null, null, false),
            ["N10"] = (Percent, "Enemy speed", null, null, false),
            ["N11"] = (Whole, "Mortal Essence per fog tile", null, null, false),
            ["N12"] = ("+1", "Copy from Free copy zones", "Reward zones are always visible", null, false), // 0.5 rounds up in RewardZoneSystem
            ["N13"] = (Percent, "Mortal Essence", null, null, false),
            ["N14"] = ("{1:+0%;-0%}", "Tile bar speed", null, "{0:+0;-0} tile option", false),
            ["N15"] = (Whole, "Tile bar when entering Mortal", null, null, false),
            ["O01"] = (Percent, "Turret bar speed", null, null, false),
            ["O02"] = (Whole, "Turret option per choice", null, null, false),
            ["O03"] = (Percent, "Turret damage", null, null, true),
            ["O04"] = (Percent, "Turret fire rate", null, null, true),
            ["O05"] = (Percent, "Turret range", null, null, true),
            ["O06"] = (null, "Burn spreads when its target dies", null, null, false),
            ["O07"] = (Whole, "Tesla target", null, null, false),
            ["O08"] = ("x2", "Damage every {0:0}th Sniper shot", null, null, false),
            ["O09"] = (Percent, "Energy from energy turrets", null, null, false),
            ["O10"] = ("{0:0%}", "Chance of an extra copy when choosing a turret", null, null, false),
            ["O11"] = (Percent, "Damage below 25% health", null, null, true),
            ["O12"] = (Percent, "Damage to bosses and mini bosses", null, null, true),
            ["O13"] = (Percent, "Shadow Essence", null, null, false),
            ["O14"] = (Percent, "Turret damage", null, "{1:+0;-0} core max health", true),
            ["O15"] = ("x2", "Essence per kill", null, "{0:+0%;-0%} enemies", false),
            // The value is what it adds to the normal weight: 2 is x3
            ["N16"] = ("x3", "Chance of damage tiles", null, null, false),
            ["N17"] = ("x3", "Chance of slow tiles", null, null, false),
            ["N18"] = ("x3", "Chance of stun tiles", null, null, false),
            ["N19"] = ("x3", "Chance of fork tiles", null, null, false),
            ["LN4"] = ("{0:0}", "Tile option is always a fork", null, null, false),
            ["O16"] = ("x3", "Chance of your highest level turret", null, null, false),
            ["O17"] = ("x3", "Chance of Mortal turrets", null, null, false),
            ["O18"] = ("x3", "Chance of Shadow turrets", null, null, false),
            ["LN1"] = (null, "Tiles with the same effect level up together", null, null, false),
            ["LN2"] = ("2", "Tiles of fog cleared around the path", "Zones always visible, +1 free copy", null, false),
            ["LN3"] = (null, "Tiles use both effects in both realms", null, null, false),
            ["LO1"] = ("+30%", "Affinity bonus in both realms", "No off-world penalty", null, true), // affinityBonus of every turret
            ["LO2"] = ("{0:-0%}", "Realm switch cooldown", null, null, false),
            ["LO3"] = (Whole, "Copy of every placed turret type", "Each time you place a turret", null, true),
            ["LO4"] = ("{0:0}", "Turret option is always your highest level turret", null, null, false),
        };

        /// <summary>Only empty cards: what is written in the asset stays.</summary>
        private static void FillCard(ModifierSO mod)
        {
            if (mod.id == null || !ModifierCards.TryGetValue(mod.id, out var card)) return;
            Edit(mod, "heroLabel", p =>
            {
                if (!string.IsNullOrEmpty(p.stringValue)) return;
                p.stringValue = card.label;
                var so = p.serializedObject;
                so.FindProperty("heroNumber").stringValue = card.number;
                so.FindProperty("heroMore").stringValue = card.more;
                so.FindProperty("heroCost").stringValue = card.cost;
                so.FindProperty("improvesTurrets").boolValue = card.turrets;
            });
        }

        /// <summary>Static atlas: playing in the editor does not rewrite the asset.</summary>
        private static TMP_FontAsset CreateFont(string weight, string ttf)
        {
            string path = string.Format(FontPath, weight);
            var font = AssetDatabase.LoadAssetAtPath<TMP_FontAsset>(path);
            if (font != null) return font;
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            var source = AssetDatabase.LoadAssetAtPath<Font>(ttf);
            font = TMP_FontAsset.CreateFontAsset(source, 64, 6, UnityEngine.TextCore.LowLevel.GlyphRenderMode.SDFAA, 1024, 1024);
            var characters = Enumerable.Range(32, 95).Concat(Enumerable.Range(161, 95)).Select(c => (char)c).Concat("—–…•×→");
            if (!font.TryAddCharacters(new string(characters.ToArray()), out var missing)) Debug.LogWarning($"[GameUI] {weight}: faltan los caracteres {missing}");
            font.atlasPopulationMode = AtlasPopulationMode.Static;
            AssetDatabase.CreateAsset(font, path);
            font.atlasTexture.name = "Atlas";
            font.material.name = "Material";
            AssetDatabase.AddObjectToAsset(font.atlasTexture, font);
            AssetDatabase.AddObjectToAsset(font.material, font);
            return font;
        }

        private static void AsSprite(string path, Vector4 border)
        {
            var importer = (TextureImporter)AssetImporter.GetAtPath(path);
            var settings = new TextureImporterSettings();
            importer.ReadTextureSettings(settings);
            settings.textureType = TextureImporterType.Sprite;
            settings.spriteMode = (int)SpriteImportMode.Single;
            settings.spriteMeshType = SpriteMeshType.FullRect;
            settings.spriteBorder = border;
            settings.alphaIsTransparency = true;
            settings.mipmapEnabled = border == Vector4.zero;
            importer.SetTextureSettings(settings);
            importer.textureCompression = TextureImporterCompression.Uncompressed;
            importer.SaveAndReimport();
        }

        // ---------------------------------------------------------------- scene

        private static void BuildScene()
        {
            var scene = EditorSceneManager.OpenScene(ScenePath, OpenSceneMode.Single);
            var controller = Find<UIController>();
            var canvas = controller.HudCanvas;
            var ui = (RectTransform)canvas.transform.Find("UI");

            var previous = ui.Find(HudName);
            if (previous != null) UnityEngine.Object.DestroyImmediate(previous.gameObject);
            var old = ui.Find(OldName);
            if (old == null) old = UiKit.Fill(ui, OldName);
            old.gameObject.SetActive(false);
            old.SetAsFirstSibling();
            foreach (var name in OldParts)
            {
                var part = ui.Find(name);
                if (part != null) part.SetParent(old, false);
            }

            var hud = UiKit.Fill(ui, HudName);
            hud.SetSiblingIndex(1);
            var gameHud = hud.gameObject.AddComponent<GameHud>();
            BuildWaves(hud, gameHud, controller);
            BuildTime(hud, gameHud);
            BuildMachine(hud, gameHud);
            BuildMessages(hud, gameHud);
            BuildChoices(hud);
            BuildTurretPanel(hud);
            BuildBoss(hud);
            BuildModifierPanel(hud);
            SetRewardIcons();
            StyleOtherPanels(ui, canvas.transform);

            // It only fed the materials of the old bars
            var filler = Find<WorldProgressMaterialFiller>();
            if (filler != null) filler.enabled = false;

            EditorSceneManager.MarkSceneDirty(scene);
            EditorSceneManager.SaveScene(scene);
            AssetDatabase.SaveAssets();
            Debug.Log("[GameUI] UI de la partida instalada");
        }

        // Measures come from Enemy Studio (1280x720) times 1.5

        private static void BuildWaves(RectTransform hud, GameHud gameHud, UIController controller)
        {
            var panel = Anchored(hud, "Waves", Vector2.one, Vector2.one, new Vector2(-18f, -18f), new Vector2(342f, 0f));
            UiKit.Slab(panel, "Slab", true);
            UiKit.Column(panel, 8f, 22, 18, true).padding.bottom = 26;
            var waveRow = Line(panel, "Wave", 9f, TextAnchor.LowerLeft);
            var wave = UiKit.Title(waveRow, "WaveText", "Wave 0", 45f, TextAlignmentOptions.Left, UiKit.Ink);
            wave.textWrappingMode = TextWrappingModes.NoWrap;
            var total = Label(waveRow, "Total", "of 30", 19f, UiKit.Ink2);

            var preview = UiKit.Fill(panel, "Preview");
            UiKit.Column(preview, 8f);
            var titleRow = Line(preview, "TitleRow", 6f, TextAnchor.MiddleLeft);
            var nextTitle = Label(titleRow, "Title", "Next wave", 20f, UiKit.Ink2);
            var countdown = Label(titleRow, "Countdown", "Ready!", 20f, UiKit.Ink, true);
            var icons = UiKit.Fill(preview, "Enemies");
            var grid = icons.gameObject.AddComponent<GridLayoutGroup>();
            grid.cellSize = new Vector2(69f, 69f);
            grid.spacing = new Vector2(6f, 6f);
            var lanes = Label(panel, "Lanes", string.Empty, 18f, UiKit.Ink2);
            lanes.gameObject.SetActive(false);
            var start = UiKit.Button(panel, "StartWaveButton", "Start wave", new Vector2(300f, 63f), null, true);
            UiKit.Size(start, -1f, 63f);

            var wavePreview = controller.GetComponent<WavePreviewUI>();
            if (wavePreview == null) wavePreview = controller.gameObject.AddComponent<WavePreviewUI>();
            Set(wavePreview, "hudRoot", preview);
            Set(wavePreview, "hudRow", icons);
            Set(wavePreview, "hudTitle", nextTitle);
            Edit(wavePreview, "iconSize", p => p.floatValue = 69f);

            Set(controller, "coreHealthText", null);
            Set(controller, "waveText", wave);
            Set(controller, "enemiesRemainingText", null);
            Set(controller, "nextWaveCountdownText", countdown);
            Set(controller, "nextWaveButton", start);
            Set(controller, "nextWavePanel", null);
            Set(controller, "modifierCountdownText", null);
            Set(Find<ShiftingWorldUI>(), "lanesLabel", lanes);

            Set(gameHud, "waveTotalText", total);
            Set(gameHud, "countdown", countdown.gameObject);
            Set(gameHud, "nextWaveButton", start.gameObject);
        }

        private static void BuildTime(RectTransform hud, GameHud gameHud)
        {
            var column = Anchored(hud, "Left", new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(18f, -18f), new Vector2(504f, 0f));
            var group = UiKit.Column(column, 9f, 0, 0, true);
            group.childForceExpandWidth = false;

            var time = UiKit.Fill(column, "Time");
            UiKit.Slab(time, "Slab", true);
            UiKit.Row(time, 0f, TextAnchor.MiddleLeft, 9, 8).padding = new RectOffset(9, 20, 8, 14);
            var menu = IconButton(time, "Gear", out _);
            var pause = IconButton(time, "Pause", out var pauseIcon);
            var speeds = new Button[3];
            for (int i = 0; i < 3; i++)
            {
                speeds[i] = UiKit.Button(time, "x" + (i + 1), "x" + (i + 1), new Vector2(54f, 54f), null);
                UiKit.Size(speeds[i], 54f, 54f);
                UiKit.SetTitle(speeds[i].GetComponentInChildren<TMP_Text>(), 32f);
            }
            var damage = IconButton(time, "Crown", out _);
            var clock = Label(time, "Clock", "00:00", 20f, UiKit.Ink, true);
            clock.margin = new Vector4(14f, 0f, 0f, 0f);
            UiKit.Size(clock, 78f, -1f);
            clock.textWrappingMode = TextWrappingModes.NoWrap;

            var panel = UiKit.Fill(column, "Damage");
            UiKit.Slab(panel, "Slab", true);
            UiKit.Size(panel, 504f, -1f);
            UiKit.Column(panel, 12f, 21, 18).padding.bottom = 27;
            var title = UiKit.Title(panel, "Title", "Damage in Zone 1", 33f, TextAlignmentOptions.Center, UiKit.Ink);
            var sides = Line(panel, "Realms", 6f, TextAnchor.UpperLeft);
            sides.GetComponent<HorizontalLayoutGroup>().childForceExpandHeight = true;
            var columns = new RectTransform[2];
            var backs = new Image[2];
            for (int i = 0; i < 2; i++)
            {
                var side = UiKit.Fill(sides, i == 0 ? "Mortal" : "Shadow");
                backs[i] = UiKit.Box(side, UiKit.Well);
                UiKit.Column(side, 6f, 14, 12);
                UiKit.Size(side, 0f, -1f, 1f);
                Label(side, "Realm", i == 0 ? WorldNames.Mortal : WorldNames.Shadow, 20f, i == 0 ? UiKit.NormalColor : UiKit.OtherColor, true);
                columns[i] = UiKit.Fill(side, "Rows");
                UiKit.Column(columns[i], 5f);
            }

            var ranking = hud.gameObject.AddComponent<TurretDamageUI>();
            Set(ranking, "panelButton", damage);
            Set(ranking, "panel", panel);
            Set(ranking, "panelTitle", title);
            SetAll(ranking, "columns", columns);
            SetAll(ranking, "columnBacks", backs);

            Set(gameHud, "menuButton", menu);
            Set(gameHud, "pauseButton", pause);
            Set(gameHud, "pauseIcon", pauseIcon);
            SetAll(gameHud, "speedButtons", speeds);
            Set(gameHud, "clock", clock);
        }

        private static Button IconButton(RectTransform parent, string glyph, out Image icon)
        {
            var rt = UiKit.Fill(parent, glyph);
            UiKit.Size(rt, 54f, 54f);
            var button = rt.gameObject.AddComponent<Button>();
            button.targetGraphic = UiKit.Image(rt, Color.white, true);
            UiKit.Skin(button, null, "Block");
            icon = UiKit.Glyph(rt, glyph, UiKit.Ink2, 27f);
            icon.rectTransform.anchoredPosition = new Vector2(0f, 3f);
            return button;
        }

        /// <summary>One realm on each side and the portal in the middle, with the crystals of the core around it.</summary>
        private static void BuildMachine(RectTransform hud, GameHud gameHud)
        {
            var bottom = new Vector2(0.5f, 0f);
            var machine = Anchored(hud, "Machine", bottom, bottom, Vector2.zero, new Vector2(1524f, 183f));
            var roots = new RectTransform[2];
            var panels = new Image[2];
            var fills = new UiCubes[2];
            var icons = new Image[2];
            var titles = new TMP_Text[2];
            var essences = new TextMeshProUGUI[2];
            var essenceIcons = new Image[2];
            var states = new TMP_Text[2];
            var belts = new RectTransform[2];
            var runes = new RectTransform[2];
            for (int i = 0; i < 2; i++)
            {
                bool mortal = i == 0;
                var corner = new Vector2(i, 0f);
                var side = Anchored(machine, mortal ? "Mortal" : "Shadow", corner, corner, Vector2.zero, new Vector2(663f, 183f));

                var conveyor = Anchored(side, "Conveyor", corner, corner, Vector2.zero, new Vector2(663f, 106.5f));
                UiKit.Image(conveyor, new Color32(0x0f, 0x0e, 0x17, 0xdb), true);
                var belt = UiKit.Rect(conveyor, "Belt", Vector2.zero, new Vector2(1f, 0f), Vector2.zero, new Vector2(0f, 36f));
                UiBelt.Create(belt, mortal ? 10f : -10f);
                belts[i] = UiKit.Rect(conveyor, "Turrets", Vector2.zero, Vector2.one, new Vector2(18f, 0f), new Vector2(-18f, 0f));
                var roster = belts[i].gameObject.AddComponent<HorizontalLayoutGroup>();
                roster.childControlWidth = roster.childControlHeight = false;
                roster.childForceExpandWidth = true;
                roster.childForceExpandHeight = false;
                roster.childAlignment = TextAnchor.LowerCenter;

                // It goes on under the portal
                var bar = roots[i] = Anchored(side, "Tube", new Vector2(i, 1f), new Vector2(i, 1f), Vector2.zero, new Vector2(699f, 76.5f));
                panels[i] = UiKit.Slab(bar, "Slab", true);
                var row = UiKit.Row(bar, 14f, TextAnchor.MiddleCenter);
                row.padding = mortal ? new RectOffset(22, 86, 9, 16) : new RectOffset(86, 22, 9, 16);
                row.reverseArrangement = !mortal;

                var name = Line(bar, "Name", 10f, TextAnchor.MiddleLeft);
                icons[i] = UiKit.Glyph(name, mortal ? "Tile" : "Turret", UiKit.Ink, 33f);
                titles[i] = UiKit.Title(name, "Title", mortal ? "Tiles" : "Turrets", 37f, TextAlignmentOptions.Left, UiKit.Ink);
                titles[i].textWrappingMode = TextWrappingModes.NoWrap;
                var essence = Line(bar, "Essence", 6f, TextAnchor.MiddleLeft);
                essenceIcons[i] = UiKit.Essence(essence, mortal, 27f);
                essences[i] = Label(essence, "Count", "0", 22f, UiKit.Ink, true);
                essences[i].textWrappingMode = TextWrappingModes.NoWrap;
                UiKit.Size(essences[i], 40f, -1f);

                var tube = UiKit.Fill(bar, "Track");
                UiKit.Image(tube, UiKit.Well);
                UiKit.Size(tube, 0f, 36f, 1f);
                fills[i] = UiCubes.Create(tube, mortal ? "CubeMortal" : "CubeShadow", 13.5f, 6f, mortal ? UiCubes.From.Left : UiCubes.From.Right, false);
                for (int end = 0; end < 2; end++)
                {
                    var cap = UiKit.Rect(tube, "Cap", new Vector2(end, 0f), new Vector2(end, 1f), new Vector2(end * -9f, 0f), new Vector2((1 - end) * 9f, 0f));
                    UiKit.Image(cap, new Color32(0xd9, 0x8a, 0x2b, 255));
                }
                UiKit.Image(UiKit.Rect(tube, "Shine", new Vector2(0f, 1f), Vector2.one, new Vector2(9f, -4.5f), new Vector2(-9f, 0f)), new Color(0.7f, 0.89f, 1f, 0.2f));

                states[i] = UiKit.Text(bar, "State", "0%", 20f, TextAlignmentOptions.Center, UiKit.Ink, true);
                states[i].textWrappingMode = TextWrappingModes.NoWrap;
                UiKit.Size(states[i], 78f, -1f);

                runes[i] = Anchored(side, "Runes", new Vector2(i, 1f), new Vector2(i, 0f), new Vector2(0f, 7.5f), new Vector2(500f, 49.5f));
                UiKit.Row(runes[i], 4.5f, mortal ? TextAnchor.LowerLeft : TextAnchor.LowerRight);
            }

            var gain = UiKit.Text(machine, "Gain", "+0", 24f, TextAlignmentOptions.Center, UiKit.Ink, true);
            gain.rectTransform.anchorMin = gain.rectTransform.anchorMax = bottom;
            gain.rectTransform.sizeDelta = new Vector2(120f, 34f);
            gain.margin = new Vector4(0f, -48f, 0f, 48f); // over the counter, outside the tube
            gain.alpha = 0f;

            var heart = Anchored(hud, "Heart", bottom, bottom, new Vector2(0f, 4.5f), new Vector2(225f, 225f));
            var core = Anchored(heart, "Crystals", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.zero);
            var labelBox = Anchored(heart, "CoreHealth", new Vector2(0.5f, 0.5f), bottom, new Vector2(0f, 162f), new Vector2(102f, 36f));
            var labelBack = UiKit.Box(labelBox, UiKit.Well);
            var label = UiKit.Title(labelBox, "Text", "10/10", 33f, TextAlignmentOptions.Center, UiKit.Ink);
            label.textWrappingMode = TextWrappingModes.NoWrap;

            var shift = UiKit.Fill(heart, "Shift");
            var button = shift.gameObject.AddComponent<Button>();
            button.navigation = new Navigation { mode = Navigation.Mode.None };
            var ring = UiKit.Fill(shift, "Portal");
            var portal = UiPortal.Create(ring, false);
            button.targetGraphic = ring.GetComponent<RawImage>();
            button.targetGraphic.raycastTarget = true;
            var icon = UiKit.Glyph(shift, "Swap", UiKit.Ink, 33f);
            icon.rectTransform.anchoredPosition = new Vector2(0f, 50f);
            var realm = UiKit.Title(shift, "Realm", "Mortal\nRealm", 37f, TextAlignmentOptions.Center, UiKit.Ink);
            realm.lineSpacing = -25f;
            var hint = UiKit.Text(shift, "Hint", "Shift (J)", 18f, TextAlignmentOptions.Center, UiKit.Ink);
            hint.rectTransform.anchoredPosition = new Vector2(0f, -47f);

            var crystals = heart.gameObject.AddComponent<CoreCrystalsUI>();
            Set(crystals, "center", core);
            Set(crystals, "heart", heart);
            Set(crystals, "label", label);
            Set(crystals, "labelBack", labelBack);

            var essenceUi = machine.gameObject.AddComponent<EssencePopupUI>();
            Set(essenceUi, "mortalLabel", essences[0]);
            Set(essenceUi, "shadowLabel", essences[1]);
            Set(essenceUi, "popupLabel", gain);
            Set(Find<WorldSwitchPoints>(), "essenceUI", essenceUi);
            var orbs = Find<EssenceOrbFX>();
            Set(orbs, "essenceUI", essenceUi);
            Set(orbs, "target", essenceIcons[0].rectTransform);
            Set(orbs, "shadowTarget", essenceIcons[1].rectTransform);
            Set(orbs, "blueIcon", UiKit.Sprite("EssenceMortal"));
            Set(orbs, "redIcon", UiKit.Sprite("EssenceShadow"));
            SetColor(orbs, "blueColor", Color.white);
            SetColor(orbs, "redColor", Color.white);

            var world = Find<ShiftingWorldUI>();
            foreach (var unused in new[] { "normalWorldFill", "otherWorldFill", "worldToggleCooldownFill", "meterGraphic", "worldIcon", "uiContainer" }) Set(world, unused, null);
            Set(world, "cooldownRing", shift);
            SetAll(hud.GetComponent<TurretDamageUI>(), "belts", belts);

            SetAll(gameHud, "barRoots", roots);
            SetAll(gameHud, "barPanels", panels);
            SetAll(gameHud, "barFills", fills);
            SetAll(gameHud, "barIcons", icons);
            SetAll(gameHud, "barTitles", titles);
            SetAll(gameHud, "barEssences", essences);
            SetAll(gameHud, "barStates", states);
            SetAll(gameHud, "runes", runes);
            Set(gameHud, "portal", portal);
            Set(gameHud, "shiftButton", button);
            Set(gameHud, "shiftIcon", icon);
            Set(gameHud, "realmText", realm);
            Set(gameHud, "shiftHint", hint);
            button.gameObject.AddComponent<AffinityArrows>();
        }

        private static void BuildMessages(RectTransform hud, GameHud gameHud)
        {
            var center = new Vector2(0.5f, 0.5f);
            var paused = Anchored(hud, "Paused", new Vector2(0.5f, 0.78f), center, Vector2.zero, new Vector2(300f, 117f));
            UiKit.Slab(paused, "Slab");
            UiKit.Title(paused, "Text", "Paused", 70f, TextAlignmentOptions.Center, UiKit.Ink).margin = new Vector4(0f, 0f, 0f, 9f);
            paused.gameObject.SetActive(false);

            var slot = Anchored(hud, "BannerSlot", new Vector2(0.5f, 0.76f), new Vector2(0.5f, 1f), Vector2.zero, Vector2.zero);
            var banner = Anchored(slot, "Banner", new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), Vector2.zero, new Vector2(465f, 150f));
            UiKit.Slab(banner, "Slab");
            banner.gameObject.AddComponent<CanvasGroup>().blocksRaycasts = false;
            var bannerTitle = UiKit.Title(banner, "Title", "Wave 1", 70f, TextAlignmentOptions.Top, UiKit.Ink);
            bannerTitle.margin = new Vector4(0f, 20f, 0f, 0f);
            bannerTitle.textWrappingMode = TextWrappingModes.NoWrap;
            var bannerText = UiKit.Text(banner, "Text", "10 enemies", 23f, TextAlignmentOptions.Bottom, UiKit.Ink2, true);
            bannerText.margin = new Vector4(0f, 0f, 0f, 28f);

            var note = Chip(hud, "Note", new Vector2(0.5f, 0.7f), 0f, 24f, new Color32(0xff, 0xe0, 0x8a, 255), out var noteText);
            var hint = Chip(hud, "PlacementHint", new Vector2(0.5f, 0f), 333f, 20f, UiKit.Ink, out var hintText);

            Set(gameHud, "pausedLabel", paused.gameObject);
            Set(gameHud, "banner", banner);
            Set(gameHud, "bannerTitle", bannerTitle);
            Set(gameHud, "bannerText", bannerText);
            Set(gameHud, "note", note);
            Set(gameHud, "noteText", noteText);
            Set(gameHud, "placementHint", hint);
            Set(gameHud, "placementText", hintText);
        }

        private static GameObject Chip(RectTransform hud, string name, Vector2 anchor, float y, float size, Color color, out TextMeshProUGUI text)
        {
            var box = Anchored(hud, name, anchor, new Vector2(0.5f, 0f), new Vector2(0f, y), Vector2.zero);
            UiKit.Box(box, UiKit.Well);
            UiKit.Row(box, 0f, TextAnchor.MiddleCenter, 27, 14);
            var fit = box.gameObject.AddComponent<ContentSizeFitter>();
            fit.horizontalFit = fit.verticalFit = ContentSizeFitter.FitMode.PreferredSize;
            text = Label(box, "Text", name, size, color, true);
            box.gameObject.SetActive(false);
            return box.gameObject;
        }

        // The run goes on while a tile or turret is chosen, so the cards sit over the dock and not over the whole screen
        private static void BuildChoices(RectTransform hud)
        {
            var world = Find<ShiftingWorldUI>();
            var tiles = Choice(hud, "TileChoice", "Choose a tile", out var tileHeader, out var tileRow);
            var turrets = Choice(hud, "TurretChoice", "Choose a turret", out _, out var turretRow);

            var tileButtons = new Button[5];
            var turretButtons = new Button[5];
            for (int i = 0; i < 5; i++)
            {
                tileButtons[i] = TileCard(tileRow, i);
                turretButtons[i] = TurretCard(turretRow, i);
            }

            var reroll = UiKit.Button(tileHeader, "Reroll", "Reroll (1)", new Vector2(150f, 42f), null);
            UiKit.Size(reroll, 150f, 42f);

            Set(world, "tilePanelRoot", tiles.gameObject);
            Set(world, "turretPanelRoot", turrets.gameObject);
            SetAll(world, "tileButtons", tileButtons);
            SetAll(world, "turretButtons", turretButtons);
            SetAll(world, "tileLabels", Array.Empty<TMP_Text>());
            SetAll(world, "turretLabels", Array.Empty<TMP_Text>());
            Set(world, "tileRerollButton", reroll);
            Set(world, "tileRerollLabel", reroll.GetComponentInChildren<TMP_Text>());
        }

        private static RectTransform Choice(RectTransform hud, string name, string title, out RectTransform header, out RectTransform row)
        {
            var root = Anchored(hud, name, new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(0f, 315f), new Vector2(1500f, 0f));
            root.gameObject.AddComponent<CanvasGroup>();
            root.gameObject.AddComponent<UiSlideIn>();
            var column = UiKit.Column(root, 0f, 0, 0, true);
            column.childForceExpandWidth = false;
            column.childAlignment = TextAnchor.LowerCenter;
            header = UiKit.Fill(root, "Header");
            UiKit.Box(header, UiKit.Well, true);
            UiKit.Row(header, 18f, TextAnchor.MiddleCenter, 24, 10);
            UiKit.Title(header, "Title", title, 36f, TextAlignmentOptions.Left, UiKit.Ink).textWrappingMode = TextWrappingModes.NoWrap;
            Label(header, "Keys", "Number keys", 18f, UiKit.Ink2);
            Gap(root, 10f);
            row = UiKit.Fill(root, "Cards");
            var cards = UiKit.Row(row, 14f, TextAnchor.LowerCenter, 40);
            cards.childForceExpandHeight = true;
            // As wide as the cards that are shown
            var belt = UiKit.Fill(root, "Belt");
            UiKit.Size(belt, -1f, 36f);
            belt.gameObject.AddComponent<UiMatchWidth>().target = row;
            UiBelt.Create(belt, 40f, 0.9f);
            return root;
        }

        private static RectTransform Card(RectTransform row, string name, float width, out Button button)
        {
            var card = UiKit.Fill(row, name);
            button = card.gameObject.AddComponent<Button>();
            button.targetGraphic = UiKit.Image(card, Color.white, true);
            UiKit.Skin(button, "Block", "BlockGold");
            UiKit.Column(card, 7f, 21, 18).padding.bottom = 26;
            var size = UiKit.Size(card, -1f, -1f, 0f);
            size.minWidth = 240f;
            size.preferredWidth = width;
            return card;
        }

        private static RectTransform Art(RectTransform card, float height)
        {
            var art = UiKit.Fill(card, "Art");
            UiKit.Box(art, UiKit.Well);
            UiKit.Size(art, -1f, height);
            var inner = UiKit.Fill(art, "Inner");
            inner.offsetMin = new Vector2(6f, 6f);
            inner.offsetMax = new Vector2(-6f, -6f);
            return inner;
        }

        private static void Head(RectTransform card, float size, out TextMeshProUGUI name, out TextMeshProUGUI level)
        {
            var head = Line(card, "Head", 6f, TextAnchor.MiddleLeft);
            name = UiKit.Title(head, "Name", "Name", size, TextAlignmentOptions.Left, UiKit.Ink);
            UiKit.Size(name, 0f, size, 1f);
            name.textWrappingMode = TextWrappingModes.NoWrap;
            name.enableAutoSizing = true;
            name.fontSizeMax = name.fontSize;
            name.fontSizeMin = 15f;
            var badge = Line(head, "Badge", 0f, TextAnchor.MiddleCenter);
            UiKit.Box(badge, UiKit.Well);
            badge.GetComponent<HorizontalLayoutGroup>().padding = new RectOffset(9, 9, 2, 3);
            level = Label(badge, "Level", "Lv 1", 18f, UiKit.Ink, true);
            level.textWrappingMode = TextWrappingModes.NoWrap;
        }

        /// <summary>Last in the card: its button writes in the first text it finds.</summary>
        private static TextMeshProUGUI KeyBadge(RectTransform card, int i)
        {
            var key = UiKit.Rect(card, "Key", new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(24f, -51f), new Vector2(51f, -24f));
            key.gameObject.AddComponent<LayoutElement>().ignoreLayout = true;
            UiKit.Image(key, UiKit.CardColor);
            return UiKit.Text(key, "Text", (i + 1).ToString(), 18f, TextAlignmentOptions.Center, UiKit.Ink, true);
        }

        private static TextMeshProUGUI FavoredBadge(RectTransform art)
        {
            var plate = UiKit.Rect(art, "Favored", Vector2.one, Vector2.one, new Vector2(-48f, -34f), new Vector2(-4f, -4f));
            UiKit.Box(plate, UiKit.Gold);
            var label = UiKit.Text(plate, "Text", "x3", 20f, TextAlignmentOptions.Center, UiKit.DarkInk, true);
            plate.gameObject.SetActive(false);
            return label;
        }

        private static RectTransform IconLine(RectTransform card, string name, out Image icon, out TextMeshProUGUI label)
        {
            var row = Line(card, name, 9f, TextAnchor.MiddleLeft);
            icon = UiKit.Glyph(row, "Tile", UiKit.Ink2, 25f);
            label = Label(row, "Label", name, 20f, UiKit.Ink2, true);
            return row;
        }

        private static CopiesBarUI Copies(RectTransform parent)
        {
            var root = UiKit.Fill(parent, "Copies");
            UiKit.Column(root, 5f);
            var pips = Line(root, "Pips", 4.5f, TextAnchor.MiddleLeft);
            var label = Label(root, "Label", "1 / 3 copies", 18f, UiKit.Ink2);
            var copies = root.gameObject.AddComponent<CopiesBarUI>();
            Set(copies, "pips", pips);
            Set(copies, "label", label);
            return copies;
        }

        private static Button TileCard(RectTransform row, int i)
        {
            var card = Card(row, "Tile" + i, 285f, out var button);
            var inner = Art(card, 117f);
            var preview = UiKit.Fill(inner, "Preview").gameObject.AddComponent<RawImage>();
            preview.raycastTarget = false;
            preview.gameObject.AddComponent<AspectRatioFitter>().aspectMode = AspectRatioFitter.AspectMode.FitInParent;
            Head(card, 36f, out var name, out var level);
            IconLine(card, "Effect", out var effectIcon, out var effect);
            var cells = Label(card, "Cells", "5 path cells", 18f, UiKit.Ink2);
            var copies = Copies(card);
            KeyBadge(card, i);

            var option = card.gameObject.AddComponent<TileOptionButton>();
            Set(option, "favoredLabel", FavoredBadge(inner));
            Set(option, "button", button);
            Set(option, "preview", preview);
            Set(option, "nameLabel", name);
            Set(option, "levelLabel", level);
            Set(option, "pathLengthLabel", cells);
            Set(option, "effectLabel", effect);
            Set(option, "effectIcon", effectIcon);
            Set(option, "copies", copies);
            return button;
        }

        private static Button TurretCard(RectTransform row, int i)
        {
            var card = Card(row, "Turret" + i, 285f, out var button);
            var inner = Art(card, 117f);
            var preview = UiKit.Image(UiKit.Fill(inner, "Preview"), Color.white);
            preview.preserveAspect = true;
            Head(card, 36f, out var name, out var level);
            IconLine(card, "Affinity", out var affinityIcon, out var affinity);
            var stats = Line(card, "Stats", 6f, TextAnchor.MiddleLeft);
            var damage = Stat(stats, "Sword", null);
            var range = Stat(stats, "Range", null);
            var rate = Stat(stats, "Clock", null);
            var copies = Copies(card);
            KeyBadge(card, i);

            var option = card.gameObject.AddComponent<TurretOptionButton>();
            Set(option, "favoredLabel", FavoredBadge(inner));
            Set(option, "button", button);
            Set(option, "preview", preview);
            Set(option, "nameLabel", name);
            Set(option, "levelLabel", level);
            Set(option, "affinityLabel", affinity);
            Set(option, "affinityIcon", affinityIcon);
            Set(option, "damageLabel", damage);
            Set(option, "rangeLabel", range);
            Set(option, "fireRateLabel", rate);
            Set(option, "copies", copies);
            return button;
        }

        private static TextMeshProUGUI Stat(RectTransform row, string glyph, string name)
        {
            var cell = UiKit.Fill(row, glyph);
            UiKit.Row(cell, 7f, TextAnchor.MiddleLeft);
            UiKit.Size(cell, 0f, -1f, 1f);
            UiKit.Glyph(cell, glyph, UiKit.Ink2, 22f);
            if (name != null) UiKit.Size(Label(cell, "Name", name, 18f, UiKit.Ink2), -1f, -1f, 1f).GetComponent<TMP_Text>().textWrappingMode = TextWrappingModes.NoWrap;
            var value = Label(cell, "Value", "0", 20f, UiKit.Ink, true);
            value.textWrappingMode = TextWrappingModes.NoWrap;
            return value;
        }

        private static void BuildTurretPanel(RectTransform hud)
        {
            var panel = Anchored(hud, "TurretPanel", Vector2.zero, Vector2.zero, new Vector2(18f, 252f), new Vector2(387f, 0f));
            UiKit.Slab(panel, "Slab", true);
            UiKit.Column(panel, 9f, 21, 21, true).padding.bottom = 28;

            var head = Line(panel, "Head", 15f, TextAnchor.MiddleLeft);
            var art = UiKit.Fill(head, "Art");
            UiKit.Box(art, UiKit.Well);
            UiKit.Size(art, 117f, 117f);
            var icon = UiKit.Image(UiKit.Fill(art, "Icon"), Color.white);
            icon.rectTransform.offsetMin = new Vector2(6f, 6f);
            icon.rectTransform.offsetMax = new Vector2(-6f, -6f);
            icon.preserveAspect = true;
            var info = UiKit.Fill(head, "Info");
            UiKit.Column(info, 6f);
            UiKit.Size(info, 0f, -1f, 1f);
            Head(info, 40f, out var name, out var level);
            var copies = Copies(info);

            var close = UiKit.Rect(panel, "Close", Vector2.one, Vector2.one, new Vector2(-40f, -40f), new Vector2(-13f, -13f));
            close.gameObject.AddComponent<LayoutElement>().ignoreLayout = true;
            var closeButton = close.gameObject.AddComponent<Button>();
            closeButton.targetGraphic = UiKit.Image(close, UiKit.Ink2, true);
            ((Image)closeButton.targetGraphic).sprite = UiKit.Sprite("Close");

            var realms = Line(panel, "Realms", 4.5f, TextAnchor.MiddleLeft);
            var boxes = new Image[2];
            var realmIcons = new Image[2];
            var realmDamage = new TMP_Text[2];
            var realmDealt = new TMP_Text[2];
            for (int i = 0; i < 2; i++)
            {
                var cell = UiKit.Fill(realms, i == 0 ? "Mortal" : "Shadow");
                boxes[i] = UiKit.Box(cell, UiKit.Well);
                UiKit.Row(cell, 10f, TextAnchor.MiddleLeft, 12, 9);
                UiKit.Size(cell, 0f, -1f, 1f);
                realmIcons[i] = UiKit.Essence(cell, i == 0, 30f);
                var texts = UiKit.Fill(cell, "Texts");
                UiKit.Column(texts, 0f);
                Label(texts, "Name", i == 0 ? "Mortal" : "Shadow", 18f, UiKit.Ink2);
                realmDamage[i] = Label(texts, "Damage", "0", 26f, UiKit.Ink, true);
                realmDealt[i] = Label(texts, "Dealt", "0 dealt", 18f, UiKit.Ink2);
                realmDealt[i].textWrappingMode = TextWrappingModes.NoWrap;
            }
            var stats = Line(panel, "Stats", 4.5f, TextAnchor.MiddleLeft);
            var range = Stat(stats, "Range", "Range");
            var rate = Stat(stats, "Clock", "Rate");
            foreach (Transform cell in stats)
            {
                UiKit.Box((RectTransform)cell, UiKit.Well);
                cell.GetComponent<HorizontalLayoutGroup>().padding = new RectOffset(12, 12, 9, 9);
            }
            var extra = Label(panel, "Extra", "Synergy", 18f, UiKit.Good);

            var target = UiKit.Fill(panel, "Target");
            UiKit.Column(target, 4.5f);
            Label(target, "Label", "Target", 18f, UiKit.Ink2);
            string[] modes = { "Close enemy", "Far enemy", "More health", "Less health" };
            var buttons = new Button[modes.Length];
            for (int r = 0; r < 2; r++)
            {
                var row = Line(target, "Row" + r, 4.5f, TextAnchor.MiddleLeft);
                for (int c = 0; c < 2; c++)
                {
                    int i = r * 2 + c;
                    buttons[i] = UiKit.Button(row, modes[i], modes[i], new Vector2(170f, 50f), null);
                    UiKit.Size(buttons[i], 0f, 50f, 1f);
                    buttons[i].GetComponentInChildren<TMP_Text>().fontSize = 18f;
                }
            }
            var remove = UiKit.Button(panel, "Remove", "Remove", new Vector2(348f, 57f), null);
            UiKit.Size(remove, -1f, 57f);

            var ui = Find<TurretInfoPanel>();
            Set(ui, "panelRoot", panel.gameObject);
            Set(ui, "nameText", name);
            Set(ui, "levelText", level);
            Set(ui, "copies", copies);
            Set(ui, "icon", icon);
            Set(ui, "realmText", null);
            Set(ui, "damageText", null);
            SetAll(ui, "realmBoxes", boxes);
            SetAll(ui, "realmIcons", realmIcons);
            SetAll(ui, "realmDamage", realmDamage);
            SetAll(ui, "realmDealt", realmDealt);
            Set(ui, "closeButton", closeButton);
            Set(ui, "rangeText", range);
            Set(ui, "fireRateText", rate);
            Set(ui, "extraInfoText", extra);
            Set(ui, "targetSection", target.gameObject);
            SetAll(ui, "targetModeButtons", buttons);
            Set(ui, "removeButton", remove);
            panel.gameObject.SetActive(false);
        }

        private static void BuildBoss(RectTransform hud)
        {
            var root = Anchored(hud, "BossBar", new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(0f, -72f), new Vector2(720f, 84f));
            var track = UiKit.Rect(root, "Track", Vector2.zero, new Vector2(1f, 0f), Vector2.zero, new Vector2(0f, 33f));
            var cubes = UiKit.Bar(track, "CubeThreat");
            var head = Anchored(root, "Head", new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), Vector2.zero, new Vector2(0f, 54f));
            UiKit.Box(head, UiKit.Well);
            UiKit.Row(head, 14f, TextAnchor.MiddleCenter, 24, 6);
            head.gameObject.AddComponent<ContentSizeFitter>().horizontalFit = ContentSizeFitter.FitMode.PreferredSize;
            UiKit.Glyph(head, "Skull", new Color32(0xff, 0x6d, 0x70, 255), 33f);
            var name = UiKit.Title(head, "Name", "Boss", 40f, TextAlignmentOptions.Left, UiKit.Ink);
            var value = Label(head, "Value", "0 / 0", 20f, UiKit.Ink2, true);
            name.textWrappingMode = value.textWrappingMode = TextWrappingModes.NoWrap;
            root.gameObject.SetActive(false);

            var boss = Find<BossFeedback>();
            Set(boss, "healthBarRoot", root);
            Set(boss, "healthBarFill", null);
            Set(boss, "healthBarCubes", cubes);
            Set(boss, "healthBarName", name);
            Set(boss, "healthBarValue", value);
            Set(boss, "font", UiKit.Font);
        }

        private static void BuildModifierPanel(RectTransform hud)
        {
            var holder = UiKit.Fill(hud, "ModifierChoice");
            var panel = UiKit.Fill(holder, "Panel");
            var dim = UiKit.Image(panel, new Color(0.035f, 0.03f, 0.06f, 0.76f), true);
            var center = new Vector2(0.5f, 0.5f);
            var row = Anchored(panel, "Cards", center, center, new Vector2(0f, -21f), Vector2.zero);
            UiKit.Row(row, 45f, TextAnchor.MiddleCenter);
            var fit = row.gameObject.AddComponent<ContentSizeFitter>();
            fit.horizontalFit = fit.verticalFit = ContentSizeFitter.FitMode.PreferredSize;

            // Over the chains
            var header = Anchored(panel, "Header", center, center, new Vector2(0f, 396f), Vector2.zero);
            UiKit.Box(header, UiKit.Well);
            var headerColumn = UiKit.Column(header, 0f, 42, 14, true);
            headerColumn.childAlignment = TextAnchor.UpperCenter;
            headerColumn.childForceExpandWidth = false;
            header.GetComponent<ContentSizeFitter>().horizontalFit = ContentSizeFitter.FitMode.PreferredSize;
            var title = UiKit.Title(header, "Title", "Choose a modifier", 63f, TextAlignmentOptions.Center, UiKit.Ink);
            Label(header, "Sub", "It stays active for the rest of the run.", 22f, UiKit.Ink2);

            var peekRect = Anchored(panel, "SeeBoard", center, center, new Vector2(0f, -435f), new Vector2(0f, 69f));
            var peek = peekRect.gameObject.AddComponent<Button>();
            peek.targetGraphic = UiKit.Image(peekRect, Color.white, true);
            UiKit.Skin(peek, "Block", "BlockHover");
            UiKit.Row(peekRect, 14f, TextAnchor.MiddleCenter).padding = new RectOffset(24, 24, 8, 16);
            peekRect.gameObject.AddComponent<ContentSizeFitter>().horizontalFit = ContentSizeFitter.FitMode.PreferredSize;
            UiKit.Glyph(peekRect, "Eye", UiKit.Ink, 33f);
            var peekLabel = Label(peekRect, "Label", "See the board", 22f, UiKit.Ink, true);
            peekLabel.textWrappingMode = TextWrappingModes.NoWrap;
            var peekKey = UiKit.Fill(peekRect, "Key");
            UiKit.Size(peekKey, 33f, 33f);
            UiKit.Box(peekKey, UiKit.Well);
            UiKit.Text(peekKey, "Text", "V", 18f, TextAlignmentOptions.Center, UiKit.Ink, true);
            panel.gameObject.SetActive(false);

            var prefab = BuildModifierCard();
            var selection = holder.gameObject.AddComponent<ModifierPanelSelection>();
            Set(selection, "panel", panel.gameObject);
            Set(selection, "cardContainer", row);
            Set(selection, "cardNormalWorldPrefab", prefab);
            Set(selection, "titleText", title);
            Set(selection, "dim", dim);
            Set(selection, "header", header.gameObject);
            Set(selection, "peekButton", peek);
            Set(selection, "peekLabel", peekLabel);
            foreach (var trigger in new MonoBehaviour[] { Find<ModifierWaveTrigger>(), Find<LegendaryTrigger>() })
                if (trigger != null) Set(trigger, "panel", selection);
        }

        /// <summary>The root keeps the place in the row and the body hangs from it, so it can go up and down.</summary>
        private static GameObject BuildModifierCard()
        {
            const float width = 360f, height = 612f;
            var root = new GameObject("ModifierCard", typeof(RectTransform));
            var rootRect = (RectTransform)root.transform;
            rootRect.sizeDelta = new Vector2(width, height);
            UiKit.Size(rootRect, width, height);
            var body = UiKit.Fill(rootRect, "Body");

            for (int i = 0; i < 2; i++)
            {
                var chain = UiKit.Rect(body, "Chain", new Vector2(i, 1f), new Vector2(i, 1f), Vector2.zero, Vector2.zero);
                chain.pivot = new Vector2(i, 0f);
                chain.sizeDelta = new Vector2(22.5f, 1620f);
                chain.anchoredPosition = new Vector2(i == 0 ? 36f : -36f, -4.5f);
                var links = UiKit.Image(chain, Color.white);
                links.sprite = UiKit.Sprite("Chain");
                links.type = Image.Type.Tiled;
                links.pixelsPerUnitMultiplier = 1f / VoxelArt.Block;
            }

            var card = UiKit.Fill(body, "Card");
            var button = card.gameObject.AddComponent<Button>();
            button.targetGraphic = UiKit.Image(card, Color.white, true);
            UiKit.Skin(button, "SlabMortal", "SlabGold");
            var layout = UiKit.Column(card, 0f);
            layout.padding = new RectOffset(27, 27, 27, 45);
            layout.childAlignment = TextAnchor.UpperCenter;
            layout.childForceExpandWidth = false;

            var kind = Label(card, "Kind", "Mortal Realm", 22f, UiKit.NormalColor, true);
            Gap(card, 12f);
            var stone = UiKit.Fill(card, "Rune");
            UiKit.Size(stone, 153f, 153f);
            var stoneImage = UiKit.Image(stone, UiKit.NormalColor);
            stoneImage.sprite = UiKit.Sprite("RuneStone");
            var icon = UiKit.Glyph(stone, "Core", UiKit.NormalColor, 99f);
            Gap(card, 12f);
            var name = Label(card, "Name", "Modifier", 22f, UiKit.Ink2, true);
            var number = UiKit.Title(card, "Number", "+20%", 85f, TextAlignmentOptions.Center, UiKit.Gold);
            number.margin = new Vector4(0f, -6f, 0f, -9f);
            var label = UiKit.Title(card, "Label", "Tile bar speed", 36f, TextAlignmentOptions.Center, UiKit.Ink);
            label.lineSpacing = -20f;
            var more = Label(card, "More", "What else it does", 21f, UiKit.Ink2);
            more.margin = new Vector4(0f, 6f, 0f, 0f);
            Gap(card, 12f);
            var cost = UiKit.Fill(card, "Cost");
            UiKit.Box(cost, Color.Lerp(UiKit.Well, UiKit.Penalty, 0.24f));
            UiKit.Row(cost, 0f, TextAnchor.MiddleCenter, 18, 5);
            var costText = Label(cost, "Text", "-1 tile option", 22f, UiKit.Penalty, true);

            var space = UiKit.Fill(card, "Space");
            space.gameObject.AddComponent<LayoutElement>().flexibleHeight = 1f;
            var total = Label(card, "Total", "With your runes: +35%", 20f, UiKit.Ink2);
            total.margin = new Vector4(0f, 0f, 0f, 7f);
            var targets = Line(card, "Targets", 4.5f, TextAnchor.MiddleCenter);
            var none = Label(card, "NoTargets", "You have none yet", 20f, UiKit.Penalty, true);
            foreach (var text in new[] { kind, name, more, total, none }) text.alignment = TextAlignmentOptions.Center;

            var key = UiKit.Rect(card, "Key", new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(-31.5f, -22.5f), new Vector2(31.5f, 22.5f));
            key.gameObject.AddComponent<LayoutElement>().ignoreLayout = true;
            var keyPlate = UiKit.Box(key, UiKit.NormalColor);
            var keyText = UiKit.Title(key, "Text", "1", 36f, TextAlignmentOptions.Center, UiKit.DarkInk);

            var sparkles = Anchored(card, "Sparkles", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(width, height));
            sparkles.gameObject.AddComponent<LayoutElement>().ignoreLayout = true;
            sparkles.gameObject.AddComponent<LegendaryCardFX>();
            sparkles.gameObject.SetActive(false);
            var light = UiKit.Fill(card, "Light");
            light.gameObject.AddComponent<LayoutElement>().ignoreLayout = true;
            UiKit.Box(light, new Color(1f, 1f, 1f, 0.12f));
            light.gameObject.SetActive(false);

            var ui = root.AddComponent<ModifierCardUI>();
            Set(ui, "body", body);
            Set(ui, "button", button);
            Set(ui, "kindText", kind);
            Set(ui, "runeStone", stoneImage);
            Set(ui, "iconImage", icon);
            Set(ui, "nameText", name);
            Set(ui, "numberText", number);
            Set(ui, "labelText", label);
            Set(ui, "moreText", more);
            Set(ui, "costChip", cost.gameObject);
            Set(ui, "costText", costText);
            Set(ui, "totalText", total);
            Set(ui, "targets", targets);
            Set(ui, "noTargets", none.gameObject);
            Set(ui, "keyPlate", keyPlate);
            Set(ui, "keyText", keyText);
            Set(ui, "sparkles", sparkles.gameObject);
            Set(ui, "chosenLight", light.gameObject);
            var prefab = PrefabUtility.SaveAsPrefabAsset(root, CardPrefabPath);
            UnityEngine.Object.DestroyImmediate(root);
            return prefab;
        }

        // ---------------------------------------------------------------- panels that keep their layout

        private static void StyleOtherPanels(RectTransform ui, Transform canvas)
        {
            var popup = (RectTransform)ui.Find("Button");
            popup.anchorMin = popup.anchorMax = popup.pivot = Vector2.one;
            popup.anchoredPosition = new Vector2(-378f, -18f);
            Style(popup.GetComponent<Button>(), false);
            // Under the HUD, so the modifier choice covers it
            popup.SetSiblingIndex(1);

            var arrows = new SerializedObject(Find<ShiftingWorldUI>()).FindProperty("exitButtonPrefab").objectReferenceValue as GameObject;
            Style(arrows.GetComponent<Button>(), false);
            ((RectTransform)arrows.transform).sizeDelta = new Vector2(108f, 60f);
            EditorUtility.SetDirty(arrows);

            var pause = ui.Find("PausePanel");
            Dim(pause);
            var oldBox = pause.Find("Box");
            if (oldBox != null) UnityEngine.Object.DestroyImmediate(oldBox.gameObject);
            StylePanels(ui.Find("PausePanel"), ui.Find("EnemyInfoPanel"), ui.Find("TutorialPanel"), canvas.Find("UI-Tutorial"));
            StyleOptionPanels(canvas);

            var box = Anchored(pause, "Box", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, 50f), new Vector2(630f, 570f));
            box.gameObject.AddComponent<LayoutElement>().ignoreLayout = true;
            box.SetAsFirstSibling();
            UiKit.Slab(box, "Slab");
            UiKit.Title(box, "Title", "Paused", 63f, TextAlignmentOptions.Top, UiKit.Ink).margin = new Vector4(0f, 30f, 0f, 0f);
            foreach (var button in pause.GetComponentsInChildren<Button>(true)) ((RectTransform)button.transform).sizeDelta = new Vector2(540f, 84f);
        }

        /// <summary>The menu scene has the same three panels.</summary>
        internal static void StyleOptionPanels(Transform canvas)
        {
            AddReduceFlashes(canvas.Find("ScreenPanel/Btn_Panel"));
            StylePanels(canvas.Find("OptionsMenu"), canvas.Find("AudioPanel"), canvas.Find("ScreenPanel"));
        }

        /// <summary>Third row of the Screen panel, under the resolution.</summary>
        private static void AddReduceFlashes(Transform rows)
        {
            const string labelName = "ReduceFlashesText", toggleName = "ReduceFlashes";
            foreach (var name in new[] { labelName, toggleName })
                if (rows.Find(name) != null) UnityEngine.Object.DestroyImmediate(rows.Find(name).gameObject);

            RectTransform mode = (RectTransform)rows.Find("Text (TMP)"), resolution = (RectTransform)rows.Find("Text (TMP) (1)"), dropdown = (RectTransform)rows.Find("resolution");
            var label = UnityEngine.Object.Instantiate(resolution.gameObject, rows).GetComponent<TMP_Text>();
            label.name = labelName;
            label.text = "Reduce flashes";
            label.rectTransform.anchoredPosition += resolution.anchoredPosition - mode.anchoredPosition;

            var box = UiKit.Rect(rows, toggleName, dropdown.anchorMin, dropdown.anchorMax, Vector2.zero, Vector2.zero);
            box.sizeDelta = new Vector2(49.5f, 49.5f);
            box.anchoredPosition = dropdown.anchoredPosition + new Vector2(0f, resolution.anchoredPosition.y - mode.anchoredPosition.y);
            var toggle = box.gameObject.AddComponent<Toggle>();
            toggle.targetGraphic = UiKit.Box(box, UiKit.Well, true);
            toggle.graphic = UiKit.Glyph(box, "Check", UiKit.Gold, 33f);
            toggle.navigation = new Navigation { mode = Navigation.Mode.None };
            toggle.isOn = false;
            box.gameObject.AddComponent<ReduceFlashesToggle>();
        }

        /// <summary>What the tile preview shows over a reward zone.</summary>
        private static void SetRewardIcons() => Edit(Find<RewardZoneSystem>(), "icons", list =>
        {
            var icons = new[] { (RewardType.FreeCopy, "Cards"), (RewardType.BarSurge, "Bolt"), (RewardType.ExtraModifierPick, "Core") };
            list.arraySize = icons.Length;
            for (int i = 0; i < icons.Length; i++)
            {
                list.GetArrayElementAtIndex(i).FindPropertyRelative("type").intValue = (int)icons[i].Item1;
                list.GetArrayElementAtIndex(i).FindPropertyRelative("sprite").objectReferenceValue = UiKit.Sprite(icons[i].Item2);
            }
        });

        private static void StylePanels(params Transform[] panels)
        {
            foreach (var t in panels)
            {
                if (t == null)
                {
                    Debug.LogWarning("[GameUI] Falta uno de los paneles de pausa, opciones o tutorial");
                    continue;
                }
                foreach (var image in t.GetComponentsInChildren<Image>(true))
                {
                    if (image.name is "Panel" or "Btn_Panel") image.enabled = false;
                    else if ((image.transform == t && t.name != "PausePanel") || image.name is "Background" && image.transform.parent == t) UiKit.Slab(image, "Slab").color = Color.white;
                }
                foreach (var text in t.GetComponentsInChildren<TMP_Text>(true))
                {
                    text.font = UiKit.Font;
                    text.color = UiKit.Ink;
                }
                foreach (var button in t.GetComponentsInChildren<Button>(true)) Style(button, button.name is "Resume Button" or "ContinueBttn");
                foreach (var slider in t.GetComponentsInChildren<Slider>(true))
                {
                    UiKit.Round(slider.transform.Find("Background").GetComponent<Image>()).color = UiKit.Well;
                    var fill = slider.fillRect.GetComponent<Image>();
                    fill.color = Color.white;
                    UiCubes.Dress(fill, "CubeGold", 18f);
                    var handle = slider.handleRect.GetComponent<Image>();
                    handle.sprite = UiKit.Sprite("White");
                    handle.color = UiKit.Ink;
                }
                foreach (var dropdown in t.GetComponentsInChildren<TMP_Dropdown>(true))
                {
                    UiKit.Slab(dropdown.GetComponent<Image>(), "Block").color = Color.white;
                    foreach (var image in dropdown.template.GetComponentsInChildren<Image>(true))
                        if (image.name is "Template" or "Item Background") image.color = UiKit.CardColor;
                }
            }
        }

        internal static void Dim(Transform t)
        {
            var image = t.GetComponent<Image>();
            image.sprite = null;
            image.color = new Color(0.03f, 0.03f, 0.06f, 0.78f);
        }

        internal static void Style(Button button, bool primary)
        {
            if (button.TryGetComponent<Animator>(out var animator)) animator.enabled = false;
            var image = button.GetComponent<Image>();
            button.targetGraphic = image;
            UiKit.Skin(button, primary ? "Gold" : "Block", primary ? "GoldHover" : "BlockHover");
            foreach (var label in button.GetComponentsInChildren<TMP_Text>(true))
            {
                label.font = UiKit.Font;
                label.fontStyle = FontStyles.Bold;
                label.color = primary ? UiKit.DarkInk : UiKit.Ink;
            }
        }

        // ---------------------------------------------------------------- pieces

        private static RectTransform Anchored(Transform parent, string name, Vector2 anchor, Vector2 pivot, Vector2 position, Vector2 size)
        {
            var rt = UiKit.Rect(parent, name, anchor, anchor, Vector2.zero, Vector2.zero);
            rt.pivot = pivot;
            rt.sizeDelta = size;
            rt.anchoredPosition = position;
            return rt;
        }

        private static RectTransform Line(RectTransform parent, string name, float spacing, TextAnchor align)
        {
            var rt = UiKit.Fill(parent, name);
            UiKit.Row(rt, spacing, align);
            return rt;
        }

        private static TextMeshProUGUI Label(RectTransform parent, string name, string text, float size, Color color, bool bold = false) =>
            UiKit.Text(parent, name, text, size, TextAlignmentOptions.Left, color, bold);

        private static void Gap(RectTransform parent, float height) => UiKit.Size(UiKit.Fill(parent, "Gap"), -1f, height);

        private static T Find<T>() where T : Component => UnityEngine.Object.FindFirstObjectByType<T>(FindObjectsInactive.Include);

        private static void Set(UnityEngine.Object target, string field, UnityEngine.Object value) => Edit(target, field, p => p.objectReferenceValue = value);
        private static void SetColor(UnityEngine.Object target, string field, Color value) => Edit(target, field, p => p.colorValue = value);

        private static void SetAll<T>(UnityEngine.Object target, string field, T[] values) where T : UnityEngine.Object => Edit(target, field, p =>
        {
            p.arraySize = values.Length;
            for (int i = 0; i < values.Length; i++) p.GetArrayElementAtIndex(i).objectReferenceValue = values[i];
        });

        private static void Edit(UnityEngine.Object target, string field, Action<SerializedProperty> edit)
        {
            var so = new SerializedObject(target);
            var p = so.FindProperty(field);
            if (p == null) throw new InvalidOperationException($"{target.GetType().Name} no tiene el campo {field}");
            edit(p);
            so.ApplyModifiedPropertiesWithoutUndo();
            EditorUtility.SetDirty(target);
        }

        [MenuItem("Shadow Realms/Voxel/Rearmar solo la UI (sin íconos)")]
        public static void Rebuild()
        {
            ImportSprites();
            BuildScene();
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
    }
}
#endif
