#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;

namespace ShadowRealms.Editor.ToonMidPoly
{
    public static class ToonMidPolyPhase1Installer
    {
        private const string ModelsDir = "Assets/Models/ToonMidPoly";
        private const string MaterialsDir = "Assets/Materials/ToonMidPoly";
        private const string EnemyMaterialsDir = "Assets/Materials/ToonMidPoly/Enemies";
        private const string TurretMaterialsDir = "Assets/Materials/ToonMidPoly/Turrets";

        private const string ToonShaderName = "Shadow Realms/Toon MidPoly";
        private const string CrystalShaderName = "Shadow Realms/Toon Crystal Glass";
        private const string VortexShaderName = "Shadow Realms/Toon Vortex";

        // Existing dynamic WorldProgressMaterialFiller materials (keep so Core tubes animate!)
        private const string CoreBlueFillGuid = "0106843ffc6bdc6448333075a3a200b4"; // M_FillRed 1.mat (Blue)
        private const string CoreRedFillGuid  = "0ad5eb029c0276b41980b76a23ef9cb2"; // M_FillRed.mat (Red)

        [MenuItem("Shadow Realms/Toon Mid-Poly/Run Phase 1 Setup (Models + Shaders + Prefabs)")]
        public static void RunInteractive()
        {
            RunAll();
            Debug.Log("[ToonMidPoly] Phase 1 Setup complete!");
        }

        public static void RunBatch()
        {
            try
            {
                RunAll();
                Debug.Log("[ToonMidPoly] BATCH PHASE 1 SUCCEEDED");
            }
            catch (Exception ex)
            {
                Debug.LogError("[ToonMidPoly] BATCH PHASE 1 FAILED: " + ex);
                EditorApplication.Exit(1);
            }
        }

        private static void RunAll()
        {
            EnsureDir(ModelsDir);
            EnsureDir(MaterialsDir);
            EnsureDir(EnemyMaterialsDir);
            EnsureDir(TurretMaterialsDir);

            Shader toonShader = Shader.Find(ToonShaderName);
            Shader crystalShader = Shader.Find(CrystalShaderName);
            Shader vortexShader = Shader.Find(VortexShaderName);

            if (toonShader == null) throw new Exception($"Shader not found: {ToonShaderName}");
            if (crystalShader == null) throw new Exception($"Shader not found: {CrystalShaderName}");
            if (vortexShader == null) throw new Exception($"Shader not found: {VortexShaderName}");

            // 1. Generate all 13 Mid-Poly .obj + .mtl models
            GenerateAllObjModels();
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
            ConfigureAllModelImporters();

            // 2. Create Toon Mid-Poly material library
            var mats = BuildMaterialLibrary(toonShader, crystalShader, vortexShader);

            // 3. Wire Phase 1 Prefabs
            WireCorePrefab(mats);
            WireCellPrefab(mats);
            WirePortalPrefab(mats);
            WirePathPrefabs(mats);
            WireShieldPrefabs(mats);

            // 4. Apply Toon Mid-Poly shader to existing Turret & Enemy models (preserving rigs/animations)
            int turretMats = UpgradeTurretMaterialsToToon(toonShader);
            int turretPrefabs = UpgradePrefabEmbeddedMaterialsToToon("Assets/Prefabs/Turrets", TurretMaterialsDir, toonShader, 0.012f);
            int enemyPrefabs = UpgradePrefabEmbeddedMaterialsToToon("Assets/Prefabs/Enemies", EnemyMaterialsDir, toonShader, 0.014f);

            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);

            VerifyGeneratedMeshesAndPrefabs();

            Debug.Log($"[ToonMidPoly] Summary: 13 Mid-Poly .obj models generated, {mats.Count} Toon materials built, 13 Phase-1 prefabs updated, {turretMats} turret .mat converted, {turretPrefabs} turret prefabs + {enemyPrefabs} enemy prefabs styled with Toon shader.");
        }

        // =====================================================================
        // 1. MID-POLY 3D MODEL GENERATION (.OBJ + .MTL)
        // =====================================================================
        private static void GenerateAllObjModels()
        {
            WriteModel("CorePedestal_ToonMidPoly", BuildCorePedestal());
            WriteModel("CoreCrystal_ToonMidPoly", BuildCoreCrystal());
            WriteModel("CoreTube_ToonMidPoly", BuildCoreTube());
            WriteModel("CellTile_ToonMidPoly", BuildCellTile());
            WriteModel("PortalArch_ToonMidPoly", BuildPortalArch());
            WriteModel("PortalVortex_ToonMidPoly", BuildPortalVortex());
            WriteModel("PathBasic_ToonMidPoly", BuildPathBasic());
            WriteModel("PathDps_ToonMidPoly", BuildPathDps());
            WriteModel("PathSlow_ToonMidPoly", BuildPathSlow());
            WriteModel("PathStun_ToonMidPoly", BuildPathStun());
            WriteModel("PathAntiHeal_ToonMidPoly", BuildPathAntiHeal());
            WriteModel("PathExposure_ToonMidPoly", BuildPathExposure());
            WriteModel("ShieldDome_ToonMidPoly", BuildShieldDome());
        }

        private static void WriteModel(string name, MidPolyObjBuilder builder)
        {
            string rel = $"{ModelsDir}/{name}.obj";
            string abs = Path.GetFullPath(rel);
            builder.WriteObj(abs, name);
            Debug.Log($"[ToonMidPoly] Generated {rel} ({builder.TriangleCount} tris)");
        }

