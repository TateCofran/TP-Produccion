#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using TMPro;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.AI;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;

namespace ShadowRealms.Editor.ToonMidPoly
{
    public static class ToonMidPolyPhase2AndShowcaseInstaller
    {
        private const string TurretModelsDir = "Assets/Models/ToonMidPoly/Turrets";
        private const string MaterialsDir = "Assets/Materials/ToonMidPoly";
        private const string TurretMatsDir = "Assets/Materials/ToonMidPoly/Turrets";
        private const string ShowcaseScenePath = "Assets/Scenes/ToonMidPolyShowcase.unity";

        private const string ToonShaderName = "Shadow Realms/Toon MidPoly";

        private struct TurretSpec
        {
            public string PrefabPath;
            public string ModelName;
            public Func<MidPolyObjBuilder> Builder;
            public string[] MaterialKeys;
            public Vector3 FirePointLocalPos;
            public bool AddWardenDome;
            public bool IsEnergyTurret;
        }

        [MenuItem("Shadow Realms/Toon Mid-Poly/Run Phase 2 (13 Turrets) + Build Showcase Scene")]
        public static void RunInteractive()
        {
            RunAll();
            Debug.Log("[ToonMidPoly-P2] Phase 2 + Showcase complete!");
        }

        public static void RunBatch()
        {
            try
            {
                RunAll();
                Debug.Log("[ToonMidPoly-P2] BATCH PHASE 2 + SHOWCASE SUCCEEDED");
            }
            catch (Exception ex)
            {
                Debug.LogError("[ToonMidPoly-P2] BATCH FAILED: " + ex);
                EditorApplication.Exit(1);
            }
        }

        private static void RunAll()
        {
            EnsureDir(TurretModelsDir);
            EnsureDir(TurretMatsDir);

            Shader toonShader = Shader.Find(ToonShaderName);
            if (toonShader == null) throw new Exception($"Shader not found: {ToonShaderName}");

            var specs = GetTurretSpecs();

            // 1. Generate all 13 Mid-Poly Turret .obj + .mtl files
            foreach (var spec in specs)
            {
                var builder = spec.Builder();
                string rel = $"{TurretModelsDir}/{spec.ModelName}.obj";
                builder.WriteObj(Path.GetFullPath(rel), spec.ModelName);
                Debug.Log($"[ToonMidPoly-P2] Generated {rel} ({builder.TriangleCount} tris)");
            }

            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
            ConfigureTurretModelImporters();

            // 2. Build/load Toon Mid-Poly materials
            var mats = BuildTurretMaterials(toonShader);

            // 3. Wire all 13 Turret Prefabs safely
            foreach (var spec in specs)
            {
                WireTurretPrefab(spec, mats);
            }

            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);

            VerifyAllTurrets(specs);

            // 4. Build Showcase Scene (Assets/Scenes/ToonMidPolyShowcase.unity)
            BuildShowcaseScene(mats);

            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
        }

