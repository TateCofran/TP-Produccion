#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Animations;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

namespace ShadowRealms.Editor.Voxel
{
    /// <summary>
    /// Santuarios, guarida, decorado y estética de cada zona, enemigos de las zonas 4 y 5 y jefe final.
    /// Los textos, tiempos y colores son los de EnemyStudio (shrines.js, zones.js y powers.js).
    /// Se puede volver a correr: actualiza lo que ya existe. Los datos de los enemigos y las oleadas solo se crean si faltan.
    /// </summary>
    public static class ZoneInstaller
    {
        private const string AnimDir = "Assets/Animations/Voxel";
        private const string ShrinePrefabs = "Assets/Prefabs/Shrines";
        private const string PropPrefabs = "Assets/Prefabs/Props";
        private const string MaterialDir = "Assets/Materials/Voxel/Zones";
        private const string LooksPath = "Assets/Scriptable Object/Zones/ZoneLooks.asset";
        private const string EnemyDataDir = "Assets/Scriptable Object/Enemies";
        private const string EnemyPrefabDir = "Assets/Prefabs/Enemies";
        private const string WaveListPath = "Assets/Scriptable Object/Wave/WaveList.asset";
        private const string ScenePath = "Assets/Scenes/GameScene.unity";

        [MenuItem("Shadow Realms/Voxel/Instalar zonas, santuarios y jefe final")]
        public static void Run()
        {
            foreach (var dir in new[] { AnimDir, ShrinePrefabs, PropPrefabs, MaterialDir, Path.GetDirectoryName(LooksPath) }) VoxelUnityInstaller.EnsureDir(dir);
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
            var props = BuildProps();
            var shrines = BuildShrines();
            var looks = BuildLooks(props);
            var enemies = BuildEnemies();
            AddWaves();
            InstallScene(shrines, looks, enemies);
            AssetDatabase.SaveAssets();
            Debug.Log($"[ZoneInstaller] Santuarios={shrines.Count}/5 | Decorado={props.Count}/15 | Zonas={looks.zones.Length}/6 | Enemigos={enemies.Count}/13");
        }

        // =====================================================================
        // DECORADO
        // =====================================================================
        private static Dictionary<string, GameObject> BuildProps()
        {
            var result = new Dictionary<string, GameObject>();
            foreach (var path in Directory.GetFiles("Assets/Models/Props", "Prop*.glb").Select(p => p.Replace('\\', '/')))
            {
                string id = Path.GetFileNameWithoutExtension(path);
                var clips = VoxelUnityInstaller.ExtractGenericClips(id, path, new HashSet<string> { "Idle" });
                var controller = clips.Count > 0 ? VoxelUnityInstaller.BuildSimpleLoopController(id, clips) : null;
                var root = new GameObject(id);
                try
                {
                    var visual = AddModel(path, root.transform, controller);
                    foreach (var r in visual.GetComponentsInChildren<Renderer>(true)) r.shadowCastingMode = ShadowCastingMode.Off;
                    result[id.Substring(4)] = PrefabUtility.SaveAsPrefabAsset(root, $"{PropPrefabs}/{id}.prefab");
                }
                finally { UnityEngine.Object.DestroyImmediate(root); }
            }
            return result;
        }

        private static GameObject AddModel(string path, Transform parent, RuntimeAnimatorController controller)
        {
            var visual = (GameObject)PrefabUtility.InstantiatePrefab(AssetDatabase.LoadAssetAtPath<GameObject>(path), parent);
            visual.name = "Visual_Voxel";
            VoxelUnityInstaller.DisableLegacyAnimationComponents(visual);
            if (controller == null) return visual;
            var animator = VoxelUnityInstaller.EnsureComponent<Animator>(visual);
            animator.runtimeAnimatorController = controller;
            animator.cullingMode = AnimatorCullingMode.CullUpdateTransforms;
            return visual;
        }

        // =====================================================================
        // SANTUARIOS Y GUARIDA
        // =====================================================================
        private struct ShrineSpec
        {
            public ShrineKind Kind;
            public string Id, Name, Effect, Activated;
            public string Color;
        }

        private static readonly ShrineSpec[] ShrineSpecs =
        {
            new() { Kind = ShrineKind.Forge, Id = "ShrineForge", Name = "Forge", Effect = "Turrets nearby: +50% damage", Activated = "Forge lit: turrets nearby deal 50% more damage", Color = "#ff8a2a" },
            new() { Kind = ShrineKind.Watchtower, Id = "ShrineWatchtower", Name = "Watchtower", Effect = "Turrets nearby: +30% range. Clears the fog around it", Activated = "Watchtower lit: turrets nearby reach 30% further", Color = "#5cd8ff" },
            new() { Kind = ShrineKind.Graveyard, Id = "ShrineGraveyard", Name = "Graveyard", Effect = "Enemies that die nearby give double essence", Activated = "Graveyard awake: deaths nearby give double essence", Color = "#4dffa0" },
            new() { Kind = ShrineKind.Obelisk, Id = "ShrineObelisk", Name = "Obelisk", Effect = "Turrets nearby keep their realm bonus in both realms", Activated = "Obelisk awake: turrets nearby work in both realms", Color = "#c07cff" },
            new() { Kind = ShrineKind.BossLair, Id = "BossLair", Name = "Boss Lair", Effect = "Reach it before the boss and the boss loses 25% health", Activated = "Lair raided: the next boss comes out with 25% less health", Color = "#ff4a4a" },
        };