        private static void ConfigureAllModelImporters()
        {
            string[] guids = AssetDatabase.FindAssets("t:Model", new[] { ModelsDir });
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

        // --- CORE PEDESTAL (5 submeshes: Stone, CoreGlow, StoneDark, GoldRune, Moss) ---
        private static MidPolyObjBuilder BuildCorePedestal()
        {
            var b = new MidPolyObjBuilder();

            b.AddLathe("Stone", Vector3.zero, new[]
            {
                (0.72f, -0.50f),
                (0.74f, -0.44f),
                (0.70f, -0.24f),
                (0.64f, -0.19f),
                (0.56f, -0.17f),
                (0.58f, -0.10f),
                (0.52f,  0.08f),
                (0.46f,  0.14f),
                (0.32f,  0.14f),
                (0.28f,  0.08f)
            }, radialSegments: 8, capBottom: true, capTop: true, angleOffsetRad: Mathf.PI / 8f);

            b.AddLathe("CoreGlow", Vector3.zero, new[]
            {
                (0.29f, 0.08f),
                (0.32f, 0.15f),
                (0.24f, 0.16f),
                (0.18f, 0.12f)
            }, radialSegments: 16, capBottom: false, capTop: true);

            for (int i = 0; i < 4; i++)
            {
                float ang = (i * 90f + 45f) * Mathf.Deg2Rad;
                Vector3 dir = new Vector3(Mathf.Cos(ang), 0f, Mathf.Sin(ang));
                Vector3[] spine =
                {
                    dir * 0.44f + Vector3.up * 0.04f,
                    dir * 0.50f + Vector3.up * 0.22f,
                    dir * 0.47f + Vector3.up * 0.46f,
                    dir * 0.36f + Vector3.up * 0.68f
                };
                float[] radii = { 0.10f, 0.095f, 0.075f, 0.032f };
                b.AddSweepTube("StoneDark", spine, radii, radialSegments: 6);
            }

            for (int i = 0; i < 8; i++)
            {
                float ang = i * 45f * Mathf.Deg2Rad;
                Vector3 pos = new Vector3(Mathf.Cos(ang) * 0.67f, -0.32f, Mathf.Sin(ang) * 0.67f);
                Quaternion rot = Quaternion.Euler(0f, -i * 45f, 0f);
                b.AddBeveledBox("GoldRune", pos, new Vector3(0.05f, 0.16f, 0.11f), 0.015f, 2, rot);
            }

            Vector3[] mossPos =
            {
                new Vector3( 0.54f, -0.17f,  0.22f),
                new Vector3(-0.52f, -0.17f, -0.26f),
                new Vector3( 0.18f, -0.18f, -0.54f),
                new Vector3(-0.24f, -0.17f,  0.52f),
                new Vector3( 0.36f,  0.12f, -0.26f),
                new Vector3(-0.34f,  0.12f,  0.28f)
            };
            for (int i = 0; i < mossPos.Length; i++)
            {
                b.AddIcosphere("Moss", mossPos[i], new Vector3(0.14f, 0.075f, 0.12f), 2, null, 0.18f, i + 3);
            }

            return b;
        }

        private static MidPolyObjBuilder BuildCoreCrystal()
        {
            var b = new MidPolyObjBuilder();
            b.AddCrystal("Crystal", Vector3.zero, radius: 0.24f, height: 0.92f, sides: 6, doubleEnded: true);
            return b;
        }

        // --- CORE TUBE (3 submeshes: 0=MetalFrame, 1=Liquid [_FillPercent], 2=Glass) ---
        private static MidPolyObjBuilder BuildCoreTube()
        {
            var b = new MidPolyObjBuilder();

            b.AddLathe("MetalFrame", Vector3.zero, new[]
            {
                (0.24f, 0.00f),
                (0.25f, 0.06f),
                (0.21f, 0.14f),
                (0.22f, 0.19f),
                (0.17f, 0.21f)
            }, radialSegments: 16);

            b.AddLathe("MetalFrame", Vector3.zero, new[]
            {
                (0.17f, 0.98f),
                (0.22f, 1.00f),
                (0.22f, 1.08f),
                (0.18f, 1.13f),
                (0.09f, 1.15f)
            }, radialSegments: 16);

            Vector3[] elbow =
            {
                new Vector3(0.00f, 1.12f, 0.00f),
                new Vector3(0.00f, 1.26f, 0.00f),
                new Vector3(0.07f, 1.33f, 0.00f),
                new Vector3(0.19f, 1.33f, 0.00f)
            };
            b.AddSweepTube("MetalFrame", elbow, new[] { 0.065f, 0.065f, 0.062f, 0.072f }, radialSegments: 10);

            for (int s = -1; s <= 1; s += 2)
            {
                b.AddBeveledBox("MetalFrame", new Vector3(0f, 0.60f, s * 0.195f), new Vector3(0.045f, 0.84f, 0.045f), 0.01f, 2);
            }

            b.AddLathe("Liquid", Vector3.zero, new[]
            {
                (0.145f, 0.21f),
                (0.145f, 0.45f),
                (0.145f, 0.72f),
                (0.145f, 0.98f)
            }, radialSegments: 16, capBottom: true, capTop: true);

            b.AddLathe("Glass", Vector3.zero, new[]
            {
                (0.180f, 0.20f),
                (0.180f, 0.99f)
            }, radialSegments: 18, capBottom: false, capTop: false);

            return b;
        }

        // --- CELL TILE (4 submeshes: Earth, Stone, Grass, GrassLight) ---
        private static MidPolyObjBuilder BuildCellTile()
        {
            var b = new MidPolyObjBuilder();

            b.AddBeveledBox("Earth", new Vector3(0f, -0.09f, 0f), new Vector3(0.96f, 0.80f, 0.96f), 0.055f, 3);

            float curbY = 0.36f;
            float curbH = 0.22f;
            float curbT = 0.10f;
            b.AddBeveledBox("Stone", new Vector3(0f, curbY,  0.44f), new Vector3(0.98f, curbH, curbT), 0.025f, 2);
            b.AddBeveledBox("Stone", new Vector3(0f, curbY, -0.44f), new Vector3(0.98f, curbH, curbT), 0.025f, 2);
            b.AddBeveledBox("Stone", new Vector3( 0.44f, curbY, 0f), new Vector3(curbT, curbH, 0.80f), 0.025f, 2);
            b.AddBeveledBox("Stone", new Vector3(-0.44f, curbY, 0f), new Vector3(curbT, curbH, 0.80f), 0.025f, 2);

            b.AddBeveledBox("Grass", new Vector3(0f, 0.415f, 0f), new Vector3(0.84f, 0.17f, 0.84f), 0.05f, 3);

            Vector3[] tufts =
            {
                new Vector3( 0.31f, 0.50f,  0.31f),
                new Vector3(-0.33f, 0.50f, -0.29f),
                new Vector3(-0.30f, 0.50f,  0.33f)
            };
            for (int i = 0; i < tufts.Length; i++)
            {
                b.AddIcosphere("GrassLight", tufts[i], new Vector3(0.08f, 0.035f, 0.07f), 1, null, 0.15f, i + 10);
            }

            return b;
        }

        // --- PORTAL ARCH (4 submeshes: Stone, StoneDark, RuneGlow, Horn) ---
        private static MidPolyObjBuilder BuildPortalArch()
        {
            var b = new MidPolyObjBuilder();

            b.AddBeveledBox("Stone", new Vector3(0f, 0.06f, 0.10f), new Vector3(1.22f, 0.12f, 0.72f), 0.03f, 2);
            b.AddBeveledBox("StoneDark", new Vector3(-0.28f, 0.13f, 0.24f), new Vector3(0.36f, 0.05f, 0.28f), 0.015f, 2);
            b.AddBeveledBox("StoneDark", new Vector3( 0.26f, 0.13f, 0.26f), new Vector3(0.40f, 0.05f, 0.24f), 0.015f, 2);

            int archCount = 11;
            float archR = 0.54f;
            float centerY = 0.78f;
            for (int i = 0; i < archCount; i++)
            {
                float t = i / (float)(archCount - 1);
                float ang = Mathf.Lerp(Mathf.PI * 1.12f, -Mathf.PI * 0.12f, t);
                Vector3 pos = new Vector3(Mathf.Cos(ang) * archR, centerY + Mathf.Sin(ang) * (archR * 1.12f), 0f);
                if (pos.y < 0.22f) pos.y = 0.22f;
                float rotZ = (ang - Mathf.PI * 0.5f) * Mathf.Rad2Deg;
                float keystoneBoost = 1f + (1f - Mathf.Abs(t - 0.5f) * 2f) * 0.22f;
                b.AddBeveledBox(
                    i % 2 == 0 ? "Stone" : "StoneDark",
                    pos,
                    new Vector3(0.24f * keystoneBoost, 0.27f * keystoneBoost, 0.28f),
                    0.045f, 2,
                    Quaternion.Euler(0f, 0f, rotZ));

                if (i >= 1 && i <= archCount - 2 && i % 2 == 1)
                {
                    Vector3 runePos = pos + new Vector3(0f, 0f, 0.135f);
                    b.AddBeveledBox("RuneGlow", runePos, new Vector3(0.075f, 0.11f, 0.03f), 0.008f, 2, Quaternion.Euler(0f, 0f, rotZ));
                    Vector3 runeBack = pos + new Vector3(0f, 0f, -0.135f);
                    b.AddBeveledBox("RuneGlow", runeBack, new Vector3(0.075f, 0.11f, 0.03f), 0.008f, 2, Quaternion.Euler(0f, 0f, rotZ));
                }
            }

            for (int side = -1; side <= 1; side += 2)
            {
                Vector3[] horn =
                {
                    new Vector3(side * 0.44f, 1.18f, 0f),
                    new Vector3(side * 0.62f, 1.34f, 0.02f),
                    new Vector3(side * 0.70f, 1.54f, 0.05f),
                    new Vector3(side * 0.62f, 1.72f, 0.08f)
                };
                float[] hr = { 0.115f, 0.088f, 0.055f, 0.012f };
                b.AddSweepTube("Horn", horn, hr, radialSegments: 10);
            }

            b.AddIcosphere("StoneDark", new Vector3(-0.82f, 0.72f,  0.10f), new Vector3(0.09f, 0.08f, 0.07f), 1, null, 0.22f, 4);
            b.AddIcosphere("Stone",     new Vector3( 0.84f, 0.86f, -0.06f), new Vector3(0.10f, 0.07f, 0.08f), 1, null, 0.22f, 7);
            b.AddIcosphere("StoneDark", new Vector3( 0.78f, 0.44f,  0.16f), new Vector3(0.07f, 0.06f, 0.06f), 1, null, 0.20f, 9);

            return b;
        }

        private static MidPolyObjBuilder BuildPortalVortex()
        {
            var b = new MidPolyObjBuilder();
            b.AddDiscZ("Vortex", new Vector3(0f, 0.72f, 0f), radiusX: 0.46f, radiusY: 0.56f, segments: 24);
            return b;
        }

        // --- PATH BASIC (4 submeshes: Stone, Cobble, RuneGlow, Moss) ---
        private static MidPolyObjBuilder BuildPathBasic()
        {
            var b = new MidPolyObjBuilder();

            b.AddBeveledBox("Stone", new Vector3(0f, -0.04f, 0f), new Vector3(0.98f, 0.88f, 0.98f), 0.045f, 3);

            float[,] grid =
            {
                { -0.25f, -0.25f, 0.34f, 0.30f },
                {  0.17f, -0.25f, 0.40f, 0.30f },
                { -0.17f,  0.07f, 0.42f, 0.28f },
                {  0.24f,  0.07f, 0.32f, 0.28f },
                { -0.26f,  0.32f, 0.30f, 0.18f },
                {  0.12f,  0.32f, 0.38f, 0.18f }
            };
            for (int i = 0; i < grid.GetLength(0); i++)
            {
                b.AddBeveledBox("Cobble",
                    new Vector3(grid[i, 0], 0.43f, grid[i, 1]),
                    new Vector3(grid[i, 2], 0.09f, grid[i, 3]),
                    0.028f, 2);
            }

            for (int sx = -1; sx <= 1; sx += 2)
            {
                for (int sz = -1; sz <= 1; sz += 2)
                {
                    b.AddBeveledBox("RuneGlow", new Vector3(sx * 0.46f, 0.32f, sz * 0.28f), new Vector3(0.05f, 0.07f, 0.14f), 0.01f, 2);
                }
            }
            b.AddIcosphere("Moss", new Vector3(-0.38f, 0.45f,  0.38f), new Vector3(0.11f, 0.045f, 0.10f), 1, null, 0.2f, 11);
            b.AddIcosphere("Moss", new Vector3( 0.38f, 0.45f, -0.37f), new Vector3(0.10f, 0.045f, 0.09f), 1, null, 0.2f, 12);

            return b;
        }

        // --- PATH DPS (3 submeshes: Obsidian, LavaGlow, MetalSpike) ---
        private static MidPolyObjBuilder BuildPathDps()
        {
            var b = new MidPolyObjBuilder();

            b.AddBeveledBox("Obsidian", new Vector3(0f, -0.05f, 0f), new Vector3(0.98f, 0.86f, 0.98f), 0.045f, 3);
            b.AddBeveledBox("LavaGlow", new Vector3(0f, 0.405f, 0f), new Vector3(0.82f, 0.09f, 0.82f), 0.02f, 2);

            b.AddBeveledBox("Obsidian", new Vector3(-0.20f, 0.435f, -0.20f), new Vector3(0.32f, 0.085f, 0.32f), 0.025f, 2);
            b.AddBeveledBox("Obsidian", new Vector3( 0.21f, 0.435f, -0.19f), new Vector3(0.30f, 0.085f, 0.30f), 0.025f, 2);
            b.AddBeveledBox("Obsidian", new Vector3(-0.19f, 0.435f,  0.21f), new Vector3(0.30f, 0.085f, 0.30f), 0.025f, 2);
            b.AddBeveledBox("Obsidian", new Vector3( 0.20f, 0.435f,  0.20f), new Vector3(0.32f, 0.085f, 0.32f), 0.025f, 2);

            Vector3[] spikePos =
            {
                new Vector3(-0.40f, 0.43f, -0.40f),
                new Vector3( 0.40f, 0.43f, -0.40f),
                new Vector3(-0.40f, 0.43f,  0.40f),
                new Vector3( 0.40f, 0.43f,  0.40f),
                new Vector3( 0.00f, 0.43f, -0.42f),
                new Vector3( 0.00f, 0.43f,  0.42f),
                new Vector3(-0.42f, 0.43f,  0.00f),
                new Vector3( 0.42f, 0.43f,  0.00f)
            };
            for (int i = 0; i < spikePos.Length; i++)
            {
                bool corner = i < 4;
                b.AddCrystal("MetalSpike", spikePos[i], corner ? 0.075f : 0.055f, corner ? 0.22f : 0.16f, sides: 5);
            }

            return b;
        }

        // --- PATH SLOW (3 submeshes: IceStone, IceCrystal, Snow) ---
        private static MidPolyObjBuilder BuildPathSlow()
        {
            var b = new MidPolyObjBuilder();

            b.AddBeveledBox("IceStone", new Vector3(0f, -0.05f, 0f), new Vector3(0.98f, 0.86f, 0.98f), 0.05f, 3);
            b.AddBeveledBox("IceCrystal", new Vector3(0f, 0.425f, 0f), new Vector3(0.88f, 0.10f, 0.88f), 0.035f, 3);

            for (int sx = -1; sx <= 1; sx += 2)
            {
                for (int sz = -1; sz <= 1; sz += 2)
                {
                    b.AddIcosphere("Snow", new Vector3(sx * 0.36f, 0.46f, sz * 0.36f), new Vector3(0.18f, 0.07f, 0.18f), 2, null, 0.14f, sx * 3 + sz + 5);
                }
            }

            b.AddCrystal("IceCrystal", new Vector3(-0.36f, 0.45f, -0.36f), 0.075f, 0.26f, 6, false, Quaternion.Euler(10f, 15f, -12f));
            b.AddCrystal("IceCrystal", new Vector3(-0.27f, 0.45f, -0.40f), 0.050f, 0.17f, 6, false, Quaternion.Euler(-8f, 40f, 18f));
            b.AddCrystal("IceCrystal", new Vector3( 0.36f, 0.45f,  0.36f), 0.072f, 0.24f, 6, false, Quaternion.Euler(-12f, 25f, 10f));
            b.AddCrystal("IceCrystal", new Vector3( 0.38f, 0.45f, -0.35f), 0.058f, 0.19f, 6, false, Quaternion.Euler(8f, 10f, 14f));

            return b;
        }

        // --- PATH STUN (4 submeshes: Steel, Brass, DarkMetal, ElectricGlow) ---
        private static MidPolyObjBuilder BuildPathStun()
        {
            var b = new MidPolyObjBuilder();

            b.AddBeveledBox("Steel", new Vector3(0f, -0.05f, 0f), new Vector3(0.98f, 0.86f, 0.98f), 0.045f, 3);

            b.AddBeveledBox("Brass", new Vector3(0f, 0.415f,  0.41f), new Vector3(0.96f, 0.11f, 0.14f), 0.025f, 2);
            b.AddBeveledBox("Brass", new Vector3(0f, 0.415f, -0.41f), new Vector3(0.96f, 0.11f, 0.14f), 0.025f, 2);
            b.AddBeveledBox("Brass", new Vector3( 0.41f, 0.415f, 0f), new Vector3(0.14f, 0.11f, 0.70f), 0.025f, 2);
            b.AddBeveledBox("Brass", new Vector3(-0.41f, 0.415f, 0f), new Vector3(0.14f, 0.11f, 0.70f), 0.025f, 2);

            b.AddBeveledBox("DarkMetal", new Vector3(0f, 0.39f, 0f), new Vector3(0.68f, 0.06f, 0.68f), 0.015f, 2);
            for (int i = -2; i <= 2; i++)
            {
                b.AddBeveledBox("Brass", new Vector3(0f, 0.435f, i * 0.135f), new Vector3(0.68f, 0.045f, 0.055f), 0.012f, 2);
            }

            for (int sx = -1; sx <= 1; sx += 2)
            {
                for (int sz = -1; sz <= 1; sz += 2)
                {
                    Vector3 basePos = new Vector3(sx * 0.39f, 0.46f, sz * 0.39f);
                    b.AddLathe("Brass", basePos, new[]
                    {
                        (0.085f, 0.00f),
                        (0.075f, 0.05f),
                        (0.048f, 0.06f),
                        (0.072f, 0.09f),
                        (0.045f, 0.11f),
                        (0.068f, 0.14f),
                        (0.042f, 0.16f)
                    }, radialSegments: 12);

                    b.AddIcosphere("ElectricGlow", basePos + Vector3.up * 0.22f, new Vector3(0.068f, 0.078f, 0.068f), 2);
                }
            }

            return b;
        }

        // --- PATH ANTI-HEAL (3 submeshes: CursedStone, BlightGlow, ThornVine) ---
        private static MidPolyObjBuilder BuildPathAntiHeal()
        {
            var b = new MidPolyObjBuilder();

            b.AddBeveledBox("CursedStone", new Vector3(0f, -0.05f, 0f), new Vector3(0.98f, 0.86f, 0.98f), 0.045f, 3);
            b.AddBeveledBox("BlightGlow", new Vector3(0f, 0.405f, 0f), new Vector3(0.84f, 0.085f, 0.84f), 0.02f, 2);

            b.AddBeveledBox("CursedStone", new Vector3(-0.21f, 0.435f, -0.21f), new Vector3(0.35f, 0.085f, 0.35f), 0.028f, 2);
            b.AddBeveledBox("CursedStone", new Vector3( 0.21f, 0.435f, -0.20f), new Vector3(0.33f, 0.085f, 0.33f), 0.028f, 2);
            b.AddBeveledBox("CursedStone", new Vector3(-0.20f, 0.435f,  0.21f), new Vector3(0.33f, 0.085f, 0.33f), 0.028f, 2);
            b.AddBeveledBox("CursedStone", new Vector3( 0.21f, 0.435f,  0.21f), new Vector3(0.35f, 0.085f, 0.35f), 0.028f, 2);

            for (int side = 0; side < 4; side++)
            {
                Quaternion rot = Quaternion.Euler(0f, side * 90f, 0f);
                Vector3[] vine =
                {
                    rot * new Vector3(-0.42f, 0.36f, 0.46f),
                    rot * new Vector3(-0.18f, 0.51f, 0.44f),
                    rot * new Vector3( 0.04f, 0.47f, 0.48f),
                    rot * new Vector3( 0.26f, 0.53f, 0.43f),
                    rot * new Vector3( 0.43f, 0.38f, 0.45f)
                };
                b.AddSweepTube("ThornVine", vine, new[] { 0.036f, 0.044f, 0.040f, 0.042f, 0.032f }, radialSegments: 7);

                b.AddCrystal("ThornVine", rot * new Vector3(-0.16f, 0.53f, 0.44f), 0.028f, 0.11f, 4, false, rot * Quaternion.Euler(25f, 0f, -20f));
                b.AddCrystal("ThornVine", rot * new Vector3( 0.24f, 0.54f, 0.43f), 0.028f, 0.11f, 4, false, rot * Quaternion.Euler(20f, 0f, 22f));
            }

            return b;
        }

        // --- PATH EXPOSURE (4 submeshes: ArcaneStone, ArcaneTop, ExposureRune, Crystal) ---
        private static MidPolyObjBuilder BuildPathExposure()
        {
            var b = new MidPolyObjBuilder();

            b.AddBeveledBox("ArcaneStone", new Vector3(0f, -0.05f, 0f), new Vector3(0.98f, 0.86f, 0.98f), 0.05f, 3);
            b.AddBeveledBox("ArcaneTop", new Vector3(0f, 0.42f, 0f), new Vector3(0.88f, 0.10f, 0.88f), 0.035f, 3);

            b.AddLathe("ExposureRune", Vector3.zero, new[]
            {
                (0.32f, 0.465f),
                (0.34f, 0.485f),
                (0.24f, 0.485f),
                (0.26f, 0.465f)
            }, radialSegments: 20, capBottom: false, capTop: false);

            b.AddBeveledBox("ExposureRune", new Vector3(0f, 0.478f, 0f), new Vector3(0.16f, 0.025f, 0.16f), 0.008f, 2, Quaternion.Euler(0f, 45f, 0f));

            for (int sx = -1; sx <= 1; sx += 2)
            {
                for (int sz = -1; sz <= 1; sz += 2)
                {
                    b.AddCrystal("Crystal",
                        new Vector3(sx * 0.37f, 0.62f, sz * 0.37f),
                        radius: 0.058f, height: 0.22f, sides: 6, doubleEnded: true,
                        rotation: Quaternion.Euler(sz * 12f, 0f, -sx * 12f));
                }
            }

            return b;
        }

        private static MidPolyObjBuilder BuildShieldDome()
        {
            var b = new MidPolyObjBuilder();
            b.AddIcosphere("Shield", Vector3.zero, Vector3.one * 0.5f, subdivisions: 2);
            return b;
        }

        // =====================================================================
        // 2. TOON MID-POLY MATERIAL LIBRARY
        // =====================================================================
        private static Dictionary<string, Material> BuildMaterialLibrary(Shader toon, Shader crystal, Shader vortex)
        {
            var dict = new Dictionary<string, Material>();

            Material MakeToon(string name, Color baseCol, Color shadowCol, Color emission, float specAlpha = 0.28f, float outlineWidth = 0.013f, Color? rimCol = null)
            {
                string path = $"{MaterialsDir}/M_Toon_{name}.mat";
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
                mat.SetFloat("_ColorBoost", 1.10f);
                mat.SetColor("_ShadowColor", shadowCol);
                mat.SetFloat("_ShadowThreshold", 0.08f);
                mat.SetFloat("_ShadowSmoothness", 0.045f);
                mat.SetFloat("_MidtoneThreshold", 0.52f);
                mat.SetFloat("_MidtoneStrength", 0.14f);
                mat.SetFloat("_AmbientStrength", 0.52f);
                mat.SetColor("_SpecularColor", new Color(1f, 0.98f, 0.92f, specAlpha));
                mat.SetFloat("_SpecularSize", 0.90f);
                mat.SetFloat("_SpecularSmoothness", 0.028f);
                mat.SetColor("_RimColor", rimCol ?? new Color(0.75f, 0.92f, 1f, 0.48f));
                mat.SetFloat("_RimPower", 3.2f);
                mat.SetFloat("_RimThreshold", 0.45f);
                mat.SetFloat("_RimSmoothness", 0.08f);
                mat.SetColor("_EmissionColor", emission);
                mat.SetColor("_OutlineColor", new Color(0.08f, 0.09f, 0.15f, 1f));
                mat.SetFloat("_OutlineWidth", outlineWidth);

                EditorUtility.SetDirty(mat);
                dict[name] = mat;
                return mat;
            }

            Material MakeCrystal(string name, Color baseCol, Color secCol, float gradMix, Color rimCol, Color emission, float hexScale = 0f, float hexInt = 0f)
            {
                string path = $"{MaterialsDir}/M_Toon_{name}.mat";
                var mat = AssetDatabase.LoadAssetAtPath<Material>(path);
                if (mat == null)
                {
                    mat = new Material(crystal);
                    AssetDatabase.CreateAsset(mat, path);
                }
                else
                {
                    mat.shader = crystal;
                }

                mat.SetColor("_BaseColor", baseCol);
                mat.SetColor("_SecondaryColor", secCol);
                mat.SetFloat("_GradientMix", gradMix);
                mat.SetColor("_RimColor", rimCol);
                mat.SetFloat("_RimPower", 2.3f);
                mat.SetFloat("_RimStep", 0.30f);
                mat.SetFloat("_RimSmooth", 0.09f);
                mat.SetFloat("_PulseSpeed", 2.2f);
                mat.SetFloat("_PulseAmount", 0.14f);
                mat.SetFloat("_HexScale", hexScale);
                mat.SetFloat("_HexIntensity", hexInt);
                mat.SetColor("_EmissionColor", emission);

                EditorUtility.SetDirty(mat);
                dict[name] = mat;
                return mat;
            }

            MakeToon("Stone",       Hex("#8C96A6"), Hex("#4B506B"), Color.black, 0.22f, 0.012f);
            MakeToon("StoneDark",   Hex("#5A6275"), Hex("#2F3349"), Color.black, 0.24f, 0.012f);
            MakeToon("Cobble",      Hex("#A2ABB8"), Hex("#59607A"), Color.black, 0.22f, 0.010f);
            MakeToon("Earth",       Hex("#7A593E"), Hex("#453026"), Color.black, 0.12f, 0.010f);
            MakeToon("Grass",       Hex("#5CC853"), Hex("#2B7A4B"), Color.black, 0.18f, 0.010f, new Color(0.75f, 1f, 0.65f, 0.45f));
            MakeToon("GrassLight",  Hex("#88E064"), Hex("#3E944F"), Color.black, 0.20f, 0.008f, new Color(0.85f, 1f, 0.72f, 0.45f));
            MakeToon("Moss",        Hex("#4FB858"), Hex("#226843"), Color.black, 0.18f, 0.009f);
            MakeToon("GoldRune",    Hex("#F7C844"), Hex("#A6681B"), Hex("#5C3D06") * 1.4f, 0.55f, 0.010f, new Color(1f, 0.93f, 0.55f, 0.65f));
            MakeToon("Horn",        Hex("#C7B08A"), Hex("#6E5844"), Color.black, 0.30f, 0.014f);

            MakeToon("MetalFrame",  Hex("#6A748A"), Hex("#353A4E"), Color.black, 0.48f, 0.011f);
            MakeToon("CoreGlow",    Hex("#2CE5FF"), Hex("#147AA8"), Hex("#18B8E8") * 1.8f, 0.50f, 0.006f);
            MakeCrystal("CoreCrystal",
                new Color(0.18f, 0.85f, 1.0f, 0.78f),
                new Color(1.0f, 0.22f, 0.42f, 0.78f),
                1.0f,
                new Color(0.85f, 0.96f, 1.0f, 1.0f) * 1.5f,
                new Color(0.28f, 0.48f, 0.72f, 1.0f));
            MakeCrystal("TubeGlass",
                new Color(0.75f, 0.92f, 1.0f, 0.24f),
                new Color(0.75f, 0.92f, 1.0f, 0.24f),
                0f,
                new Color(0.85f, 0.98f, 1.0f, 0.85f),
                new Color(0.05f, 0.10f, 0.15f, 1.0f));

            MakeToon("RuneCyan",    Hex("#30E8FF"), Hex("#127FA6"), Hex("#1FD4F5") * 1.6f, 0.45f, 0.006f);
            MakeToon("RuneMagenta", Hex("#FF3378"), Hex("#8C1446"), Hex("#E82068") * 1.8f, 0.45f, 0.006f);
            MakeToon("Obsidian",    Hex("#3B3447"), Hex("#1E182B"), Color.black, 0.30f, 0.011f, new Color(1f, 0.55f, 0.3f, 0.40f));
            MakeToon("LavaGlow",    Hex("#FF7A1A"), Hex("#C72A0E"), Hex("#FF5500") * 2.1f, 0.35f, 0.005f, new Color(1f, 0.85f, 0.35f, 0.6f));
            MakeToon("MetalSpike",  Hex("#7E8799"), Hex("#3E4354"), Color.black, 0.52f, 0.011f);
            MakeToon("IceStone",    Hex("#8CB8D6"), Hex("#4B6D94"), Color.black, 0.40f, 0.011f, new Color(0.75f, 0.96f, 1f, 0.6f));
            MakeToon("IceCrystal",  Hex("#6BE3FF"), Hex("#2C88C4"), Hex("#1675A8") * 0.9f, 0.68f, 0.009f, new Color(0.85f, 0.98f, 1f, 0.85f));
            MakeToon("Snow",        Hex("#EEF6FF"), Hex("#9EBBD8"), Color.black, 0.22f, 0.009f);
            MakeToon("Steel",       Hex("#5D697D"), Hex("#2F3647"), Color.black, 0.45f, 0.011f);
            MakeToon("Brass",       Hex("#D99B43"), Hex("#7D4E1D"), Color.black, 0.58f, 0.010f, new Color(1f, 0.92f, 0.6f, 0.55f));
            MakeToon("DarkMetal",   Hex("#2E3340"), Hex("#161924"), Color.black, 0.35f, 0.008f);
            MakeToon("ElectricGlow",Hex("#FFF05A"), Hex("#D4A119"), Hex("#FFE126") * 2.2f, 0.50f, 0.006f);
            MakeToon("CursedStone", Hex("#523C63"), Hex("#281A38"), Color.black, 0.25f, 0.011f, new Color(0.95f, 0.4f, 0.9f, 0.45f));
            MakeToon("BlightGlow",  Hex("#E62E9D"), Hex("#781154"), Hex("#D91A8C") * 1.9f, 0.35f, 0.005f);
            MakeToon("ThornVine",   Hex("#5E3D4B"), Hex("#2C1924"), Color.black, 0.20f, 0.010f);
            MakeToon("ArcaneStone", Hex("#7A84C2"), Hex("#3E4378"), Color.black, 0.35f, 0.011f, new Color(0.7f, 0.92f, 1f, 0.6f));
            MakeToon("ArcaneTop",   Hex("#97C8FA"), Hex("#4F72B8"), Hex("#224488") * 0.55f, 0.55f, 0.009f);
            MakeToon("ExposureRune",Hex("#FF66E5"), Hex("#8A2E9C"), Hex("#F04CE0") * 2.0f, 0.45f, 0.005f);
            MakeCrystal("ArcaneCrystal",
                new Color(0.55f, 0.85f, 1.0f, 0.82f),
                new Color(0.95f, 0.45f, 1.0f, 0.82f),
                0.85f,
                new Color(0.9f, 0.96f, 1.0f, 1.0f) * 1.4f,
                new Color(0.35f, 0.45f, 0.85f, 1.0f));

            MakeCrystal("ShieldDome",
                new Color(0.15f, 0.80f, 1.0f, 0.22f),
                new Color(0.20f, 0.95f, 1.0f, 0.28f),
                0.3f,
                new Color(0.55f, 0.95f, 1.0f, 1.0f) * 1.6f,
                new Color(0.08f, 0.32f, 0.48f, 1.0f),
                hexScale: 9.0f,
                hexInt: 0.68f);

            string vortexPath = $"{MaterialsDir}/M_Toon_PortalVortex.mat";
            var vortexMat = AssetDatabase.LoadAssetAtPath<Material>(vortexPath);
            if (vortexMat == null)
            {
                vortexMat = new Material(vortex);
                AssetDatabase.CreateAsset(vortexMat, vortexPath);
            }
            else
            {
                vortexMat.shader = vortex;
            }
            EditorUtility.SetDirty(vortexMat);
            dict["PortalVortex"] = vortexMat;

            return dict;
        }

        // =====================================================================
        // 3. PREFAB WIRING
        // =====================================================================
        private static Mesh LoadObjMesh(string name)
        {
            string path = $"{ModelsDir}/{name}.obj";
            Mesh mesh = AssetDatabase.LoadAssetAtPath<Mesh>(path);
            if (mesh == null) throw new Exception($"Failed to load generated mesh at {path}");
            return mesh;
        }

        private static void WireCorePrefab(Dictionary<string, Material> mats)
        {
            string prefabPath = "Assets/Prefabs/CorePrefab.prefab";
            var root = PrefabUtility.LoadPrefabContents(prefabPath);
            try
            {
                var mf = root.GetComponent<MeshFilter>();
                var mr = root.GetComponent<MeshRenderer>();
                if (mf != null) mf.sharedMesh = LoadObjMesh("CorePedestal_ToonMidPoly");
                if (mr != null)
                {
                    mr.sharedMaterials = new[]
                    {
                        mats["Stone"],
                        mats["CoreGlow"],
                        mats["StoneDark"],
                        mats["GoldRune"],
                        mats["Moss"]
                    };
                }

                Transform crystalTr = root.transform.Find("CoreCrystal_Toon");
                if (crystalTr == null)
                {
                    var go = new GameObject("CoreCrystal_Toon");
                    go.transform.SetParent(root.transform, false);
                    crystalTr = go.transform;
                }
                crystalTr.localPosition = new Vector3(0f, 0.72f, 0f);
                crystalTr.localRotation = Quaternion.identity;
                crystalTr.localScale = Vector3.one;

                var cmf = EnsureComponent<MeshFilter>(crystalTr.gameObject);
                var cmr = EnsureComponent<MeshRenderer>(crystalTr.gameObject);
                EnsureComponent<ToonFloatingVisual>(crystalTr.gameObject);
                cmf.sharedMesh = LoadObjMesh("CoreCrystal_ToonMidPoly");
                cmr.sharedMaterials = new[] { mats["CoreCrystal"] };

                DestroyChildIfExists(root.transform, "coreTubeBlue");
                DestroyChildIfExists(root.transform, "coreTubeRed");

                Material blueFill = AssetDatabase.LoadAssetAtPath<Material>(AssetDatabase.GUIDToAssetPath(CoreBlueFillGuid));
                Material redFill  = AssetDatabase.LoadAssetAtPath<Material>(AssetDatabase.GUIDToAssetPath(CoreRedFillGuid));

                CreateCoreTubeChild(root.transform, "coreTubeBlue", new Vector3(-0.74f, -0.44f, 0.0f), Quaternion.identity,
                    mats["MetalFrame"], blueFill != null ? blueFill : mats["CoreGlow"], mats["TubeGlass"]);

                CreateCoreTubeChild(root.transform, "coreTubeRed", new Vector3(0.74f, -0.44f, 0.0f), Quaternion.Euler(0f, 180f, 0f),
                    mats["MetalFrame"], redFill != null ? redFill : mats["LavaGlow"], mats["TubeGlass"]);

                PrefabUtility.SaveAsPrefabAsset(root, prefabPath);
                Debug.Log("[ToonMidPoly] Wired CorePrefab.prefab");
            }
            finally
            {
                PrefabUtility.UnloadPrefabContents(root);
            }
        }

        private static void CreateCoreTubeChild(
            Transform parent, string name, Vector3 localPos, Quaternion localRot,
            Material frameMat, Material liquidMat, Material glassMat)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            go.transform.localRotation = localRot;
            go.transform.localScale = Vector3.one;

            var mf = go.AddComponent<MeshFilter>();
            var mr = go.AddComponent<MeshRenderer>();
            mf.sharedMesh = LoadObjMesh("CoreTube_ToonMidPoly");
            mr.sharedMaterials = new[] { frameMat, liquidMat, glassMat };
        }