        private static TurretSpec[] GetTurretSpecs()
        {
            return new[]
            {
                new TurretSpec
                {
                    PrefabPath = "Assets/Prefabs/Turrets/TurretBasicPrefab.prefab",
                    ModelName = "TurretBasic_ToonMidPoly",
                    Builder = ToonMidPolyTurretBuilder.BuildBasic,
                    MaterialKeys = new[] { "Stone", "CyanGlow", "Steel", "Rust", "DarkSteel", "Gold" },
                    FirePointLocalPos = new Vector3(0f, 0.54f, 0.72f)
                },
                new TurretSpec
                {
                    PrefabPath = "Assets/Prefabs/Turrets/TurretBallistaPrefab.prefab",
                    ModelName = "TurretBallista_ToonMidPoly",
                    Builder = ToonMidPolyTurretBuilder.BuildBallista,
                    MaterialKeys = new[] { "Stone", "Wood", "WoodDark", "CrimsonCloth", "Steel", "CyanGlow", "GreenCloak" },
                    FirePointLocalPos = new Vector3(0f, 1.03f, 0.56f)
                },
                new TurretSpec
                {
                    PrefabPath = "Assets/Prefabs/Turrets/TurretSniper.prefab",
                    ModelName = "TurretSniper_ToonMidPoly",
                    Builder = ToonMidPolyTurretBuilder.BuildSniper,
                    MaterialKeys = new[] { "Stone", "WoodDark", "Wood", "CrimsonCloth", "DarkSteel", "Brass", "GreenCloak" },
                    FirePointLocalPos = new Vector3(0.05f, 1.16f, 0.72f)
                },
                new TurretSpec
                {
                    PrefabPath = "Assets/Prefabs/Turrets/TurretMortarPrefab.prefab",
                    ModelName = "TurretMortar_ToonMidPoly",
                    Builder = ToonMidPolyTurretBuilder.BuildMortar,
                    MaterialKeys = new[] { "Earth", "StoneDark", "Brass", "DarkSteel", "LavaGlow", "Wood" },
                    FirePointLocalPos = new Vector3(0f, 0.90f, 0.36f)
                },
                new TurretSpec
                {
                    PrefabPath = "Assets/Prefabs/Turrets/TurretFirePrefab.prefab",
                    ModelName = "TurretFire_ToonMidPoly",
                    Builder = ToonMidPolyTurretBuilder.BuildFire,
                    MaterialKeys = new[] { "StoneDark", "LavaGlow", "Obsidian", "OrangeCloak" },
                    FirePointLocalPos = new Vector3(0f, 1.15f, 0.25f)
                },
                new TurretSpec
                {
                    PrefabPath = "Assets/Prefabs/Turrets/TurretTeslaPrefab.prefab",
                    ModelName = "TurretTesla_ToonMidPoly",
                    Builder = ToonMidPolyTurretBuilder.BuildTesla,
                    MaterialKeys = new[] { "Steel", "ElectricGlow", "CreamStone", "Brass", "YellowSuit" },
                    FirePointLocalPos = new Vector3(0f, 1.05f, 0f)
                },
                new TurretSpec
                {
                    PrefabPath = "Assets/Prefabs/Turrets/TurretEnergyPrefab.prefab",
                    ModelName = "TurretEnergy_ToonMidPoly",
                    Builder = ToonMidPolyTurretBuilder.BuildEnergy,
                    // Submesh 1 = EnergyCore (dynamically swapped by TurretEnergyMaterialSwitcher!)
                    MaterialKeys = new[] { "WhiteCeramic", "CyanGlow", "Steel", "PurpleCloak" },
                    FirePointLocalPos = new Vector3(0f, 0.98f, 0f),
                    IsEnergyTurret = true
                },
                new TurretSpec
                {
                    PrefabPath = "Assets/Prefabs/Turrets/TurretGuillotinePrefab.prefab",
                    ModelName = "TurretGuillotine_ToonMidPoly",
                    Builder = ToonMidPolyTurretBuilder.BuildGuillotine,
                    MaterialKeys = new[] { "WoodDark", "Wood", "Steel", "BurgundyCloth", "IceBlade", "TealCloak" },
                    FirePointLocalPos = new Vector3(0f, 1.15f, 0.35f)
                },
                new TurretSpec
                {
                    PrefabPath = "Assets/Prefabs/Turrets/TurretPurifierPrefab.prefab",
                    ModelName = "TurretPurifier_ToonMidPoly",
                    Builder = ToonMidPolyTurretBuilder.BuildPurifier,
                    MaterialKeys = new[] { "IvoryStone", "Gold", "SunGlow" },
                    FirePointLocalPos = new Vector3(0f, 0.87f, 0.56f)
                },
                new TurretSpec
                {
                    PrefabPath = "Assets/Prefabs/Turrets/TurretReaperPrefab.prefab",
                    ModelName = "TurretReaper_ToonMidPoly",
                    Builder = ToonMidPolyTurretBuilder.BuildReaper,
                    MaterialKeys = new[] { "Obsidian", "VioletGlow", "DeepPurple", "DarkSteel", "SilverBlade" },
                    FirePointLocalPos = new Vector3(0f, 0.58f, 0.72f)
                },
                new TurretSpec
                {
                    PrefabPath = "Assets/Prefabs/Turrets/TurretRiftCannonPrefab.prefab",
                    ModelName = "TurretRiftCannon_ToonMidPoly",
                    Builder = ToonMidPolyTurretBuilder.BuildRiftCannon,
                    MaterialKeys = new[] { "Obsidian", "Amethyst", "MagentaGlow", "VioletGlow" },
                    FirePointLocalPos = new Vector3(0f, 0.74f, 0.62f)
                },
                new TurretSpec
                {
                    PrefabPath = "Assets/Prefabs/Turrets/TurretWarBannerPrefab.prefab",
                    ModelName = "TurretWarBanner_ToonMidPoly",
                    Builder = ToonMidPolyTurretBuilder.BuildWarBanner,
                    MaterialKeys = new[] { "GoldGlow", "Sandstone", "Brass", "WoodDark", "Gold", "CrimsonCloth", "Steel" },
                    FirePointLocalPos = new Vector3(0f, 1.30f, 0f)
                },
                new TurretSpec
                {
                    PrefabPath = "Assets/Prefabs/Turrets/TurretWardenPrefab.prefab",
                    ModelName = "TurretWarden_ToonMidPoly",
                    Builder = ToonMidPolyTurretBuilder.BuildWarden,
                    MaterialKeys = new[] { "IceSteel", "CyanGlow", "Gold", "Steel" },
                    FirePointLocalPos = new Vector3(0f, 0.90f, 0f),
                    AddWardenDome = true
                }
            };
        }

        private static void ConfigureTurretModelImporters()
        {
            string[] guids = AssetDatabase.FindAssets("t:Model", new[] { TurretModelsDir });
            foreach (string g in guids)
            {
                string path = AssetDatabase.GUIDToAssetPath(g);
                if (AssetImporter.GetAtPath(path) is ModelImporter mi)
                {
                    mi.importNormals = ModelImporterNormals.Calculate;
                    mi.normalSmoothingAngle = 60f;
                    mi.importCameras = false;
                    mi.importLights = false;
                    mi.importAnimation = false;
                    mi.materialImportMode = ModelImporterMaterialImportMode.ImportViaMaterialDescription;
                    mi.SaveAndReimport();
                }
            }
        }

