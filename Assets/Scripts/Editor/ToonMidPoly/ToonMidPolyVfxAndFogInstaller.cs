#if UNITY_EDITOR
using System;
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

namespace ShadowRealms.Editor.ToonMidPoly
{
    /// <summary>
    /// Overhauls Enemy VFX (Death bursts per zone, Speed Aura, Heal Pulse, Summon, Revive, EMP,
    /// Linked Shield), wires all empty/misassigned ability VFX slots on the 15 enemy prefabs,
    /// and wires the new Dynamic Dual-World Toon Fog of War into GameScene.unity.
    /// </summary>
    public static class ToonMidPolyVfxAndFogInstaller
    {
        private const string VfxPrefabsDir = "Assets/Prefabs/Effects/ToonVFX";
        private const string VfxMatsDir    = "Assets/Materials/ToonMidPoly/VFX";

        [MenuItem("Shadow Realms/Toon Mid-Poly/Run Phase 4 (Enemy VFX + Dynamic FogOfWar)")]
        public static void RunInteractive()
        {
            RunAll();
            Debug.Log("[ToonMidPoly-P4] Enemy VFX & Dynamic Fog of War installed!");
        }

        public static void RunBatch()
        {
            try
            {
                RunAll();
                Debug.Log("[ToonMidPoly-P4] BATCH VFX + FOG SUCCEEDED");
            }
            catch (Exception ex)
            {
                Debug.LogError("[ToonMidPoly-P4] BATCH FAILED: " + ex);
                EditorApplication.Exit(1);
            }
        }