        /// <summary>Luces que apagadas no son del gris común. Las que se desvanecen conservan su color.</summary>
        private static readonly (string light, string color, bool fade)[] Cold =
        {
            ("Coal", "#1d1a22", false), ("Mouth", "#16141b", false), ("Heat0", "#8f99ab", false), ("Heat1", "#8f99ab", false), ("Heat2", "#8f99ab", false),
            ("Ray", "#28b4ff", true), ("Essence0", "#3aa8ff", true), ("Essence1", "#f0143c", true), ("Pulse", "#e0b0ff", true), ("Eyes", "#16141b", false),
        };

        private static List<(ShrineSpec spec, GameObject prefab)> BuildShrines()
        {
            var ground = BuildGroundMesh();
            var result = new List<(ShrineSpec, GameObject)>();
            foreach (var spec in ShrineSpecs)
            {
                string glb = $"Assets/Models/Shrines/{spec.Id}.glb";
                if (AssetDatabase.LoadAssetAtPath<GameObject>(glb) == null) { Debug.LogError($"[ZoneInstaller] Falta {glb}"); continue; }
                var root = new GameObject(spec.Id);
                try
                {
                    AddGround(root.transform, ground);
                    var visual = AddModel(glb, root.transform, BuildShrineController(spec.Id, glb));
                    visual.transform.localPosition = new Vector3(0f, 0.5f, 0f);
                    visual.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
                    visual.transform.localScale = Vector3.one * 0.5f;
                    foreach (var r in visual.GetComponentsInChildren<Renderer>(true))
                        if (r.name.Contains("_Frame") || Cold.Any(c => c.fade && r.sharedMaterial != null && r.sharedMaterial.name.EndsWith(c.light))) r.shadowCastingMode = ShadowCastingMode.Off;

                    var so = new SerializedObject(root.AddComponent<Shrine>());
                    so.FindProperty("kind").enumValueIndex = (int)spec.Kind;
                    so.FindProperty("animator").objectReferenceValue = visual.GetComponent<Animator>();
                    so.FindProperty("modelId").stringValue = spec.Id;
                    var cold = so.FindProperty("coldLights");
                    cold.arraySize = Cold.Length;
                    for (int i = 0; i < Cold.Length; i++)
                    {
                        var item = cold.GetArrayElementAtIndex(i);
                        item.FindPropertyRelative("light").stringValue = Cold[i].light;
                        item.FindPropertyRelative("color").colorValue = Hex(Cold[i].color);
                        item.FindPropertyRelative("fade").boolValue = Cold[i].fade;
                    }
                    so.ApplyModifiedPropertiesWithoutUndo();
                    result.Add((spec, PrefabUtility.SaveAsPrefabAsset(root, $"{ShrinePrefabs}/{spec.Id}.prefab")));
                }
                finally { UnityEngine.Object.DestroyImmediate(root); }
            }
            return result;
        }

        /// <summary>Las 25 celdas de pasto del claro en una sola malla: liso donde va el modelo, variaciones en el borde.</summary>
        private static Mesh BuildGroundMesh()
        {
            var cell = AssetDatabase.LoadAssetAtPath<GameObject>(GrassVariantInstaller.PrefabPath).GetComponent<GrassCellVariant>();
            var parts = new List<CombineInstance>();
            for (int x = -2; x <= 2; x++)
                for (int z = -2; z <= 2; z++)
                {
                    bool inside = Mathf.Abs(x) < 2 && Mathf.Abs(z) < 2;
                    int index = GrassCellVariant.Choose(x + 7, z + 3, cell.Variants.Length, inside ? 1f : 0.45f, out int turns);
                    var mesh = index >= 0 && !inside ? cell.Variants[index] : cell.Plain;
                    parts.Add(new CombineInstance { mesh = mesh, transform = Matrix4x4.TRS(new Vector3(x * 2f, 0f, z * 2f), Quaternion.Euler(0f, turns * 90f, 0f), Vector3.one) });
                }
            const string path = "Assets/Models/Shrines/ShrineGround.asset";
            var ground = AssetDatabase.LoadAssetAtPath<Mesh>(path);
            bool isNew = ground == null;
            if (isNew) ground = new Mesh();
            ground.Clear();
            ground.name = "ShrineGround";
            ground.indexFormat = IndexFormat.UInt32;
            ground.CombineMeshes(parts.ToArray(), true, true);
            ground.RecalculateBounds();
            if (isNew) AssetDatabase.CreateAsset(ground, path);
            else EditorUtility.SetDirty(ground);
            return ground;
        }