        private static Dictionary<string, Material> BuildTurretMaterials(Shader toon)
        {
            var dict = new Dictionary<string, Material>();

            // Reuse existing Phase 1 shared materials when present
            void ReuseOrSkip(string key, string existingFileName)
            {
                var m = AssetDatabase.LoadAssetAtPath<Material>($"{MaterialsDir}/{existingFileName}");
                if (m != null) dict[key] = m;
            }

            ReuseOrSkip("Stone", "M_Toon_Stone.mat");
            ReuseOrSkip("StoneDark", "M_Toon_StoneDark.mat");
            ReuseOrSkip("Earth", "M_Toon_Earth.mat");
            ReuseOrSkip("Obsidian", "M_Toon_Obsidian.mat");
            ReuseOrSkip("LavaGlow", "M_Toon_LavaGlow.mat");
            ReuseOrSkip("Steel", "M_Toon_Steel.mat");
            ReuseOrSkip("Brass", "M_Toon_Brass.mat");
            ReuseOrSkip("ElectricGlow", "M_Toon_ElectricGlow.mat");
            ReuseOrSkip("ShieldDome", "M_Toon_ShieldDome.mat");

            Material MakeToon(string key, Color baseCol, Color shadowCol, Color emission, float specAlpha = 0.30f, float outlineWidth = 0.012f, Color? rimCol = null)
            {
                string path = $"{TurretMatsDir}/M_Toon_Turret_{key}.mat";
                var mat = AssetDatabase.LoadAssetAtPath<Material>(path);
                if (mat == null)
                {
                    mat = new Material(toon);
                    AssetDatabase.CreateAsset(mat, path);
                }
                else
                {
                    mat.shader = toon;
                }

                mat.SetColor("_BaseColor", baseCol);
                mat.SetFloat("_ColorBoost", 1.12f);
                mat.SetColor("_ShadowColor", shadowCol);
                mat.SetFloat("_ShadowThreshold", 0.08f);
                mat.SetFloat("_ShadowSmoothness", 0.045f);
                mat.SetFloat("_MidtoneThreshold", 0.52f);
                mat.SetFloat("_MidtoneStrength", 0.14f);
                mat.SetFloat("_AmbientStrength", 0.54f);
                mat.SetColor("_SpecularColor", new Color(1f, 0.98f, 0.92f, specAlpha));
                mat.SetFloat("_SpecularSize", 0.90f);
                mat.SetFloat("_SpecularSmoothness", 0.025f);
                mat.SetColor("_RimColor", rimCol ?? new Color(0.76f, 0.92f, 1f, 0.48f));
                mat.SetFloat("_RimPower", 3.2f);
                mat.SetFloat("_RimThreshold", 0.46f);
                mat.SetFloat("_RimSmoothness", 0.08f);
                mat.SetColor("_EmissionColor", emission);
                mat.SetColor("_OutlineColor", new Color(0.08f, 0.09f, 0.15f, 1f));
                mat.SetFloat("_OutlineWidth", outlineWidth);

                EditorUtility.SetDirty(mat);
                dict[key] = mat;
                return mat;
            }

            MakeToon("CyanGlow",      Hex("#2CE5FF"), Hex("#127FA6"), Hex("#1ACCF0") * 1.9f, 0.50f, 0.006f);
            MakeToon("Rust",          Hex("#B5653B"), Hex("#63301F"), Color.black, 0.20f, 0.010f);
            MakeToon("DarkSteel",     Hex("#394152"), Hex("#1B1F2B"), Color.black, 0.52f, 0.011f);
            MakeToon("Gold",          Hex("#F5C445"), Hex("#9E6718"), Hex("#4A3005") * 0.45f, 0.62f, 0.011f, new Color(1f, 0.94f, 0.6f, 0.65f));
            MakeToon("GoldGlow",      Hex("#FFD954"), Hex("#B87B16"), Hex("#FFB824") * 1.6f, 0.55f, 0.006f);
            MakeToon("Wood",          Hex("#B87D4B"), Hex("#693E23"), Color.black, 0.16f, 0.011f);
            MakeToon("WoodDark",      Hex("#6E462C"), Hex("#3B2216"), Color.black, 0.16f, 0.011f);
            MakeToon("CrimsonCloth",  Hex("#DE3145"), Hex("#7D152B"), Color.black, 0.18f, 0.011f, new Color(1f, 0.65f, 0.65f, 0.45f));
            MakeToon("BurgundyCloth", Hex("#8C223B"), Hex("#470E22"), Color.black, 0.18f, 0.011f);
            MakeToon("GreenCloak",    Hex("#3FA85B"), Hex("#1C5C38"), Color.black, 0.20f, 0.010f);
            MakeToon("OrangeCloak",   Hex("#F28123"), Hex("#943B10"), Hex("#4A1B04") * 0.4f, 0.24f, 0.010f);
            MakeToon("YellowSuit",    Hex("#F5D338"), Hex("#A67D14"), Color.black, 0.30f, 0.010f);
            MakeToon("PurpleCloak",   Hex("#8547D1"), Hex("#421D7A"), Color.black, 0.25f, 0.010f);
            MakeToon("TealCloak",     Hex("#2D9E9E"), Hex("#13545E"), Color.black, 0.22f, 0.010f);
            MakeToon("CreamStone",    Hex("#E6E2D8"), Hex("#8C8996"), Color.black, 0.26f, 0.010f);
            MakeToon("WhiteCeramic",  Hex("#EFF4FA"), Hex("#8D9CB5"), Color.black, 0.48f, 0.011f);
            MakeToon("IvoryStone",    Hex("#F5EFE0"), Hex("#A39582"), Color.black, 0.30f, 0.011f, new Color(1f, 0.96f, 0.78f, 0.55f));
            MakeToon("SunGlow",       Hex("#FFF099"), Hex("#E0A024"), Hex("#FFD84A") * 2.0f, 0.55f, 0.006f);
            MakeToon("DeepPurple",    Hex("#5B3A7D"), Hex("#2B1645"), Color.black, 0.38f, 0.012f, new Color(0.8f, 0.55f, 1f, 0.55f));
            MakeToon("VioletGlow",    Hex("#A24CFF"), Hex("#5118A8"), Hex("#8C2EFF") * 2.0f, 0.50f, 0.006f);
            MakeToon("SilverBlade",   Hex("#DCE6F5"), Hex("#71809E"), Hex("#2B3B54") * 0.35f, 0.72f, 0.010f);
            MakeToon("IceBlade",      Hex("#B8E8FF"), Hex("#4F8DB8"), Hex("#48B8E8") * 0.65f, 0.75f, 0.010f);
            MakeToon("Amethyst",      Hex("#7B4EB8"), Hex("#3B1F69"), Color.black, 0.40f, 0.011f, new Color(0.95f, 0.6f, 1f, 0.55f));
            MakeToon("MagentaGlow",   Hex("#FF40D6"), Hex("#8F147A"), Hex("#F52AC8") * 2.1f, 0.50f, 0.006f);
            MakeToon("Sandstone",     Hex("#D4B07A"), Hex("#7D5B38"), Color.black, 0.20f, 0.011f);
            MakeToon("IceSteel",      Hex("#66BCE6"), Hex("#2D638F"), Color.black, 0.52f, 0.011f, new Color(0.8f, 0.96f, 1f, 0.65f));

            // Showcase floor & stage plinth materials
            MakeToon("StageFloor",    Hex("#262F42"), Hex("#171C29"), Color.black, 0.08f, 0.0f);
            MakeToon("StageStrip",    Hex("#34415C"), Hex("#1E2638"), Color.black, 0.12f, 0.0f);

            return dict;
        }