        public static void RunAll()
        {
            EnsureDir(VfxPrefabsDir);
            EnsureDir(VfxMatsDir);

            Shader fogShader = Shader.Find("Shadow Realms/Toon Dynamic FogOfWar");
            Shader auraShader = Shader.Find("Shadow Realms/Toon Aura Ring");
            Shader crystalShader = Shader.Find("Shadow Realms/Toon Crystal Glass");
            Shader particleShader = Shader.Find("Universal Render Pipeline/Particles/Unlit") ?? Shader.Find("Sprites/Default");

            if (fogShader == null) throw new Exception("Shader not found: Shadow Realms/Toon Dynamic FogOfWar");
            if (auraShader == null) throw new Exception("Shader not found: Shadow Realms/Toon Aura Ring");
            if (crystalShader == null) throw new Exception("Shader not found: Shadow Realms/Toon Crystal Glass");

            // 1. Dynamic Fog of War Material + Reveal Burst VFX
            Material fogMat = CreateOrUpdateFogMaterial(fogShader);
            Material fogPuffMat = CreateToonParticleMat("M_ToonVFX_FogReveal", particleShader, new Color(0.55f, 0.90f, 1.0f, 0.85f));
            GameObject fogRevealVfx = CreateBurstVfxPrefab($"{VfxPrefabsDir}/VFX_FogReveal.prefab", fogPuffMat,
                new Color(0.45f, 0.92f, 1.0f, 0.9f), new Color(0.85f, 0.96f, 1.0f, 0.0f),
                count: 14, speed: 2.2f, size: 0.45f, lifetime: 0.75f, auraMat: null);

            // 2. Aura & Ability Materials
            Material speedAuraMat  = CreateAuraMat("M_ToonVFX_SpeedAura",  auraShader, new Color(0.30f, 1.45f, 0.48f, 0.88f), new Color(1.55f, 1.38f, 0.25f, 0.95f), 0.56f, 0.96f, 10f, 2.8f, 1.0f);
            Material healAuraMat   = CreateAuraMat("M_ToonVFX_HealAura",   auraShader, new Color(0.25f, 1.55f, 0.75f, 0.90f), new Color(0.85f, 1.65f, 0.65f, 0.95f), 0.35f, 0.94f,  6f, 1.8f, 0.0f);
            Material summonAuraMat = CreateAuraMat("M_ToonVFX_SummonAura", auraShader, new Color(0.95f, 0.22f, 1.55f, 0.92f), new Color(1.65f, 0.32f, 0.62f, 0.98f), 0.40f, 0.96f,  8f, -3.2f, 0.0f);
            Material reviveAuraMat = CreateAuraMat("M_ToonVFX_ReviveAura", auraShader, new Color(1.65f, 0.35f, 0.20f, 0.92f), new Color(1.85f, 1.45f, 0.35f, 0.98f), 0.32f, 0.96f, 12f, 4.0f, 1.0f);
            Material empAuraMat    = CreateAuraMat("M_ToonVFX_EmpAura",    auraShader, new Color(1.75f, 1.35f, 0.25f, 0.95f), new Color(0.45f, 0.20f, 0.95f, 0.95f), 0.48f, 0.98f, 14f, 5.2f, 1.0f);

            Material linkedShieldMat = CreateOrUpdateMat($"{VfxMatsDir}/M_ToonVFX_LinkedShield.mat", crystalShader);
            linkedShieldMat.SetColor("_BaseColor", new Color(0.55f, 0.16f, 0.92f, 0.28f));
            linkedShieldMat.SetColor("_SecondaryColor", new Color(0.85f, 0.25f, 1.0f, 0.32f));
            linkedShieldMat.SetFloat("_GradientMix", 0.55f);
            linkedShieldMat.SetColor("_RimColor", new Color(1.25f, 0.52f, 1.85f, 1.0f));
            linkedShieldMat.SetFloat("_RimPower", 2.0f);
            linkedShieldMat.SetFloat("_HexScale", 10.0f);
            linkedShieldMat.SetFloat("_HexIntensity", 0.80f);
            linkedShieldMat.SetColor("_EmissionColor", new Color(0.32f, 0.08f, 0.55f, 1.0f));
            EditorUtility.SetDirty(linkedShieldMat);

            // 3. Upgrade Speed Aura.prefab
            UpgradeSpeedAuraPrefab(speedAuraMat);

            // 4. Create 5 Dedicated Enemy Ability VFX Prefabs
            Material healPartMat   = CreateToonParticleMat("M_ToonVFX_HealParticles",   particleShader, new Color(0.35f, 1.0f, 0.65f, 1f));
            Material summonPartMat = CreateToonParticleMat("M_ToonVFX_SummonParticles", particleShader, new Color(0.85f, 0.30f, 1.0f, 1f));
            Material revivePartMat = CreateToonParticleMat("M_ToonVFX_ReviveParticles", particleShader, new Color(1.0f, 0.65f, 0.20f, 1f));
            Material empPartMat    = CreateToonParticleMat("M_ToonVFX_EmpParticles",    particleShader, new Color(1.0f, 0.88f, 0.28f, 1f));

            GameObject healVfx   = CreateBurstVfxPrefab($"{VfxPrefabsDir}/VFX_EnemyHealPulse.prefab", healPartMat,
                new Color(0.30f, 1.0f, 0.62f, 1f), new Color(0.85f, 1.0f, 0.55f, 0f), 16, 2.4f, 0.26f, 1.0f, healAuraMat, 1.6f);
            GameObject summonVfx = CreateBurstVfxPrefab($"{VfxPrefabsDir}/VFX_EnemySummon.prefab", summonPartMat,
                new Color(0.88f, 0.24f, 1.0f, 1f), new Color(1.0f, 0.25f, 0.55f, 0f), 22, 3.0f, 0.32f, 1.1f, summonAuraMat, 2.1f);
            GameObject reviveVfx = CreateBurstVfxPrefab($"{VfxPrefabsDir}/VFX_EnemyRevive.prefab", revivePartMat,
                new Color(1.0f, 0.82f, 0.25f, 1f), new Color(1.0f, 0.22f, 0.18f, 0f), 26, 3.6f, 0.34f, 1.2f, reviveAuraMat, 2.2f);
            GameObject empVfx    = CreateBurstVfxPrefab($"{VfxPrefabsDir}/VFX_EnemyEMP.prefab", empPartMat,
                new Color(1.0f, 0.90f, 0.32f, 1f), new Color(0.35f, 0.12f, 0.65f, 0f), 32, 4.8f, 0.36f, 1.3f, empAuraMat, 3.8f);
            GameObject linkedShieldVfx = CreateLinkedShieldPrefab($"{VfxPrefabsDir}/VFX_EnemyLinkedShield.prefab", linkedShieldMat);

            // 5. Upgrade the 3 Zone Death VFX Prefabs
            Material goblinDeathMat   = CreateToonParticleMat("M_ToonVFX_DeathGoblin",   particleShader, new Color(0.45f, 0.95f, 0.32f, 1f));
            Material skeletonDeathMat = CreateToonParticleMat("M_ToonVFX_DeathSkeleton", particleShader, new Color(0.68f, 0.38f, 1.0f, 1f));
            Material vampireDeathMat  = CreateToonParticleMat("M_ToonVFX_DeathVampire",  particleShader, new Color(0.95f, 0.16f, 0.32f, 1f));

            UpgradeDeathVfx("Assets/Prefabs/Effects/Death/VFX_Death_Goblin.prefab",   goblinDeathMat,   new Color(0.55f, 1.0f, 0.35f, 1f), new Color(0.22f, 0.55f, 0.18f, 0f), speedAuraMat);
            UpgradeDeathVfx("Assets/Prefabs/Effects/Death/VFX_Death_Skeleton.prefab", skeletonDeathMat, new Color(0.75f, 0.45f, 1.0f, 1f), new Color(0.28f, 0.92f, 0.95f, 0f), summonAuraMat);
            UpgradeDeathVfx("Assets/Prefabs/Effects/Death/VFX_Death_Vampire.prefab",  vampireDeathMat,  new Color(1.0f, 0.18f, 0.35f, 1f), new Color(0.16f, 0.04f, 0.16f, 0f), reviveAuraMat);

            // 6. Wire ALL empty/misassigned Ability VFX slots across Enemy Prefabs
            WireEnemyAbilityVfxSlots(healVfx, summonVfx, reviveVfx, empVfx, linkedShieldVfx);

            // 7. Wire Dynamic Fog of War into GameScene.unity
            WireGameSceneFogOfWar(fogMat, fogRevealVfx);

            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
            Debug.Log("[ToonMidPoly-P4] Summary: Dynamic FogOfWar wired in GameScene, 3 Death VFX upgraded, Speed Aura upgraded, 6 Enemy/Fog VFX prefabs created & linked to all enemy abilities.");
        }