        private static void WireCellPrefab(Dictionary<string, Material> mats)
        {
            string prefabPath = "Assets/Prefabs/CellPrefab.prefab";
            var root = PrefabUtility.LoadPrefabContents(prefabPath);
            try
            {
                var mf = root.GetComponent<MeshFilter>();
                var mr = root.GetComponent<MeshRenderer>();
                if (mf != null) mf.sharedMesh = LoadObjMesh("CellTile_ToonMidPoly");
                if (mr != null)
                {
                    mr.sharedMaterials = new[]
                    {
                        mats["Earth"],
                        mats["Stone"],
                        mats["Grass"],
                        mats["GrassLight"]
                    };
                }
                PrefabUtility.SaveAsPrefabAsset(root, prefabPath);
                Debug.Log("[ToonMidPoly] Wired CellPrefab.prefab");
            }
            finally
            {
                PrefabUtility.UnloadPrefabContents(root);
            }
        }

        private static void WirePortalPrefab(Dictionary<string, Material> mats)
        {
            string prefabPath = "Assets/Prefabs/PortalEnemigos.prefab";
            var root = PrefabUtility.LoadPrefabContents(prefabPath);
            try
            {
                DestroyChildIfExists(root.transform, "PortalMonstruos");
                DestroyChildIfExists(root.transform, "PortalArch_Toon");
                DestroyChildIfExists(root.transform, "PortalVortex_Toon");

                var archGo = new GameObject("PortalArch_Toon");
                archGo.transform.SetParent(root.transform, false);
                archGo.transform.localPosition = new Vector3(0f, 0.45f, 0f);
                archGo.transform.localRotation = Quaternion.identity;
                archGo.transform.localScale = Vector3.one * 0.92f;

                var amf = archGo.AddComponent<MeshFilter>();
                var amr = archGo.AddComponent<MeshRenderer>();
                amf.sharedMesh = LoadObjMesh("PortalArch_ToonMidPoly");
                amr.sharedMaterials = new[]
                {
                    mats["Stone"],
                    mats["StoneDark"],
                    mats["RuneMagenta"],
                    mats["Horn"]
                };

                var vortexGo = new GameObject("PortalVortex_Toon");
                vortexGo.transform.SetParent(archGo.transform, false);
                vortexGo.transform.localPosition = Vector3.zero;
                vortexGo.transform.localRotation = Quaternion.identity;
                vortexGo.transform.localScale = Vector3.one;

                var vmf = vortexGo.AddComponent<MeshFilter>();
                var vmr = vortexGo.AddComponent<MeshRenderer>();
                vmf.sharedMesh = LoadObjMesh("PortalVortex_ToonMidPoly");
                vmr.sharedMaterials = new[] { mats["PortalVortex"] };

                PrefabUtility.SaveAsPrefabAsset(root, prefabPath);
                Debug.Log("[ToonMidPoly] Wired PortalEnemigos.prefab");
            }
            finally
            {
                PrefabUtility.UnloadPrefabContents(root);
            }
        }