        private static void WireTurretPrefab(TurretSpec spec, Dictionary<string, Material> mats)
        {
            if (!File.Exists(spec.PrefabPath))
            {
                Debug.LogWarning($"[ToonMidPoly-P2] Missing turret prefab: {spec.PrefabPath}");
                return;
            }

            string meshPath = $"{TurretModelsDir}/{spec.ModelName}.obj";
            Mesh mesh = AssetDatabase.LoadAssetAtPath<Mesh>(meshPath);
            if (mesh == null) throw new Exception($"Mesh missing at {meshPath}");

            var root = PrefabUtility.LoadPrefabContents(spec.PrefabPath);
            try
            {
                root.transform.localScale = Vector3.one;

                // Remove old root visual components (keep scripts, collider, AudioSource, etc.)
                var rootMr = root.GetComponent<MeshRenderer>();
                if (rootMr != null) UnityEngine.Object.DestroyImmediate(rootMr);
                var rootMf = root.GetComponent<MeshFilter>();
                if (rootMf != null) UnityEngine.Object.DestroyImmediate(rootMf);

                // Keep ONLY BaseAnchor and FirePoint / Fire point; remove old legacy FBX/placeholder children
                var toRemove = new List<GameObject>();
                Transform baseAnchor = null;
                Transform firePoint = null;

                for (int i = 0; i < root.transform.childCount; i++)
                {
                    Transform child = root.transform.GetChild(i);
                    string cname = child.name;
                    if (cname.Equals("BaseAnchor", StringComparison.OrdinalIgnoreCase))
                    {
                        baseAnchor = child;
                    }
                    else if (cname.Equals("FirePoint", StringComparison.OrdinalIgnoreCase) ||
                             cname.Equals("Fire point", StringComparison.OrdinalIgnoreCase))
                    {
                        firePoint = child;
                    }
                    else
                    {
                        toRemove.Add(child.gameObject);
                    }
                }

                foreach (var go in toRemove) UnityEngine.Object.DestroyImmediate(go);

                if (baseAnchor == null)
                {
                    var ba = new GameObject("BaseAnchor");
                    ba.transform.SetParent(root.transform, false);
                    baseAnchor = ba.transform;
                }
                baseAnchor.localPosition = Vector3.zero;
                baseAnchor.localRotation = Quaternion.identity;
                baseAnchor.localScale = Vector3.one;

                if (firePoint != null)
                {
                    firePoint.localPosition = spec.FirePointLocalPos;
                    firePoint.localRotation = Quaternion.identity;
                    firePoint.localScale = Vector3.one;
                }

                // Ensure clean clickable collider matching the new unit-scale turret footprint
                var boxCol = root.GetComponent<BoxCollider>();
                if (boxCol != null)
                {
                    boxCol.center = new Vector3(0f, 0.55f, 0f);
                    boxCol.size = new Vector3(0.88f, 1.10f, 0.88f);
                }

                // Add clean Toon Mid-Poly visual child
                var visGo = new GameObject("Visual_ToonMidPoly");
                visGo.transform.SetParent(root.transform, false);
                visGo.transform.localPosition = Vector3.zero;
                visGo.transform.localRotation = Quaternion.identity;
                visGo.transform.localScale = Vector3.one;

                var vmf = visGo.AddComponent<MeshFilter>();
                var vmr = visGo.AddComponent<MeshRenderer>();
                vmf.sharedMesh = mesh;

                var assigned = new Material[spec.MaterialKeys.Length];
                for (int i = 0; i < spec.MaterialKeys.Length; i++)
                {
                    if (!mats.TryGetValue(spec.MaterialKeys[i], out assigned[i]) || assigned[i] == null)
                        throw new Exception($"Missing material key '{spec.MaterialKeys[i]}' for {spec.ModelName}");
                }
                vmr.sharedMaterials = assigned;

                // Energy Turret: point TurretEnergyMaterialSwitcher to Visual_ToonMidPoly (submesh 1 = EnergyCore)
                if (spec.IsEnergyTurret)
                {
                    var switcher = root.GetComponent<TurretEnergyMaterialSwitcher>();
                    if (switcher != null)
                    {
                        var so = new SerializedObject(switcher);
                        var arr = so.FindProperty("targetRenderers");
                        if (arr != null)
                        {
                            arr.arraySize = 1;
                            arr.GetArrayElementAtIndex(0).objectReferenceValue = vmr;
                        }
                        var idxProp = so.FindProperty("materialIndexToChange");
                        if (idxProp != null) idxProp.intValue = 1;
                        so.ApplyModifiedPropertiesWithoutUndo();
                    }
                }

                // Warden Turret: add translucent hexagonal Fresnel protective dome child
                if (spec.AddWardenDome)
                {
                    Mesh domeMesh = AssetDatabase.LoadAssetAtPath<Mesh>("Assets/Models/ToonMidPoly/ShieldDome_ToonMidPoly.obj");
                    if (domeMesh != null && mats.TryGetValue("ShieldDome", out var domeMat))
                    {
                        var domeGo = new GameObject("WardenDome_Toon");
                        domeGo.transform.SetParent(root.transform, false);
                        domeGo.transform.localPosition = new Vector3(0f, 0.60f, 0f);
                        domeGo.transform.localRotation = Quaternion.identity;
                        domeGo.transform.localScale = Vector3.one * 1.38f;

                        var dmf = domeGo.AddComponent<MeshFilter>();
                        var dmr = domeGo.AddComponent<MeshRenderer>();
                        dmf.sharedMesh = domeMesh;
                        dmr.sharedMaterials = new[] { domeMat };
                        dmr.shadowCastingMode = ShadowCastingMode.Off;
                    }
                }

                PrefabUtility.SaveAsPrefabAsset(root, spec.PrefabPath);
                Debug.Log($"[ToonMidPoly-P2] Wired {Path.GetFileName(spec.PrefabPath)} -> {spec.ModelName}");
            }
            finally
            {
                PrefabUtility.UnloadPrefabContents(root);
            }
        }