        private static void AddGround(Transform root, Mesh mesh)
        {
            var grass = new GameObject("Ground", typeof(MeshFilter), typeof(MeshRenderer));
            grass.transform.SetParent(root, false);
            grass.transform.localPosition = new Vector3(0f, 0.31f, 0f); // como Visual_Voxel en CellPrefab
            grass.transform.localScale = Vector3.one * 0.5f;
            grass.GetComponent<MeshFilter>().sharedMesh = mesh;
            grass.GetComponent<MeshRenderer>().sharedMaterial = AssetDatabase.LoadAssetAtPath<Material>($"{TerrainInstaller.Dir}/M_Terrain_Grass.mat");

            var rock = GameObject.CreatePrimitive(PrimitiveType.Cube);
            UnityEngine.Object.DestroyImmediate(rock.GetComponent<Collider>());
            rock.name = "Rock";
            rock.transform.SetParent(root, false);
            rock.transform.localPosition = new Vector3(0f, -0.09f, 0f);
            rock.transform.localScale = new Vector3(4.99f, 0.81f, 4.99f);
            rock.GetComponent<MeshRenderer>().sharedMaterial = AssetDatabase.LoadAssetAtPath<Material>("Assets/Materials/Voxel/M_Voxel_SubRock.mat");
        }

        /// <summary>
        /// Capa 0: dormido, se enciende, funciona, se apaga y se derrumba. Capa 1: las llamas, que son una mecha de cuadros,
        /// siguen su propio ritmo y no se cortan ni se mezclan al pasar de un estado al otro.
        /// </summary>
        private static AnimatorController BuildShrineController(string id, string glb)
        {
            var clips = VoxelUnityInstaller.ExtractGenericClips(id, glb, new HashSet<string> { "Idle", "Active" });
            var flames = SplitFlames(id, clips);

            string path = $"{AnimDir}/{id}_Controller.controller";
            if (File.Exists(path)) AssetDatabase.DeleteAsset(path);
            var controller = AnimatorController.CreateAnimatorControllerAtPath(path);
            controller.AddParameter("On", AnimatorControllerParameterType.Bool);
            var machine = controller.layers[0].stateMachine;
            var states = new[] { "Idle", "Activate", "Active", "Deactivate" }.ToDictionary(n => n, n =>
            {
                var state = machine.AddState(n);
                state.motion = clips[n];
                return state;
            });
            machine.defaultState = states["Idle"];

            // Shrine.Collapse la pide por nombre. Es el final: no vuelve de ahí
            machine.AddState("Destroy").motion = clips["Destroy"];

            void Link(string from, string to, bool? on, float? exit, float fade)
            {
                var link = states[from].AddTransition(states[to]);
                link.hasFixedDuration = true;
                link.duration = fade;
                link.hasExitTime = exit.HasValue;
                if (exit.HasValue) link.exitTime = exit.Value;
                if (on.HasValue) link.AddCondition(on.Value ? AnimatorConditionMode.If : AnimatorConditionMode.IfNot, 0f, "On");
            }
            Link("Idle", "Activate", true, null, 0.4f);
            Link("Activate", "Active", null, 1f, 0f);
            Link("Active", "Deactivate", false, null, 0.4f);
            Link("Deactivate", "Idle", null, 1f, 0f);

            if (flames != null)
            {
                var flameMachine = new AnimatorStateMachine { name = "Flames", hideFlags = HideFlags.HideInHierarchy };
                AssetDatabase.AddObjectToAsset(flameMachine, controller);
                controller.AddLayer(new AnimatorControllerLayer { name = "Flames", defaultWeight = 1f, stateMachine = flameMachine });
                var state = flameMachine.AddState("Flames");
                state.motion = flames;
                state.writeDefaultValues = false;
            }
            EditorUtility.SetDirty(controller);
            return controller;
        }

        private static AnimationClip SplitFlames(string id, Dictionary<string, AnimationClip> clips)
        {
            AnimationClip flames = null;
            foreach (var (name, clip) in clips)
            {
                var bindings = AnimationUtility.GetCurveBindings(clip).Where(b => b.path.Contains("_Frame")).ToArray();
                if (bindings.Length == 0) continue;
                if (name == "Idle")
                {
                    string path = $"{AnimDir}/{id}_Flames.anim";
                    flames = AssetDatabase.LoadAssetAtPath<AnimationClip>(path);
                    bool isNew = flames == null;
                    if (isNew) flames = new AnimationClip();
                    flames.ClearCurves();
                    flames.name = $"{id}_Flames";
                    flames.frameRate = clip.frameRate;
                    AnimationUtility.SetEditorCurves(flames, bindings, bindings.Select(b => AnimationUtility.GetEditorCurve(clip, b)).ToArray());
                    var settings = AnimationUtility.GetAnimationClipSettings(flames);
                    settings.loopTime = true;
                    settings.stopTime = clip.length;
                    AnimationUtility.SetAnimationClipSettings(flames, settings);
                    if (isNew) AssetDatabase.CreateAsset(flames, path);
                    else EditorUtility.SetDirty(flames);
                }
                AnimationUtility.SetEditorCurves(clip, bindings, new AnimationCurve[bindings.Length]);
                EditorUtility.SetDirty(clip);
            }
            return flames;
        }