        private static void WirePathPrefabs(Dictionary<string, Material> mats)
        {
            WireSingleMeshPath("Assets/Prefabs/PathPrefab.prefab", "PathBasic_ToonMidPoly",
                new[] { mats["Stone"], mats["Cobble"], mats["RuneCyan"], mats["Moss"] });

            WireSingleMeshPath("Assets/Prefabs/PathDps.prefab", "PathDps_ToonMidPoly",
                new[] { mats["Obsidian"], mats["LavaGlow"], mats["MetalSpike"] });

            WireSingleMeshPath("Assets/Prefabs/PathSlow.prefab", "PathSlow_ToonMidPoly",
                new[] { mats["IceStone"], mats["IceCrystal"], mats["Snow"] });

            WireSingleMeshPath("Assets/Prefabs/PathAntiHeal.prefab", "PathAntiHeal_ToonMidPoly",
                new[] { mats["CursedStone"], mats["BlightGlow"], mats["ThornVine"] });

            WireSingleMeshPath("Assets/Prefabs/PathExposure.prefab", "PathExposure_ToonMidPoly",
                new[] { mats["ArcaneStone"], mats["ArcaneTop"], mats["ExposureRune"], mats["ArcaneCrystal"] });

            string stunPath = "Assets/Prefabs/PathStun.prefab";
            var root = PrefabUtility.LoadPrefabContents(stunPath);
            try
            {
                DestroyChildIfExists(root.transform, "Centro");
                DestroyChildIfExists(root.transform, "Torres");
                DestroyChildIfExists(root.transform, "Cubo");
                DestroyChildIfExists(root.transform, "Cables");

                var mf = EnsureComponent<MeshFilter>(root);
                var mr = EnsureComponent<MeshRenderer>(root);
                mf.sharedMesh = LoadObjMesh("PathStun_ToonMidPoly");
                mr.sharedMaterials = new[] { mats["Steel"], mats["Brass"], mats["DarkMetal"], mats["ElectricGlow"] };

                PrefabUtility.SaveAsPrefabAsset(root, stunPath);
                Debug.Log("[ToonMidPoly] Wired PathStun.prefab");
            }
            finally
            {
                PrefabUtility.UnloadPrefabContents(root);
            }
        }