        private static void VerifyAllTurrets(TurretSpec[] specs)
        {
            foreach (var spec in specs)
            {
                var go = AssetDatabase.LoadAssetAtPath<GameObject>(spec.PrefabPath);
                if (go == null) continue;
                var vis = go.transform.Find("Visual_ToonMidPoly");
                var mf = vis != null ? vis.GetComponent<MeshFilter>() : null;
                var mr = vis != null ? vis.GetComponent<MeshRenderer>() : null;
                if (mf == null || mr == null || mf.sharedMesh == null)
                {
                    Debug.LogError($"[ToonMidPoly-P2] VERIFY FAIL on {spec.PrefabPath}");
                    continue;
                }
                int sm = mf.sharedMesh.subMeshCount;
                int mc = mr.sharedMaterials.Length;
                string status = sm == mc ? "OK" : "MISMATCH";
                Debug.Log($"[ToonMidPoly-P2] VERIFY {Path.GetFileName(spec.PrefabPath)}: tris={mf.sharedMesh.triangles.Length / 3}, subMeshes={sm}, mats={mc}, bounds={mf.sharedMesh.bounds.size:F2} [{status}]");
            }
        }

        // =====================================================================
        // 4. BUILD UNITY SHOWCASE SCENE (Assets/Scenes/ToonMidPolyShowcase.unity)
        // =====================================================================
        public static void RebuildShowcaseOnly()
        {
            Shader toonShader = Shader.Find(ToonShaderName);
            if (toonShader == null) throw new Exception($"Shader not found: {ToonShaderName}");
            var mats = BuildTurretMaterials(toonShader);
            BuildShowcaseScene(mats);
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
        }

        private static void BuildShowcaseScene(Dictionary<string, Material> mats)
        {
            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            // Stylized twilight ambient lighting
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.50f, 0.58f, 0.78f);
            RenderSettings.ambientEquatorColor = new Color(0.34f, 0.36f, 0.48f);
            RenderSettings.ambientGroundColor = new Color(0.18f, 0.19f, 0.28f);
            RenderSettings.fog = false;