        // =====================================================================
        // ESTÉTICA DE CADA ZONA (zones.js)
        // =====================================================================
        private static ZoneLookSO BuildLooks(Dictionary<string, GameObject> props)
        {
            var asset = AssetDatabase.LoadAssetAtPath<ZoneLookSO>(LooksPath);
            if (asset == null)
            {
                asset = ScriptableObject.CreateInstance<ZoneLookSO>();
                AssetDatabase.CreateAsset(asset, LooksPath);
            }
            // rise, drift y tamaño de las motas en metros del estudio: acá la mitad
            asset.zones = new[]
            {
                Look("Goblin Woods", "#62b846", null, "#ffffff", "#ffffff", "#a159fa", "#17202a", "#e4eeff", "#2f3545", 0.95f, "#fff5e4", 2.05f, "#d9ff8a", 0.12f, 0.7f, 0.06f, "GoblinTotem", "Stump", "Spikes"),
                Look("The Boneyard", "#7c4dcc", "#2b3234,#4d5856,#7b8780", "#c3d2da", "#b9d9d6", "#3fe0c0", "#121a1e", "#c2dbe2", "#28333a", 0.9f, "#d5e6f0", 1.7f, "#8ff0dc", 0.2f, 0.35f, 0.055f, "Tombstone", "DeadTree", "Bones"),
                Look("Crimson Court", "#e03552", "#2a1620,#4e2836,#7a4350", "#dcb6bd", "#f0b0c4", "#ff2f55", "#1c0f18", "#f0c8d4", "#38202c", 0.85f, "#ffcdb4", 1.85f, "#e8415c", -0.35f, 1.1f, 0.075f, "RoseBush", "Candelabra", "GothicSpire"),
                Look("The Cinder Forge", "#ff7a1f", "#1b1817,#3a312c,#65564b", "#a3948a", "#e8bb98", "#ff6a18", "#1a110c", "#ffd9b8", "#3a2115", 0.8f, "#ffc48a", 2f, "#ff8a2a", 0.9f, 0.5f, 0.06f, "Basalt", "FireVent", "ChainPost"),
                Look("The Rift", "#59e6e0", "#4b4570,#77719e,#aaa5cc", "#d3c8ff", "#c0b4ff", "#e04bc8", "#120e26", "#d9d2ff", "#2c2450", 0.9f, "#dcd6ff", 1.75f, "#9ffcf4", 0.45f, 0.25f, 0.1f, "Crystals", "FloatingRock", "RiftEye"),
                Look("Between Two Worlds", "#ffe08a", "#4a4a38,#7e7c5a,#b8b384", "#fff0cf", "#b8a0ff", "#ff3b6b", "#0d0a18", "#fff0d8", "#2a1c48", 0.95f, "#ffe9c0", 2.1f, "#ffe9a8", 0.6f, 0.9f, 0.09f, "Crystals", "FloatingRock", "GothicSpire"),
            };
            asset.zones[5].split = true;
            EditorUtility.SetDirty(asset);
            return asset;

            ZoneLook Look(string name, string accent, string ramp, string stone, string veil, string deep, string sky, string hemiSky, string hemiGround, float hemi,
                string sun, float sunPower, string mote, float rise, float drift, float size, params string[] things)
            {
                var tones = ramp?.Split(',').Select(Hex).ToArray();
                return new ZoneLook
                {
                    name = name, accent = Hex(accent), paintGrass = tones != null,
                    grassDark = tones != null ? tones[0] : Color.black, grassMid = tones != null ? tones[1] : Color.gray, grassLight = tones != null ? tones[2] : Color.white,
                    stone = Hex(stone), veil = Hex(veil), deep = Hex(deep), sky = Hex(sky),
                    ambientSky = Hex(hemiSky), ambientGround = Hex(hemiGround), ambient = hemi, sun = Hex(sun), sunPower = sunPower,
                    mote = Hex(mote), moteRise = rise * 0.5f, moteDrift = drift * 0.5f, moteSize = size * 0.5f,
                    props = things.Select(t => props.TryGetValue(t, out var p) ? p : throw new InvalidOperationException($"Falta el decorado {t}")).ToArray()
                };
            }
        }

        private static Color Hex(string hex) => ColorUtility.TryParseHtmlString(hex, out var c) ? c : throw new FormatException(hex);

        private static Material Unlit(string name)
        {
            string path = $"{MaterialDir}/{name}.mat";
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m == null)
            {
                m = new Material(Shader.Find("Universal Render Pipeline/Unlit"));
                AssetDatabase.CreateAsset(m, path);
            }
            m.enableInstancing = true;
            EditorUtility.SetDirty(m);
            return m;
        }