        private static void WireSingleMeshPath(string prefabPath, string meshName, Material[] materials)
        {
            var root = PrefabUtility.LoadPrefabContents(prefabPath);
            try
            {
                var mf = EnsureComponent<MeshFilter>(root);
                var mr = EnsureComponent<MeshRenderer>(root);
                mf.sharedMesh = LoadObjMesh(meshName);
                mr.sharedMaterials = materials;
                PrefabUtility.SaveAsPrefabAsset(root, prefabPath);
                Debug.Log($"[ToonMidPoly] Wired {prefabPath}");
            }
            finally
            {
                PrefabUtility.UnloadPrefabContents(root);
            }
        }

        private static void WireShieldPrefabs(Dictionary<string, Material> mats)
        {
            Mesh dome = LoadObjMesh("ShieldDome_ToonMidPoly");
            Material shieldMat = mats["ShieldDome"];

            string[] shieldPrefabs =
            {
                "Assets/Prefabs/Shield.prefab",
                "Assets/Prefabs/Effects/Shield.prefab",
                "Assets/Prefabs/Effects/Shield 1.prefab",
                "Assets/Prefabs/Effects/Shield 2.prefab"
            };

            foreach (string path in shieldPrefabs)
            {
                if (!File.Exists(path)) continue;
                var root = PrefabUtility.LoadPrefabContents(path);
                try
                {
                    var mf = root.GetComponentInChildren<MeshFilter>(true);
                    var mr = root.GetComponentInChildren<MeshRenderer>(true);
                    if (mf != null) mf.sharedMesh = dome;
                    if (mr != null) mr.sharedMaterials = new[] { shieldMat };

                    if (path.Contains("Effects/Shield") && root.transform.localScale.x > 50f)
                    {
                        root.transform.localScale = Vector3.one * 1.6f;
                    }

                    PrefabUtility.SaveAsPrefabAsset(root, path);
                    Debug.Log($"[ToonMidPoly] Wired {path}");
                }
                finally
                {
                    PrefabUtility.UnloadPrefabContents(root);
                }
            }
        }