        private static Material CreateOrUpdateFogMaterial(Shader fogShader)
        {
            var mat = CreateOrUpdateMat($"{VfxMatsDir}/M_Toon_DynamicFogOfWar.mat", fogShader);
            mat.SetColor("_NormalDeepColor", new Color(0.09f, 0.15f, 0.27f, 0.96f));
            mat.SetColor("_NormalMidColor",  new Color(0.17f, 0.31f, 0.50f, 0.94f));
            mat.SetColor("_NormalHighlight", new Color(0.45f, 0.88f, 1.00f, 1.00f));
            mat.SetColor("_NormalEdgeGlow",  new Color(0.35f, 1.75f, 2.35f, 1.00f));

            mat.SetColor("_OtherDeepColor",  new Color(0.14f, 0.05f, 0.18f, 0.97f));
            mat.SetColor("_OtherMidColor",   new Color(0.34f, 0.09f, 0.26f, 0.95f));
            mat.SetColor("_OtherHighlight",  new Color(1.00f, 0.34f, 0.55f, 1.00f));
            mat.SetColor("_OtherEdgeGlow",   new Color(2.40f, 0.32f, 0.62f, 1.00f));

            mat.SetFloat("_WorldBlend", 0f);
            mat.SetFloat("_CloudScale", 0.56f);
            mat.SetFloat("_FlowSpeed", 0.26f);
            mat.SetFloat("_WaveHeight", 0.24f);
            mat.SetFloat("_SparkIntensity", 0.90f);
            mat.SetFloat("_Dissolve", 0f);
            EditorUtility.SetDirty(mat);
            return mat;
        }