        // =====================================================================
        // ENEMIGOS DE LAS ZONAS 4 Y 5 Y JEFE FINAL
        // =====================================================================
        private struct NewEnemy
        {
            public string Id, Zone, Name, Text;
            public EnemyType Type;
            public int Base; // 0 minion, 1 sprint, 2 big, 3 mini boss, 4 boss
            public float Health, Speed, Scale, Radius, Cooldown, First;
            public int Core, Essence;
            public WorldAffinity Realm;
            public Type Ability;
        }

        private static readonly string[] BasePrefabs = { "DirectEnemy3", "EnemyFastPrefab3", "EnemyHeavyPrefab3", "EnemyMiniBossPrefab3", "EnemyBossPrefab3" };
        private static readonly string[] BaseNames = { "Minion", "Fast", "Heavy", "MiniBoss", "Boss" };

        private static readonly NewEnemy[] NewEnemies =
        {
            new() { Id = "Diablillo", Zone = "4", Name = "Ember Imp", Type = EnemyType.Minion4, Base = 0, Health = 130, Speed = 1.25f, Core = 1, Essence = 1, Scale = 0.75f, Radius = 0.34f, Cooldown = 7f, First = 2.5f, Ability = typeof(Ability_EmberLeap), Text = "Leaps forward every 7 seconds. Shots miss it while it is in the air." },
            new() { Id = "SabuesoBrasas", Zone = "4", Name = "Ember Hound", Type = EnemyType.Sprint4, Base = 1, Health = 90, Speed = 3.5f, Core = 1, Essence = 1, Scale = 0.72f, Radius = 0.36f, Realm = WorldAffinity.Other, Cooldown = 8f, First = 1.5f, Ability = typeof(Ability_PackHowl), Text = "Its howl makes nearby allies run 60% faster for 4 seconds." },
            new() { Id = "BrutoMagma", Zone = "4", Name = "Magma Brute", Type = EnemyType.Big4, Base = 2, Health = 650, Speed = 0.8f, Core = 3, Essence = 3, Scale = 0.75f, Radius = 0.46f, Cooldown = 10f, First = 2f, Ability = typeof(Ability_MagmaShell), Text = "Tears plates off the ground that take damage for it, up to 30% of its health." },
            new() { Id = "VerdugoHierro", Zone = "4", Name = "Iron Executioner", Type = EnemyType.MiniBoss4, Base = 3, Health = 3000, Speed = 0.9f, Core = 5, Essence = 15, Scale = 0.75f, Radius = 0.54f, Cooldown = 5f, First = 0f, Ability = typeof(Ability_ExecutionerWhirl), Text = "When its health drops to 35%, it throws a slash that destroys the nearest turret." },
            new() { Id = "ReyForjador", Zone = "4", Name = "Forge Tyrant", Type = EnemyType.Boss4, Base = 4, Health = 30000, Speed = 0.7f, Core = 100, Essence = 50, Scale = 0.7f, Radius = 0.66f, Cooldown = 12f, First = 5f, Ability = typeof(Ability_AnvilQuake), Text = "Hits the ground three times. Each wave reaches further and turns off the turrets it touches for 5 seconds." },
            new() { Id = "Acechante", Zone = "5", Name = "Rift Stalker", Type = EnemyType.Minion5, Base = 0, Health = 200, Speed = 1.3f, Core = 1, Essence = 1, Scale = 0.6f, Radius = 0.34f, Cooldown = 9f, First = 3f, Ability = typeof(Ability_RiftStep), Text = "Goes into the rift and comes out further down the road. Nothing hits it meanwhile." },
            new() { Id = "MedusaVacio", Zone = "5", Name = "Void Medusa", Type = EnemyType.Sprint5, Base = 1, Health = 200, Speed = 1.5f, Core = 1, Essence = 1, Scale = 0.72f, Radius = 0.36f, Realm = WorldAffinity.Normal, Cooldown = 7f, First = 3f, Ability = typeof(Ability_VoidBloom), Text = "Heals nearby allies by 20% of their health every 7 seconds." },
            new() { Id = "CentinelaCristal", Zone = "5", Name = "Crystal Sentinel", Type = EnemyType.Big5, Base = 2, Health = 1000, Speed = 0.8f, Core = 3, Essence = 3, Scale = 0.6f, Radius = 0.46f, Cooldown = 11f, First = 2f, Ability = typeof(Ability_CrystalBulwark), Text = "Stops and turns into a wall: it takes 75% less damage for 4 seconds." },
            new() { Id = "HeraldoGrieta", Zone = "5", Name = "Rift Herald", Type = EnemyType.MiniBoss5, Base = 3, Health = 5000, Speed = 0.8f, Core = 5, Essence = 15, Scale = 0.72f, Radius = 0.54f, Cooldown = 12f, First = 4f, Ability = typeof(Ability_RiftGate), Text = "Opens two gates further down the road. A Rift Stalker comes out of each one." },
            new() { Id = "Devorador", Zone = "5", Name = "The Devourer", Type = EnemyType.Boss5, Base = 4, Health = 50000, Speed = 0.8f, Core = 100, Essence = 50, Scale = 0.9f, Radius = 0.7f, Cooldown = 9f, First = 5f, Ability = typeof(Ability_VoidMaw), Text = "Swallows everything in front of it: the turrets it catches lose 40% of their range for 5 seconds." },
            new() { Id = "ReyEscindido", Zone = "Final", Name = "The Sundered King", Type = EnemyType.FinalBoss, Base = 4, Health = 80000, Speed = 0.6f, Core = 100, Essence = 0, Scale = 0.7f, Radius = 0.75f, Ability = typeof(Ability_SunderedCrown), Text = "At half health he breaks in two: one half belongs to each realm. Both have to fall." },
        };

