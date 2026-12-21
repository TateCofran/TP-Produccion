#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;

namespace ShadowRealms.Editor.ToonMidPoly
{
    /// <summary>
    /// Generates all 15 articulated Toon Mid-Poly enemy models + 20 animations + 5 AnimatorControllers,
    /// wires them cleanly into Assets/Prefabs/Enemies/**, and updates HitFlash / EnemyVisualAnimator /
    /// BoxColliders while preserving all gameplay scripts, stats, and abilities.
    /// </summary>
    public static class ToonMidPolyEnemyInstaller
    {
        private const string EnemyModelsDir = "Assets/Models/ToonMidPoly/Enemies";
        private const string EnemyMatsDir   = "Assets/Materials/ToonMidPoly/Enemies";
        private const string ToonShaderName = "Shadow Realms/Toon MidPoly";

        [MenuItem("Shadow Realms/Toon Mid-Poly/Run Phase 3 (15 Articulated Enemies + Animations)")]
        public static void RunInteractive()
        {
            RunAll();
            Debug.Log("[ToonMidPoly-P3] All 15 enemies & animations built!");
        }

        public static void RunBatch()
        {
            try
            {
                RunAll();
                Debug.Log("[ToonMidPoly-P3] BATCH ENEMIES + ANIMATIONS SUCCEEDED");
            }
            catch (Exception ex)
            {
                Debug.LogError("[ToonMidPoly-P3] BATCH FAILED: " + ex);
                EditorApplication.Exit(1);
            }
        }

        public static void RunAll()
        {
            EnsureDir(EnemyModelsDir);
            EnsureDir(EnemyMatsDir);

            Shader toonShader = Shader.Find(ToonShaderName);
            if (toonShader == null) throw new Exception($"Shader not found: {ToonShaderName}");

            var specs = ToonMidPolyEnemyBuilder.BuildAll15Enemies();

            // 1. Write all articulated part .obj + .mtl files
            int totalParts = 0;
            foreach (var spec in specs)
            {
                string dir = $"{EnemyModelsDir}/{spec.Id}";
                EnsureDir(dir);
                foreach (var part in spec.Parts)
                {
                    if (part.Builder.TriangleCount == 0) continue;
                    string rel = $"{dir}/{spec.Id}_{part.PartName}.obj";
                    part.Builder.WriteObj(Path.GetFullPath(rel), $"{spec.Id}_{part.PartName}");
                    totalParts++;
                }
            }

            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
            ConfigureEnemyModelImporters();

            // 2. Build vibrant Toon Mid-Poly enemy material palette
            var mats = BuildEnemyMaterials(toonShader);

            // 3. Build 20 AnimationClips + 5 AnimatorControllers
            var controllers = ToonMidPolyEnemyAnimatorBuilder.BuildAllControllers();

            // 4. Wire all 15 enemy prefabs
            foreach (var spec in specs)
            {
                WireEnemyPrefab(spec, mats, controllers[spec.Archetype]);
            }

            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);

            VerifyEnemies(specs);
            Debug.Log($"[ToonMidPoly-P3] Summary: 15 enemies rebuilt ({totalParts} articulated Mid-Poly parts), 20 animations & 5 AnimatorControllers wired.");
        }