        private static Material CreateAuraMat(string name, Shader shader, Color mainCol, Color accentCol, float innerR, float outerR, float segs, float spin, float chevron)
        {
            var mat = CreateOrUpdateMat($"{VfxMatsDir}/{name}.mat", shader);
            mat.SetColor("_MainColor", mainCol);
            mat.SetColor("_AccentColor", accentCol);
            mat.SetFloat("_InnerRadius", innerR);
            mat.SetFloat("_OuterRadius", outerR);
            mat.SetFloat("_Segments", segs);
            mat.SetFloat("_SpinSpeed", spin);
            mat.SetFloat("_PulseSpeed", 3.5f);
            mat.SetFloat("_ChevronStyle", chevron);
            EditorUtility.SetDirty(mat);
            return mat;
        }

        private static Material CreateToonParticleMat(string name, Shader shader, Color tint)
        {
            var mat = CreateOrUpdateMat($"{VfxMatsDir}/{name}.mat", shader);
            if (mat.HasProperty("_BaseColor")) mat.SetColor("_BaseColor", tint);
            if (mat.HasProperty("_Color")) mat.SetColor("_Color", tint);
            if (mat.HasProperty("_Surface")) mat.SetFloat("_Surface", 1f); // Transparent
            if (mat.HasProperty("_Blend")) mat.SetFloat("_Blend", 0f);     // Alpha
            mat.renderQueue = 3000;
            EditorUtility.SetDirty(mat);
            return mat;
        }

        private static Material CreateOrUpdateMat(string path, Shader shader)
        {
            var mat = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (mat == null)
            {
                mat = new Material(shader);
                AssetDatabase.CreateAsset(mat, path);
            }
            else
            {
                mat.shader = shader;
            }
            return mat;
        }

        private static void UpgradeSpeedAuraPrefab(Material auraMat)
        {
            string path = "Assets/Prefabs/Speed Aura.prefab";
            if (!File.Exists(path)) return;
            var root = PrefabUtility.LoadPrefabContents(path);
            try
            {
                var mf = root.GetComponent<MeshFilter>();
                var mr = root.GetComponent<MeshRenderer>();
                // Swap flat cylinder for clean Quad facing +Y
                var quad = GameObject.CreatePrimitive(PrimitiveType.Quad);
                Mesh quadMesh = quad.GetComponent<MeshFilter>().sharedMesh;
                UnityEngine.Object.DestroyImmediate(quad);

                if (mf != null) mf.sharedMesh = quadMesh;
                if (mr != null)
                {
                    mr.sharedMaterials = new[] { auraMat };
                    mr.shadowCastingMode = ShadowCastingMode.Off;
                    mr.receiveShadows = false;
                }
                root.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                root.transform.localScale = new Vector3(2.4f, 2.4f, 1f);

                PrefabUtility.SaveAsPrefabAsset(root, path);
            }
            finally
            {
                PrefabUtility.UnloadPrefabContents(root);
            }

            // Clean up Speed Aura transform inside EnemyHeavyPrefab
            string ogrePath = "Assets/Prefabs/Enemies/EnemyHeavyPrefab.prefab";
            if (File.Exists(ogrePath))
            {
                var ogreRoot = PrefabUtility.LoadPrefabContents(ogrePath);
                try
                {
                    var aura = ogreRoot.transform.Find("Speed Aura");
                    if (aura != null)
                    {
                        aura.localPosition = new Vector3(0f, 0.06f, 0f);
                        aura.localRotation = Quaternion.Euler(90f, 0f, 0f);
                        aura.localScale = new Vector3(2.6f, 2.6f, 1f);
                    }
                    PrefabUtility.SaveAsPrefabAsset(ogreRoot, ogrePath);
                }
                finally
                {
                    PrefabUtility.UnloadPrefabContents(ogreRoot);
                }
            }
        }