        private static List<GameObject> BuildEnemies()
        {
            var result = new List<GameObject>();
            foreach (var e in NewEnemies)
            {
                bool final = e.Zone == "Final";
                string glb = $"Assets/Models/Enemies/{(final ? "Final" : "Zona " + e.Zone)}/{e.Id}.glb";
                string folder = final ? "Final" : "Zone" + e.Zone;
                string prefab = $"{EnemyPrefabDir}/{folder}/{(final ? "SunderedKing" : $"Enemy{BaseNames[e.Base]}Prefab{e.Zone}")}.prefab";
                CopyBase(e.Base, prefab);
                if (!VoxelUnityInstaller.WireEnemy(e.Id, glb, prefab, e.Scale, e.Radius, final ? "Split" : null)) continue;
                var data = Data(folder, e.Id, e.Name, e.Text, e.Type, e.Health, e.Speed, e.Core, e.Essence, e.Realm);
                var clip = AssetDatabase.LoadAssetAtPath<AnimationClip>($"{AnimDir}/{e.Id}_{(final ? "Split" : "Ability")}.anim");
                result.Add(Edit(prefab, root =>
                {
                    SetData(root, data);
                    var so = new SerializedObject(root.AddComponent(e.Ability));
                    so.FindProperty("bodyScale").floatValue = e.Scale;
                    so.FindProperty("castSeconds").floatValue = clip.length;
                    so.FindProperty("cooldown").floatValue = e.Cooldown;
                    so.FindProperty("firstDelay").floatValue = e.First;
                    so.ApplyModifiedPropertiesWithoutUndo();
                }));
                if (!final) continue;
                result.Add(Half(prefab, "Mortal", "Half_R", Data(folder, "ReyMitadMortal", "Mortal Half", "Half of the king. It only takes damage in the Mortal Realm.", EnemyType.FinalMortal, e.Health * 0.5f, 0.8f, 100, 50, WorldAffinity.Normal)));
                result.Add(Half(prefab, "Shadow", "Half_L", Data(folder, "ReyMitadSombra", "Shadow Half", "Half of the king. It only takes damage in the Shadow Realm.", EnemyType.FinalShadow, e.Health * 0.5f, 0.8f, 100, 50, WorldAffinity.Other)));
            }
            return result;
        }

        private static void CopyBase(int index, string path)
        {
            VoxelUnityInstaller.EnsureDir(Path.GetDirectoryName(path));
            if (!File.Exists(path))
            {
                AssetDatabase.Refresh();
                AssetDatabase.CopyAsset($"{EnemyPrefabDir}/Zone3/{BasePrefabs[index]}.prefab", path);
            }
            Edit(path, root =>
            {
                foreach (var c in root.GetComponents<MonoBehaviour>())
                    if (c is IEnemyAbility || c is EnemyPhaseVisual) UnityEngine.Object.DestroyImmediate(c);
            });
        }

        /// <summary>El mismo modelo con una sola mitad a la vista.</summary>
        private static GameObject Half(string king, string name, string hidden, EnemyData data)
        {
            string path = $"{EnemyPrefabDir}/Final/SunderedKing{name}.prefab";
            AssetDatabase.DeleteAsset(path);
            AssetDatabase.CopyAsset(king, path);
            return Edit(path, root =>
            {
                UnityEngine.Object.DestroyImmediate(root.GetComponent<Ability_SunderedCrown>());
                SetData(root, data);
                foreach (var t in root.GetComponentsInChildren<Transform>(true))
                    if (t.name == hidden || t.name == "RiftCore" || t.name == "Shards" || t.name == "Seam") t.gameObject.SetActive(false);
            });
        }

        private static GameObject Edit(string path, Action<GameObject> change)
        {
            var root = PrefabUtility.LoadPrefabContents(path);
            try
            {
                change(root);
                return PrefabUtility.SaveAsPrefabAsset(root, path);
            }
            finally { PrefabUtility.UnloadPrefabContents(root); }
        }

        private static void SetData(GameObject root, EnemyData data)
        {
            var so = new SerializedObject(root.GetComponent<Enemy>());
            so.FindProperty("data").objectReferenceValue = data;
            so.ApplyModifiedPropertiesWithoutUndo();
        }

