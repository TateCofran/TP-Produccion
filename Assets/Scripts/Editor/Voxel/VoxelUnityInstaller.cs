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
    /// Instala todos los modelos Voxel (.glb exportados desde EnemyStudio),
    /// genera sus AnimationClips Generic + AnimatorControllers, cablea los 15 prefabs de Enemigos,
    /// los 13 prefabs de Torretas, los prefabs de Tiles/Core/Portal y aplica VoxelHudOverhaul en GameScene.unity.
    /// </summary>
    public static class VoxelUnityInstaller
    {
        private const string AnimOutDir = "Assets/Animations/Voxel";
        private const string MatOutDir = "Assets/Materials/Voxel";
        private const string GameScenePath = "Assets/Scenes/GameScene.unity";

        private struct EnemySpec
        {
            public string Id;
            public string GlbPath;
            public string PrefabPath;
            public float TargetHeight;
            public float ColliderRadius;
            /// <summary>Escala exacta del modelo; 0 la calcula de TargetHeight.</summary>
            public float Scale;
            /// <summary>Clip que usa el estado Ability, si no es el que se llama así.</summary>
            public string AbilityClip;
        }

        private struct TurretSpec
        {
            public string Id;
            public string GlbPath;
            public string PrefabPath;
            public Vector3 FirePointLocalPos;
            public bool IsEnergyTurret;
        }

        private struct TileSpec
        {
            public string Id;
            public string GlbPath;
            public string PrefabPath;
            public bool IsCore;
            public bool IsPortal;
            public bool NeedsSubBlock;
        }

        [MenuItem("Shadow Realms/Voxel/Instalar Todos los Modelos + Animaciones + UI en Unity")]
        public static void RunInteractive()
        {
            RunAll();
            Debug.Log("[VoxelInstaller] ¡Instalación Voxel completa en Unity!");
        }

        /// <summary>Solo el núcleo: modelo, piezas que se rompen, tanques y material del suelo.</summary>
        [MenuItem("Shadow Realms/Voxel/Instalar núcleo")]
        public static void RunCore()
        {
            foreach (var spec in GetTileSpecs())
                if (spec.IsCore) WireTilePrefab(spec, GetOrCreateSubBlockMaterial());
            TerrainInstaller.ApplyToPrefabs();
            AssetDatabase.SaveAssets();
        }

        public static void RunBatch()
        {
            try
            {
                RunAll();
                Debug.Log("[VoxelInstaller] BATCH VOXEL INSTALL SUCCEEDED");
            }
            catch (Exception ex)
            {
                Debug.LogError("[VoxelInstaller] BATCH FAILED: " + ex);
                EditorApplication.Exit(1);
            }
        }

        public static void RunAll()
        {
            EnsureDir(AnimOutDir);
            EnsureDir(MatOutDir);

            // Asegurar que Unity haya importado los 40 .glb con glTFast
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);

            var baseRockMat = GetOrCreateSubBlockMaterial();

            int enemiesOk = 0;
            foreach (var spec in GetEnemySpecs())
            {
                if (WireEnemyPrefab(spec)) enemiesOk++;
            }

            int turretsOk = 0;
            foreach (var spec in GetTurretSpecs())
            {
                if (WireTurretPrefab(spec)) turretsOk++;
            }

            int tilesOk = 0;
            foreach (var spec in GetTileSpecs())
            {
                if (WireTilePrefab(spec, baseRockMat)) tilesOk++;
            }

            GrassVariantInstaller.Run();
            TerrainInstaller.ApplyToPrefabs();
            ConfigureVoxelFogMaterial();
            CleanRemovedHudFromGameScene();

            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);

            Debug.Log($"[VoxelInstaller] RESUMEN: Enemigos={enemiesOk}/15 | Torretas={turretsOk}/13 | Tiles/Core/Portal={tilesOk}/9 | FogVoxel=OK | UIOriginal=RESTAURADA");
        }

        // =====================================================================
        // ESPECIFICACIONES (40 GLBs -> PREFABS DE UNITY)
        // =====================================================================
        private static EnemySpec[] GetEnemySpecs() => new[]
        {
            // Zona 1
            new EnemySpec { Id = "GoblinMinion",   GlbPath = "Assets/Models/Enemies/Zona 1/GoblinMinion.glb",   PrefabPath = "Assets/Prefabs/Enemies/DirectEnemy.prefab",         TargetHeight = 0.96f, ColliderRadius = 0.36f },
            new EnemySpec { Id = "GoblinSprint",   GlbPath = "Assets/Models/Enemies/Zona 1/GoblinSprint.glb",   PrefabPath = "Assets/Prefabs/Enemies/EnemyFastPrefab.prefab",     TargetHeight = 0.94f, ColliderRadius = 0.34f },
            new EnemySpec { Id = "BigGoblin",      GlbPath = "Assets/Models/Enemies/Zona 1/BigGoblin.glb",      PrefabPath = "Assets/Prefabs/Enemies/EnemyHeavyPrefab.prefab",    TargetHeight = 1.48f, ColliderRadius = 0.48f },
            new EnemySpec { Id = "MiniBossGoblin", GlbPath = "Assets/Models/Enemies/Zona 1/MiniBossGoblin.glb", PrefabPath = "Assets/Prefabs/Enemies/EnemyMiniBossPrefab.prefab", TargetHeight = 1.76f, ColliderRadius = 0.56f },
            new EnemySpec { Id = "BossGoblin",     GlbPath = "Assets/Models/Enemies/Zona 1/BossGoblin.glb",     PrefabPath = "Assets/Prefabs/Enemies/EnemyBossPrefab.prefab",     TargetHeight = 2.20f, ColliderRadius = 0.68f },

            // Zona 2
            new EnemySpec { Id = "Esqueleto",      GlbPath = "Assets/Models/Enemies/Zona 2/Esqueleto.glb",      PrefabPath = "Assets/Prefabs/Enemies/Zone2/DirectEnemy2.prefab",         TargetHeight = 1.06f, ColliderRadius = 0.36f },
            new EnemySpec { Id = "Calavera",       GlbPath = "Assets/Models/Enemies/Zona 2/Calavera.glb",       PrefabPath = "Assets/Prefabs/Enemies/Zone2/EnemyFastPrefab2.prefab",     TargetHeight = 0.96f, ColliderRadius = 0.34f },
            new EnemySpec { Id = "MagoEsqueleto",  GlbPath = "Assets/Models/Enemies/Zona 2/MagoEsqueleto.glb",  PrefabPath = "Assets/Prefabs/Enemies/Zone2/EnemyHeavyPrefab2.prefab",    TargetHeight = 1.42f, ColliderRadius = 0.44f },
            new EnemySpec { Id = "CaballeroNegro", GlbPath = "Assets/Models/Enemies/Zona 2/CaballeroNegro.glb", PrefabPath = "Assets/Prefabs/Enemies/Zone2/EnemyMiniBossPrefab2.prefab", TargetHeight = 1.74f, ColliderRadius = 0.54f },
            new EnemySpec { Id = "Nigromante",     GlbPath = "Assets/Models/Enemies/Zona 2/Nigromante.glb",     PrefabPath = "Assets/Prefabs/Enemies/Zone2/EnemyBossPrefab2.prefab",     TargetHeight = 2.15f, ColliderRadius = 0.64f },

            // Zona 3
            new EnemySpec { Id = "Vampiro",        GlbPath = "Assets/Models/Enemies/Zona 3/Vampiro.glb",        PrefabPath = "Assets/Prefabs/Enemies/Zone3/DirectEnemy3.prefab",         TargetHeight = 1.12f, ColliderRadius = 0.38f },
            new EnemySpec { Id = "Pesadilla",      GlbPath = "Assets/Models/Enemies/Zona 3/Pesadilla.glb",      PrefabPath = "Assets/Prefabs/Enemies/Zone3/EnemyFastPrefab3.prefab",     TargetHeight = 1.02f, ColliderRadius = 0.36f },
            new EnemySpec { Id = "OjoMaligno",     GlbPath = "Assets/Models/Enemies/Zona 3/OjoMaligno.glb",     PrefabPath = "Assets/Prefabs/Enemies/Zone3/EnemyHeavyPrefab3.prefab",    TargetHeight = 1.46f, ColliderRadius = 0.48f },
            new EnemySpec { Id = "Progenitor",     GlbPath = "Assets/Models/Enemies/Zona 3/Progenitor.glb",     PrefabPath = "Assets/Prefabs/Enemies/Zone3/EnemyMiniBossPrefab3.prefab", TargetHeight = 1.92f, ColliderRadius = 0.58f },
            new EnemySpec { Id = "AngelCaido",     GlbPath = "Assets/Models/Enemies/Zona 3/AngelCaido.glb",     PrefabPath = "Assets/Prefabs/Enemies/Zone3/EnemyBossPrefab3.prefab",     TargetHeight = 2.28f, ColliderRadius = 0.68f },
        };

        private static TurretSpec[] GetTurretSpecs() => new[]
        {
            new TurretSpec { Id = "BasicTurret",      GlbPath = "Assets/Models/Turrets/BasicTurret.glb",      PrefabPath = "Assets/Prefabs/Turrets/TurretBasicPrefab.prefab",      FirePointLocalPos = new Vector3(0f, 0.72f, 0.52f) },
            new TurretSpec { Id = "FireTurret",       GlbPath = "Assets/Models/Turrets/FireTurret.glb",       PrefabPath = "Assets/Prefabs/Turrets/TurretFirePrefab.prefab",       FirePointLocalPos = new Vector3(0f, 0.85f, 0.30f) },
            new TurretSpec { Id = "TeslaTurret",      GlbPath = "Assets/Models/Turrets/TeslaTurret.glb",      PrefabPath = "Assets/Prefabs/Turrets/TurretTeslaPrefab.prefab",      FirePointLocalPos = new Vector3(0f, 1.05f, 0f) },
            new TurretSpec { Id = "SniperTurret",     GlbPath = "Assets/Models/Turrets/SniperTurret.glb",     PrefabPath = "Assets/Prefabs/Turrets/TurretSniper.prefab",           FirePointLocalPos = new Vector3(0f, 0.88f, 0.64f) },
            new TurretSpec { Id = "EnergyTurret",     GlbPath = "Assets/Models/Turrets/EnergyTurret.glb",     PrefabPath = "Assets/Prefabs/Turrets/TurretEnergyPrefab.prefab",     FirePointLocalPos = new Vector3(0f, 0.95f, 0f), IsEnergyTurret = true },
            new TurretSpec { Id = "BallistaTurret",   GlbPath = "Assets/Models/Turrets/BallistaTurret.glb",   PrefabPath = "Assets/Prefabs/Turrets/TurretBallistaPrefab.prefab",   FirePointLocalPos = new Vector3(0f, 0.82f, 0.56f) },
            new TurretSpec { Id = "MortarTurret",     GlbPath = "Assets/Models/Turrets/MortarTurret.glb",     PrefabPath = "Assets/Prefabs/Turrets/TurretMortarPrefab.prefab",     FirePointLocalPos = new Vector3(0f, 0.96f, 0.25f) },
            new TurretSpec { Id = "RiftCannonTurret", GlbPath = "Assets/Models/Turrets/RiftCannonTurret.glb", PrefabPath = "Assets/Prefabs/Turrets/TurretRiftCannonPrefab.prefab", FirePointLocalPos = new Vector3(0f, 0.84f, 0.58f) },
            new TurretSpec { Id = "WarBannerTurret",  GlbPath = "Assets/Models/Turrets/WarBannerTurret.glb",  PrefabPath = "Assets/Prefabs/Turrets/TurretWarBannerPrefab.prefab",  FirePointLocalPos = new Vector3(0f, 1.15f, 0f) },
            new TurretSpec { Id = "PurifierTurret",   GlbPath = "Assets/Models/Turrets/PurifierTurret.glb",   PrefabPath = "Assets/Prefabs/Turrets/TurretPurifierPrefab.prefab",   FirePointLocalPos = new Vector3(0f, 0.92f, 0.45f) },
            new TurretSpec { Id = "GuillotineTurret", GlbPath = "Assets/Models/Turrets/GuillotineTurret.glb", PrefabPath = "Assets/Prefabs/Turrets/TurretGuillotinePrefab.prefab", FirePointLocalPos = new Vector3(0f, 0.98f, 0.30f) },
            new TurretSpec { Id = "ReaperTurret",     GlbPath = "Assets/Models/Turrets/ReaperTurret.glb",     PrefabPath = "Assets/Prefabs/Turrets/TurretReaperPrefab.prefab",     FirePointLocalPos = new Vector3(0f, 0.78f, 0.55f) },
            new TurretSpec { Id = "WardenTurret",     GlbPath = "Assets/Models/Turrets/WardenTurret.glb",     PrefabPath = "Assets/Prefabs/Turrets/TurretWardenPrefab.prefab",     FirePointLocalPos = new Vector3(0f, 0.88f, 0f) },
        };

        private static TileSpec[] GetTileSpecs() => new[]
        {
            new TileSpec { Id = "CellGrass_Full",        GlbPath = "Assets/Models/Tiles/CellGrass_Full.glb",        PrefabPath = "Assets/Prefabs/CellPrefab.prefab",     NeedsSubBlock = true },
            new TileSpec { Id = "CellPathBasic_Full",    GlbPath = "Assets/Models/Tiles/CellPathBasic_Full.glb",    PrefabPath = "Assets/Prefabs/PathPrefab.prefab",     NeedsSubBlock = true },
            new TileSpec { Id = "CellPathDps_Full",      GlbPath = "Assets/Models/Tiles/CellPathDps_Full.glb",      PrefabPath = "Assets/Prefabs/PathDps.prefab",        NeedsSubBlock = true },
            new TileSpec { Id = "CellPathSlow_Full",     GlbPath = "Assets/Models/Tiles/CellPathSlow_Full.glb",     PrefabPath = "Assets/Prefabs/PathSlow.prefab",       NeedsSubBlock = true },
            new TileSpec { Id = "CellPathStun_Full",     GlbPath = "Assets/Models/Tiles/CellPathStun_Full.glb",     PrefabPath = "Assets/Prefabs/PathStun.prefab",       NeedsSubBlock = true },
            new TileSpec { Id = "CellPathAntiHeal_Full", GlbPath = "Assets/Models/Tiles/CellPathAntiHeal_Full.glb", PrefabPath = "Assets/Prefabs/PathAntiHeal.prefab",   NeedsSubBlock = true },
            new TileSpec { Id = "CellPathHybrid_Full",   GlbPath = "Assets/Models/Tiles/CellPathHybrid_Full.glb",   PrefabPath = "Assets/Prefabs/PathExposure.prefab",   NeedsSubBlock = true },
            new TileSpec { Id = "TileCore",              GlbPath = "Assets/Models/Tiles/TileCore.glb",              PrefabPath = "Assets/Prefabs/CorePrefab.prefab",     IsCore = true },
            new TileSpec { Id = "TilePortal",            GlbPath = "Assets/Models/Tiles/TilePortal.glb",            PrefabPath = "Assets/Prefabs/PortalEnemigos.prefab", IsPortal = true },
        };

        // =====================================================================
        // EXTRACCIÓN DE ANIMATION CLIPS DESDE .GLB -> GENERIC CLIPS + CONTROLLERS
        // =====================================================================
        internal static Dictionary<string, AnimationClip> ExtractGenericClips(string id, string glbPath, HashSet<string> loopingNames)
        {
            var result = new Dictionary<string, AnimationClip>(StringComparer.OrdinalIgnoreCase);
            var subAssets = AssetDatabase.LoadAllAssetsAtPath(glbPath);
            if (subAssets == null) return result;

            foreach (var obj in subAssets)
            {
                if (obj is AnimationClip srcClip)
                {
                    string clipName = srcClip.name;
                    if (string.IsNullOrEmpty(clipName) || clipName.StartsWith("__preview__")) continue;

                    string outPath = $"{AnimOutDir}/{id}_{Sanitize(clipName)}.anim";
                    var existing = AssetDatabase.LoadAssetAtPath<AnimationClip>(outPath);
                    AnimationClip dst = existing != null ? existing : new AnimationClip();
                    EditorUtility.CopySerialized(srcClip, dst);
                    dst.name = $"{id}_{clipName}";
                    dst.legacy = false;

                    bool shouldLoop = loopingNames.Contains(clipName);
                    var settings = AnimationUtility.GetAnimationClipSettings(dst);
                    settings.loopTime = shouldLoop;
                    AnimationUtility.SetAnimationClipSettings(dst, settings);

                    if (existing == null)
                        AssetDatabase.CreateAsset(dst, outPath);
                    else
                        EditorUtility.SetDirty(dst);

                    result[clipName] = dst;
                }
            }
            return result;
        }

        private static AnimatorController BuildEnemyAnimatorController(string id, Dictionary<string, AnimationClip> clips)
        {
            if (clips.Count == 0) return null;

            string ctrlPath = $"{AnimOutDir}/{id}_Controller.controller";
            if (File.Exists(ctrlPath)) AssetDatabase.DeleteAsset(ctrlPath);
            var ctrl = AnimatorController.CreateAnimatorControllerAtPath(ctrlPath);

            // Parámetros exactos usados por EnemyVisualAnimator.cs
            ctrl.AddParameter("MoveSpeed", AnimatorControllerParameterType.Float);
            ctrl.AddParameter("Attack", AnimatorControllerParameterType.Trigger);
            ctrl.AddParameter("Ability", AnimatorControllerParameterType.Trigger);
            ctrl.AddParameter("Die", AnimatorControllerParameterType.Trigger);
            ctrl.AddParameter("IsDead", AnimatorControllerParameterType.Bool);

            // Default MoveSpeed = 1 para que camine desde el primer frame
            var ps = ctrl.parameters;
            for (int i = 0; i < ps.Length; i++)
            {
                if (ps[i].name == "MoveSpeed") ps[i].defaultFloat = 1f;
            }
            ctrl.parameters = ps;

            var sm = ctrl.layers[0].stateMachine;

            AnimationClip walkClip = FindClip(clips, "Walk", "Run", "Idle");
            AnimationClip idleClip = FindClip(clips, "Idle", "Walk", "Run");
            AnimationClip attackClip = FindClip(clips, "Attack", "Ability", "Idle");
            AnimationClip abilityClip = FindClip(clips, "Ability", "Attack", "Idle");
            AnimationClip deathClip = FindClip(clips, "Death", "Idle");

            var stWalk = sm.AddState("Walk");
            stWalk.motion = walkClip;
            sm.defaultState = stWalk;

            var stIdle = sm.AddState("Idle");
            stIdle.motion = idleClip;

            var stAttack = sm.AddState("Attack");
            stAttack.motion = attackClip;

            var stAbility = sm.AddState("Ability");
            stAbility.motion = abilityClip;

            var stDeath = sm.AddState("Death");
            stDeath.motion = deathClip;

            // Walk <-> Idle por MoveSpeed
            var toIdle = stWalk.AddTransition(stIdle);
            toIdle.hasExitTime = false;
            toIdle.duration = 0.12f;
            toIdle.AddCondition(AnimatorConditionMode.Less, 0.1f, "MoveSpeed");

            var toWalk = stIdle.AddTransition(stWalk);
            toWalk.hasExitTime = false;
            toWalk.duration = 0.12f;
            toWalk.AddCondition(AnimatorConditionMode.Greater, 0.1f, "MoveSpeed");

            // AnyState -> Attack / Ability / Death
            var anyAttack = sm.AddAnyStateTransition(stAttack);
            anyAttack.hasExitTime = false;
            anyAttack.duration = 0.06f;
            anyAttack.AddCondition(AnimatorConditionMode.If, 0f, "Attack");
            anyAttack.AddCondition(AnimatorConditionMode.IfNot, 0f, "IsDead");

            var anyAbility = sm.AddAnyStateTransition(stAbility);
            anyAbility.hasExitTime = false;
            anyAbility.duration = 0.08f;
            anyAbility.AddCondition(AnimatorConditionMode.If, 0f, "Ability");
            anyAbility.AddCondition(AnimatorConditionMode.IfNot, 0f, "IsDead");

            var anyDeath = sm.AddAnyStateTransition(stDeath);
            anyDeath.hasExitTime = false;
            anyDeath.duration = 0.05f;
            anyDeath.AddCondition(AnimatorConditionMode.If, 0f, "Die");

            // Volver a Walk tras Ability y Attack
            var abilityBack = stAbility.AddTransition(stWalk);
            abilityBack.hasExitTime = true;
            abilityBack.exitTime = 0.92f;
            abilityBack.duration = 0.1f;

            var attackBack = stAttack.AddTransition(stWalk);
            attackBack.hasExitTime = true;
            attackBack.exitTime = 0.92f;
            attackBack.duration = 0.1f;

            EditorUtility.SetDirty(ctrl);
            return ctrl;
        }

        private static AnimatorController BuildTurretAnimatorController(string id, Dictionary<string, AnimationClip> clips)
        {
            if (clips.Count == 0) return null;

            string ctrlPath = $"{AnimOutDir}/{id}_Controller.controller";
            if (File.Exists(ctrlPath)) AssetDatabase.DeleteAsset(ctrlPath);
            var ctrl = AnimatorController.CreateAnimatorControllerAtPath(ctrlPath);

            ctrl.AddParameter("Build", AnimatorControllerParameterType.Trigger);
            ctrl.AddParameter("Fire", AnimatorControllerParameterType.Trigger);
            ctrl.AddParameter("Destroy", AnimatorControllerParameterType.Trigger);
            ctrl.AddParameter(new AnimatorControllerParameter { name = "FireSpeed", type = AnimatorControllerParameterType.Float, defaultFloat = 1f });

            var sm = ctrl.layers[0].stateMachine;

            AnimationClip idleClip = FindClip(clips, "Idle", "Fire");
            AnimationClip fireClip = FindClip(clips, "Fire", "Idle");
            AnimationClip buildClip = FindClip(clips, "Build", "Idle");
            AnimationClip destroyClip = FindClip(clips, "Destroy", "Idle");

            var stIdle = sm.AddState("Idle");
            stIdle.motion = idleClip;
            sm.defaultState = stIdle;

            var stBuild = sm.AddState("Build");
            stBuild.motion = buildClip;

            var stFire = sm.AddState("Fire");
            stFire.motion = fireClip;
            // TurretVisualAnimator speeds the clip up when the fire rate is faster than the clip.
            stFire.speedParameter = "FireSpeed";
            stFire.speedParameterActive = true;

            var stDestroy = sm.AddState("Destroy");
            stDestroy.motion = destroyClip;

            var anyBuild = sm.AddAnyStateTransition(stBuild);
            anyBuild.hasExitTime = false;
            anyBuild.duration = 0.04f;
            anyBuild.AddCondition(AnimatorConditionMode.If, 0f, "Build");

            var buildDone = stBuild.AddTransition(stIdle);
            buildDone.hasExitTime = true;
            buildDone.exitTime = 0.95f;
            buildDone.duration = 0.08f;

            var anyFire = sm.AddAnyStateTransition(stFire);
            anyFire.hasExitTime = false;
            anyFire.duration = 0.04f;
            anyFire.canTransitionToSelf = true;
            anyFire.AddCondition(AnimatorConditionMode.If, 0f, "Fire");

            var fireDone = stFire.AddTransition(stIdle);
            fireDone.hasExitTime = true;
            fireDone.exitTime = 0.94f;
            fireDone.duration = 0.08f;

            var anyDestroy = sm.AddAnyStateTransition(stDestroy);
            anyDestroy.hasExitTime = false;
            anyDestroy.duration = 0.04f;
            anyDestroy.AddCondition(AnimatorConditionMode.If, 0f, "Destroy");

            EditorUtility.SetDirty(ctrl);
            return ctrl;
        }

        internal static AnimatorController BuildSimpleLoopController(string id, Dictionary<string, AnimationClip> clips)
        {
            AnimationClip idleClip = FindClip(clips, "Idle");
            if (idleClip == null) return null;

            string ctrlPath = $"{AnimOutDir}/{id}_Controller.controller";
            if (File.Exists(ctrlPath)) AssetDatabase.DeleteAsset(ctrlPath);
            var ctrl = AnimatorController.CreateAnimatorControllerAtPath(ctrlPath);

            var sm = ctrl.layers[0].stateMachine;
            var stIdle = sm.AddState("Idle");
            stIdle.motion = idleClip;
            sm.defaultState = stIdle;

            EditorUtility.SetDirty(ctrl);
            return ctrl;
        }

        // =====================================================================
        // CABLEADO DE ENEMIGOS (15 PREFABS)
        // =====================================================================
        /// <summary>Un enemigo de las zonas que instala ZoneInstaller: usa la escala tal cual y la muerte completa.</summary>
        internal static bool WireEnemy(string id, string glb, string prefab, float scale, float radius, string abilityClip) =>
            WireEnemyPrefab(new EnemySpec { Id = id, GlbPath = glb, PrefabPath = prefab, Scale = scale, ColliderRadius = radius, AbilityClip = abilityClip });

        private static bool WireEnemyPrefab(EnemySpec spec)
        {
            var glbAsset = AssetDatabase.LoadAssetAtPath<GameObject>(spec.GlbPath);
            if (glbAsset == null)
            {
                Debug.LogError($"[VoxelInstaller] Falta GLB de enemigo: {spec.GlbPath}");
                return false;
            }
            if (!File.Exists(spec.PrefabPath))
            {
                Debug.LogWarning($"[VoxelInstaller] Falta Prefab de enemigo: {spec.PrefabPath}");
                return false;
            }

            var clips = ExtractGenericClips(spec.Id, spec.GlbPath, new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "Idle", "Walk", "Run" });
            if (spec.AbilityClip != null) clips["Ability"] = clips[spec.AbilityClip];
            var ctrl = BuildEnemyAnimatorController(spec.Id, clips);

            Bounds glbBounds = MeasureHierarchyBounds(glbAsset);
            float scale = glbBounds.size.y > 0.05f ? Mathf.Clamp(spec.TargetHeight / glbBounds.size.y, 0.35f, 1.35f) : 0.72f;
            if (spec.Scale > 0f)
            {
                scale = spec.Scale;
                spec.TargetHeight = glbBounds.size.y * scale;
            }

            var root = PrefabUtility.LoadPrefabContents(spec.PrefabPath);
            try
            {
                root.transform.localScale = Vector3.one;

                var rootMr = root.GetComponent<MeshRenderer>();
                if (rootMr != null) UnityEngine.Object.DestroyImmediate(rootMr);
                var rootMf = root.GetComponent<MeshFilter>();
                if (rootMf != null) UnityEngine.Object.DestroyImmediate(rootMf);

                // Limpiar visuales anteriores preservando Speed Aura si existe
                var toRemove = new List<GameObject>();
                for (int i = 0; i < root.transform.childCount; i++)
                {
                    var child = root.transform.GetChild(i).gameObject;
                    if (child.name.Equals("Speed Aura", StringComparison.OrdinalIgnoreCase)) continue;
                    toRemove.Add(child);
                }
                foreach (var go in toRemove) UnityEngine.Object.DestroyImmediate(go);

                // Resetear facingOffsetEuler = (0,0,0) porque todos los voxel miran hacia +Z
                var enemyComp = root.GetComponent<Enemy>();
                if (enemyComp != null)
                {
                    var so = new SerializedObject(enemyComp);
                    var facingProp = so.FindProperty("facingOffsetEuler");
                    if (facingProp != null) facingProp.vector3Value = Vector3.zero;
                    so.ApplyModifiedPropertiesWithoutUndo();
                }

                // Los waypoints de GridGenerator están en Y = 0.05m y la superficie del camino está en Y = 0.50m
                // -> elevamos Visual_Voxel +0.45m para que pisen sobre el camino, y el collider cubre desde 0 hasta la cabeza
                // para que los raycasts de torretas (targetOffset.y = 0.35) SIEMPRE impacten!
                const float groundOffsetY = 0.45f;
                var col = root.GetComponent<BoxCollider>();
                if (col != null)
                {
                    float totalH = spec.TargetHeight + groundOffsetY;
                    col.center = new Vector3(0f, totalH * 0.5f, 0f);
                    col.size = new Vector3(spec.ColliderRadius * 2f, totalH, spec.ColliderRadius * 2f);
                }

                // Instanciar el .glb como hijo Visual_Voxel apoyado exactamente sobre la superficie del camino
                var visualGo = (GameObject)PrefabUtility.InstantiatePrefab(glbAsset, root.transform);
                visualGo.name = "Visual_Voxel";
                visualGo.transform.localPosition = new Vector3(0f, groundOffsetY, 0f);
                visualGo.transform.localRotation = Quaternion.identity;
                visualGo.transform.localScale = Vector3.one * scale;

                DisableLegacyAnimationComponents(visualGo);

                var animator = EnsureComponent<Animator>(visualGo);
                animator.runtimeAnimatorController = ctrl;
                animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;

                // Conectar EnemyVisualAnimator
                var visualAnim = EnsureComponent<EnemyVisualAnimator>(root);
                {
                    var so = new SerializedObject(visualAnim);
                    var animProp = so.FindProperty("animator");
                    if (animProp != null) animProp.objectReferenceValue = animator;
                    var deathDur = so.FindProperty("deathExitDuration");
                    if (deathDur != null && clips.TryGetValue("Death", out var dClip))
                        deathDur.floatValue = Mathf.Clamp(dClip.length, 0.55f, spec.Scale > 0f ? 4f : 1.5f);
                    if (spec.Scale > 0f && clips.TryGetValue("Attack", out var aClip)) so.FindProperty("attackExitDuration").floatValue = aClip.length;
                    so.ApplyModifiedPropertiesWithoutUndo();
                }

                // Conectar HitFlash.punchTarget -> Visual_Voxel
                var hitFlash = root.GetComponent<HitFlash>();
                if (hitFlash != null)
                {
                    var so = new SerializedObject(hitFlash);
                    var punchProp = so.FindProperty("punchTarget");
                    if (punchProp != null) punchProp.objectReferenceValue = visualGo.transform;
                    so.ApplyModifiedPropertiesWithoutUndo();
                }

                PrefabUtility.SaveAsPrefabAsset(root, spec.PrefabPath);
                Debug.Log($"[VoxelInstaller] Enemy OK: {Path.GetFileName(spec.PrefabPath)} <- {spec.Id} (scale={scale:F2}, clips={clips.Count})");
                return true;
            }
            finally
            {
                PrefabUtility.UnloadPrefabContents(root);
            }
        }

        // =====================================================================
        // CABLEADO DE TORRETAS (13 PREFABS)
        // =====================================================================
        private static bool WireTurretPrefab(TurretSpec spec)
        {
            var glbAsset = AssetDatabase.LoadAssetAtPath<GameObject>(spec.GlbPath);
            if (glbAsset == null)
            {
                Debug.LogError($"[VoxelInstaller] Falta GLB de torreta: {spec.GlbPath}");
                return false;
            }
            if (!File.Exists(spec.PrefabPath))
            {
                Debug.LogWarning($"[VoxelInstaller] Falta Prefab de torreta: {spec.PrefabPath}");
                return false;
            }

            var clips = ExtractGenericClips(spec.Id, spec.GlbPath, new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "Idle" });
            var ctrl = BuildTurretAnimatorController(spec.Id, clips);

            Bounds glbBounds = MeasureHierarchyBounds(glbAsset);
            float footprint = Mathf.Max(glbBounds.size.x, glbBounds.size.z, 0.1f);
            float scale = Mathf.Clamp(0.88f / footprint, 0.44f, 0.68f);

            var root = PrefabUtility.LoadPrefabContents(spec.PrefabPath);
            try
            {
                root.transform.localScale = Vector3.one;

                var rootMr = root.GetComponent<MeshRenderer>();
                if (rootMr != null) UnityEngine.Object.DestroyImmediate(rootMr);
                var rootMf = root.GetComponent<MeshFilter>();
                if (rootMf != null) UnityEngine.Object.DestroyImmediate(rootMf);

                // Conservar SOLO BaseAnchor y FirePoint
                var toRemove = new List<GameObject>();
                Transform baseAnchor = null;
                Transform firePoint = null;

                for (int i = 0; i < root.transform.childCount; i++)
                {
                    Transform child = root.transform.GetChild(i);
                    if (child.name.Equals("BaseAnchor", StringComparison.OrdinalIgnoreCase)) baseAnchor = child;
                    else if (child.name.Equals("FirePoint", StringComparison.OrdinalIgnoreCase) ||
                             child.name.Equals("Fire point", StringComparison.OrdinalIgnoreCase)) firePoint = child;
                    else toRemove.Add(child.gameObject);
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

                if (firePoint == null)
                {
                    var fp = new GameObject("FirePoint");
                    fp.transform.SetParent(root.transform, false);
                    firePoint = fp.transform;
                }
                firePoint.localPosition = spec.FirePointLocalPos;
                firePoint.localRotation = Quaternion.identity;
                firePoint.localScale = Vector3.one;

                // Garantizar que TODOS los scripts de disparo (TurretShooter, FireTurret, TeslaTurret, BasicProjectileShooter, etc.)
                // tengan asignado el FirePoint (corrige las 8 torretas que tenían firePoint = null!)
                int wiredFirePoints = 0;
                foreach (var mb in root.GetComponents<MonoBehaviour>())
                {
                    if (mb == null) continue;
                    var so = new SerializedObject(mb);
                    var fpProp = so.FindProperty("firePoint");
                    if (fpProp != null && fpProp.propertyType == SerializedPropertyType.ObjectReference)
                    {
                        fpProp.objectReferenceValue = firePoint;
                        so.ApplyModifiedPropertiesWithoutUndo();
                        wiredFirePoints++;
                    }
                }

                var boxCol = root.GetComponent<BoxCollider>();
                if (boxCol != null)
                {
                    boxCol.center = new Vector3(0f, 0.55f, 0f);
                    boxCol.size = new Vector3(0.90f, 1.15f, 0.90f);
                }

                // Instanciar el .glb como hijo Visual_Voxel
                var visualGo = (GameObject)PrefabUtility.InstantiatePrefab(glbAsset, root.transform);
                visualGo.name = "Visual_Voxel";
                visualGo.transform.localPosition = Vector3.zero;
                visualGo.transform.localRotation = Quaternion.identity;
                visualGo.transform.localScale = Vector3.one * scale;

                DisableLegacyAnimationComponents(visualGo);

                var animator = EnsureComponent<Animator>(visualGo);
                animator.runtimeAnimatorController = ctrl;
                animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;

                // Conectar TurretVisualAnimator
                var turretAnim = EnsureComponent<TurretVisualAnimator>(root);
                {
                    var so = new SerializedObject(turretAnim);
                    var animProp = so.FindProperty("animator");
                    if (animProp != null) animProp.objectReferenceValue = animator;
                    so.ApplyModifiedPropertiesWithoutUndo();
                }

                // Sincronizar el disparo con el clip Fire (frame de salida, proyectil voxel, cabeza apuntando)
                var dataHolder = root.GetComponent<TurretDataHolder>();
                if (root.GetComponent<IShootingBehavior>() != null && dataHolder != null && dataHolder.turretDataSO != null)
                    EnsureComponent<TurretAttackSync>(root).ApplyPreset(dataHolder.turretDataSO.turretType);

                // Energy Turret: apuntar TurretEnergyMaterialSwitcher al cristal emisivo del GLB si existe
                if (spec.IsEnergyTurret)
                {
                    var switcher = root.GetComponent<TurretEnergyMaterialSwitcher>();
                    if (switcher != null)
                    {
                        var crystalRenderer = visualGo.GetComponentsInChildren<MeshRenderer>(true)
                            .FirstOrDefault(r => r.name.IndexOf("Crystal", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                                 r.name.IndexOf("Orb", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                                 r.name.IndexOf("Core", StringComparison.OrdinalIgnoreCase) >= 0);
                        if (crystalRenderer != null)
                        {
                            var so = new SerializedObject(switcher);
                            var arr = so.FindProperty("targetRenderers");
                            if (arr != null)
                            {
                                arr.arraySize = 1;
                                arr.GetArrayElementAtIndex(0).objectReferenceValue = crystalRenderer;
                            }
                            var idxProp = so.FindProperty("materialIndexToChange");
                            if (idxProp != null) idxProp.intValue = 0;
                            so.ApplyModifiedPropertiesWithoutUndo();
                        }
                    }
                }

                PrefabUtility.SaveAsPrefabAsset(root, spec.PrefabPath);
                Debug.Log($"[VoxelInstaller] Turret OK: {Path.GetFileName(spec.PrefabPath)} <- {spec.Id} (scale={scale:F2}, clips={clips.Count}, firePointsWired={wiredFirePoints})");
                return true;
            }
            finally
            {
                PrefabUtility.UnloadPrefabContents(root);
            }
        }

        // =====================================================================
        // CABLEADO DE TILES, CORE Y PORTAL (9 PREFABS)
        // =====================================================================
        private static bool WireTilePrefab(TileSpec spec, Material subBlockMat)
        {
            var glbAsset = AssetDatabase.LoadAssetAtPath<GameObject>(spec.GlbPath);
            if (glbAsset == null)
            {
                Debug.LogError($"[VoxelInstaller] Falta GLB de tile: {spec.GlbPath}");
                return false;
            }
            if (!File.Exists(spec.PrefabPath))
            {
                Debug.LogWarning($"[VoxelInstaller] Falta Prefab de tile: {spec.PrefabPath}");
                return false;
            }

            var clips = ExtractGenericClips(spec.Id, spec.GlbPath, new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "Idle" });
            var ctrl = BuildSimpleLoopController(spec.Id, clips);

            var root = PrefabUtility.LoadPrefabContents(spec.PrefabPath);
            try
            {
                // Desactivar MeshRenderer del root si existe (mantenemos colliders, scripts y anchors!)
                var rootMr = root.GetComponent<MeshRenderer>();
                if (rootMr != null) rootMr.enabled = false;

                // Limpiar hijos visuales anteriores
                DestroyChildIfExists(root.transform, "Visual_Voxel");
                DestroyChildIfExists(root.transform, "Voxel_SubBlock");

                if (spec.IsCore)
                {
                    DestroyChildIfExists(root.transform, "CoreCrystal_Toon");
                    DestroyChildIfExists(root.transform, "coreTubeBlue");
                    DestroyChildIfExists(root.transform, "coreTubeRed");
                }
                else if (spec.IsPortal)
                {
                    DestroyChildIfExists(root.transform, "PortalMonstruos");
                    DestroyChildIfExists(root.transform, "PortalArch_Toon");
                    DestroyChildIfExists(root.transform, "PortalVortex_Toon");
                }

                // Instanciar el Voxel Tile (2m x 2m en Three.js -> escala 0.5 = 1m x 1m exacto en Unity;
                // superficie en Y = 0.3125 + 0.375 * 0.5 = 0.50m, igual que los cubos 1x1x1 de Unity!)
                var visualGo = (GameObject)PrefabUtility.InstantiatePrefab(glbAsset, root.transform);
                visualGo.name = "Visual_Voxel";
                visualGo.transform.localRotation = Quaternion.identity;
                if (spec.IsPortal)
                {
                    // PortalEnemigos se instancia con permanentSpawnYOffset = 0.10m -> Y = 0.2125 + 0.1875 = 0.40 + 0.10 = 0.50m!
                    visualGo.transform.localPosition = new Vector3(0f, 0.2125f, 0f);
                    visualGo.transform.localScale = Vector3.one * 0.50f;
                }
                else if (spec.IsCore)
                {
                    // Tile propio de 5x5 celdas, detrás de la última celda del camino (que es donde está el prefab)
                    visualGo.transform.localPosition = new Vector3(0f, 0.3125f, -3f);
                    visualGo.transform.localScale = Vector3.one * 0.5f;
                    EnsureComponent<CoreVisual>(root).EditorSetup(visualGo.transform);
                    // Los enemigos golpean al tocar esta caja: va en los escalones, no sobre el camino
                    var hitbox = EnsureComponent<BoxCollider>(root);
                    hitbox.center = new Vector3(0f, 0.5f, -2.6f);
                    hitbox.size = new Vector3(1.5f, 2f, 1.5f);
                }
                else
                {
                    visualGo.transform.localPosition = new Vector3(0f, 0.3125f, 0f);
                    visualGo.transform.localScale = Vector3.one * 0.5f;
                }

                DisableLegacyAnimationComponents(visualGo);

                if (ctrl != null)
                {
                    var animator = EnsureComponent<Animator>(visualGo);
                    animator.runtimeAnimatorController = ctrl;
                    animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;
                }

                // Bloque subterráneo de roca para cubrir Y = -0.50 .. +0.3125 sin huecos entre celdas
                if (spec.NeedsSubBlock || spec.IsCore)
                {
                    var sub = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    sub.name = "Voxel_SubBlock";
                    var subCol = sub.GetComponent<Collider>();
                    if (subCol != null) UnityEngine.Object.DestroyImmediate(subCol);
                    sub.transform.SetParent(root.transform, false);
                    float side = spec.IsCore ? 5f : 1f;
                    sub.transform.localPosition = new Vector3(0f, -0.09375f, spec.IsCore ? -3f : 0f);
                    sub.transform.localScale = new Vector3(side - 0.015f, 0.8125f, side - 0.015f);
                    var subMr = sub.GetComponent<MeshRenderer>();
                    if (subMr != null && subBlockMat != null) subMr.sharedMaterial = subBlockMat;
                }

                PrefabUtility.SaveAsPrefabAsset(root, spec.PrefabPath);
                Debug.Log($"[VoxelInstaller] Tile OK: {Path.GetFileName(spec.PrefabPath)} <- {spec.Id} (animated={(ctrl != null)})");
                return true;
            }
            finally
            {
                PrefabUtility.UnloadPrefabContents(root);
            }
        }

        // =====================================================================
        // FOG OF WAR VOXEL + LIMPIEZA DE UI ORIGINAL EN GAMESCENE.UNITY
        // =====================================================================
        private static void ConfigureVoxelFogMaterial()
        {
            string[] fogMats =
            {
                "Assets/Materials/ToonMidPoly/VFX/M_Toon_DynamicFogOfWar.mat",
                "Assets/Material/M_Fog.mat"
            };
            Shader voxelFogShader = Shader.Find("Shadow Realms/Toon Dynamic FogOfWar");
            if (voxelFogShader == null) return;

            foreach (var matPath in fogMats)
            {
                var mat = AssetDatabase.LoadAssetAtPath<Material>(matPath);
                if (mat == null) continue;
                if (matPath.EndsWith("M_Fog.mat") && mat.shader != voxelFogShader) continue;

                mat.shader = voxelFogShader;
                mat.SetColor("_NormalDeepColor", new Color(0.08f, 0.12f, 0.20f, 0.97f));
                mat.SetColor("_NormalMidColor",  new Color(0.13f, 0.19f, 0.31f, 0.96f));
                mat.SetColor("_NormalHighlight", new Color(0.22f, 0.34f, 0.50f, 1.00f));
                mat.SetColor("_OtherDeepColor",  new Color(0.11f, 0.05f, 0.14f, 0.98f));
                mat.SetColor("_OtherMidColor",   new Color(0.20f, 0.08f, 0.21f, 0.97f));
                mat.SetColor("_OtherHighlight",  new Color(0.36f, 0.13f, 0.29f, 1.00f));
                mat.SetFloat("_CloudScale", 2.0f);
                mat.SetFloat("_FlowSpeed", 0.35f);
                mat.SetFloat("_WaveHeight", 0.14f);
                mat.SetFloat("_SparkIntensity", 0.60f);
                EditorUtility.SetDirty(mat);
                Debug.Log($"[VoxelInstaller] Fog Voxel actualizado en {matPath}");
            }
        }

        private static void CleanRemovedHudFromGameScene()
        {
            if (!File.Exists(GameScenePath)) return;

            var scene = EditorSceneManager.OpenScene(GameScenePath, OpenSceneMode.Single);
            int removed = 0;
            foreach (var rootObj in scene.GetRootGameObjects())
            {
                foreach (var tr in rootObj.GetComponentsInChildren<Transform>(true))
                {
                    removed += GameObjectUtility.RemoveMonoBehavioursWithMissingScript(tr.gameObject);
                }
            }
            if (removed > 0)
            {
                EditorSceneManager.MarkSceneDirty(scene);
                EditorSceneManager.SaveScene(scene);
                Debug.Log($"[VoxelInstaller] UI restaurada: removidos {removed} componentes temporales de {GameScenePath}");
            }
        }

        // =====================================================================
        // HELPERS
        // =====================================================================
        private static Material GetOrCreateSubBlockMaterial()
        {
            string path = $"{MatOutDir}/M_Voxel_SubRock.mat";
            var mat = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (mat != null) return mat;

            Shader shader = Shader.Find("Universal Render Pipeline/Lit");
            if (shader == null) shader = Shader.Find("Standard");
            mat = new Material(shader);
            mat.name = "M_Voxel_SubRock";
            mat.SetColor("_BaseColor", new Color(0.18f, 0.16f, 0.16f, 1f));
            mat.SetFloat("_Smoothness", 0.08f);
            AssetDatabase.CreateAsset(mat, path);
            return mat;
        }

        private static AnimationClip FindClip(Dictionary<string, AnimationClip> clips, params string[] preferredNames)
        {
            foreach (var name in preferredNames)
            {
                if (clips.TryGetValue(name, out var clip) && clip != null) return clip;
            }
            return clips.Values.FirstOrDefault();
        }

        internal static void DisableLegacyAnimationComponents(GameObject root)
        {
            foreach (var anim in root.GetComponentsInChildren<Animation>(true))
            {
                anim.playAutomatically = false;
                anim.enabled = false;
            }
        }

        private static Bounds MeasureHierarchyBounds(GameObject asset)
        {
            var temp = (GameObject)PrefabUtility.InstantiatePrefab(asset);
            try
            {
                temp.transform.position = Vector3.zero;
                temp.transform.rotation = Quaternion.identity;
                temp.transform.localScale = Vector3.one;
                var rends = temp.GetComponentsInChildren<Renderer>(true);
                if (rends.Length == 0) return new Bounds(Vector3.zero, Vector3.one);
                Bounds b = rends[0].bounds;
                for (int i = 1; i < rends.Length; i++) b.Encapsulate(rends[i].bounds);
                return b;
            }
            finally
            {
                UnityEngine.Object.DestroyImmediate(temp);
            }
        }

        internal static T EnsureComponent<T>(GameObject go) where T : Component
        {
            var c = go.GetComponent<T>();
            return c != null ? c : go.AddComponent<T>();
        }

        private static void DestroyChildIfExists(Transform parent, string childName)
        {
            var ch = parent.Find(childName);
            if (ch != null) UnityEngine.Object.DestroyImmediate(ch.gameObject);
        }

        internal static void EnsureDir(string dir)
        {
            if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
        }

        private static string Sanitize(string name)
        {
            foreach (char c in Path.GetInvalidFileNameChars()) name = name.Replace(c, '_');
            return name.Replace(' ', '_');
        }
    }
}
#endif