        private static GameObject CreateBurstVfxPrefab(
            string prefabPath, Material partMat, Color startCol, Color endCol,
            int count, float speed, float size, float lifetime, Material auraMat, float ringScale = 1.8f)
        {
            var go = new GameObject(Path.GetFileNameWithoutExtension(prefabPath));
            var ps = go.AddComponent<ParticleSystem>();
            ConfigureToonBurst(ps, partMat, startCol, endCol, count, speed, size, lifetime);

            if (auraMat != null)
            {
                var ring = GameObject.CreatePrimitive(PrimitiveType.Quad);
                ring.name = "ToonRing";
                UnityEngine.Object.DestroyImmediate(ring.GetComponent<Collider>());
                ring.transform.SetParent(go.transform, false);
                ring.transform.localPosition = new Vector3(0f, 0.08f, 0f);
                ring.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                ring.transform.localScale = new Vector3(ringScale, ringScale, 1f);
                var mr = ring.GetComponent<MeshRenderer>();
                mr.sharedMaterial = auraMat;
                mr.shadowCastingMode = ShadowCastingMode.Off;
                mr.receiveShadows = false;
            }

            var saved = PrefabUtility.SaveAsPrefabAsset(go, prefabPath);
            UnityEngine.Object.DestroyImmediate(go);
            return saved;
        }

        private static GameObject CreateLinkedShieldPrefab(string prefabPath, Material shieldMat)
        {
            var go = new GameObject("VFX_EnemyLinkedShield");
            var mf = go.AddComponent<MeshFilter>();
            var mr = go.AddComponent<MeshRenderer>();
            Mesh dome = AssetDatabase.LoadAssetAtPath<Mesh>("Assets/Models/ToonMidPoly/ShieldDome_ToonMidPoly.obj");
            if (dome != null) mf.sharedMesh = dome;
            mr.sharedMaterial = shieldMat;
            mr.shadowCastingMode = ShadowCastingMode.Off;
            mr.receiveShadows = false;
            go.transform.localPosition = new Vector3(0f, 1.05f, 0f);
            go.transform.localScale = Vector3.one * 2.15f;

            var saved = PrefabUtility.SaveAsPrefabAsset(go, prefabPath);
            UnityEngine.Object.DestroyImmediate(go);
            return saved;
        }

        private static void UpgradeDeathVfx(string prefabPath, Material partMat, Color startCol, Color endCol, Material ringMat)
        {
            if (!File.Exists(prefabPath)) return;
            var root = PrefabUtility.LoadPrefabContents(prefabPath);
            try
            {
                var ps = root.GetComponent<ParticleSystem>();
                if (ps == null) ps = root.AddComponent<ParticleSystem>();
                ConfigureToonBurst(ps, partMat, startCol, endCol, count: 24, speed: 3.4f, size: 0.36f, lifetime: 0.65f);

                // Upgrade child Puff particle system too
                var puff = root.transform.Find("Puff");
                if (puff != null && puff.TryGetComponent<ParticleSystem>(out var puffPs))
                {
                    ConfigureToonBurst(puffPs, partMat, Color.Lerp(startCol, Color.white, 0.35f), endCol, count: 10, speed: 1.4f, size: 0.62f, lifetime: 0.55f);
                }

                // Add crisp Toon impact flash ring if not present
                var ringTr = root.transform.Find("DeathRing_Toon");
                if (ringTr == null && ringMat != null)
                {
                    var ring = GameObject.CreatePrimitive(PrimitiveType.Quad);
                    ring.name = "DeathRing_Toon";
                    UnityEngine.Object.DestroyImmediate(ring.GetComponent<Collider>());
                    ring.transform.SetParent(root.transform, false);
                    ring.transform.localPosition = new Vector3(0f, -0.45f, 0f);
                    ring.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                    ring.transform.localScale = new Vector3(1.45f, 1.45f, 1f);
                    var mr = ring.GetComponent<MeshRenderer>();
                    mr.sharedMaterial = ringMat;
                    mr.shadowCastingMode = ShadowCastingMode.Off;
                    mr.receiveShadows = false;
                }

                PrefabUtility.SaveAsPrefabAsset(root, prefabPath);
            }
            finally
            {
                PrefabUtility.UnloadPrefabContents(root);
            }
        }