        private static EnemyData Data(string folder, string id, string name, string text, EnemyType type, float health, float speed, int core, int essence, WorldAffinity realm)
        {
            string dir = $"{EnemyDataDir}/{folder}", path = $"{dir}/{id}.asset";
            VoxelUnityInstaller.EnsureDir(dir);
            var data = AssetDatabase.LoadAssetAtPath<EnemyData>(path);
            if (data != null) return data; // los números se ajustan en el asset
            data = ScriptableObject.CreateInstance<EnemyData>();
            var so = new SerializedObject(data);
            so.FindProperty("enemyName").stringValue = name;
            Number(so, "maxHealth", health);
            Number(so, "defense", 0f);
            Number(so, "moveSpeed", speed);
            Number(so, "damageToCore", core);
            Number(so, "essenceReward", essence);
            so.FindProperty("abilityDescription").stringValue = text;
            so.FindProperty("type").intValue = (int)type;
            so.FindProperty("vulnerableIn").intValue = (int)realm;
            so.ApplyModifiedPropertiesWithoutUndo();
            AssetDatabase.CreateAsset(data, path);
            return data;
        }

        private static void Number(SerializedObject so, string name, float value)
        {
            var p = so.FindProperty(name);
            if (p.propertyType == SerializedPropertyType.Integer) p.intValue = Mathf.RoundToInt(value);
            else p.floatValue = value;
        }

        // =====================================================================
        // OLEADAS 31 A 51
        // =====================================================================
        private static void AddWaves()
        {
            var list = AssetDatabase.LoadAssetAtPath<WaveRecipeList>(WaveListPath);
            // Solo se usa si la oleada no existe. El balance vigente está en WaveList.asset, no acá.
            // Tipo dentro de la zona (0 minion a 4 jefe), cantidad, intervalo y espera
            var zone = new (int kind, int count, float interval, float wait)[][]
            {
                new[] { (0, 18, 0.6f, 2f), (0, 22, 0.5f, 2f), (2, 6, 1f, 1f) },
                new[] { (0, 15, 0.4f, 1.5f), (1, 14, 0.5f, 1.5f), (2, 8, 0.9f, 1.5f), (0, 18, 0.4f, 1f) },
                new[] { (1, 16, 0.5f, 1f), (1, 18, 0.4f, 1f), (0, 20, 0.4f, 1.5f), (1, 20, 0.4f, 0.5f) },
                new[] { (2, 10, 0.8f, 1.5f), (0, 24, 0.3f, 1f), (2, 12, 0.7f, 1f), (0, 24, 0.3f, 1f) },
                new[] { (0, 25, 0.5f, 1f), (2, 10, 0.8f, 1f), (3, 1, 1f, 3f), (1, 24, 0.4f, 1f), (3, 1, 1f, 1f) },
                new[] { (0, 30, 0.3f, 2f), (2, 16, 0.6f, 2f), (1, 24, 0.4f, 1.5f), (0, 30, 0.3f, 1f) },
                new[] { (2, 16, 0.6f, 1f), (0, 34, 0.25f, 1.5f), (3, 2, 2f, 2f), (1, 30, 0.35f, 1f) },
                new[] { (0, 45, 0.35f, 1f), (2, 22, 0.6f, 1f), (0, 40, 0.3f, 1f) },
                new[] { (0, 36, 0.25f, 1f), (2, 22, 0.6f, 1f), (3, 3, 2f, 2f), (1, 34, 0.35f, 1f) },
                new[] { (0, 26, 0.5f, 1f), (2, 18, 0.6f, 1f), (3, 2, 1.5f, 1f), (0, 26, 0.5f, 1f), (4, 1, 0.7f, 0.7f) },
            };
            bool changed = false;
            for (int z = 0; z < 2; z++)
                for (int w = 0; w < zone.Length; w++)
                {
                    int first = (int)EnemyType.Minion4 + z * 5;
                    changed |= Add(list, 31 + z * 10 + w, zone[w].Select(s => ((EnemyType)(first + s.kind), s.count, s.interval, s.wait)));
                }
            changed |= Add(list, 51, new[] { (EnemyType.Minion4, 12, 0.6f, 1f), (EnemyType.Minion5, 12, 0.6f, 2f), (EnemyType.FinalBoss, 1, 0.7f, 0.7f) });
            if (changed) EditorUtility.SetDirty(list);
        }

        private static bool Add(WaveRecipeList list, int wave, IEnumerable<(EnemyType type, int count, float interval, float wait)> steps)
        {
            if (list.waveRecipes.Exists(r => r.waveNumber == wave)) return false;
            list.waveRecipes.Add(new WaveRecipe
            {
                waveNumber = wave,
                steps = steps.Select(s => new WaveStep { enemyType = s.type, count = s.count, interval = s.interval, waitAfterStep = s.wait }).ToList()
            });
            return true;
        }