            // Main Camera with interactive Orbit/Preset script
            var camGo = new GameObject("Main Camera");
            camGo.tag = "MainCamera";
            var cam = camGo.AddComponent<Camera>();
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.12f, 0.15f, 0.22f, 1f);
            cam.fieldOfView = 42f;
            cam.nearClipPlane = 0.1f;
            cam.farClipPlane = 200f;
            camGo.AddComponent<UniversalAdditionalCameraData>();
            camGo.AddComponent<ShowcaseOrbitCamera>();
            camGo.transform.position = new Vector3(0f, 13.5f, -19.5f);
            camGo.transform.LookAt(new Vector3(0f, 1.0f, -1.0f));

            // Studio Key Light (warm) + Cool Rim Fill Light
            var keyLightGo = new GameObject("Key Directional Light");
            var keyLight = keyLightGo.AddComponent<Light>();
            keyLight.type = LightType.Directional;
            keyLight.color = new Color(1.0f, 0.96f, 0.88f);
            keyLight.intensity = 1.25f;
            keyLight.shadows = LightShadows.Soft;
            keyLightGo.transform.rotation = Quaternion.Euler(48f, -32f, 0f);

            var fillLightGo = new GameObject("Rim Fill Directional Light");
            var fillLight = fillLightGo.AddComponent<Light>();
            fillLight.type = LightType.Directional;
            fillLight.color = new Color(0.55f, 0.72f, 1.0f);
            fillLight.intensity = 0.40f;
            fillLight.shadows = LightShadows.None;
            fillLightGo.transform.rotation = Quaternion.Euler(24f, 148f, 0f);

            // Stage Floor
            var stageRoot = new GameObject("=== STAGE ===");
            var floor = GameObject.CreatePrimitive(PrimitiveType.Cube);
            floor.name = "ShowcaseFloor";
            floor.transform.SetParent(stageRoot.transform, false);
            floor.transform.position = new Vector3(0f, -0.55f, -1.5f);
            floor.transform.localScale = new Vector3(32f, 0.1f, 32f);
            floor.GetComponent<MeshRenderer>().sharedMaterial = mats["StageFloor"];

            // Helper for section headers & item labels
            TMP_FontAsset font = AssetDatabase.LoadAssetAtPath<TMP_FontAsset>("Assets/TextMesh Pro/Resources/Fonts & Materials/LiberationSans SDF.asset");

            void CreateHeader(Transform parent, string text, Vector3 pos)
            {
                var go = new GameObject("Header_" + text);
                go.transform.SetParent(parent, false);
                go.transform.position = pos;
                go.transform.rotation = Quaternion.Euler(90f, 0f, 0f);
                var tmp = go.AddComponent<TextMeshPro>();
                if (font != null) tmp.font = font;
                tmp.text = text;
                tmp.fontSize = 6.5f;
                tmp.fontStyle = FontStyles.Bold;
                tmp.alignment = TextAlignmentOptions.Left;
                tmp.color = new Color(0.98f, 0.84f, 0.42f, 1f);
                tmp.rectTransform.sizeDelta = new Vector2(18f, 1.5f);
            }

            void CreateItemLabel(Transform parent, string text, Vector3 pos)
            {
                var go = new GameObject("Label_" + text);
                go.transform.SetParent(parent, false);
                go.transform.position = pos;
                go.transform.rotation = Quaternion.Euler(55f, 0f, 0f);
                var tmp = go.AddComponent<TextMeshPro>();
                if (font != null) tmp.font = font;
                tmp.text = text;
                tmp.fontSize = 2.6f;
                tmp.alignment = TextAlignmentOptions.Center;
                tmp.color = new Color(0.90f, 0.94f, 1f, 1f);
                tmp.rectTransform.sizeDelta = new Vector2(3.2f, 0.8f);
            }

            GameObject SpawnShowcasePrefab(string assetPath, Transform parent, Vector3 pos, Quaternion rot, string label = null, float labelZOffset = -1.05f, Vector3? labelPosOverride = null)
            {
                var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(assetPath);
                if (prefab == null)
                {
                    Debug.LogWarning($"[ToonMidPoly-P2] Showcase missing prefab: {assetPath}");
                    return null;
                }
                var inst = (GameObject)PrefabUtility.InstantiatePrefab(prefab, scene);
                inst.transform.SetParent(parent, true);
                inst.transform.position = pos;
                inst.transform.rotation = rot;
                DisableGameplayBehavioursForShowcase(inst);

                if (!string.IsNullOrEmpty(label))
                {
                    Vector3 lpos = labelPosOverride ?? new Vector3(pos.x, 0.05f, pos.z + labelZOffset);
                    CreateItemLabel(parent, label, lpos);
                }
                return inst;
            }

            // -----------------------------------------------------------------
            // ROW 1 (z = +9.0): CORE, TABLERO (3x3), PORTAL, SHIELD
            // -----------------------------------------------------------------
            var row1 = new GameObject("01_Core_Tablero_Portal_Shield");
            CreateHeader(row1.transform, "1. CORE, TABLERO, PORTAL Y ESCUDO", new Vector3(-11.5f, -0.48f, 11.4f));

            SpawnShowcasePrefab("Assets/Prefabs/CorePrefab.prefab", row1.transform, new Vector3(-6.0f, 0.0f, 9.0f), Quaternion.identity, "El Core\n(Dual-World)", -1.35f);

            // 3x3 Board Grid Sample
            var boardGroup = new GameObject("Board_3x3_Sample");
            boardGroup.transform.SetParent(row1.transform, false);
            for (int gx = -1; gx <= 1; gx++)
            {
                for (int gz = -1; gz <= 1; gz++)
                {
                    SpawnShowcasePrefab("Assets/Prefabs/CellPrefab.prefab", boardGroup.transform, new Vector3(-1.2f + gx * 1.02f, 0.0f, 9.0f + gz * 1.02f), Quaternion.identity);
                }
            }
            CreateItemLabel(row1.transform, "Tablero 3x3\n(CellPrefab)", new Vector3(-1.2f, 0.05f, 7.1f));

            SpawnShowcasePrefab("Assets/Prefabs/PortalEnemigos.prefab", row1.transform, new Vector3(3.4f, -0.48f, 9.0f), Quaternion.Euler(0f, 180f, 0f), "Portal de Enemigos", -1.35f);
            SpawnShowcasePrefab("Assets/Prefabs/Effects/Shield.prefab", row1.transform, new Vector3(7.0f, 0.40f, 9.0f), Quaternion.identity, "Shield Dome", -1.35f);

            // Live Dynamic Toon Fog of War sample patch (3x3 billowing cloud plane)
            Material fogMat = AssetDatabase.LoadAssetAtPath<Material>("Assets/Materials/ToonMidPoly/VFX/M_Toon_DynamicFogOfWar.mat");
            if (fogMat != null)
            {
                var fogGo = GameObject.CreatePrimitive(PrimitiveType.Plane);
                fogGo.name = "DynamicFogOfWar_Preview";
                UnityEngine.Object.DestroyImmediate(fogGo.GetComponent<Collider>());
                fogGo.transform.SetParent(row1.transform, false);
                fogGo.transform.position = new Vector3(10.8f, 0.45f, 9.0f);
                fogGo.transform.localScale = new Vector3(0.32f, 1f, 0.32f);
                var fmr = fogGo.GetComponent<MeshRenderer>();
                fmr.sharedMaterial = fogMat;
                fmr.shadowCastingMode = ShadowCastingMode.Off;
                CreateItemLabel(row1.transform, "Dynamic Fog\n(Dual-World)", new Vector3(10.8f, 0.05f, 7.2f));
            }

            // -----------------------------------------------------------------
            // ROW 2 (z = +4.5): ALL 6 PATH TILES
            // -----------------------------------------------------------------
            var row2 = new GameObject("02_Caminos_Paths");
            CreateHeader(row2.transform, "2. CAMINOS Y BLOQUES ESPECIALES (6 PATH TILES)", new Vector3(-11.5f, -0.48f, 6.3f));

            (string path, string label)[] pathList =
            {
                ("Assets/Prefabs/PathPrefab.prefab",   "Path Básico"),
                ("Assets/Prefabs/PathDps.prefab",      "Path DPS\n(Daño)"),
                ("Assets/Prefabs/PathSlow.prefab",     "Path Slow\n(Hielo)"),
                ("Assets/Prefabs/PathStun.prefab",     "Path Stun\n(Parálisis)"),
                ("Assets/Prefabs/PathAntiHeal.prefab", "Path Anti-Heal"),
                ("Assets/Prefabs/PathExposure.prefab", "Path Exposure")
            };
            for (int i = 0; i < pathList.Length; i++)
            {
                float x = -7.5f + i * 3.0f;
                SpawnShowcasePrefab(pathList[i].path, row2.transform, new Vector3(x, 0.0f, 4.5f), Quaternion.identity, pathList[i].label, -1.05f);
            }

            // -----------------------------------------------------------------
            // ROW 3 (z = 0.0): ALL 13 TURRETS (each seated on a CellPrefab!)
            // -----------------------------------------------------------------
            var row3 = new GameObject("03_Torretas_13");
            CreateHeader(row3.transform, "3. LAS 13 TORRETAS TOON MID-POLY", new Vector3(-11.5f, -0.48f, 2.0f));

            (string path, string label)[] turretList =
            {
                ("Assets/Prefabs/Turrets/TurretBasicPrefab.prefab",      "Basic"),
                ("Assets/Prefabs/Turrets/TurretBallistaPrefab.prefab",   "Ballista"),
                ("Assets/Prefabs/Turrets/TurretSniper.prefab",           "Sniper"),
                ("Assets/Prefabs/Turrets/TurretMortarPrefab.prefab",     "Mortar"),
                ("Assets/Prefabs/Turrets/TurretFirePrefab.prefab",       "Fire"),
                ("Assets/Prefabs/Turrets/TurretTeslaPrefab.prefab",      "Tesla"),
                ("Assets/Prefabs/Turrets/TurretEnergyPrefab.prefab",     "Energy"),
                ("Assets/Prefabs/Turrets/TurretGuillotinePrefab.prefab", "Guillotine"),
                ("Assets/Prefabs/Turrets/TurretPurifierPrefab.prefab",   "Purifier"),
                ("Assets/Prefabs/Turrets/TurretReaperPrefab.prefab",     "Reaper"),
                ("Assets/Prefabs/Turrets/TurretRiftCannonPrefab.prefab", "Rift Cannon"),
                ("Assets/Prefabs/Turrets/TurretWarBannerPrefab.prefab",  "War Banner"),
                ("Assets/Prefabs/Turrets/TurretWardenPrefab.prefab",     "Warden")
            };
            float turretSpacing = 1.85f;
            float turretStartX = -((turretList.Length - 1) * turretSpacing) * 0.5f;
            for (int i = 0; i < turretList.Length; i++)
            {
                float x = turretStartX + i * turretSpacing;
                // Place CellPrefab base (top surface at y = +0.50) and turret cleanly on top
                SpawnShowcasePrefab("Assets/Prefabs/CellPrefab.prefab", row3.transform, new Vector3(x, 0.0f, 0.0f), Quaternion.identity);
                SpawnShowcasePrefab(turretList[i].path, row3.transform, new Vector3(x, 0.50f, 0.0f), Quaternion.Euler(0f, 180f, 0f),
                    turretList[i].label, labelPosOverride: new Vector3(x, 0.05f, -1.15f));
            }

            // -----------------------------------------------------------------
            // ROW 4 (z = -5.0): ENEMIES ZONE 1 (Goblin & Orc Horde)
            // -----------------------------------------------------------------
            var row4 = new GameObject("04_Enemigos_Zona1");
            CreateHeader(row4.transform, "4. ENEMIGOS ZONA 1 — HORDA GOBLIN / ORCO", new Vector3(-11.5f, -0.48f, -3.1f));

            (string path, string label)[] z1 =
            {
                ("Assets/Prefabs/Enemies/DirectEnemy.prefab",        "Goblin\n(Minion)"),
                ("Assets/Prefabs/Enemies/EnemyFastPrefab.prefab",    "Goblin Sprint\n(Fast)"),
                ("Assets/Prefabs/Enemies/EnemyHeavyPrefab.prefab",   "Ogre\n(Big)"),
                ("Assets/Prefabs/Enemies/EnemyMiniBossPrefab.prefab","Mini-Boss Ogre"),
                ("Assets/Prefabs/Enemies/EnemyBossPrefab.prefab",    "Rey Orco\n(Boss)")
            };
            SpawnEnemyRow(row4.transform, z1, -5.0f, "Assets/Prefabs/PathPrefab.prefab", SpawnShowcasePrefab);

            // -----------------------------------------------------------------
            // ROW 5 (z = -9.0): ENEMIES ZONE 2 (Undead & Necromancer)
            // -----------------------------------------------------------------
            var row5 = new GameObject("05_Enemigos_Zona2");
            CreateHeader(row5.transform, "5. ENEMIGOS ZONA 2 — LEGIÓN NO-MUERTA", new Vector3(-11.5f, -0.48f, -7.1f));

            (string path, string label)[] z2 =
            {
                ("Assets/Prefabs/Enemies/Zone2/DirectEnemy2.prefab",        "Esqueleto\n(Minion)"),
                ("Assets/Prefabs/Enemies/Zone2/EnemyFastPrefab2.prefab",    "Calavera\n(Fast)"),
                ("Assets/Prefabs/Enemies/Zone2/EnemyHeavyPrefab2.prefab",   "Mago Esqueleto\n(Big)"),
                ("Assets/Prefabs/Enemies/Zone2/EnemyMiniBossPrefab2.prefab","Caballero Negro\n(Mini-Boss)"),
                ("Assets/Prefabs/Enemies/Zone2/EnemyBossPrefab2.prefab",    "Nigromante\n(Boss)")
            };
            SpawnEnemyRow(row5.transform, z2, -9.0f, "Assets/Prefabs/PathAntiHeal.prefab", SpawnShowcasePrefab);

            // -----------------------------------------------------------------
            // ROW 6 (z = -13.0): ENEMIES ZONE 3 (Vampire & Abyssal Court)
            // -----------------------------------------------------------------
            var row6 = new GameObject("06_Enemigos_Zona3");
            CreateHeader(row6.transform, "6. ENEMIGOS ZONA 3 — CORTE VAMPÍRICA / ABISAL", new Vector3(-11.5f, -0.48f, -11.1f));

            (string path, string label)[] z3 =
            {
                ("Assets/Prefabs/Enemies/Zone3/DirectEnemy3.prefab",        "Vampiro\n(Minion)"),
                ("Assets/Prefabs/Enemies/Zone3/EnemyFastPrefab3.prefab",    "Pesadilla\n(Fast)"),
                ("Assets/Prefabs/Enemies/Zone3/EnemyHeavyPrefab3.prefab",   "Ojo Maligno\n(Big)"),
                ("Assets/Prefabs/Enemies/Zone3/EnemyMiniBossPrefab3.prefab","Progenitor\n(Mini-Boss)"),
                ("Assets/Prefabs/Enemies/Zone3/EnemyBossPrefab3.prefab",    "Ángel Caído\n(Boss)")
            };
            SpawnEnemyRow(row6.transform, z3, -13.0f, "Assets/Prefabs/PathExposure.prefab", SpawnShowcasePrefab);

            EditorSceneManager.SaveScene(scene, ShowcaseScenePath);
            Debug.Log($"[ToonMidPoly-P2] Saved Showcase Scene: {ShowcaseScenePath}");
        }

        private static void SpawnEnemyRow(
            Transform parent,
            (string path, string label)[] enemies,
            float z,
            string pedestalPath,
            Func<string, Transform, Vector3, Quaternion, string, float, Vector3?, GameObject> spawner)
        {
            float spacing = 3.2f;
            float startX = -((enemies.Length - 1) * spacing) * 0.5f;
            for (int i = 0; i < enemies.Length; i++)
            {
                float x = startX + i * spacing;
                spawner(pedestalPath, parent, new Vector3(x, -0.50f, z), Quaternion.identity, null, 0f, null);
                spawner(enemies[i].path, parent, new Vector3(x, 0.0f, z), Quaternion.Euler(0f, 180f, 0f),
                    enemies[i].label, -1.15f, new Vector3(x, 0.05f, z - 1.20f));
            }
        }

        private static void DisableGameplayBehavioursForShowcase(GameObject root)
        {
            foreach (var agent in root.GetComponentsInChildren<NavMeshAgent>(true))
                agent.enabled = false;

            foreach (var audio in root.GetComponentsInChildren<AudioSource>(true))
                audio.enabled = false;

            foreach (var mb in root.GetComponentsInChildren<MonoBehaviour>(true))
            {
                if (mb == null) continue;
                // Keep pure visual polish & TMP labels active; disable combat/movement/manager scripts in Showcase
                if (mb is ToonFloatingVisual || mb is EnemyVisualAnimator || mb is TextMeshPro || mb is ShowcaseOrbitCamera || mb is Volume)
                    continue;
                mb.enabled = false;
            }
        }

        private static void EnsureDir(string assetDir)
        {
            if (!Directory.Exists(assetDir)) Directory.CreateDirectory(assetDir);
        }

        private static Color Hex(string hex)
        {
            ColorUtility.TryParseHtmlString(hex, out Color c);
            return c;
        }
    }
}
#endif