        private static void ConfigureToonBurst(ParticleSystem ps, Material mat, Color startCol, Color endCol, int count, float speed, float size, float lifetime)
        {
            var main = ps.main;
            main.loop = false;
            main.duration = lifetime;
            main.startLifetime = new ParticleSystem.MinMaxCurve(lifetime * 0.65f, lifetime);
            main.startSpeed = new ParticleSystem.MinMaxCurve(speed * 0.45f, speed);
            main.startSize = new ParticleSystem.MinMaxCurve(size * 0.6f, size);
            main.startColor = startCol;
            main.gravityModifier = 0.25f;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.playOnAwake = true;

            var emission = ps.emission;
            emission.enabled = true;
            emission.rateOverTime = 0f;
            emission.SetBursts(new[] { new ParticleSystem.Burst(0f, (short)count) });

            var shape = ps.shape;
            shape.enabled = true;
            shape.shapeType = ParticleSystemShapeType.Sphere;
            shape.radius = 0.28f;

            var colOverLife = ps.colorOverLifetime;
            colOverLife.enabled = true;
            var grad = new Gradient();
            grad.SetKeys(
                new[] { new GradientColorKey(startCol, 0f), new GradientColorKey(endCol, 1f) },
                new[] { new GradientAlphaKey(1f, 0f), new GradientAlphaKey(0.95f, 0.55f), new GradientAlphaKey(0f, 1f) }
            );
            colOverLife.color = new ParticleSystem.MinMaxGradient(grad);

            var sizeOverLife = ps.sizeOverLifetime;
            sizeOverLife.enabled = true;
            sizeOverLife.size = new ParticleSystem.MinMaxCurve(1f, new AnimationCurve(
                new Keyframe(0f, 0.4f), new Keyframe(0.25f, 1.15f), new Keyframe(1f, 0f)));

            var rend = ps.GetComponent<ParticleSystemRenderer>();
            if (rend != null)
            {
                rend.renderMode = ParticleSystemRenderMode.Mesh;
                Mesh sphereMesh = AssetDatabase.LoadAssetAtPath<Mesh>("Assets/Models/ToonMidPoly/ShieldDome_ToonMidPoly.obj");
                if (sphereMesh != null) rend.mesh = sphereMesh;
                rend.sharedMaterial = mat;
                rend.shadowCastingMode = ShadowCastingMode.Off;
                rend.receiveShadows = false;
            }
        }