        // =====================================================================
        // 4. APPLY TOON SHADER TO EXISTING TURRET & ENEMY MODELS
        // =====================================================================
        private static int UpgradeTurretMaterialsToToon(Shader toonShader)
        {
            int count = 0;
            string[] searchDirs = { "Assets/Materials/Turrets", "Assets/Models/Turrets" };
            string[] guids = AssetDatabase.FindAssets("t:Material", searchDirs);

            foreach (string g in guids)
            {
                string path = AssetDatabase.GUIDToAssetPath(g);
                var mat = AssetDatabase.LoadAssetAtPath<Material>(path);
                if (mat == null || mat.shader == null) continue;

                string sName = mat.shader.name;
                if (sName == "Universal Render Pipeline/Lit" || sName == "Universal Render Pipeline/Simple Lit" || sName == ToonShaderName)
                {
                    if (mat.name.IndexOf("Dome", StringComparison.OrdinalIgnoreCase) >= 0 ||
                        mat.name.IndexOf("Vidrio", StringComparison.OrdinalIgnoreCase) >= 0)
                        continue;

                    ConvertMaterialToToonInPlace(mat, toonShader, outlineWidth: 0.012f);
                    count++;
                }
            }
            return count;
        }

        private static int UpgradePrefabEmbeddedMaterialsToToon(string prefabSearchDir, string outputMatDir, Shader toonShader, float outlineWidth)
        {
            int updatedPrefabs = 0;
            string[] prefabGuids = AssetDatabase.FindAssets("t:Prefab", new[] { prefabSearchDir });

            foreach (string g in prefabGuids)
            {
                string prefabPath = AssetDatabase.GUIDToAssetPath(g);
                var root = PrefabUtility.LoadPrefabContents(prefabPath);
                bool changed = false;

                try
                {
                    var renderers = root.GetComponentsInChildren<Renderer>(true);
                    foreach (var r in renderers)
                    {
                        if (r is ParticleSystemRenderer || r is TrailRenderer || r is LineRenderer) continue;

                        var srcMats = r.sharedMaterials;
                        if (srcMats == null || srcMats.Length == 0) continue;

                        var newMats = new Material[srcMats.Length];
                        bool rendererChanged = false;

                        for (int i = 0; i < srcMats.Length; i++)
                        {
                            var m = srcMats[i];
                            if (m == null || m.shader == null)
                            {
                                newMats[i] = m;
                                continue;
                            }

                            if (m.name.IndexOf("Dome", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                m.name.IndexOf("Vidrio", StringComparison.OrdinalIgnoreCase) >= 0)
                            {
                                newMats[i] = m;
                                continue;
                            }

                            string sName = m.shader.name;
                            bool isStandardLit = sName == "Universal Render Pipeline/Lit" ||
                                                 sName == "Universal Render Pipeline/Simple Lit" ||
                                                 sName == "Standard";

                            if (!isStandardLit)
                            {
                                newMats[i] = m;
                                continue;
                            }

                            string safeName = SanitizeFileName($"{root.name}_{m.name}");
                            string matPath = $"{outputMatDir}/M_Toon_{safeName}.mat";
                            var toonMat = AssetDatabase.LoadAssetAtPath<Material>(matPath);
                            if (toonMat == null)
                            {
                                toonMat = new Material(m);
                                ConvertMaterialToToonInPlace(toonMat, toonShader, outlineWidth: outlineWidth);
                                AssetDatabase.CreateAsset(toonMat, matPath);
                            }
                            else
                            {
                                CopyBasePropertiesAndApplyToon(m, toonMat, toonShader, outlineWidth: outlineWidth);
                            }

                            newMats[i] = toonMat;
                            rendererChanged = true;
                        }

                        if (rendererChanged)
                        {
                            r.sharedMaterials = newMats;
                            changed = true;
                        }
                    }

                    if (changed)
                    {
                        PrefabUtility.SaveAsPrefabAsset(root, prefabPath);
                        updatedPrefabs++;
                    }
                }
                finally
                {
                    PrefabUtility.UnloadPrefabContents(root);
                }
            }

            return updatedPrefabs;
        }

        private static void ConvertMaterialToToonInPlace(Material mat, Shader toonShader, float outlineWidth)
        {
            Texture baseMap = mat.HasProperty("_BaseMap") ? mat.GetTexture("_BaseMap") : (mat.HasProperty("_MainTex") ? mat.GetTexture("_MainTex") : null);
            Color baseColor = mat.HasProperty("_BaseColor") ? mat.GetColor("_BaseColor") : (mat.HasProperty("_Color") ? mat.GetColor("_Color") : Color.white);
            Color emission = (mat.IsKeywordEnabled("_EMISSION") && mat.HasProperty("_EmissionColor")) ? mat.GetColor("_EmissionColor") : Color.black;

            mat.shader = toonShader;
            mat.SetTexture("_BaseMap", baseMap);
            mat.SetColor("_BaseColor", baseColor);
            mat.SetFloat("_ColorBoost", 1.12f);
            mat.SetColor("_ShadowColor", new Color(0.38f, 0.36f, 0.54f, 1f));
            mat.SetFloat("_ShadowThreshold", 0.08f);
            mat.SetFloat("_ShadowSmoothness", 0.045f);
            mat.SetFloat("_MidtoneThreshold", 0.52f);
            mat.SetFloat("_MidtoneStrength", 0.14f);
            mat.SetFloat("_AmbientStrength", 0.55f);
            mat.SetColor("_SpecularColor", new Color(1f, 0.98f, 0.92f, 0.30f));
            mat.SetFloat("_SpecularSize", 0.91f);
            mat.SetFloat("_SpecularSmoothness", 0.025f);
            mat.SetColor("_RimColor", new Color(0.75f, 0.92f, 1f, 0.45f));
            mat.SetFloat("_RimPower", 3.3f);
            mat.SetFloat("_RimThreshold", 0.48f);
            mat.SetFloat("_RimSmoothness", 0.08f);
            mat.SetColor("_EmissionColor", emission);
            mat.SetColor("_OutlineColor", new Color(0.08f, 0.09f, 0.15f, 1f));
            mat.SetFloat("_OutlineWidth", outlineWidth);
            EditorUtility.SetDirty(mat);
        }

        private static void CopyBasePropertiesAndApplyToon(Material src, Material dst, Shader toonShader, float outlineWidth)
        {
            Texture baseMap = src.HasProperty("_BaseMap") ? src.GetTexture("_BaseMap") : (src.HasProperty("_MainTex") ? src.GetTexture("_MainTex") : null);
            Color baseColor = src.HasProperty("_BaseColor") ? src.GetColor("_BaseColor") : (src.HasProperty("_Color") ? src.GetColor("_Color") : Color.white);
            Color emission = (src.IsKeywordEnabled("_EMISSION") && src.HasProperty("_EmissionColor")) ? src.GetColor("_EmissionColor") : Color.black;

            dst.shader = toonShader;
            dst.SetTexture("_BaseMap", baseMap);
            dst.SetColor("_BaseColor", baseColor);
            dst.SetColor("_EmissionColor", emission);
            dst.SetFloat("_OutlineWidth", outlineWidth);
            EditorUtility.SetDirty(dst);
        }

        private static void VerifyGeneratedMeshesAndPrefabs()
        {
            string[] guids = AssetDatabase.FindAssets("t:Model", new[] { ModelsDir });
            foreach (string g in guids)
            {
                string path = AssetDatabase.GUIDToAssetPath(g);
                Mesh mesh = AssetDatabase.LoadAssetAtPath<Mesh>(path);
                if (mesh == null)
                {
                    Debug.LogError($"[ToonMidPoly] VERIFY FAIL: No mesh in {path}");
                    continue;
                }
                Debug.Log($"[ToonMidPoly] VERIFY {Path.GetFileName(path)}: verts={mesh.vertexCount}, tris={mesh.triangles.Length / 3}, subMeshes={mesh.subMeshCount}, boundsSize={mesh.bounds.size:F2}, boundsCenter={mesh.bounds.center:F2}");
            }

            string[] checkPrefabs =
            {
                "Assets/Prefabs/CorePrefab.prefab",
                "Assets/Prefabs/CellPrefab.prefab",
                "Assets/Prefabs/PortalEnemigos.prefab",
                "Assets/Prefabs/PathPrefab.prefab",
                "Assets/Prefabs/PathDps.prefab",
                "Assets/Prefabs/PathSlow.prefab",
                "Assets/Prefabs/PathStun.prefab",
                "Assets/Prefabs/PathAntiHeal.prefab",
                "Assets/Prefabs/PathExposure.prefab",
                "Assets/Prefabs/Shield.prefab"
            };
            foreach (string p in checkPrefabs)
            {
                var go = AssetDatabase.LoadAssetAtPath<GameObject>(p);
                if (go == null) continue;
                foreach (var mf in go.GetComponentsInChildren<MeshFilter>(true))
                {
                    var mr = mf.GetComponent<MeshRenderer>();
                    if (mf.sharedMesh == null || mr == null) continue;
                    int sm = mf.sharedMesh.subMeshCount;
                    int mc = mr.sharedMaterials.Length;
                    string status = sm == mc ? "OK" : "MISMATCH";
                    Debug.Log($"[ToonMidPoly] PREFAB {Path.GetFileName(p)}/{mf.name}: mesh={mf.sharedMesh.name}, subMeshes={sm}, mats={mc} [{status}]");
                }
            }
        }

        // =====================================================================
        // HELPERS
        // =====================================================================
        private static void EnsureDir(string assetDir)
        {
            if (!Directory.Exists(assetDir)) Directory.CreateDirectory(assetDir);
        }

        private static T EnsureComponent<T>(GameObject go) where T : Component
        {
            var c = go.GetComponent<T>();
            return c != null ? c : go.AddComponent<T>();
        }

        private static void DestroyChildIfExists(Transform parent, string childName)
        {
            var c = parent.Find(childName);
            if (c != null) UnityEngine.Object.DestroyImmediate(c.gameObject);
        }

        private static Color Hex(string hex)
        {
            ColorUtility.TryParseHtmlString(hex, out Color c);
            return c;
        }

        private static string SanitizeFileName(string name)
        {
            foreach (char ch in Path.GetInvalidFileNameChars()) name = name.Replace(ch, '_');
            return name.Replace(' ', '_').Replace('.', '_');
        }
    }
}
#endif