        // =====================================================================
        // ESCENA
        // =====================================================================
        private static void InstallScene(List<(ShrineSpec spec, GameObject prefab)> shrines, ZoneLookSO looks, List<GameObject> enemies)
        {
            var scene = EditorSceneManager.OpenScene(ScenePath, OpenSceneMode.Single);
            looks = AssetDatabase.LoadAssetAtPath<ZoneLookSO>(LooksPath); // abrir la escena descarga lo que nadie usa
            var zones = Find<ZoneController>() ?? new GameObject("Zones").AddComponent<ZoneController>();
            Set(zones, so =>
            {
                so.FindProperty("looks").objectReferenceValue = looks;
                so.FindProperty("sun").objectReferenceValue = UnityEngine.Object.FindObjectsByType<Light>(FindObjectsInactive.Include, FindObjectsSortMode.None).First(l => l.type == LightType.Directional);
                so.FindProperty("moteMaterial").objectReferenceValue = Unlit("M_ZoneMote");
            });

            var system = Find<ShrineSystem>() ?? new GameObject("Shrines").AddComponent<ShrineSystem>();
            Set(system, so =>
            {
                so.FindProperty("grid").objectReferenceValue = Find<GridGenerator>();
                so.FindProperty("fog").objectReferenceValue = Find<FogOfWarSystem>();
                so.FindProperty("turretPlacer").objectReferenceValue = Find<TurretPlacer>();
                so.FindProperty("rewards").objectReferenceValue = Find<RewardZoneSystem>();
                so.FindProperty("markMaterial").objectReferenceValue = Unlit("M_ShrineReach");
                var entries = so.FindProperty("entries");
                entries.arraySize = shrines.Count;
                for (int i = 0; i < shrines.Count; i++)
                {
                    var e = entries.GetArrayElementAtIndex(i);
                    e.FindPropertyRelative("kind").enumValueIndex = (int)shrines[i].spec.Kind;
                    e.FindPropertyRelative("prefab").objectReferenceValue = shrines[i].prefab;
                    e.FindPropertyRelative("displayName").stringValue = shrines[i].spec.Name;
                    e.FindPropertyRelative("effect").stringValue = shrines[i].spec.Effect;
                    e.FindPropertyRelative("activated").stringValue = shrines[i].spec.Activated;
                    e.FindPropertyRelative("color").colorValue = Hex(shrines[i].spec.Color);
                }
            });

            Set(Find<EnemyPool>(), so =>
            {
                var list = so.FindProperty("laterPrefabs");
                list.arraySize = enemies.Count;
                for (int i = 0; i < enemies.Count; i++) list.GetArrayElementAtIndex(i).objectReferenceValue = enemies[i];
            });
            Set(Find<SpawnManager>(), so =>
            {
                var list = so.FindProperty("enemyDatabase");
                foreach (var enemy in enemies)
                {
                    var data = enemy.GetComponent<Enemy>().Data;
                    bool there = false;
                    for (int i = 0; i < list.arraySize; i++) there |= list.GetArrayElementAtIndex(i).objectReferenceValue == data;
                    if (there) continue;
                    list.arraySize++;
                    list.GetArrayElementAtIndex(list.arraySize - 1).objectReferenceValue = data;
                }
            });
            Set(Find<WaveManager>(), so => so.FindProperty("maxWaves").intValue = 51);
            Set(Find<LegendaryTrigger>(), so =>
            {
                var list = so.FindProperty("legendaryAfterZones");
                list.arraySize = 4;
                for (int i = 0; i < 4; i++) list.GetArrayElementAtIndex(i).intValue = i + 1;
            });
            Set(Find<BattleRemains>(), so =>
            {
                string[] colors = { "#5f6e3a", "#c9c2ac", "#5a3b52", "#5c3a2c", "#6a62a0", "#b8a878" };
                var list = so.FindProperty("zoneColors");
                list.arraySize = colors.Length;
                for (int i = 0; i < colors.Length; i++) list.GetArrayElementAtIndex(i).colorValue = Hex(colors[i]);
            });
            // La luz ahora la maneja ZoneController
            var oldLight = Find<WaveLightingController>();
            if (oldLight != null) oldLight.gameObject.SetActive(false);
            EditorSceneManager.MarkSceneDirty(scene);
            EditorSceneManager.SaveScene(scene);
        }

        private static T Find<T>() where T : Component
        {
            var found = UnityEngine.Object.FindFirstObjectByType<T>(FindObjectsInactive.Include);
            return found != null ? found : null;
        }

        private static void Set(Component target, Action<SerializedObject> change)
        {
            if (target == null) { Debug.LogError("[ZoneInstaller] Falta un componente en GameScene"); return; }
            var so = new SerializedObject(target);
            change(so);
            so.ApplyModifiedPropertiesWithoutUndo();
            if (PrefabUtility.IsPartOfPrefabInstance(target)) PrefabUtility.RecordPrefabInstancePropertyModifications(target);
        }
    }
}
#endif