        private static void WireEnemyAbilityVfxSlots(
            GameObject healVfx, GameObject summonVfx, GameObject reviveVfx, GameObject empVfx, GameObject linkedShieldVfx)
        {
            void AssignProp(string prefabPath, string compTypeName, string propName, UnityEngine.Object value)
            {
                if (!File.Exists(prefabPath) || value == null) return;
                var root = PrefabUtility.LoadPrefabContents(prefabPath);
                try
                {
                    foreach (var mb in root.GetComponents<MonoBehaviour>())
                    {
                        if (mb == null || mb.GetType().Name != compTypeName) continue;
                        var so = new SerializedObject(mb);
                        var p = so.FindProperty(propName);
                        if (p != null)
                        {
                            p.objectReferenceValue = value;
                            so.ApplyModifiedPropertiesWithoutUndo();
                            PrefabUtility.SaveAsPrefabAsset(root, prefabPath);
                            Debug.Log($"[ToonMidPoly-P4] Wired {Path.GetFileName(prefabPath)}.{compTypeName}.{propName} -> {value.name}");
                        }
                    }
                }
                finally
                {
                    PrefabUtility.UnloadPrefabContents(root);
                }
            }

            // Zone 1 Boss: Summon VFX
            AssignProp("Assets/Prefabs/Enemies/EnemyBossPrefab.prefab", "Ability_SpawnMinionsPeriodic", "spawnVfxPrefab", summonVfx);
            // Zone 2 MiniBoss (Caballero Negro): Revive VFX
            AssignProp("Assets/Prefabs/Enemies/Zone2/EnemyMiniBossPrefab2.prefab", "Ability_SecondLifeBerserk", "reviveVfx", reviveVfx);
            // Zone 2 Boss (Nigromante): Linked Shield & Summon VFX
            AssignProp("Assets/Prefabs/Enemies/Zone2/EnemyBossPrefab2.prefab", "Ability_LinkedShield", "shieldActiveVfxPrefab", linkedShieldVfx);
            AssignProp("Assets/Prefabs/Enemies/Zone2/EnemyBossPrefab2.prefab", "Ability_LinkedShield", "spawnVfxPrefab", summonVfx);
            // Zone 3 Minion & Heavy: Fix wrong Shield 2 assignment -> real Heal Pulse VFX!
            AssignProp("Assets/Prefabs/Enemies/Zone3/DirectEnemy3.prefab", "Ability_HealOnAllyDeath", "healVfxPrefab", healVfx);
            AssignProp("Assets/Prefabs/Enemies/Zone3/EnemyHeavyPrefab3.prefab", "Ability_HealAura", "healPulseVfx", healVfx);
            // Zone 3 MiniBoss (Progenitor): SelfHeal + SpawnOnDeath
            AssignProp("Assets/Prefabs/Enemies/Zone3/EnemyMiniBossPrefab3.prefab", "Ability_SelfHealPeriodic", "healVfxPrefab", healVfx);
            AssignProp("Assets/Prefabs/Enemies/Zone3/EnemyMiniBossPrefab3.prefab", "Ability_SpawnOnDeath", "spawnVfxPrefab", summonVfx);
            // Zone 3 Boss (Angel Caido): EMP + Destroy Turret VFX
            AssignProp("Assets/Prefabs/Enemies/Zone3/EnemyBossPrefab3.prefab", "Ability_DisableTowersEMP", "empVfxPrefab", empVfx);
            AssignProp("Assets/Prefabs/Enemies/Zone3/EnemyBossPrefab3.prefab", "Ability_DestroyRandomTurretOnLowHP", "destroyVfxPrefab", reviveVfx);
        }

        private static void WireGameSceneFogOfWar(Material fogMat, GameObject revealVfx)
        {
            string scenePath = "Assets/Scenes/GameScene.unity";
            if (!File.Exists(scenePath)) return;
            var scene = EditorSceneManager.OpenScene(scenePath, OpenSceneMode.Single);
            var fog = UnityEngine.Object.FindFirstObjectByType<FogOfWarSystem>(FindObjectsInactive.Include);
            if (fog != null)
            {
                var so = new SerializedObject(fog);
                var norm = so.FindProperty("normalWorldMaterial");
                var other = so.FindProperty("otherWorldMaterial");
                var rev = so.FindProperty("revealVfxPrefab");
                var prefab = so.FindProperty("fogTilePrefab");
                var dur = so.FindProperty("dissolveDuration");

                if (norm != null) norm.objectReferenceValue = fogMat;
                if (other != null) other.objectReferenceValue = fogMat;
                if (rev != null) rev.objectReferenceValue = revealVfx;
                // Clear old flat quad prefab if set, so FogOfWarSystem uses its 6x6 subdivided billowing cloud mesh!
                if (prefab != null) prefab.objectReferenceValue = null;
                if (dur != null) dur.floatValue = 0.55f;

                so.ApplyModifiedPropertiesWithoutUndo();
                EditorSceneManager.MarkSceneDirty(scene);
                EditorSceneManager.SaveScene(scene);
                Debug.Log("[ToonMidPoly-P4] Wired Dynamic Toon FogOfWar into GameScene.unity");
            }
            else
            {
                Debug.LogWarning("[ToonMidPoly-P4] FogOfWarSystem not found in GameScene.unity");
            }
        }

        private static void EnsureDir(string dir)
        {
            if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
        }
    }
}
#endif