        private static void ConfigureEnemyModelImporters()
        {
            string[] guids = AssetDatabase.FindAssets("t:Model", new[] { EnemyModelsDir });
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

        private static Dictionary<string, Material> BuildEnemyMaterials(Shader toon)
        {
            var dict = new Dictionary<string, Material>();

            Material Make(string key, Color baseCol, Color shadowCol, Color emission, float specAlpha = 0.28f, float outline = 0.015f, Color? rim = null)
            {
                string path = $"{EnemyMatsDir}/M_Toon_Char_{key}.mat";
                var mat = AssetDatabase.LoadAssetAtPath<Material>(path);
                if (mat == null)
                {
                    mat = new Material(toon);
                    AssetDatabase.CreateAsset(mat, path);
                }
                else mat.shader = toon;

                mat.SetColor("_BaseColor", baseCol);
                mat.SetFloat("_ColorBoost", 1.12f);
                mat.SetColor("_ShadowColor", shadowCol);
                mat.SetFloat("_ShadowThreshold", 0.08f);
                mat.SetFloat("_ShadowSmoothness", 0.045f);
                mat.SetFloat("_MidtoneThreshold", 0.50f);
                mat.SetFloat("_MidtoneStrength", 0.14f);
                mat.SetFloat("_AmbientStrength", 0.56f);
                mat.SetColor("_SpecularColor", new Color(1f, 0.98f, 0.92f, specAlpha));
                mat.SetFloat("_SpecularSize", 0.90f);
                mat.SetFloat("_SpecularSmoothness", 0.028f);
                mat.SetColor("_RimColor", rim ?? new Color(0.80f, 0.92f, 1f, 0.50f));
                mat.SetFloat("_RimPower", 3.0f);
                mat.SetFloat("_RimThreshold", 0.44f);
                mat.SetFloat("_RimSmoothness", 0.08f);
                mat.SetColor("_EmissionColor", emission);
                mat.SetColor("_OutlineColor", new Color(0.07f, 0.08f, 0.14f, 1f));
                mat.SetFloat("_OutlineWidth", outline);

                EditorUtility.SetDirty(mat);
                dict[key] = mat;
                return mat;
            }

            // Zone 1 Palette
            Make("GoblinSkin",    Hex("#62B84A"), Hex("#2B6935"), Color.black, 0.22f, 0.014f);
            Make("GoblinLime",    Hex("#86D645"), Hex("#3E7D2B"), Color.black, 0.24f, 0.014f);
            Make("OgreSkin",      Hex("#4F9447"), Hex("#224D30"), Color.black, 0.20f, 0.016f);
            Make("OrcKingSkin",   Hex("#3E8544"), Hex("#1B472B"), Color.black, 0.24f, 0.017f);
            Make("Leather",       Hex("#8C5735"), Hex("#4A291C"), Color.black, 0.16f, 0.013f);
            Make("ScarfBrown",    Hex("#A3693E"), Hex("#593320"), Color.black, 0.14f, 0.013f);
            Make("Bandage",       Hex("#E8DFC5"), Hex("#9C907A"), Color.black, 0.12f, 0.012f);
            Make("ClubWood",      Hex("#754829"), Hex("#3D2114"), Color.black, 0.16f, 0.014f);
            Make("RustBlade",     Hex("#9E5E42"), Hex("#522B22"), Color.black, 0.42f, 0.012f);
            Make("GoldBelt",      Hex("#D9A83B"), Hex("#7D5517"), Color.black, 0.48f, 0.013f);
            Make("GoldArmor",     Hex("#F7C844"), Hex("#A6681B"), Hex("#5A3A05") * 0.55f, 0.65f, 0.014f, new Color(1f, 0.94f, 0.6f, 0.65f));
            Make("CrimsonArmor",  Hex("#D92B3E"), Hex("#751228"), Color.black, 0.34f, 0.015f, new Color(1f, 0.6f, 0.6f, 0.5f));
            Make("DarkHair",      Hex("#232533"), Hex("#10111A"), Color.black, 0.28f, 0.014f);
            Make("DarkIron",      Hex("#4C5468"), Hex("#232738"), Color.black, 0.52f, 0.015f);
            Make("SilverSteel",   Hex("#CFD9E8"), Hex("#67748F"), Color.black, 0.72f, 0.013f);
            Make("IvoryTooth",    Hex("#FAF5E6"), Hex("#A89E8A"), Color.black, 0.24f, 0.008f);

            // Zone 2 Palette
            Make("Bone",          Hex("#EDE5CF"), Hex("#91887C"), Color.black, 0.24f, 0.013f);
            Make("BoneOlive",     Hex("#D6D1A9"), Hex("#7B7A5E"), Color.black, 0.24f, 0.014f);
            Make("DarkBone",      Hex("#5C5F73"), Hex("#2A2B3D"), Color.black, 0.30f, 0.015f);
            Make("HornBone",      Hex("#C9B896"), Hex("#6E5C48"), Color.black, 0.30f, 0.014f);
            Make("DarkSocket",    Hex("#141521"), Hex("#080810"), Color.black, 0.05f, 0.004f);
            Make("MageCrimson",   Hex("#B5243A"), Hex("#5E0F24"), Color.black, 0.20f, 0.015f);
            Make("MageGoldStripe",Hex("#E8A838"), Hex("#8F5716"), Color.black, 0.35f, 0.012f);
            Make("LichPurple",    Hex("#6F35B8"), Hex("#32135E"), Color.black, 0.26f, 0.016f, new Color(0.85f, 0.5f, 1f, 0.6f));

            // Zone 3 Palette
            Make("VampirePale",   Hex("#CED4E8"), Hex("#727999"), Color.black, 0.22f, 0.013f);
            Make("GothicBlack",   Hex("#292B3A"), Hex("#12131F"), Color.black, 0.30f, 0.014f);
            Make("AbyssIndigo",   Hex("#3A365C"), Hex("#1B1733"), Color.black, 0.32f, 0.014f);
            Make("AbyssPurple",   Hex("#5A3478"), Hex("#291340"), Color.black, 0.36f, 0.015f, new Color(1f, 0.45f, 0.7f, 0.55f));
            Make("ProgenitorGold",Hex("#D9A13B"), Hex("#7D4E15"), Color.black, 0.42f, 0.014f, new Color(1f, 0.92f, 0.55f, 0.55f));
            Make("ObsidianBoss",  Hex("#222533"), Hex("#0D0E17"), Color.black, 0.62f, 0.016f, new Color(1f, 0.88f, 0.42f, 0.7f));

            // Emissive Eyes & Magic Flames
            Make("EyeYellow",     Hex("#FFE645"), Hex("#D69E14"), Hex("#FFD520") * 1.9f, 0.50f, 0.005f);
            Make("EyeCyan",       Hex("#38F2FF"), Hex("#1489B8"), Hex("#20E2FF") * 2.0f, 0.50f, 0.005f);
            Make("EyeCrimson",    Hex("#FF2B4D"), Hex("#960D28"), Hex("#FF1E42") * 2.0f, 0.50f, 0.005f);
            Make("GhostCyan",     Hex("#48F7E8"), Hex("#178D99"), Hex("#2EEBD8") * 1.9f, 0.45f, 0.006f);
            Make("VioletFlame",   Hex("#C747FF"), Hex("#6714B8"), Hex("#B830FF") * 2.1f, 0.45f, 0.006f);

            return dict;
        }

        private static void WireEnemyPrefab(EnemyModelSpec spec, Dictionary<string, Material> mats, RuntimeAnimatorController controller)
        {
            if (!File.Exists(spec.PrefabPath))
            {
                Debug.LogWarning($"[ToonMidPoly-P3] Missing enemy prefab: {spec.PrefabPath}");
                return;
            }

            var root = PrefabUtility.LoadPrefabContents(spec.PrefabPath);
            try
            {
                // Normalize root scale cleanly to (1,1,1) so procedural VFX & HealthBar heights stay uniform
                root.transform.localScale = Vector3.one;

                // Remove legacy empty root MeshFilter / MeshRenderer (cluttered Renderer caching)
                var rootMr = root.GetComponent<MeshRenderer>();
                if (rootMr != null) UnityEngine.Object.DestroyImmediate(rootMr);
                var rootMf = root.GetComponent<MeshFilter>();
                if (rootMf != null) UnityEngine.Object.DestroyImmediate(rootMf);

                // Remove old FBX model children & legacy static Shield/Impact clutter (keep Speed Aura on Heavy Z1 if we replace it in VFX phase)
                var toRemove = new List<GameObject>();
                for (int i = 0; i < root.transform.childCount; i++)
                {
                    var child = root.transform.GetChild(i).gameObject;
                    // Keep Speed Aura on Z1 Heavy (upgraded in VFX phase); remove old FBX rigs & baked static Shield clones
                    if (child.name.Equals("Speed Aura", StringComparison.OrdinalIgnoreCase)) continue;
                    toRemove.Add(child);
                }
                foreach (var go in toRemove) UnityEngine.Object.DestroyImmediate(go);

                // Reset facingOffsetEuler = (0,0,0) since all new models face +Z natively
                var enemyComp = root.GetComponent<Enemy>();
                if (enemyComp != null)
                {
                    var so = new SerializedObject(enemyComp);
                    var facingProp = so.FindProperty("facingOffsetEuler");
                    if (facingProp != null) facingProp.vector3Value = Vector3.zero;
                    so.ApplyModifiedPropertiesWithoutUndo();
                }

                // Update BoxCollider cleanly to match new character height
                var col = root.GetComponent<BoxCollider>();
                if (col != null)
                {
                    col.center = new Vector3(0f, spec.ColliderHeight * 0.5f, 0f);
                    col.size = new Vector3(spec.ColliderRadius * 2f, spec.ColliderHeight, spec.ColliderRadius * 2f);
                }

                // Build clean articulated hierarchy: Visual_ToonMidPoly (Animator) -> BodyRoot -> Parts
                var visualGo = new GameObject("Visual_ToonMidPoly");
                visualGo.transform.SetParent(root.transform, false);
                visualGo.transform.localPosition = Vector3.zero;
                visualGo.transform.localRotation = Quaternion.identity;
                visualGo.transform.localScale = Vector3.one * spec.VisualScale;

                var animator = visualGo.AddComponent<Animator>();
                animator.runtimeAnimatorController = controller;
                animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;

                var bodyRoot = new GameObject("BodyRoot");
                bodyRoot.transform.SetParent(visualGo.transform, false);
                bodyRoot.transform.localPosition = Vector3.zero;
                bodyRoot.transform.localRotation = Quaternion.identity;
                bodyRoot.transform.localScale = Vector3.one;

                foreach (var part in spec.Parts)
                {
                    if (part.Builder.TriangleCount == 0) continue;
                    string objPath = $"{EnemyModelsDir}/{spec.Id}/{spec.Id}_{part.PartName}.obj";
                    Mesh mesh = AssetDatabase.LoadAssetAtPath<Mesh>(objPath);
                    if (mesh == null) throw new Exception($"Failed to load enemy part mesh: {objPath}");

                    var partGo = new GameObject(part.PartName);
                    partGo.transform.SetParent(bodyRoot.transform, false);
                    partGo.transform.localPosition = part.LocalPos;
                    partGo.transform.localEulerAngles = part.LocalEuler;
                    partGo.transform.localScale = Vector3.one;

                    var mf = partGo.AddComponent<MeshFilter>();
                    var mr = partGo.AddComponent<MeshRenderer>();
                    mf.sharedMesh = mesh;

                    // Map materials directly from Builder.MaterialOrder — 100% guaranteed match!
                    var order = part.Builder.MaterialOrder;
                    var assigned = new Material[order.Count];
                    for (int i = 0; i < order.Count; i++)
                    {
                        if (!mats.TryGetValue(order[i], out assigned[i]))
                            throw new Exception($"Missing enemy material '{order[i]}' for {spec.Id}_{part.PartName}");
                    }
                    mr.sharedMaterials = assigned;
                }

                // Wire EnemyVisualAnimator cleanly onto root
                var visualAnim = root.GetComponent<EnemyVisualAnimator>();
                if (visualAnim == null) visualAnim = root.AddComponent<EnemyVisualAnimator>();
                {
                    var so = new SerializedObject(visualAnim);
                    var animProp = so.FindProperty("animator");
                    if (animProp != null) animProp.objectReferenceValue = animator;
                    so.ApplyModifiedPropertiesWithoutUndo();
                }

                // Point HitFlash.punchTarget to Visual_ToonMidPoly so hit squash doesn't shake HealthBar or Collider!
                var hitFlash = root.GetComponent<HitFlash>();
                if (hitFlash != null)
                {
                    var so = new SerializedObject(hitFlash);
                    var punchProp = so.FindProperty("punchTarget");
                    if (punchProp != null) punchProp.objectReferenceValue = visualGo.transform;
                    so.ApplyModifiedPropertiesWithoutUndo();
                }

                PrefabUtility.SaveAsPrefabAsset(root, spec.PrefabPath);
                Debug.Log($"[ToonMidPoly-P3] Wired {Path.GetFileName(spec.PrefabPath)} ({spec.Id}, {spec.Archetype})");
            }
            finally
            {
                PrefabUtility.UnloadPrefabContents(root);
            }
        }

        private static void VerifyEnemies(List<EnemyModelSpec> specs)
        {
            foreach (var spec in specs)
            {
                var go = AssetDatabase.LoadAssetAtPath<GameObject>(spec.PrefabPath);
                if (go == null) continue;
                var anim = go.GetComponentInChildren<Animator>(true);
                int totalTris = 0;
                int mismatches = 0;
                foreach (var mf in go.GetComponentsInChildren<MeshFilter>(true))
                {
                    var mr = mf.GetComponent<MeshRenderer>();
                    if (mf.sharedMesh == null || mr == null) continue;
                    totalTris += mf.sharedMesh.triangles.Length / 3;
                    if (mf.sharedMesh.subMeshCount != mr.sharedMaterials.Length) mismatches++;
                }
                string status = (mismatches == 0 && anim != null && anim.runtimeAnimatorController != null) ? "OK" : "FAIL";
                Debug.Log($"[ToonMidPoly-P3] VERIFY {Path.GetFileName(spec.PrefabPath)}: tris={totalTris}, ctrl={(anim?.runtimeAnimatorController?.name ?? "NONE")}, mismatches={mismatches} [{status}]");
            }
        }

        private static void EnsureDir(string dir)
        {
            if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
        }

        private static Color Hex(string hex)
        {
            ColorUtility.TryParseHtmlString(hex, out Color c);
            return c;
        }
    }
}
#endif
