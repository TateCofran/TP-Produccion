#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using UnityEngine;

namespace ShadowRealms.Editor.ToonMidPoly
{
    public enum EnemyAnimArchetype
    {
        BipedLight,
        BipedSprint,
        BipedHeavy,
        FloatingLich,
        WingedAbyssal
    }

    public sealed class EnemyPartDef
    {
        public string PartName; // Torso, Head, ArmL, ArmR, LegL, LegR
        public Vector3 LocalPos;
        public Vector3 LocalEuler;
        public MidPolyObjBuilder Builder = new MidPolyObjBuilder();
        public List<string> MaterialKeys = new List<string>();
    }

    public sealed class EnemyModelSpec
    {
        public string Id;
        public string PrefabPath;
        public EnemyAnimArchetype Archetype;
        public float ColliderHeight;
        public float ColliderRadius;
        public float VisualScale = 1f;
        public List<EnemyPartDef> Parts = new List<EnemyPartDef>();
    }

    /// <summary>
    /// High-Detail Toon Mid-Poly character sculptor for all 15 Shadow Realms enemies (Zones 1-3).
    /// Targets ~4,500-11,000 smooth triangles per enemy with sculpted faces (brow ridges, cheekbones,
    /// 3-layer cartoon eyes w/ catchlights, jaws & teeth), layered armor, rivets, cuffs, sculpted hands,
    /// cuffed boots, layered feathered/ribbed wings, ornate weapons, crowns, top hat & cane.
    /// </summary>
    public static class ToonMidPolyEnemyBuilder
    {
        private static EnemyPartDef MakePart(EnemyModelSpec spec, string name, Vector3 localPos)
        {
            var p = new EnemyPartDef { PartName = name, LocalPos = localPos };
            spec.Parts.Add(p);
            return p;
        }

        private static void AddSculptedEars(MidPolyObjBuilder b, string skinMat, string innerMat, float y, float spread, float length, float tiltDeg)
        {
            for (int side = -1; side <= 1; side += 2)
            {
                Quaternion rot = Quaternion.Euler(-12f, 0f, -side * tiltDeg);
                Vector3 pos = new Vector3(side * spread, y, -0.02f);
                b.AddCrystal(skinMat, pos, length * 0.24f, length, 8, false, rot);
                b.AddCrystal(innerMat, pos + new Vector3(side * 0.02f, -0.005f, 0.028f), length * 0.13f, length * 0.68f, 6, false, rot);
            }
        }

        private static void AddRivetedPauldron(MidPolyObjBuilder b, string mainMat, string trimMat, string spikeMat, Vector3 pos, int side, float radius, int spikes = 2)
        {
            // Smooth domed upper armor shell
            b.AddIcosphere(mainMat, pos, new Vector3(radius * 1.15f, radius * 0.92f, radius * 1.12f), 3);
            // Layered lower rim plate + beveled torus trim
            b.AddTorus(trimMat, pos + Vector3.down * (radius * 0.34f), radius * 0.96f, radius * 0.16f, 20, 10, Quaternion.Euler(0f, 0f, -side * 16f));
            // Stud rivets along rim
            for (int r = 0; r < 5; r++)
            {
                float ang = Mathf.Lerp(-65f, 65f, r / 4f) * Mathf.Deg2Rad;
                Vector3 rp = pos + new Vector3(side * radius * 0.92f * Mathf.Cos(ang), -radius * 0.20f, radius * 0.92f * Mathf.Sin(ang));
                b.AddIcosphere(trimMat, rp, Vector3.one * (radius * 0.13f), 1);
            }
            // Armor spikes
            for (int k = 0; k < spikes; k++)
            {
                float t = spikes == 1 ? 0f : (k / (float)(spikes - 1) * 2f - 1f);
                Vector3 sp = pos + new Vector3(side * radius * (0.42f + k * 0.22f), radius * (0.72f - k * 0.18f), t * radius * 0.24f);
                b.AddCrystal(spikeMat, sp, radius * 0.22f, radius * 0.72f, 6, false, Quaternion.Euler(t * 14f, 0f, -side * (22f + k * 20f)));
            }
        }

        private static void AddDetailedBatWing(MidPolyObjBuilder b, string memMat, string ribMat, int side, float span, float height)
        {
            // Curved muscular leading wing bone with wrist claw
            Vector3 p0 = Vector3.zero;
            Vector3 p1 = new Vector3(side * span * 0.36f, height * 0.48f, -0.03f);
            Vector3 p2 = new Vector3(side * span * 0.74f, height * 0.44f, -0.07f);
            Vector3 p3 = new Vector3(side * span * 1.02f, height * 0.18f, -0.12f);
            b.AddSweepTube(ribMat, new[] { p0, p1, p2, p3 }, new[] { 0.048f, 0.042f, 0.032f, 0.015f }, 10);
            b.AddCrystal(ribMat, p1 + Vector3.up * 0.03f, 0.026f, 0.10f, 5, false, Quaternion.Euler(10f, 0f, -side * 18f)); // Wing thumb claw

            // 4 articulated wing finger ribs fanning outward
            Vector3[] tips =
            {
                new Vector3(side * span * 0.94f, -height * 0.14f, -0.10f),
                new Vector3(side * span * 0.68f, -height * 0.28f, -0.08f),
                new Vector3(side * span * 0.42f, -height * 0.34f, -0.05f),
                new Vector3(side * span * 0.18f, -height * 0.28f, -0.03f)
            };
            for (int i = 0; i < tips.Length; i++)
            {
                Vector3 origin = i == 0 ? p2 : p1;
                Vector3 mid = Vector3.Lerp(origin, tips[i], 0.5f) + Vector3.back * 0.02f;
                b.AddSweepTube(ribMat, new[] { origin, mid, tips[i] }, new[] { 0.028f, 0.021f, 0.011f }, 8);
            }

            // Scalloped curved bat-wing membrane panels fitted cleanly between exact rib joints!
            Vector3 m01 = Vector3.Lerp(tips[0], tips[1], 0.5f) + new Vector3(0f, height * 0.09f, 0f);
            Vector3 m12 = Vector3.Lerp(tips[1], tips[2], 0.5f) + new Vector3(0f, height * 0.09f, 0f);
            Vector3 m23 = Vector3.Lerp(tips[2], tips[3], 0.5f) + new Vector3(0f, height * 0.08f, 0f);
            Vector3 bodyAnchor = new Vector3(side * span * 0.03f, -height * 0.20f, -0.02f);

            b.AddThickTri(memMat, p2, p3, tips[0], 0.010f);
            b.AddThickTri(memMat, p2, tips[0], m01, 0.010f);
            b.AddThickTri(memMat, p2, m01, tips[1], 0.010f);
            b.AddThickTri(memMat, p1, p2, tips[1], 0.010f);
            b.AddThickTri(memMat, p1, tips[1], m12, 0.010f);
            b.AddThickTri(memMat, p1, m12, tips[2], 0.010f);
            b.AddThickTri(memMat, p1, tips[2], m23, 0.010f);
            b.AddThickTri(memMat, p1, m23, tips[3], 0.010f);
            b.AddThickTri(memMat, p0, p1, tips[3], 0.010f);
            b.AddThickTri(memMat, p0, tips[3], bodyAnchor, 0.010f);
        }

        private static void AddDetailedAngelicWing(MidPolyObjBuilder b, string featherMat, string goldMat, int side, float span, float height, bool upper)
        {
            float yDir = upper ? 1f : -0.82f;
            Vector3[] spine =
            {
                Vector3.zero,
                new Vector3(side * span * 0.32f, yDir * height * 0.42f, -0.04f),
                new Vector3(side * span * 0.68f, yDir * height * 0.78f, -0.09f),
                new Vector3(side * span * 1.04f, yDir * height * 1.02f, -0.15f)
            };
            // Gilded curved leading wing crest
            b.AddSweepTube(goldMat, spine, new[] { 0.082f, 0.072f, 0.056f, 0.022f }, 12);

            // 8 broad overlapping primary feathers with gilded quills & golden spear tips
            int primaries = 8;
            for (int f = 0; f < primaries; f++)
            {
                float t = 0.14f + (f / (float)(primaries - 1)) * 0.84f;
                Vector3 anchor = Vector3.Lerp(spine[0], spine[3], t);
                float fLen = Mathf.Lerp(height * 0.46f, height * 0.88f, Mathf.Sin(t * Mathf.PI * 0.76f));
                float tilt = upper ? (30f - f * 7.2f) : (-26f + f * 5.8f);
                Quaternion rot = Quaternion.Euler(4f, side * -6f, side * tilt);
                Vector3 center = anchor + rot * new Vector3(0f, -fLen * 0.46f, -0.022f);

                b.AddBeveledBox(featherMat, center, new Vector3(0.205f, fLen, 0.052f), 0.020f, 3, rot);
                b.AddBeveledBox(goldMat, anchor + rot * new Vector3(0f, -fLen * 0.42f, 0.020f),
                    new Vector3(0.036f, fLen * 0.84f, 0.024f), 0.008f, 2, rot);
                b.AddCrystal(goldMat, anchor + rot * new Vector3(0f, -fLen * 0.88f, -0.018f),
                    0.078f, 0.15f, 4, false, rot * Quaternion.Euler(180f, 45f, 0f));
            }

            // Upper covert feather fan
            for (int c = 0; c < 5; c++)
            {
                float t = 0.18f + c * 0.17f;
                Vector3 anchor = Vector3.Lerp(spine[0], spine[2], t);
                Quaternion rot = Quaternion.Euler(6f, 0f, side * (upper ? 24f - c * 5f : -18f + c * 4.5f));
                b.AddBeveledBox(featherMat, anchor + rot * new Vector3(0f, -0.17f, 0.026f),
                    new Vector3(0.20f, 0.34f, 0.048f), 0.020f, 2, rot);
            }
        }

        public static List<EnemyModelSpec> BuildAll15Enemies()
        {
            return new List<EnemyModelSpec>
            {
                // ZONE 1 — GOBLIN & ORC HORDE
                BuildGoblin(),
                BuildGoblinSprint(),
                BuildOgre(),
                BuildMiniBossOgre(),
                BuildReyOrco(),
                // ZONE 2 — UNDEAD & NECROMANCER LEGION
                BuildEsqueleto(),
                BuildCalavera(),
                BuildMagoEsqueleto(),
                BuildCaballeroNegro(),
                BuildNigromante(),
                // ZONE 3 — VAMPIRE & ABYSSAL COURT
                BuildVampiro(),
                BuildPesadilla(),
                BuildOjoMaligno(),
                BuildProgenitor(),
                BuildAngelCaido()
            };
        }

        // =====================================================================
        // ZONE 1: 1. GOBLIN (Minion — Expressive Cheeky Goblin w/ Notched Dagger)
        // =====================================================================
        private static EnemyModelSpec BuildGoblin()
        {
            var s = new EnemyModelSpec
            {
                Id = "Z1_Goblin",
                PrefabPath = "Assets/Prefabs/Enemies/DirectEnemy.prefab",
                Archetype = EnemyAnimArchetype.BipedLight,
                ColliderHeight = 0.98f,
                ColliderRadius = 0.38f
            };

            // TORSO: muscular hunched goblin torso + stitched belt + brass buckle + layered loincloth
            var torso = MakePart(s, "Torso", new Vector3(0f, 0.32f, 0f));
            torso.Builder.AddIcosphere("GoblinSkin", new Vector3(0f, 0.16f, 0f), new Vector3(0.16f, 0.17f, 0.14f), 3);
            torso.Builder.AddIcosphere("GoblinSkin", new Vector3(-0.07f, 0.22f, 0.07f), new Vector3(0.08f, 0.07f, 0.07f), 2); // Pecs
            torso.Builder.AddIcosphere("GoblinSkin", new Vector3( 0.07f, 0.22f, 0.07f), new Vector3(0.08f, 0.07f, 0.07f), 2);
            torso.Builder.AddTorus("Leather", new Vector3(0f, 0.06f, 0f), 0.155f, 0.032f, 20, 10);
            torso.Builder.AddBeveledBox("GoldBelt", new Vector3(0f, 0.06f, 0.17f), new Vector3(0.085f, 0.075f, 0.04f), 0.015f, 2);
            // Layered ragged loincloth flaps
            torso.Builder.AddBeveledBox("Leather", new Vector3(0f, -0.05f, 0.12f), new Vector3(0.16f, 0.19f, 0.05f), 0.018f, 3, Quaternion.Euler(-8f, 0f, 0f));
            torso.Builder.AddBeveledBox("Leather", new Vector3(0f, -0.05f, -0.12f), new Vector3(0.17f, 0.19f, 0.05f), 0.018f, 3, Quaternion.Euler(8f, 0f, 0f));
            torso.Builder.AddBeveledBox("ScarfBrown", new Vector3(-0.13f, -0.03f, 0f), new Vector3(0.05f, 0.15f, 0.14f), 0.015f, 2);
            torso.Builder.AddBeveledBox("ScarfBrown", new Vector3( 0.13f, -0.03f, 0f), new Vector3(0.05f, 0.15f, 0.14f), 0.015f, 2);

            // HEAD: sculpted goblin cranium, brow ridge, cheeks, hooked nose, big ears, 3-layer eyes, grin w/ 4 teeth
            var head = MakePart(s, "Head", new Vector3(0f, 0.61f, 0.03f));
            head.Builder.AddIcosphere("GoblinSkin", new Vector3(0f, 0.14f, 0f), new Vector3(0.20f, 0.175f, 0.185f), 3);
            head.Builder.AddIcosphere("GoblinSkin", new Vector3(0f, 0.04f, 0.08f), new Vector3(0.14f, 0.085f, 0.12f), 2); // Chin/jaw
            // Furrowed brow ridges & cheeky cheekbones
            head.Builder.AddBeveledBox("GoblinSkin", new Vector3(-0.07f, 0.21f, 0.145f), new Vector3(0.11f, 0.042f, 0.07f), 0.015f, 2, Quaternion.Euler(0f, 0f, -14f));
            head.Builder.AddBeveledBox("GoblinSkin", new Vector3( 0.07f, 0.21f, 0.145f), new Vector3(0.11f, 0.042f, 0.07f), 0.015f, 2, Quaternion.Euler(0f, 0f,  14f));
            head.Builder.AddIcosphere("GoblinSkin", new Vector3(-0.12f, 0.11f, 0.11f), new Vector3(0.07f, 0.055f, 0.06f), 2);
            head.Builder.AddIcosphere("GoblinSkin", new Vector3( 0.12f, 0.11f, 0.11f), new Vector3(0.07f, 0.055f, 0.06f), 2);
            // Hooked bulbous nose
            head.Builder.AddSweepTube("GoblinSkin", new[] { new Vector3(0f, 0.15f, 0.16f), new Vector3(0f, 0.12f, 0.25f), new Vector3(0f, 0.08f, 0.23f) }, new[] { 0.045f, 0.038f, 0.022f }, 10);
            AddSculptedEars(head.Builder, "GoblinSkin", "OgreSkin", 0.15f, 0.17f, 0.28f, 72f);
            // Expressive 3-layer cartoon yellow eyes
            head.Builder.AddCartoonEye(new Vector3(-0.075f, 0.16f, 0.165f), 0.048f, "DarkSocket", "EyeYellow", "DarkSocket", "IvoryTooth");
            head.Builder.AddCartoonEye(new Vector3( 0.075f, 0.16f, 0.165f), 0.048f, "DarkSocket", "EyeYellow", "DarkSocket", "IvoryTooth");
            // Open mischievous grin with 4 individual teeth
            head.Builder.AddBeveledBox("DarkSocket", new Vector3(0f, 0.045f, 0.165f), new Vector3(0.15f, 0.052f, 0.05f), 0.015f, 2);
            for (int t = 0; t < 4; t++)
            {
                float tx = Mathf.Lerp(-0.052f, 0.052f, t / 3f);
                head.Builder.AddCrystal("IvoryTooth", new Vector3(tx, 0.022f, 0.185f), 0.015f, 0.036f, 4);
            }

            // ARMS + SCULPTED HANDS + DETAILED NOTCHED DAGGER
            var armL = MakePart(s, "ArmL", new Vector3(-0.18f, 0.54f, 0f));
            armL.Builder.AddIcosphere("GoblinSkin", Vector3.zero, Vector3.one * 0.062f, 2);
            armL.Builder.AddSweepTube("GoblinSkin", new[] { Vector3.zero, new Vector3(-0.06f, -0.12f, 0.05f), new Vector3(-0.04f, -0.22f, 0.12f) }, new[] { 0.052f, 0.044f, 0.040f }, 10);
            armL.Builder.AddTorus("Leather", new Vector3(-0.045f, -0.19f, 0.10f), 0.044f, 0.014f, 14, 7, Quaternion.Euler(35f, 0f, 0f));
            armL.Builder.AddSculptedHand("GoblinSkin", new Vector3(-0.04f, -0.23f, 0.12f), 0.78f, -1);

            var armR = MakePart(s, "ArmR", new Vector3(0.18f, 0.54f, 0f));
            armR.Builder.AddIcosphere("GoblinSkin", Vector3.zero, Vector3.one * 0.062f, 2);
            armR.Builder.AddSweepTube("GoblinSkin", new[] { Vector3.zero, new Vector3(0.06f, -0.12f, 0.06f), new Vector3(0.05f, -0.20f, 0.15f) }, new[] { 0.052f, 0.044f, 0.040f }, 10);
            armR.Builder.AddTorus("Leather", new Vector3(0.05f, -0.17f, 0.12f), 0.044f, 0.014f, 14, 7, Quaternion.Euler(35f, 0f, 0f));
            armR.Builder.AddSculptedHand("GoblinSkin", new Vector3(0.05f, -0.20f, 0.15f), 0.78f, 1);
            armR.Builder.AddDetailedSword("RustBlade", "DarkIron", "Leather", new Vector3(0.06f, -0.21f, 0.19f), 0.36f, 0.088f, Quaternion.Euler(-42f, 22f, -12f));

            // LEGS w/ sculpted calves & wrapped feet
            var legL = MakePart(s, "LegL", new Vector3(-0.09f, 0.30f, 0f));
            legL.Builder.AddSculptedLeg("GoblinSkin", "GoblinSkin", "Leather", 0.29f, 0.052f, false);

            var legR = MakePart(s, "LegR", new Vector3(0.09f, 0.30f, 0f));
            legR.Builder.AddSculptedLeg("GoblinSkin", "GoblinSkin", "Leather", 0.29f, 0.052f, false);

            return s;
        }

        // =====================================================================
        // ZONE 1: 2. GOBLIN SPRINT (Fast — Hyperactive Bandaged Runner w/ Scarf)
        // =====================================================================
        private static EnemyModelSpec BuildGoblinSprint()
        {
            var s = new EnemyModelSpec
            {
                Id = "Z1_GoblinSprint",
                PrefabPath = "Assets/Prefabs/Enemies/EnemyFastPrefab.prefab",
                Archetype = EnemyAnimArchetype.BipedSprint,
                ColliderHeight = 0.96f,
                ColliderRadius = 0.38f
            };

            var torso = MakePart(s, "Torso", new Vector3(0f, 0.35f, 0f));
            torso.Builder.AddIcosphere("GoblinLime", new Vector3(0f, 0.16f, 0f), new Vector3(0.145f, 0.17f, 0.13f), 3);
            torso.Builder.AddTorus("Leather", new Vector3(0f, 0.05f, 0f), 0.14f, 0.030f, 20, 10);
            torso.Builder.AddBeveledBox("Leather", new Vector3(0f, -0.05f, 0.10f), new Vector3(0.15f, 0.17f, 0.05f), 0.015f, 2);
            torso.Builder.AddBeveledBox("Leather", new Vector3(0.15f, 0.04f, -0.02f), new Vector3(0.07f, 0.10f, 0.09f), 0.02f, 2); // Hip pouch
            // Multi-fold wind-swept runner scarf!
            torso.Builder.AddTorus("ScarfBrown", new Vector3(0f, 0.29f, 0.01f), 0.13f, 0.045f, 20, 10);
            torso.Builder.AddSweepTube("ScarfBrown", new[]
            {
                new Vector3(0f, 0.29f, -0.10f),
                new Vector3(-0.04f, 0.33f, -0.26f),
                new Vector3( 0.03f, 0.28f, -0.44f),
                new Vector3(-0.02f, 0.34f, -0.58f)
            }, new[] { 0.055f, 0.050f, 0.042f, 0.020f }, 8);

            var head = MakePart(s, "Head", new Vector3(0f, 0.65f, 0.06f));
            head.Builder.AddIcosphere("GoblinLime", new Vector3(0f, 0.13f, 0f), new Vector3(0.19f, 0.165f, 0.185f), 3);
            head.Builder.AddBeveledBox("GoblinLime", new Vector3(-0.07f, 0.20f, 0.14f), new Vector3(0.11f, 0.038f, 0.065f), 0.014f, 2, Quaternion.Euler(0f, 0f, -18f));
            head.Builder.AddBeveledBox("GoblinLime", new Vector3( 0.07f, 0.20f, 0.14f), new Vector3(0.11f, 0.038f, 0.065f), 0.014f, 2, Quaternion.Euler(0f, 0f,  18f));
            head.Builder.AddSweepTube("GoblinLime", new[] { new Vector3(0f, 0.13f, 0.15f), new Vector3(0f, 0.11f, 0.25f) }, new[] { 0.042f, 0.024f }, 10);
            AddSculptedEars(head.Builder, "GoblinLime", "GoblinSkin", 0.15f, 0.16f, 0.30f, 64f);
            head.Builder.AddCartoonEye(new Vector3(-0.072f, 0.15f, 0.165f), 0.048f, "DarkSocket", "EyeYellow", "DarkSocket", "IvoryTooth");
            head.Builder.AddCartoonEye(new Vector3( 0.072f, 0.15f, 0.165f), 0.048f, "DarkSocket", "EyeYellow", "DarkSocket", "IvoryTooth");
            head.Builder.AddBeveledBox("DarkSocket", new Vector3(0f, 0.04f, 0.16f), new Vector3(0.17f, 0.055f, 0.05f), 0.015f, 2);
            for (int t = 0; t < 5; t++)
                head.Builder.AddCrystal("IvoryTooth", new Vector3(Mathf.Lerp(-0.065f, 0.065f, t / 4f), 0.018f, 0.18f), 0.014f, 0.038f, 4);

            // Bandaged arms & hands
            var armL = MakePart(s, "ArmL", new Vector3(-0.16f, 0.56f, 0.02f));
            armL.Builder.AddSweepTube("GoblinLime", new[] { Vector3.zero, new Vector3(-0.05f, -0.11f, 0.06f), new Vector3(-0.03f, -0.16f, 0.17f) }, new[] { 0.048f, 0.042f, 0.038f }, 10);
            for (int w = 0; w < 3; w++)
                armL.Builder.AddTorus("Bandage", new Vector3(-0.04f, -0.12f - w * 0.016f, 0.09f + w * 0.024f), 0.044f, 0.012f, 14, 7, Quaternion.Euler(58f, 0f, 0f));
            armL.Builder.AddSculptedHand("GoblinLime", new Vector3(-0.03f, -0.16f, 0.18f), 0.75f, -1);

            var armR = MakePart(s, "ArmR", new Vector3(0.16f, 0.56f, 0.02f));
            armR.Builder.AddSweepTube("GoblinLime", new[] { Vector3.zero, new Vector3(0.05f, -0.11f, 0.06f), new Vector3(0.03f, -0.16f, 0.17f) }, new[] { 0.048f, 0.042f, 0.038f }, 10);
            for (int w = 0; w < 3; w++)
                armR.Builder.AddTorus("Bandage", new Vector3(0.04f, -0.12f - w * 0.016f, 0.09f + w * 0.024f), 0.044f, 0.012f, 14, 7, Quaternion.Euler(58f, 0f, 0f));
            armR.Builder.AddSculptedHand("GoblinLime", new Vector3(0.03f, -0.16f, 0.18f), 0.75f, 1);

            var legL = MakePart(s, "LegL", new Vector3(-0.09f, 0.33f, 0f));
            legL.Builder.AddSculptedLeg("GoblinLime", "Bandage", "Leather", 0.32f, 0.050f, false);

            var legR = MakePart(s, "LegR", new Vector3(0.09f, 0.33f, 0f));
            legR.Builder.AddSculptedLeg("GoblinLime", "Bandage", "Leather", 0.32f, 0.050f, false);

            return s;
        }

        // =====================================================================
        // ZONE 1: 3. OGRE (Big — Sculpted Hulking Brute w/ Iron-Banded Club)
        // =====================================================================
        private static EnemyModelSpec BuildOgre()
        {
            var s = new EnemyModelSpec
            {
                Id = "Z1_Ogre",
                PrefabPath = "Assets/Prefabs/Enemies/EnemyHeavyPrefab.prefab",
                Archetype = EnemyAnimArchetype.BipedHeavy,
                ColliderHeight = 1.50f,
                ColliderRadius = 0.56f
            };

            // TORSO: sculpted pecs, traps, big belly, stitched shorts & knotted rope belt
            var torso = MakePart(s, "Torso", new Vector3(0f, 0.44f, 0f));
            torso.Builder.AddIcosphere("OgreSkin", new Vector3(0f, 0.34f, 0f), new Vector3(0.42f, 0.38f, 0.34f), 3);
            torso.Builder.AddIcosphere("OgreSkin", new Vector3(-0.18f, 0.48f, 0.16f), new Vector3(0.20f, 0.16f, 0.15f), 2); // Pecs
            torso.Builder.AddIcosphere("OgreSkin", new Vector3( 0.18f, 0.48f, 0.16f), new Vector3(0.20f, 0.16f, 0.15f), 2);
            torso.Builder.AddIcosphere("OgreSkin", new Vector3(0f, 0.24f, 0.18f), new Vector3(0.28f, 0.20f, 0.18f), 2); // Belly
            torso.Builder.AddIcosphere("OgreSkin", new Vector3(0f, 0.62f, -0.06f), new Vector3(0.32f, 0.18f, 0.24f), 2); // Traps hump
            torso.Builder.AddLathe("Leather", new Vector3(0f, -0.04f, 0f), new[] { (0.39f, 0f), (0.43f, 0.26f), (0.39f, 0.29f) }, 18);
            torso.Builder.AddTorus("GoldBelt", new Vector3(0f, 0.24f, 0f), 0.415f, 0.045f, 24, 10); // Rope belt
            torso.Builder.AddIcosphere("GoldBelt", new Vector3(0f, 0.23f, 0.43f), new Vector3(0.08f, 0.07f, 0.06f), 2); // Knot

            // HEAD: thick heavy brow, square underbite jaw, clearly visible fierce eyes & lower-corner tusks
            var head = MakePart(s, "Head", new Vector3(0f, 1.07f, 0.10f));
            head.Builder.AddIcosphere("OgreSkin", new Vector3(0f, 0.17f, 0f), new Vector3(0.25f, 0.23f, 0.23f), 3);
            head.Builder.AddBeveledBox("OgreSkin", new Vector3(0f, 0.04f, 0.08f), new Vector3(0.35f, 0.14f, 0.22f), 0.05f, 3); // Square jaw
            head.Builder.AddBeveledBox("OgreSkin", new Vector3(-0.085f, 0.265f, 0.185f), new Vector3(0.14f, 0.055f, 0.09f), 0.02f, 2, Quaternion.Euler(0f, 0f, -12f));
            head.Builder.AddBeveledBox("OgreSkin", new Vector3( 0.085f, 0.265f, 0.185f), new Vector3(0.14f, 0.055f, 0.09f), 0.02f, 2, Quaternion.Euler(0f, 0f,  12f));
            head.Builder.AddIcosphere("OgreSkin", new Vector3(0f, 0.145f, 0.225f), new Vector3(0.068f, 0.052f, 0.058f), 2); // Broad pug nose
            AddSculptedEars(head.Builder, "OgreSkin", "OrcKingSkin", 0.18f, 0.23f, 0.19f, 80f);
            head.Builder.AddCartoonEye(new Vector3(-0.090f, 0.205f, 0.215f), 0.048f, "DarkSocket", "EyeYellow", "DarkSocket", "IvoryTooth");
            head.Builder.AddCartoonEye(new Vector3( 0.090f, 0.205f, 0.215f), 0.048f, "DarkSocket", "EyeYellow", "DarkSocket", "IvoryTooth");
            head.Builder.AddBeveledBox("DarkSocket", new Vector3(0f, 0.058f, 0.195f), new Vector3(0.22f, 0.052f, 0.045f), 0.015f, 2);
            // Lower corner tusks curving cleanly outward below the mouth
            head.Builder.AddCrystal("IvoryTooth", new Vector3(-0.115f, 0.032f, 0.215f), 0.028f, 0.085f, 6, false, Quaternion.Euler(22f, 0f, 20f));
            head.Builder.AddCrystal("IvoryTooth", new Vector3( 0.115f, 0.032f, 0.215f), 0.028f, 0.085f, 6, false, Quaternion.Euler(22f, 0f, -20f));

            // ARMS + HUGE CLUB WITH IRON BANDS & STUDS (angled heroically up & out!)
            var armL = MakePart(s, "ArmL", new Vector3(-0.46f, 0.92f, 0f));
            armL.Builder.AddIcosphere("OgreSkin", Vector3.zero, new Vector3(0.18f, 0.17f, 0.17f), 3);
            armL.Builder.AddSweepTube("OgreSkin", new[] { Vector3.zero, new Vector3(-0.09f, -0.24f, 0.04f), new Vector3(-0.07f, -0.48f, 0.11f) }, new[] { 0.145f, 0.130f, 0.138f }, 14);
            armL.Builder.AddSculptedHand("OgreSkin", new Vector3(-0.07f, -0.49f, 0.11f), 1.75f, -1);

            var armR = MakePart(s, "ArmR", new Vector3(0.46f, 0.92f, 0f));
            armR.Builder.AddIcosphere("OgreSkin", Vector3.zero, new Vector3(0.18f, 0.17f, 0.17f), 3);
            armR.Builder.AddSweepTube("OgreSkin", new[] { Vector3.zero, new Vector3(0.09f, -0.24f, 0.06f), new Vector3(0.08f, -0.44f, 0.14f) }, new[] { 0.145f, 0.130f, 0.138f }, 14);
            armR.Builder.AddSculptedHand("OgreSkin", new Vector3(0.08f, -0.45f, 0.14f), 1.75f, 1);
            // Iron-banded spiked wooden club angled heroically diagonally up-and-out
            Quaternion clubRot = Quaternion.Euler(18f, 0f, -38f);
            Vector3 clubBase = new Vector3(0.10f, -0.44f, 0.18f);
            armR.Builder.AddLathe("ClubWood", clubBase, new[]
            {
                (0.050f, -0.16f), (0.056f, 0.12f), (0.118f, 0.46f), (0.142f, 0.64f), (0.105f, 0.72f)
            }, 14, true, true, clubRot);
            armR.Builder.AddTorus("DarkIron", clubBase + clubRot * new Vector3(0f, 0.38f, 0f), 0.114f, 0.024f, 16, 8, clubRot);
            armR.Builder.AddTorus("DarkIron", clubBase + clubRot * new Vector3(0f, 0.58f, 0f), 0.138f, 0.026f, 16, 8, clubRot);
            for (int st = 0; st < 6; st++)
            {
                float a = st * 60f * Mathf.Deg2Rad;
                Vector3 spLocal = new Vector3(Mathf.Cos(a) * 0.135f, 0.58f, Mathf.Sin(a) * 0.135f);
                armR.Builder.AddCrystal("SilverSteel", clubBase + clubRot * spLocal, 0.026f, 0.075f, 4, false, clubRot * Quaternion.Euler(0f, -st * 60f, -90f));
            }

            var legL = MakePart(s, "LegL", new Vector3(-0.20f, 0.44f, 0f));
            legL.Builder.AddSculptedLeg("Leather", "OgreSkin", "Leather", 0.42f, 0.125f, false);

            var legR = MakePart(s, "LegR", new Vector3(0.20f, 0.44f, 0f));
            legR.Builder.AddSculptedLeg("Leather", "OgreSkin", "Leather", 0.42f, 0.125f, false);

            return s;
        }

        // =====================================================================
        // ZONE 1: 4. MINI-BOSS OGRE (Armored Warlord w/ Spiked Pauldrons & Flanged Mace)
        // =====================================================================
        private static EnemyModelSpec BuildMiniBossOgre()
        {
            var s = new EnemyModelSpec
            {
                Id = "Z1_MiniBossOgre",
                PrefabPath = "Assets/Prefabs/Enemies/EnemyMiniBossPrefab.prefab",
                Archetype = EnemyAnimArchetype.BipedHeavy,
                ColliderHeight = 1.78f,
                ColliderRadius = 0.64f
            };

            var torso = MakePart(s, "Torso", new Vector3(0f, 0.52f, 0f));
            torso.Builder.AddIcosphere("OgreSkin", new Vector3(0f, 0.40f, 0f), new Vector3(0.47f, 0.44f, 0.37f), 3);
            torso.Builder.AddIcosphere("OgreSkin", new Vector3(-0.20f, 0.56f, 0.18f), new Vector3(0.22f, 0.18f, 0.16f), 2);
            torso.Builder.AddIcosphere("OgreSkin", new Vector3( 0.20f, 0.56f, 0.18f), new Vector3(0.22f, 0.18f, 0.16f), 2);
            // Crossed studded leather chest harness
            torso.Builder.AddTorus("Leather", new Vector3(0f, 0.44f, 0f), 0.44f, 0.055f, 22, 10, Quaternion.Euler(14f, 0f, 34f));
            torso.Builder.AddTorus("Leather", new Vector3(0f, 0.44f, 0f), 0.44f, 0.055f, 22, 10, Quaternion.Euler(14f, 0f, -34f));
            // Heavy armored war-belt + sculpted diamond iron buckle + leather tassets
            torso.Builder.AddLathe("Leather", new Vector3(0f, -0.04f, 0f), new[] { (0.42f, 0f), (0.45f, 0.30f) }, 18);
            torso.Builder.AddTorus("DarkIron", new Vector3(0f, 0.26f, 0f), 0.45f, 0.052f, 24, 10);
            torso.Builder.AddBeveledBox("DarkIron", new Vector3(0f, 0.26f, 0.45f), new Vector3(0.26f, 0.24f, 0.11f), 0.035f, 3);
            torso.Builder.AddBeveledBox("SilverSteel", new Vector3(0f, 0.26f, 0.50f), new Vector3(0.13f, 0.13f, 0.05f), 0.018f, 2, Quaternion.Euler(0f, 0f, 45f));

            var head = MakePart(s, "Head", new Vector3(0f, 1.25f, 0.09f));
            head.Builder.AddIcosphere("OgreSkin", new Vector3(0f, 0.17f, 0f), new Vector3(0.27f, 0.25f, 0.25f), 3);
            head.Builder.AddBeveledBox("OgreSkin", new Vector3(0f, 0.03f, 0.09f), new Vector3(0.38f, 0.15f, 0.24f), 0.055f, 3);
            head.Builder.AddBeveledBox("OgreSkin", new Vector3(-0.095f, 0.28f, 0.195f), new Vector3(0.15f, 0.06f, 0.10f), 0.02f, 2, Quaternion.Euler(0f, 0f, -13f));
            head.Builder.AddBeveledBox("OgreSkin", new Vector3( 0.095f, 0.28f, 0.195f), new Vector3(0.15f, 0.06f, 0.10f), 0.02f, 2, Quaternion.Euler(0f, 0f,  13f));
            head.Builder.AddIcosphere("OgreSkin", new Vector3(0f, 0.15f, 0.24f), new Vector3(0.072f, 0.055f, 0.062f), 2);
            AddSculptedEars(head.Builder, "OgreSkin", "OrcKingSkin", 0.19f, 0.25f, 0.21f, 76f);
            head.Builder.AddCartoonEye(new Vector3(-0.095f, 0.215f, 0.23f), 0.050f, "DarkSocket", "EyeYellow", "DarkSocket", "IvoryTooth");
            head.Builder.AddCartoonEye(new Vector3( 0.095f, 0.215f, 0.23f), 0.050f, "DarkSocket", "EyeYellow", "DarkSocket", "IvoryTooth");
            head.Builder.AddBeveledBox("DarkSocket", new Vector3(0f, 0.055f, 0.21f), new Vector3(0.24f, 0.058f, 0.045f), 0.015f, 2);
            head.Builder.AddCrystal("IvoryTooth", new Vector3(-0.125f, 0.03f, 0.225f), 0.032f, 0.095f, 6, false, Quaternion.Euler(22f, 0f, 22f));
            head.Builder.AddCrystal("IvoryTooth", new Vector3( 0.125f, 0.03f, 0.225f), 0.032f, 0.095f, 6, false, Quaternion.Euler(22f, 0f, -22f));

            var armL = MakePart(s, "ArmL", new Vector3(-0.54f, 1.08f, 0f));
            AddRivetedPauldron(armL.Builder, "DarkIron", "SilverSteel", "SilverSteel", new Vector3(-0.04f, 0.06f, 0f), -1, 0.24f, 3);
            armL.Builder.AddSweepTube("OgreSkin", new[] { Vector3.zero, new Vector3(-0.09f, -0.30f, 0.05f), new Vector3(-0.07f, -0.56f, 0.12f) }, new[] { 0.155f, 0.145f, 0.145f }, 14);
            armL.Builder.AddLathe("DarkIron", new Vector3(-0.08f, -0.50f, 0.10f), new[] { (0.165f, 0f), (0.175f, 0.22f) }, 16);
            armL.Builder.AddTorus("SilverSteel", new Vector3(-0.08f, -0.30f, 0.09f), 0.175f, 0.025f, 18, 8);
            armL.Builder.AddSculptedHand("OgreSkin", new Vector3(-0.07f, -0.57f, 0.12f), 1.90f, -1);

            var armR = MakePart(s, "ArmR", new Vector3(0.54f, 1.08f, 0f));
            AddRivetedPauldron(armR.Builder, "DarkIron", "SilverSteel", "SilverSteel", new Vector3(0.04f, 0.06f, 0f), 1, 0.24f, 3);
            armR.Builder.AddSweepTube("OgreSkin", new[] { Vector3.zero, new Vector3(0.09f, -0.30f, 0.06f), new Vector3(0.08f, -0.52f, 0.16f) }, new[] { 0.155f, 0.145f, 0.145f }, 14);
            armR.Builder.AddLathe("DarkIron", new Vector3(0.08f, -0.46f, 0.13f), new[] { (0.165f, 0f), (0.175f, 0.22f) }, 16);
            armR.Builder.AddSculptedHand("OgreSkin", new Vector3(0.08f, -0.53f, 0.16f), 1.90f, 1);
            // Massive flanged & spiked iron war mace angled heroically diagonally up-out!
            Quaternion maceRot = Quaternion.Euler(16f, 0f, -42f);
            Vector3 maceBase = new Vector3(0.11f, -0.52f, 0.20f);
            armR.Builder.AddLathe("ClubWood", maceBase, new[] { (0.052f, -0.20f), (0.056f, 0.74f) }, 12, true, true, maceRot);
            Vector3 maceHead = maceBase + maceRot * new Vector3(0f, 0.76f, 0f);
            armR.Builder.AddIcosphere("DarkIron", maceHead, Vector3.one * 0.22f, 3);
            armR.Builder.AddTorus("SilverSteel", maceHead, 0.225f, 0.032f, 18, 8, maceRot);
            for (int k = 0; k < 8; k++)
            {
                float a = k * 45f * Mathf.Deg2Rad;
                Vector3 localDir = new Vector3(Mathf.Cos(a), 0f, Mathf.Sin(a));
                armR.Builder.AddCrystal("SilverSteel", maceHead + maceRot * (localDir * 0.19f),
                    0.044f, 0.15f, 5, false, maceRot * Quaternion.Euler(0f, -k * 45f, -90f));
            }
            armR.Builder.AddCrystal("SilverSteel", maceHead + maceRot * new Vector3(0f, 0.19f, 0f), 0.048f, 0.16f, 5, false, maceRot);

            var legL = MakePart(s, "LegL", new Vector3(-0.23f, 0.50f, 0f));
            legL.Builder.AddSculptedLeg("Leather", "DarkIron", "Bandage", 0.48f, 0.140f, true);

            var legR = MakePart(s, "LegR", new Vector3(0.23f, 0.50f, 0f));
            legR.Builder.AddSculptedLeg("Leather", "DarkIron", "Bandage", 0.48f, 0.140f, true);

            return s;
        }

        // =====================================================================
        // ZONE 1: 5. REY ORCO (Boss — Jeweled Crown, Braided Beard, Crimson-Gold Armor & Greatsword)
        // =====================================================================
        private static EnemyModelSpec BuildReyOrco()
        {
            var s = new EnemyModelSpec
            {
                Id = "Z1_ReyOrco",
                PrefabPath = "Assets/Prefabs/Enemies/EnemyBossPrefab.prefab",
                Archetype = EnemyAnimArchetype.BipedHeavy,
                ColliderHeight = 2.22f,
                ColliderRadius = 0.72f
            };

            var torso = MakePart(s, "Torso", new Vector3(0f, 0.64f, 0f));
            torso.Builder.AddIcosphere("OrcKingSkin", new Vector3(0f, 0.52f, 0f), new Vector3(0.52f, 0.48f, 0.38f), 3);
            torso.Builder.AddIcosphere("OrcKingSkin", new Vector3(-0.22f, 0.68f, 0.18f), new Vector3(0.24f, 0.18f, 0.16f), 2);
            torso.Builder.AddIcosphere("OrcKingSkin", new Vector3( 0.22f, 0.68f, 0.18f), new Vector3(0.24f, 0.18f, 0.16f), 2);
            // Sculpted crimson-and-gold warlord chest straps & royal medallion!
            torso.Builder.AddTorus("CrimsonArmor", new Vector3(0f, 0.56f, 0.02f), 0.47f, 0.052f, 22, 10, Quaternion.Euler(14f, 0f,  34f));
            torso.Builder.AddTorus("CrimsonArmor", new Vector3(0f, 0.56f, 0.02f), 0.47f, 0.052f, 22, 10, Quaternion.Euler(14f, 0f, -34f));
            torso.Builder.AddIcosphere("GoldArmor", new Vector3(0f, 0.58f, 0.39f), new Vector3(0.13f, 0.13f, 0.08f), 2);
            torso.Builder.AddIcosphere("EyeCrimson", new Vector3(0f, 0.58f, 0.45f), Vector3.one * 0.065f, 2);
            // Ornate gold gorget collar & royal waist armor
            torso.Builder.AddTorus("GoldArmor", new Vector3(0f, 0.88f, 0f), 0.34f, 0.052f, 22, 10);
            torso.Builder.AddLathe("CrimsonArmor", new Vector3(0f, 0.00f, 0f), new[] { (0.46f, 0f), (0.48f, 0.30f) }, 18);
            torso.Builder.AddTorus("GoldArmor", new Vector3(0f, 0.28f, 0f), 0.48f, 0.062f, 24, 10);
            torso.Builder.AddBeveledBox("GoldArmor", new Vector3(0f, 0.28f, 0.48f), new Vector3(0.28f, 0.26f, 0.11f), 0.035f, 3);
            torso.Builder.AddBeveledBox("CrimsonArmor", new Vector3(0f, 0.04f, 0.40f), new Vector3(0.26f, 0.42f, 0.06f), 0.02f, 2); // Royal loin tabard
            // Multi-panel flowing royal crimson cape w/ gold hem
            torso.Builder.AddBeveledBox("CrimsonArmor", new Vector3(0f, 0.24f, -0.38f), new Vector3(0.84f, 1.24f, 0.08f), 0.035f, 3, Quaternion.Euler(11f, 0f, 0f));
            torso.Builder.AddBeveledBox("CrimsonArmor", new Vector3(-0.38f, 0.22f, -0.32f), new Vector3(0.28f, 1.18f, 0.07f), 0.03f, 2, Quaternion.Euler(10f, 18f, 0f));
            torso.Builder.AddBeveledBox("CrimsonArmor", new Vector3( 0.38f, 0.22f, -0.32f), new Vector3(0.28f, 1.18f, 0.07f), 0.03f, 2, Quaternion.Euler(10f, -18f, 0f));

            var head = MakePart(s, "Head", new Vector3(0f, 1.58f, 0.06f));
            head.Builder.AddIcosphere("OrcKingSkin", new Vector3(0f, 0.20f, 0f), new Vector3(0.295f, 0.275f, 0.27f), 3);
            head.Builder.AddBeveledBox("OrcKingSkin", new Vector3(-0.105f, 0.32f, 0.21f), new Vector3(0.16f, 0.062f, 0.10f), 0.02f, 2, Quaternion.Euler(0f, 0f, -14f));
            head.Builder.AddBeveledBox("OrcKingSkin", new Vector3( 0.105f, 0.32f, 0.21f), new Vector3(0.16f, 0.062f, 0.10f), 0.02f, 2, Quaternion.Euler(0f, 0f,  14f));
            head.Builder.AddIcosphere("OrcKingSkin", new Vector3(0f, 0.17f, 0.26f), new Vector3(0.075f, 0.056f, 0.062f), 2);
            AddSculptedEars(head.Builder, "OrcKingSkin", "OgreSkin", 0.22f, 0.27f, 0.24f, 74f);
            // Blazing golden-yellow royal eyes clearly visible above tusks!
            head.Builder.AddCartoonEye(new Vector3(-0.102f, 0.245f, 0.245f), 0.054f, "DarkSocket", "EyeYellow", "DarkSocket", "IvoryTooth");
            head.Builder.AddCartoonEye(new Vector3( 0.102f, 0.245f, 0.245f), 0.054f, "DarkSocket", "EyeYellow", "DarkSocket", "IvoryTooth");
            // Thick flowing black mane & sculpted braided royal beard sitting below mouth
            head.Builder.AddBeveledBox("DarkHair", new Vector3(0f, 0.02f, -0.21f), new Vector3(0.42f, 0.64f, 0.17f), 0.05f, 3, Quaternion.Euler(10f, 0f, 0f));
            head.Builder.AddBeveledBox("DarkSocket", new Vector3(0f, 0.075f, 0.23f), new Vector3(0.24f, 0.055f, 0.05f), 0.015f, 2);
            head.Builder.AddIcosphere("DarkHair", new Vector3(0f, -0.02f, 0.16f), new Vector3(0.23f, 0.14f, 0.15f), 2);
            head.Builder.AddCrystal("DarkHair", new Vector3(0f, 0.00f, 0.20f), 0.14f, 0.34f, 8, false, Quaternion.Euler(172f, 0f, 0f));
            head.Builder.AddTorus("GoldArmor", new Vector3(0f, -0.19f, 0.23f), 0.078f, 0.024f, 14, 7); // Beard gold clasp!
            // Lower corner tusks cleanly positioned at corners of grin
            head.Builder.AddCrystal("IvoryTooth", new Vector3(-0.125f, 0.05f, 0.245f), 0.032f, 0.095f, 6, false, Quaternion.Euler(22f, 0f, 20f));
            head.Builder.AddCrystal("IvoryTooth", new Vector3( 0.125f, 0.05f, 0.245f), 0.032f, 0.095f, 6, false, Quaternion.Euler(22f, 0f, -20f));
            // Ornate jeweled 8-prong golden crown
            head.Builder.AddDetailedCrown("GoldArmor", "CrimsonArmor", new Vector3(0f, 0.43f, 0f), 0.245f, 0.24f, 8);

            var armL = MakePart(s, "ArmL", new Vector3(-0.60f, 1.32f, 0f));
            AddRivetedPauldron(armL.Builder, "CrimsonArmor", "GoldArmor", "GoldArmor", new Vector3(-0.05f, 0.08f, 0f), -1, 0.29f, 3);
            armL.Builder.AddSweepTube("OrcKingSkin", new[] { Vector3.zero, new Vector3(-0.09f, -0.34f, 0.04f), new Vector3(-0.07f, -0.64f, 0.10f) }, new[] { 0.165f, 0.150f, 0.150f }, 14);
            armL.Builder.AddLathe("GoldArmor", new Vector3(-0.075f, -0.58f, 0.09f), new[] { (0.175f, 0f), (0.19f, 0.26f) }, 16);
            armL.Builder.AddTorus("CrimsonArmor", new Vector3(-0.075f, -0.34f, 0.08f), 0.192f, 0.028f, 18, 8);
            armL.Builder.AddSculptedHand("OrcKingSkin", new Vector3(-0.07f, -0.65f, 0.10f), 2.0f, -1);

            var armR = MakePart(s, "ArmR", new Vector3(0.60f, 1.32f, 0f));
            AddRivetedPauldron(armR.Builder, "CrimsonArmor", "GoldArmor", "GoldArmor", new Vector3(0.05f, 0.08f, 0f), 1, 0.29f, 3);
            armR.Builder.AddSweepTube("OrcKingSkin", new[] { Vector3.zero, new Vector3(0.09f, -0.34f, 0.06f), new Vector3(0.07f, -0.64f, 0.16f) }, new[] { 0.165f, 0.150f, 0.150f }, 14);
            armR.Builder.AddLathe("GoldArmor", new Vector3(0.075f, -0.58f, 0.14f), new[] { (0.175f, 0f), (0.19f, 0.26f) }, 16);
            armR.Builder.AddSculptedHand("OrcKingSkin", new Vector3(0.07f, -0.65f, 0.16f), 2.0f, 1);
            // Massive royal golden-hilted greatsword angled heroically up-outward!
            armR.Builder.AddDetailedSword("SilverSteel", "GoldArmor", "CrimsonArmor", new Vector3(0.09f, -0.64f, 0.22f), 1.35f, 0.24f, Quaternion.Euler(-48f, 26f, -12f));

            var legL = MakePart(s, "LegL", new Vector3(-0.25f, 0.62f, 0f));
            legL.Builder.AddSculptedLeg("OrcKingSkin", "Leather", "GoldArmor", 0.60f, 0.150f, true);

            var legR = MakePart(s, "LegR", new Vector3(0.25f, 0.62f, 0f));
            legR.Builder.AddSculptedLeg("OrcKingSkin", "Leather", "GoldArmor", 0.60f, 0.150f, true);

            return s;
        }

        // =====================================================================
        // ZONE 2: 6. ESQUELETO (Minion — Anatomical Cartoon Ribcage, Skull & Sword)
        // =====================================================================
        private static EnemyModelSpec BuildEsqueleto()
        {
            var s = new EnemyModelSpec
            {
                Id = "Z2_Esqueleto",
                PrefabPath = "Assets/Prefabs/Enemies/Zone2/DirectEnemy2.prefab",
                Archetype = EnemyAnimArchetype.BipedLight,
                ColliderHeight = 1.08f,
                ColliderRadius = 0.38f
            };

            // TORSO: vertebrae spine, sternum, 4 individual curved rib pairs, pelvis & tattered loincloth
            var torso = MakePart(s, "Torso", new Vector3(0f, 0.36f, 0f));
            for (int v = 0; v < 5; v++)
                torso.Builder.AddIcosphere("Bone", new Vector3(0f, 0.06f + v * 0.065f, -0.05f), new Vector3(0.055f, 0.042f, 0.055f), 2);
            torso.Builder.AddBeveledBox("Bone", new Vector3(0f, 0.24f, 0.10f), new Vector3(0.065f, 0.18f, 0.04f), 0.015f, 2); // Sternum
            for (int r = 0; r < 4; r++)
            {
                float ry = 0.15f + r * 0.055f;
                float rx = 0.135f - Mathf.Abs(r - 1.5f) * 0.015f;
                torso.Builder.AddTorus("Bone", new Vector3(0f, ry, 0.01f), rx, 0.022f, 18, 8);
            }
            torso.Builder.AddBeveledBox("Bone", new Vector3(0f, 0.02f, 0f), new Vector3(0.24f, 0.09f, 0.16f), 0.03f, 2); // Pelvis
            torso.Builder.AddTorus("Leather", new Vector3(0f, 0.04f, 0f), 0.145f, 0.026f, 18, 8);
            torso.Builder.AddBeveledBox("Leather", new Vector3(0f, -0.05f, 0.10f), new Vector3(0.14f, 0.15f, 0.04f), 0.014f, 2);

            // HEAD: sculpted cartoon cranium, cheekbones, nasal cavity, toothed jaw, glowing cyan eyes
            var head = MakePart(s, "Head", new Vector3(0f, 0.72f, 0.02f));
            head.Builder.AddIcosphere("Bone", new Vector3(0f, 0.16f, 0f), new Vector3(0.195f, 0.19f, 0.195f), 3);
            head.Builder.AddIcosphere("Bone", new Vector3(-0.11f, 0.09f, 0.12f), new Vector3(0.075f, 0.055f, 0.065f), 2); // Cheekbones
            head.Builder.AddIcosphere("Bone", new Vector3( 0.11f, 0.09f, 0.12f), new Vector3(0.075f, 0.055f, 0.065f), 2);
            head.Builder.AddBeveledBox("Bone", new Vector3(0f, 0.02f, 0.08f), new Vector3(0.19f, 0.11f, 0.15f), 0.035f, 3); // Jaw
            head.Builder.AddCrystal("DarkSocket", new Vector3(0f, 0.095f, 0.18f), 0.032f, 0.055f, 3); // Nasal cavity
            head.Builder.AddCartoonEye(new Vector3(-0.072f, 0.155f, 0.165f), 0.048f, "DarkSocket", "EyeCyan", null, "IvoryTooth", glowingOnly: true);
            head.Builder.AddCartoonEye(new Vector3( 0.072f, 0.155f, 0.165f), 0.048f, "DarkSocket", "EyeCyan", null, "IvoryTooth", glowingOnly: true);
            for (int t = 0; t < 4; t++)
                head.Builder.AddBeveledBox("IvoryTooth", new Vector3(Mathf.Lerp(-0.055f, 0.055f, t / 3f), 0.035f, 0.155f), new Vector3(0.028f, 0.045f, 0.03f), 0.006f, 2);

            var armL = MakePart(s, "ArmL", new Vector3(-0.20f, 0.65f, 0f));
            AddRivetedPauldron(armL.Builder, "RustBlade", "DarkIron", "DarkIron", new Vector3(-0.02f, 0.03f, 0f), -1, 0.11f, 1);
            armL.Builder.AddSweepTube("Bone", new[] { Vector3.zero, new Vector3(-0.05f, -0.14f, 0.04f), new Vector3(-0.04f, -0.26f, 0.10f) }, new[] { 0.034f, 0.030f, 0.028f }, 10);
            armL.Builder.AddIcosphere("Bone", new Vector3(-0.05f, -0.14f, 0.04f), Vector3.one * 0.044f, 2); // Elbow joint
            armL.Builder.AddSculptedHand("Bone", new Vector3(-0.04f, -0.27f, 0.10f), 0.72f, -1);

            var armR = MakePart(s, "ArmR", new Vector3(0.20f, 0.65f, 0f));
            armR.Builder.AddIcosphere("Bone", Vector3.zero, Vector3.one * 0.048f, 2);
            armR.Builder.AddSweepTube("Bone", new[] { Vector3.zero, new Vector3(0.05f, -0.13f, 0.06f), new Vector3(0.05f, -0.24f, 0.14f) }, new[] { 0.034f, 0.030f, 0.028f }, 10);
            armR.Builder.AddIcosphere("Bone", new Vector3(0.05f, -0.13f, 0.06f), Vector3.one * 0.044f, 2);
            armR.Builder.AddSculptedHand("Bone", new Vector3(0.05f, -0.24f, 0.14f), 0.72f, 1);
            armR.Builder.AddDetailedSword("SilverSteel", "RustBlade", "Leather", new Vector3(0.06f, -0.24f, 0.18f), 0.48f, 0.092f, Quaternion.Euler(-45f, 22f, -10f));

            var legL = MakePart(s, "LegL", new Vector3(-0.09f, 0.34f, 0f));
            legL.Builder.AddSculptedLeg("Bone", "Bone", "DarkIron", 0.33f, 0.040f, true);

            var legR = MakePart(s, "LegR", new Vector3(0.09f, 0.34f, 0f));
            legR.Builder.AddSculptedLeg("Bone", "Bone", "DarkIron", 0.33f, 0.040f, true);

            return s;
        }

        // =====================================================================
        // ZONE 2: 7. CALAVERA (Fast — Expressive Flaming Floating Skull)
        // =====================================================================
        private static EnemyModelSpec BuildCalavera()
        {
            var s = new EnemyModelSpec
            {
                Id = "Z2_Calavera",
                PrefabPath = "Assets/Prefabs/Enemies/Zone2/EnemyFastPrefab2.prefab",
                Archetype = EnemyAnimArchetype.FloatingLich,
                ColliderHeight = 1.00f,
                ColliderRadius = 0.40f
            };

            // TORSO: hinged toothed lower jaw + 7 curling spectral cyan ghost-flame plumes!
            var torso = MakePart(s, "Torso", new Vector3(0f, 0.56f, 0f));
            torso.Builder.AddBeveledBox("BoneOlive", new Vector3(0f, -0.09f, 0.09f), new Vector3(0.24f, 0.11f, 0.22f), 0.035f, 3);
            for (int t = 0; t < 4; t++)
                torso.Builder.AddBeveledBox("IvoryTooth", new Vector3(Mathf.Lerp(-0.075f, 0.075f, t / 3f), -0.02f, 0.19f), new Vector3(0.034f, 0.048f, 0.035f), 0.008f, 2);

            // Multi-layered curling spectral fire trail behind skull
            Vector3[,] flames =
            {
                { new Vector3( 0.00f, 0.14f, -0.14f), new Vector3( 0.00f, 0.26f, -0.34f), new Vector3( 0.02f, 0.44f, -0.54f) },
                { new Vector3(-0.12f, 0.18f, -0.12f), new Vector3(-0.18f, 0.30f, -0.30f), new Vector3(-0.14f, 0.44f, -0.46f) },
                { new Vector3( 0.12f, 0.18f, -0.12f), new Vector3( 0.18f, 0.28f, -0.30f), new Vector3( 0.16f, 0.42f, -0.44f) },
                { new Vector3( 0.00f, 0.02f, -0.18f), new Vector3(-0.04f, 0.08f, -0.38f), new Vector3( 0.00f, 0.18f, -0.56f) },
                { new Vector3(-0.15f, 0.04f, -0.14f), new Vector3(-0.22f, 0.12f, -0.28f), new Vector3(-0.20f, 0.22f, -0.38f) },
                { new Vector3( 0.15f, 0.04f, -0.14f), new Vector3( 0.22f, 0.12f, -0.28f), new Vector3( 0.20f, 0.22f, -0.38f) }
            };
            for (int f = 0; f < flames.GetLength(0); f++)
            {
                torso.Builder.AddSweepTube("GhostCyan",
                    new[] { flames[f, 0], flames[f, 1], flames[f, 2] },
                    new[] { 0.105f, 0.068f, 0.012f }, 10);
            }

            // HEAD: richly sculpted skull cranium, brow ridge, cheekbones, nasal cavity, upper teeth, glowing eyes
            var head = MakePart(s, "Head", new Vector3(0f, 0.66f, 0.04f));
            head.Builder.AddIcosphere("BoneOlive", new Vector3(0f, 0.10f, 0f), new Vector3(0.255f, 0.235f, 0.255f), 3);
            head.Builder.AddIcosphere("BoneOlive", new Vector3(-0.15f, 0.02f, 0.15f), new Vector3(0.095f, 0.075f, 0.085f), 2);
            head.Builder.AddIcosphere("BoneOlive", new Vector3( 0.15f, 0.02f, 0.15f), new Vector3(0.095f, 0.075f, 0.085f), 2);
            head.Builder.AddBeveledBox("BoneOlive", new Vector3(0f, 0.19f, 0.18f), new Vector3(0.30f, 0.065f, 0.10f), 0.022f, 2);
            head.Builder.AddCrystal("DarkSocket", new Vector3(0f, 0.03f, 0.23f), 0.042f, 0.075f, 3);
            head.Builder.AddCartoonEye(new Vector3(-0.095f, 0.11f, 0.21f), 0.062f, "DarkSocket", "EyeCyan", null, "IvoryTooth", glowingOnly: true);
            head.Builder.AddCartoonEye(new Vector3( 0.095f, 0.11f, 0.21f), 0.062f, "DarkSocket", "EyeCyan", null, "IvoryTooth", glowingOnly: true);
            for (int t = 0; t < 4; t++)
                head.Builder.AddBeveledBox("IvoryTooth", new Vector3(Mathf.Lerp(-0.075f, 0.075f, t / 3f), -0.04f, 0.20f), new Vector3(0.036f, 0.052f, 0.035f), 0.008f, 2);

            var armL = MakePart(s, "ArmL", new Vector3(-0.28f, 0.72f, -0.08f));
            armL.Builder.AddCrystal("GhostCyan", Vector3.zero, 0.055f, 0.18f, 6, true);
            var armR = MakePart(s, "ArmR", new Vector3( 0.28f, 0.72f, -0.08f));
            armR.Builder.AddCrystal("GhostCyan", Vector3.zero, 0.055f, 0.18f, 6, true);

            return s;
        }

        // =====================================================================
        // ZONE 2: 8. MAGO ESQUELETO (Big — Striped Hooded Robe + Multi-Crystal Shield Magic)
        // =====================================================================
        private static EnemyModelSpec BuildMagoEsqueleto()
        {
            var s = new EnemyModelSpec
            {
                Id = "Z2_MagoEsqueleto",
                PrefabPath = "Assets/Prefabs/Enemies/Zone2/EnemyHeavyPrefab2.prefab",
                Archetype = EnemyAnimArchetype.BipedHeavy,
                ColliderHeight = 1.44f,
                ColliderRadius = 0.52f
            };

            var torso = MakePart(s, "Torso", new Vector3(0f, 0.10f, 0f));
            torso.Builder.AddLathe("MageCrimson", Vector3.zero, new[]
            {
                (0.44f, 0.00f), (0.41f, 0.18f), (0.35f, 0.44f), (0.29f, 0.68f), (0.26f, 0.88f)
            }, 22);
            // Layered gold horizontal trim bands & folded shawl mantle
            torso.Builder.AddTorus("MageGoldStripe", new Vector3(0f, 0.07f, 0f), 0.43f, 0.030f, 24, 10);
            torso.Builder.AddTorus("MageGoldStripe", new Vector3(0f, 0.17f, 0f), 0.405f, 0.022f, 24, 8);
            torso.Builder.AddLathe("MageCrimson", new Vector3(0f, 0.68f, 0f), new[] { (0.37f, 0f), (0.34f, 0.12f), (0.24f, 0.22f) }, 20); // Shoulder mantle
            torso.Builder.AddTorus("MageGoldStripe", new Vector3(0f, 0.70f, 0f), 0.365f, 0.024f, 22, 8);
            // Leather sash belt + brass buckle + hanging robe stole
            torso.Builder.AddTorus("Leather", new Vector3(0f, 0.52f, 0f), 0.325f, 0.042f, 22, 10);
            torso.Builder.AddBeveledBox("GoldBelt", new Vector3(0f, 0.52f, 0.34f), new Vector3(0.12f, 0.11f, 0.05f), 0.02f, 2);
            torso.Builder.AddBeveledBox("MageGoldStripe", new Vector3(0f, 0.26f, 0.36f), new Vector3(0.14f, 0.46f, 0.05f), 0.016f, 2, Quaternion.Euler(-10f, 0f, 0f));

            var head = MakePart(s, "Head", new Vector3(0f, 0.98f, 0.02f));
            // Open sculpted crimson hood cowl w/ deep dark interior + gold rim + clearly visible cyan-eyed skull!
            head.Builder.AddIcosphere("MageCrimson", new Vector3(0f, 0.20f, -0.10f), new Vector3(0.32f, 0.31f, 0.28f), 3);
            head.Builder.AddTorus("MageCrimson", new Vector3(0f, 0.19f, 0.11f), 0.25f, 0.072f, 22, 10, Quaternion.Euler(90f, 0f, 0f));
            head.Builder.AddTorus("MageGoldStripe", new Vector3(0f, 0.19f, 0.17f), 0.255f, 0.028f, 22, 10, Quaternion.Euler(90f, 0f, 0f));
            head.Builder.AddIcosphere("DarkSocket", new Vector3(0f, 0.19f, 0.10f), new Vector3(0.22f, 0.22f, 0.12f), 2); // Shadowed cowl interior
            head.Builder.AddSweepTube("MageCrimson", new[] { new Vector3(0f, 0.32f, -0.16f), new Vector3(0f, 0.38f, -0.34f), new Vector3(0f, 0.26f, -0.46f) }, new[] { 0.16f, 0.10f, 0.02f }, 12);
            // Peering undead skull cleanly emerging inside the open cowl
            head.Builder.AddIcosphere("Bone", new Vector3(0f, 0.19f, 0.15f), new Vector3(0.165f, 0.175f, 0.145f), 3);
            head.Builder.AddBeveledBox("Bone", new Vector3(0f, 0.06f, 0.20f), new Vector3(0.14f, 0.085f, 0.11f), 0.025f, 2);
            head.Builder.AddCrystal("DarkSocket", new Vector3(0f, 0.135f, 0.285f), 0.024f, 0.042f, 3); // Nasal cavity
            head.Builder.AddCartoonEye(new Vector3(-0.062f, 0.205f, 0.265f), 0.046f, "DarkSocket", "EyeCyan", null, "IvoryTooth", glowingOnly: true);
            head.Builder.AddCartoonEye(new Vector3( 0.062f, 0.205f, 0.265f), 0.046f, "DarkSocket", "EyeCyan", null, "IvoryTooth", glowingOnly: true);
            for (int t = 0; t < 4; t++)
                head.Builder.AddBeveledBox("IvoryTooth", new Vector3(Mathf.Lerp(-0.046f, 0.046f, t / 3f), 0.068f, 0.255f), new Vector3(0.022f, 0.036f, 0.024f), 0.005f, 2);

            // Wide bell sleeves w/ gold stripes + skeletal hands + multi-shard hovering shield crystals!
            var armL = MakePart(s, "ArmL", new Vector3(-0.30f, 0.86f, 0.02f));
            armL.Builder.AddSweepTube("MageCrimson", new[] { Vector3.zero, new Vector3(-0.12f, 0.04f, 0.09f), new Vector3(-0.19f, 0.14f, 0.17f) }, new[] { 0.105f, 0.12f, 0.145f }, 14);
            armL.Builder.AddTorus("MageGoldStripe", new Vector3(-0.18f, 0.13f, 0.16f), 0.142f, 0.022f, 18, 8, Quaternion.Euler(45f, 35f, 0f));
            armL.Builder.AddSculptedHand("Bone", new Vector3(-0.21f, 0.18f, 0.19f), 0.85f, -1, Quaternion.Euler(-45f, 0f, 0f));
            armL.Builder.AddCrystal("GhostCyan", new Vector3(-0.22f, 0.38f, 0.20f), 0.095f, 0.28f, 6, true);
            armL.Builder.AddCrystal("GhostCyan", new Vector3(-0.32f, 0.34f, 0.16f), 0.042f, 0.14f, 5, true, Quaternion.Euler(15f, 0f, 22f));

            var armR = MakePart(s, "ArmR", new Vector3(0.30f, 0.86f, 0.02f));
            armR.Builder.AddSweepTube("MageCrimson", new[] { Vector3.zero, new Vector3(0.12f, 0.04f, 0.09f), new Vector3(0.19f, 0.14f, 0.17f) }, new[] { 0.105f, 0.12f, 0.145f }, 14);
            armR.Builder.AddTorus("MageGoldStripe", new Vector3(0.18f, 0.13f, 0.16f), 0.142f, 0.022f, 18, 8, Quaternion.Euler(45f, -35f, 0f));
            armR.Builder.AddSculptedHand("Bone", new Vector3(0.21f, 0.18f, 0.19f), 0.85f, 1, Quaternion.Euler(-45f, 0f, 0f));
            armR.Builder.AddCrystal("VioletFlame", new Vector3(0.22f, 0.38f, 0.20f), 0.095f, 0.28f, 6, true);
            armR.Builder.AddCrystal("VioletFlame", new Vector3(0.32f, 0.34f, 0.16f), 0.042f, 0.14f, 5, true, Quaternion.Euler(15f, 0f, -22f));

            var legL = MakePart(s, "LegL", new Vector3(-0.15f, 0.14f, 0f));
            legL.Builder.AddSculptedLeg("Leather", "Leather", "MageGoldStripe", 0.12f, 0.072f, false);
            var legR = MakePart(s, "LegR", new Vector3(0.15f, 0.14f, 0f));
            legR.Builder.AddSculptedLeg("Leather", "Leather", "MageGoldStripe", 0.12f, 0.072f, false);

            return s;
        }

        // =====================================================================
        // ZONE 2: 9. CABALLERO NEGRO (Mini-Boss — Segmented Dark Plate, Horned Helm, Kite Shield)
        // =====================================================================
        private static EnemyModelSpec BuildCaballeroNegro()
        {
            var s = new EnemyModelSpec
            {
                Id = "Z2_CaballeroNegro",
                PrefabPath = "Assets/Prefabs/Enemies/Zone2/EnemyMiniBossPrefab2.prefab",
                Archetype = EnemyAnimArchetype.BipedHeavy,
                ColliderHeight = 1.74f,
                ColliderRadius = 0.58f
            };

            var torso = MakePart(s, "Torso", new Vector3(0f, 0.54f, 0f));
            // Segmented Gothic steel cuirass + central sternum ridge + gorget + waist tassets
            torso.Builder.AddBeveledBox("DarkIron", new Vector3(0f, 0.36f, 0f), new Vector3(0.56f, 0.62f, 0.42f), 0.08f, 3);
            torso.Builder.AddBeveledBox("SilverSteel", new Vector3(0f, 0.40f, 0.21f), new Vector3(0.10f, 0.44f, 0.08f), 0.025f, 2); // Breastplate ridge
            torso.Builder.AddTorus("SilverSteel", new Vector3(0f, 0.65f, 0f), 0.25f, 0.048f, 22, 10); // Gorget
            torso.Builder.AddTorus("Leather", new Vector3(0f, 0.10f, 0f), 0.32f, 0.048f, 22, 10);
            torso.Builder.AddBeveledBox("SilverSteel", new Vector3(0f, 0.10f, 0.33f), new Vector3(0.14f, 0.13f, 0.06f), 0.02f, 2);
            // Layered armored tasset plates & crimson tabard
            torso.Builder.AddBeveledBox("DarkIron", new Vector3(-0.24f, -0.02f, 0.12f), new Vector3(0.22f, 0.26f, 0.18f), 0.03f, 2, Quaternion.Euler(0f, 0f, -10f));
            torso.Builder.AddBeveledBox("DarkIron", new Vector3( 0.24f, -0.02f, 0.12f), new Vector3(0.22f, 0.26f, 0.18f), 0.03f, 2, Quaternion.Euler(0f, 0f,  10f));
            torso.Builder.AddBeveledBox("CrimsonArmor", new Vector3(0f, -0.04f, 0.22f), new Vector3(0.24f, 0.42f, 0.05f), 0.015f, 2);
            // Multi-panel flowing crimson cape
            torso.Builder.AddBeveledBox("CrimsonArmor", new Vector3(0f, 0.18f, -0.29f), new Vector3(0.74f, 1.06f, 0.07f), 0.028f, 3, Quaternion.Euler(10f, 0f, 0f));

            // HEAD: sculpted ribbed greathelm, T-visor, glowing cyan eyes, twin ribbed curved bull horns!
            var head = MakePart(s, "Head", new Vector3(0f, 1.22f, 0f));
            head.Builder.AddLathe("DarkIron", Vector3.zero, new[]
            {
                (0.21f, 0.00f), (0.24f, 0.12f), (0.23f, 0.34f), (0.17f, 0.43f), (0.06f, 0.46f)
            }, 20);
            head.Builder.AddBeveledBox("SilverSteel", new Vector3(0f, 0.38f, 0f), new Vector3(0.06f, 0.16f, 0.42f), 0.018f, 2); // Helm crest ridge
            head.Builder.AddBeveledBox("DarkSocket", new Vector3(0f, 0.21f, 0.215f), new Vector3(0.26f, 0.065f, 0.05f), 0.012f, 2); // Horizontal visor slit
            head.Builder.AddBeveledBox("DarkSocket", new Vector3(0f, 0.12f, 0.22f), new Vector3(0.055f, 0.16f, 0.05f), 0.010f, 2); // Vertical T-slit
            head.Builder.AddCartoonEye(new Vector3(-0.072f, 0.21f, 0.23f), 0.036f, "DarkSocket", "EyeCyan", null, "IvoryTooth", glowingOnly: true);
            head.Builder.AddCartoonEye(new Vector3( 0.072f, 0.21f, 0.23f), 0.036f, "DarkSocket", "EyeCyan", null, "IvoryTooth", glowingOnly: true);
            for (int side = -1; side <= 1; side += 2)
            {
                Vector3[] horn =
                {
                    new Vector3(side * 0.18f, 0.29f, 0f),
                    new Vector3(side * 0.33f, 0.36f, 0.02f),
                    new Vector3(side * 0.37f, 0.50f, 0.05f),
                    new Vector3(side * 0.32f, 0.62f, 0.08f)
                };
                head.Builder.AddSweepTube("HornBone", horn, new[] { 0.074f, 0.058f, 0.038f, 0.012f }, 12);
                head.Builder.AddTorus("SilverSteel", horn[0], 0.078f, 0.020f, 14, 7, Quaternion.Euler(0f, 0f, side * 70f));
            }

            // ARMS + EMBOSSED KITE SHIELD + DETAILED BROADSWORD
            var armL = MakePart(s, "ArmL", new Vector3(-0.40f, 1.06f, 0f));
            AddRivetedPauldron(armL.Builder, "DarkIron", "SilverSteel", "SilverSteel", new Vector3(-0.04f, 0.04f, 0f), -1, 0.22f, 2);
            armL.Builder.AddSweepTube("DarkIron", new[] { Vector3.zero, new Vector3(-0.06f, -0.32f, 0.14f) }, new[] { 0.098f, 0.088f }, 12);
            armL.Builder.AddTorus("SilverSteel", new Vector3(-0.05f, -0.22f, 0.10f), 0.096f, 0.020f, 16, 8);
            // Detailed layered kite shield w/ metallic rim & embossed cross
            Quaternion shRot = Quaternion.Euler(0f, -20f, 0f);
            armL.Builder.AddBeveledBox("SilverSteel", new Vector3(-0.14f, -0.34f, 0.27f), new Vector3(0.09f, 0.72f, 0.54f), 0.035f, 3, shRot);
            armL.Builder.AddBeveledBox("DarkIron",    new Vector3(-0.17f, -0.34f, 0.27f), new Vector3(0.07f, 0.58f, 0.42f), 0.025f, 2, shRot);
            armL.Builder.AddBeveledBox("SilverSteel", new Vector3(-0.20f, -0.34f, 0.27f), new Vector3(0.04f, 0.46f, 0.09f), 0.012f, 2, shRot);
            armL.Builder.AddBeveledBox("SilverSteel", new Vector3(-0.20f, -0.26f, 0.27f), new Vector3(0.04f, 0.09f, 0.34f), 0.012f, 2, shRot);

            var armR = MakePart(s, "ArmR", new Vector3(0.40f, 1.06f, 0f));
            AddRivetedPauldron(armR.Builder, "DarkIron", "SilverSteel", "SilverSteel", new Vector3(0.04f, 0.04f, 0f), 1, 0.22f, 2);
            armR.Builder.AddSweepTube("DarkIron", new[] { Vector3.zero, new Vector3(0.06f, -0.32f, 0.16f) }, new[] { 0.098f, 0.088f }, 12);
            armR.Builder.AddSculptedHand("DarkIron", new Vector3(0.06f, -0.33f, 0.16f), 1.35f, 1);
            armR.Builder.AddDetailedSword("SilverSteel", "DarkIron", "CrimsonArmor", new Vector3(0.08f, -0.34f, 0.22f), 0.98f, 0.165f, Quaternion.Euler(-45f, 24f, -10f));

            var legL = MakePart(s, "LegL", new Vector3(-0.18f, 0.52f, 0f));
            legL.Builder.AddSculptedLeg("DarkIron", "DarkIron", "SilverSteel", 0.50f, 0.115f, true);
            var legR = MakePart(s, "LegR", new Vector3(0.18f, 0.52f, 0f));
            legR.Builder.AddSculptedLeg("DarkIron", "DarkIron", "SilverSteel", 0.50f, 0.115f, true);

            return s;
        }

        // =====================================================================
        // ZONE 2: 10. NIGROMANTE (Boss — Lich Emperor w/ Jeweled Crown, Crossed Scythes & Tendrils)
        // =====================================================================
        private static EnemyModelSpec BuildNigromante()
        {
            var s = new EnemyModelSpec
            {
                Id = "Z2_Nigromante",
                PrefabPath = "Assets/Prefabs/Enemies/Zone2/EnemyBossPrefab2.prefab",
                Archetype = EnemyAnimArchetype.FloatingLich,
                ColliderHeight = 2.18f,
                ColliderRadius = 0.70f
            };

            var torso = MakePart(s, "Torso", new Vector3(0f, 0.72f, 0f));
            // Armored dark skeletal ribcage & sternum gem
            for (int v = 0; v < 6; v++)
                torso.Builder.AddIcosphere("DarkBone", new Vector3(0f, 0.06f + v * 0.10f, -0.06f), new Vector3(0.08f, 0.06f, 0.08f), 2);
            for (int r = 0; r < 4; r++)
                torso.Builder.AddTorus("DarkBone", new Vector3(0f, 0.16f + r * 0.105f, 0.02f), 0.27f - Mathf.Abs(r - 1.5f) * 0.025f, 0.032f, 20, 9);
            torso.Builder.AddBeveledBox("DarkIron", new Vector3(0f, 0.36f, 0.24f), new Vector3(0.12f, 0.34f, 0.07f), 0.022f, 2);
            torso.Builder.AddCrystal("VioletFlame", new Vector3(0f, 0.44f, 0.29f), 0.065f, 0.16f, 6, true);
            // Ornate waist armor + 3-panel tattered royal-violet cloak
            torso.Builder.AddTorus("DarkIron", new Vector3(0f, 0.06f, 0f), 0.29f, 0.055f, 22, 10);
            torso.Builder.AddBeveledBox("LichPurple", new Vector3(0f, 0.12f, -0.30f), new Vector3(0.88f, 1.30f, 0.09f), 0.035f, 3, Quaternion.Euler(10f, 0f, 0f));
            torso.Builder.AddBeveledBox("LichPurple", new Vector3(-0.42f, 0.08f, -0.22f), new Vector3(0.28f, 1.18f, 0.08f), 0.03f, 2, Quaternion.Euler(10f, 20f, 0f));
            torso.Builder.AddBeveledBox("LichPurple", new Vector3( 0.42f, 0.08f, -0.22f), new Vector3(0.28f, 1.18f, 0.08f), 0.03f, 2, Quaternion.Euler(10f, -20f, 0f));
            // TWO ornate crossed steel scythes behind back!
            for (int side = -1; side <= 1; side += 2)
            {
                Quaternion rot = Quaternion.Euler(0f, 0f, side * 34f);
                torso.Builder.AddLathe("ClubWood", new Vector3(0f, 0.42f, -0.38f), new[] { (0.042f, -0.52f), (0.042f, 1.02f) }, 12, true, true, rot);
                Vector3 tip = new Vector3(-side * 0.56f, 1.24f, -0.38f);
                torso.Builder.AddTorus("GoldArmor", tip, 0.062f, 0.022f, 14, 7, rot);
                torso.Builder.AddSweepTube("SilverSteel", new[]
                {
                    tip,
                    tip + new Vector3(-side * 0.28f, 0.04f, 0.04f),
                    tip + new Vector3(-side * 0.52f, -0.14f, 0.09f),
                    tip + new Vector3(-side * 0.62f, -0.44f, 0.14f)
                }, new[] { 0.095f, 0.092f, 0.068f, 0.012f }, 10);
            }
            // 5 curling intertwined spectral purple ghost tendrils instead of legs
            for (int t = 0; t < 5; t++)
            {
                float a = t * 72f * Mathf.Deg2Rad;
                Vector3 p0 = new Vector3(Mathf.Cos(a) * 0.16f, 0.02f, Mathf.Sin(a) * 0.14f);
                Vector3 p1 = new Vector3(Mathf.Cos(a + 0.5f) * 0.24f, -0.26f, Mathf.Sin(a + 0.5f) * 0.20f);
                Vector3 p2 = new Vector3(Mathf.Cos(a + 1.1f) * 0.12f, -0.58f, Mathf.Sin(a + 1.1f) * 0.12f);
                torso.Builder.AddSweepTube("VioletFlame", new[] { p0, p1, p2 }, new[] { 0.095f, 0.065f, 0.015f }, 10);
            }

            // HEAD: horned dark lich skull + jeweled golden crown + glowing violet eyes
            var head = MakePart(s, "Head", new Vector3(0f, 1.42f, 0.02f));
            head.Builder.AddIcosphere("DarkBone", new Vector3(0f, 0.19f, 0f), new Vector3(0.245f, 0.245f, 0.245f), 3);
            head.Builder.AddBeveledBox("DarkBone", new Vector3(0f, 0.03f, 0.09f), new Vector3(0.22f, 0.13f, 0.18f), 0.035f, 3);
            head.Builder.AddCartoonEye(new Vector3(-0.085f, 0.20f, 0.21f), 0.056f, "DarkSocket", "VioletFlame", null, "IvoryTooth", glowingOnly: true);
            head.Builder.AddCartoonEye(new Vector3( 0.085f, 0.20f, 0.21f), 0.056f, "DarkSocket", "VioletFlame", null, "IvoryTooth", glowingOnly: true);
            for (int t = 0; t < 4; t++)
                head.Builder.AddBeveledBox("Bone", new Vector3(Mathf.Lerp(-0.07f, 0.07f, t / 3f), 0.05f, 0.19f), new Vector3(0.032f, 0.055f, 0.035f), 0.008f, 2);
            head.Builder.AddDetailedCrown("GoldArmor", "VioletFlame", new Vector3(0f, 0.39f, 0f), 0.215f, 0.22f, 6);
            for (int side = -1; side <= 1; side += 2)
                head.Builder.AddSweepTube("HornBone", new[] { new Vector3(side * 0.19f, 0.28f, 0f), new Vector3(side * 0.38f, 0.42f, -0.04f), new Vector3(side * 0.36f, 0.66f, 0.04f) }, new[] { 0.068f, 0.048f, 0.012f }, 10);

            var armL = MakePart(s, "ArmL", new Vector3(-0.44f, 1.28f, 0.02f));
            AddRivetedPauldron(armL.Builder, "DarkIron", "LichPurple", "SilverSteel", new Vector3(-0.04f, 0.06f, 0f), -1, 0.24f, 3);
            armL.Builder.AddSweepTube("DarkBone", new[] { Vector3.zero, new Vector3(-0.18f, -0.10f, 0.12f), new Vector3(-0.26f, 0.10f, 0.22f) }, new[] { 0.072f, 0.062f, 0.058f }, 12);
            armL.Builder.AddSculptedHand("DarkBone", new Vector3(-0.27f, 0.12f, 0.23f), 1.15f, -1, Quaternion.Euler(-55f, 0f, 0f));
            armL.Builder.AddIcosphere("VioletFlame", new Vector3(-0.28f, 0.28f, 0.24f), Vector3.one * 0.13f, 2);
            armL.Builder.AddCrystal("VioletFlame", new Vector3(-0.28f, 0.32f, 0.24f), 0.085f, 0.30f, 6, true);

            var armR = MakePart(s, "ArmR", new Vector3(0.44f, 1.28f, 0f));
            AddRivetedPauldron(armR.Builder, "DarkIron", "LichPurple", "SilverSteel", new Vector3(0.04f, 0.06f, 0f), 1, 0.24f, 3);
            armR.Builder.AddSweepTube("DarkBone", new[] { Vector3.zero, new Vector3(0.18f, -0.10f, 0.12f), new Vector3(0.26f, 0.10f, 0.22f) }, new[] { 0.072f, 0.062f, 0.058f }, 12);
            armR.Builder.AddSculptedHand("DarkBone", new Vector3(0.27f, 0.12f, 0.23f), 1.15f, 1, Quaternion.Euler(-55f, 0f, 0f));
            armR.Builder.AddIcosphere("VioletFlame", new Vector3(0.28f, 0.28f, 0.24f), Vector3.one * 0.13f, 2);
            armR.Builder.AddCrystal("VioletFlame", new Vector3(0.28f, 0.32f, 0.24f), 0.085f, 0.30f, 6, true);

            return s;
        }

        // =====================================================================
        // ZONE 3: 11. VAMPIRO (Minion — Tailored Gothic Cape, Widow's Peak, Fangs & Blood Magic)
        // =====================================================================
        private static EnemyModelSpec BuildVampiro()
        {
            var s = new EnemyModelSpec
            {
                Id = "Z3_Vampiro",
                PrefabPath = "Assets/Prefabs/Enemies/Zone3/DirectEnemy3.prefab",
                Archetype = EnemyAnimArchetype.BipedLight,
                ColliderHeight = 1.12f,
                ColliderRadius = 0.42f
            };

            var torso = MakePart(s, "Torso", new Vector3(0f, 0.38f, 0f));
            torso.Builder.AddLathe("GothicBlack", Vector3.zero, new[] { (0.17f, 0f), (0.20f, 0.22f), (0.17f, 0.38f) }, 18);
            // Tailored crimson waistcoat + 3 gold buttons + ruffled white cravat
            torso.Builder.AddBeveledBox("CrimsonArmor", new Vector3(0f, 0.19f, 0.145f), new Vector3(0.20f, 0.28f, 0.07f), 0.02f, 2);
            for (int b = 0; b < 3; b++)
                torso.Builder.AddIcosphere("GoldArmor", new Vector3(0f, 0.10f + b * 0.075f, 0.185f), Vector3.one * 0.018f, 1);
            torso.Builder.AddBeveledBox("IvoryTooth", new Vector3(0f, 0.33f, 0.17f), new Vector3(0.11f, 0.10f, 0.055f), 0.02f, 2);
            torso.Builder.AddIcosphere("EyeCrimson", new Vector3(0f, 0.34f, 0.20f), Vector3.one * 0.026f, 1); // Cravat gem
            // Dramatic high-collared twin-layered gothic cape (black outer, crimson inner)
            torso.Builder.AddBeveledBox("GothicBlack", new Vector3(0f, 0.20f, -0.20f), new Vector3(0.54f, 0.68f, 0.06f), 0.025f, 3, Quaternion.Euler(14f, 0f, 0f));
            torso.Builder.AddBeveledBox("CrimsonArmor", new Vector3(0f, 0.20f, -0.17f), new Vector3(0.46f, 0.62f, 0.04f), 0.02f, 2, Quaternion.Euler(14f, 0f, 0f));
            torso.Builder.AddBeveledBox("GothicBlack", new Vector3(0f, 0.49f, -0.15f), new Vector3(0.46f, 0.30f, 0.055f), 0.022f, 2, Quaternion.Euler(-16f, 0f, 0f));
            torso.Builder.AddBeveledBox("CrimsonArmor", new Vector3(0f, 0.49f, -0.12f), new Vector3(0.39f, 0.25f, 0.04f), 0.018f, 2, Quaternion.Euler(-16f, 0f, 0f));

            var head = MakePart(s, "Head", new Vector3(0f, 0.77f, 0.02f));
            head.Builder.AddIcosphere("VampirePale", new Vector3(0f, 0.16f, 0f), new Vector3(0.19f, 0.20f, 0.19f), 3);
            // Slicked black hair w/ sharp widow's peak
            head.Builder.AddIcosphere("DarkHair", new Vector3(0f, 0.23f, -0.02f), new Vector3(0.205f, 0.15f, 0.205f), 3);
            head.Builder.AddCrystal("DarkHair", new Vector3(0f, 0.26f, 0.165f), 0.055f, 0.09f, 4, false, Quaternion.Euler(168f, 0f, 0f));
            AddSculptedEars(head.Builder, "VampirePale", "AbyssIndigo", 0.15f, 0.18f, 0.14f, 70f);
            head.Builder.AddBeveledBox("DarkHair", new Vector3(-0.068f, 0.21f, 0.165f), new Vector3(0.085f, 0.026f, 0.04f), 0.008f, 2, Quaternion.Euler(0f, 0f, -15f));
            head.Builder.AddBeveledBox("DarkHair", new Vector3( 0.068f, 0.21f, 0.165f), new Vector3(0.085f, 0.026f, 0.04f), 0.008f, 2, Quaternion.Euler(0f, 0f,  15f));
            head.Builder.AddCartoonEye(new Vector3(-0.068f, 0.16f, 0.17f), 0.042f, "DarkSocket", "EyeCrimson", null, "IvoryTooth", glowingOnly: true);
            head.Builder.AddCartoonEye(new Vector3( 0.068f, 0.16f, 0.17f), 0.042f, "DarkSocket", "EyeCrimson", null, "IvoryTooth", glowingOnly: true);
            head.Builder.AddCrystal("IvoryTooth", new Vector3(-0.042f, 0.075f, 0.175f), 0.015f, 0.048f, 4, false, Quaternion.Euler(180f, 0f, 0f));
            head.Builder.AddCrystal("IvoryTooth", new Vector3( 0.042f, 0.075f, 0.175f), 0.015f, 0.048f, 4, false, Quaternion.Euler(180f, 0f, 0f));

            var armL = MakePart(s, "ArmL", new Vector3(-0.22f, 0.67f, 0.02f));
            armL.Builder.AddSweepTube("GothicBlack", new[] { Vector3.zero, new Vector3(-0.09f, -0.17f, 0.13f) }, new[] { 0.062f, 0.054f }, 12);
            armL.Builder.AddTorus("IvoryTooth", new Vector3(-0.085f, -0.16f, 0.12f), 0.056f, 0.016f, 16, 7, Quaternion.Euler(40f, 0f, 0f));
            armL.Builder.AddSculptedHand("VampirePale", new Vector3(-0.095f, -0.18f, 0.14f), 0.86f, -1);
            armL.Builder.AddCrystal("EyeCrimson", new Vector3(-0.11f, -0.06f, 0.18f), 0.052f, 0.18f, 6, true);

            var armR = MakePart(s, "ArmR", new Vector3(0.22f, 0.67f, 0.02f));
            armR.Builder.AddSweepTube("GothicBlack", new[] { Vector3.zero, new Vector3(0.09f, -0.17f, 0.13f) }, new[] { 0.062f, 0.054f }, 12);
            armR.Builder.AddTorus("IvoryTooth", new Vector3(0.085f, -0.16f, 0.12f), 0.056f, 0.016f, 16, 7, Quaternion.Euler(40f, 0f, 0f));
            armR.Builder.AddSculptedHand("VampirePale", new Vector3(0.095f, -0.18f, 0.14f), 0.86f, 1);
            armR.Builder.AddCrystal("EyeCrimson", new Vector3(0.11f, -0.06f, 0.18f), 0.052f, 0.18f, 6, true);

            var legL = MakePart(s, "LegL", new Vector3(-0.095f, 0.36f, 0f));
            legL.Builder.AddSculptedLeg("GothicBlack", "DarkIron", "CrimsonArmor", 0.35f, 0.056f, false);
            var legR = MakePart(s, "LegR", new Vector3(0.095f, 0.36f, 0f));
            legR.Builder.AddSculptedLeg("GothicBlack", "DarkIron", "CrimsonArmor", 0.35f, 0.056f, false);

            return s;
        }

        // =====================================================================
        // ZONE 3: 12. PESADILLA (Fast — Plump Detailed Shadow Bat w/ 3-Layer Ruby Eye)
        // =====================================================================
        private static EnemyModelSpec BuildPesadilla()
        {
            var s = new EnemyModelSpec
            {
                Id = "Z3_Pesadilla",
                PrefabPath = "Assets/Prefabs/Enemies/Zone3/EnemyFastPrefab3.prefab",
                Archetype = EnemyAnimArchetype.WingedAbyssal,
                ColliderHeight = 1.02f,
                ColliderRadius = 0.45f
            };

            var torso = MakePart(s, "Torso", new Vector3(0f, 0.72f, 0f));
            torso.Builder.AddIcosphere("AbyssIndigo", Vector3.zero, new Vector3(0.30f, 0.27f, 0.28f), 3);
            // Big bat ears with inner crimson hollows
            AddSculptedEars(torso.Builder, "AbyssIndigo", "CrimsonArmor", 0.19f, 0.16f, 0.26f, 22f);
            // Sculpted eyelid ring + furrowed brow + 4-layer glowing ruby eye
            torso.Builder.AddTorus("GothicBlack", new Vector3(0f, 0.03f, 0.23f), 0.15f, 0.036f, 22, 10, Quaternion.Euler(90f, 0f, 0f));
            torso.Builder.AddCartoonEye(new Vector3(0f, 0.03f, 0.24f), 0.135f, "DarkSocket", "EyeCrimson", "DarkSocket", "IvoryTooth");
            // Cheeky fanged smile + tiny tucked bat claws
            torso.Builder.AddBeveledBox("DarkSocket", new Vector3(0f, -0.14f, 0.22f), new Vector3(0.18f, 0.05f, 0.05f), 0.015f, 2);
            torso.Builder.AddCrystal("IvoryTooth", new Vector3(-0.065f, -0.12f, 0.245f), 0.025f, 0.075f, 5, false, Quaternion.Euler(180f, 0f, 0f));
            torso.Builder.AddCrystal("IvoryTooth", new Vector3( 0.065f, -0.12f, 0.245f), 0.025f, 0.075f, 5, false, Quaternion.Euler(180f, 0f, 0f));
            torso.Builder.AddSculptedHand("GothicBlack", new Vector3(-0.11f, -0.24f, 0.06f), 0.65f, -1);
            torso.Builder.AddSculptedHand("GothicBlack", new Vector3( 0.11f, -0.24f, 0.06f), 0.65f,  1);

            var head = MakePart(s, "Head", new Vector3(0f, 0.98f, 0f));
            head.Builder.AddIcosphere("AbyssIndigo", Vector3.zero, Vector3.one * 0.01f, 1);

            var armL = MakePart(s, "ArmL", new Vector3(-0.26f, 0.74f, 0f));
            AddDetailedBatWing(armL.Builder, "GothicBlack", "EyeCrimson", -1, span: 0.68f, height: 0.46f);

            var armR = MakePart(s, "ArmR", new Vector3( 0.26f, 0.74f, 0f));
            AddDetailedBatWing(armR.Builder, "GothicBlack", "EyeCrimson",  1, span: 0.68f, height: 0.46f);

            return s;
        }

        // =====================================================================
        // ZONE 3: 13. OJO MALIGNO (Big — Abyssal Beholder Eyeball w/ Bat Wings, Ribbons & Tail)
        // =====================================================================
        private static EnemyModelSpec BuildOjoMaligno()
        {
            var s = new EnemyModelSpec
            {
                Id = "Z3_OjoMaligno",
                PrefabPath = "Assets/Prefabs/Enemies/Zone3/EnemyHeavyPrefab3.prefab",
                Archetype = EnemyAnimArchetype.WingedAbyssal,
                ColliderHeight = 1.48f,
                ColliderRadius = 0.58f
            };

            var torso = MakePart(s, "Torso", new Vector3(0f, 0.94f, 0f));
            torso.Builder.AddIcosphere("AbyssPurple", Vector3.zero, Vector3.one * 0.42f, 3);
            // Sculpted fleshy eyelid torus + brow ridge + giant 4-layer staring eyeball!
            torso.Builder.AddTorus("AbyssIndigo", new Vector3(0f, 0.02f, 0.30f), 0.27f, 0.055f, 24, 12, Quaternion.Euler(90f, 0f, 0f));
            torso.Builder.AddIcosphere("IvoryTooth", new Vector3(0f, 0.02f, 0.31f), new Vector3(0.25f, 0.25f, 0.16f), 3);
            torso.Builder.AddIcosphere("EyeCrimson", new Vector3(0f, 0.02f, 0.42f), new Vector3(0.165f, 0.165f, 0.08f), 3);
            torso.Builder.AddIcosphere("DarkSocket", new Vector3(0f, 0.02f, 0.48f), new Vector3(0.072f, 0.095f, 0.045f), 2);
            torso.Builder.AddIcosphere("IvoryTooth", new Vector3(0.055f, 0.085f, 0.495f), Vector3.one * 0.036f, 2); // Glossy catchlight
            // Sinuous curled devil tail w/ beveled arrowhead
            Vector3[] tail =
            {
                new Vector3(0f, -0.36f, -0.05f),
                new Vector3(0.14f, -0.56f, -0.14f),
                new Vector3(0.06f, -0.74f, -0.10f),
                new Vector3(-0.08f, -0.84f, -0.02f)
            };
            torso.Builder.AddSweepTube("AbyssPurple", tail, new[] { 0.062f, 0.046f, 0.034f, 0.022f }, 10);
            torso.Builder.AddCrystal("EyeCrimson", tail[3], 0.085f, 0.19f, 4, false, Quaternion.Euler(160f, 0f, 35f));

            var head = MakePart(s, "Head", new Vector3(0f, 1.36f, 0f));
            head.Builder.AddIcosphere("AbyssPurple", Vector3.zero, Vector3.one * 0.01f, 1);

            var armL = MakePart(s, "ArmL", new Vector3(-0.36f, 1.02f, -0.04f));
            AddDetailedBatWing(armL.Builder, "GothicBlack", "EyeCrimson", -1, span: 0.84f, height: 0.60f);

            var armR = MakePart(s, "ArmR", new Vector3( 0.36f, 1.02f, -0.04f));
            AddDetailedBatWing(armR.Builder, "GothicBlack", "EyeCrimson",  1, span: 0.84f, height: 0.60f);

            // Undulating crimson ribbons hanging underneath
            var legL = MakePart(s, "LegL", new Vector3(-0.24f, 0.64f, -0.04f));
            legL.Builder.AddSweepTube("CrimsonArmor", new[] { Vector3.zero, new Vector3(-0.10f, -0.18f, -0.08f), new Vector3(-0.04f, -0.40f, -0.02f) }, new[] { 0.065f, 0.055f, 0.020f }, 8);
            legL.Builder.AddSweepTube("CrimsonArmor", new[] { new Vector3(0.08f, 0f, -0.05f), new Vector3(0.02f, -0.22f, -0.14f), new Vector3(0.08f, -0.36f, -0.08f) }, new[] { 0.052f, 0.042f, 0.016f }, 8);

            var legR = MakePart(s, "LegR", new Vector3(0.24f, 0.64f, -0.04f));
            legR.Builder.AddSweepTube("CrimsonArmor", new[] { Vector3.zero, new Vector3(0.10f, -0.18f, -0.08f), new Vector3(0.04f, -0.40f, -0.02f) }, new[] { 0.065f, 0.055f, 0.020f }, 8);
            legR.Builder.AddSweepTube("CrimsonArmor", new[] { new Vector3(-0.08f, 0f, -0.05f), new Vector3(-0.02f, -0.22f, -0.14f), new Vector3(-0.08f, -0.36f, -0.08f) }, new[] { 0.052f, 0.042f, 0.016f }, 8);

            return s;
        }

        // =====================================================================
        // ZONE 3: 14. PROGENITOR (Mini-Boss — Aristocratic Vampire Lord w/ Golden Top Hat & Cane)
        // =====================================================================
        private static EnemyModelSpec BuildProgenitor()
        {
            var s = new EnemyModelSpec
            {
                Id = "Z3_Progenitor",
                PrefabPath = "Assets/Prefabs/Enemies/Zone3/EnemyMiniBossPrefab3.prefab",
                Archetype = EnemyAnimArchetype.BipedHeavy,
                ColliderHeight = 1.96f,
                ColliderRadius = 0.50f
            };

            var torso = MakePart(s, "Torso", new Vector3(0f, 0.58f, 0f));
            // Tailored gothic obsidian Victorian frock coat w/ gilded trim, crimson waistcoat & ruffled cravat!
            torso.Builder.AddLathe("GothicBlack", new Vector3(0f, -0.24f, 0f), new[]
            {
                (0.39f, 0.00f), (0.34f, 0.34f), (0.29f, 0.66f), (0.28f, 0.84f), (0.21f, 0.90f)
            }, 22);
            torso.Builder.AddTorus("GoldArmor", new Vector3(0f, -0.22f, 0f), 0.39f, 0.026f, 24, 8); // Gold coat hem trim
            // Layered dark velvet shoulder mantle w/ gold trim + high aristocratic back collar
            torso.Builder.AddLathe("GothicBlack", new Vector3(0f, 0.56f, 0f), new[] { (0.37f, 0f), (0.33f, 0.14f), (0.22f, 0.24f) }, 20);
            torso.Builder.AddTorus("GoldArmor", new Vector3(0f, 0.56f, 0f), 0.37f, 0.022f, 22, 8);
            torso.Builder.AddBeveledBox("GothicBlack", new Vector3(0f, 0.84f, -0.17f), new Vector3(0.46f, 0.28f, 0.08f), 0.025f, 3, Quaternion.Euler(-14f, 0f, 0f));
            torso.Builder.AddBeveledBox("CrimsonArmor", new Vector3(0f, 0.84f, -0.14f), new Vector3(0.39f, 0.23f, 0.05f), 0.02f, 2, Quaternion.Euler(-14f, 0f, 0f));
            // Crimson embroidered waistcoat + gold buttons + gilded coat lapels + ivory cravat w/ ruby brooch
            torso.Builder.AddBeveledBox("CrimsonArmor", new Vector3(0f, 0.34f, 0.22f), new Vector3(0.24f, 0.56f, 0.11f), 0.025f, 2);
            for (int b = 0; b < 4; b++)
                torso.Builder.AddIcosphere("GoldArmor", new Vector3(0f, 0.16f + b * 0.10f, 0.285f), Vector3.one * 0.022f, 1);
            torso.Builder.AddBeveledBox("ProgenitorGold", new Vector3(-0.16f, 0.44f, 0.24f), new Vector3(0.11f, 0.38f, 0.06f), 0.02f, 2, Quaternion.Euler(0f, 14f, 16f));
            torso.Builder.AddBeveledBox("ProgenitorGold", new Vector3( 0.16f, 0.44f, 0.24f), new Vector3(0.11f, 0.38f, 0.06f), 0.02f, 2, Quaternion.Euler(0f, -14f, -16f));
            torso.Builder.AddBeveledBox("IvoryTooth", new Vector3(0f, 0.64f, 0.25f), new Vector3(0.13f, 0.13f, 0.06f), 0.022f, 2);
            torso.Builder.AddIcosphere("EyeCrimson", new Vector3(0f, 0.64f, 0.285f), Vector3.one * 0.032f, 2); // Ruby cravat gem

            // HEAD: clearly visible gaunt pale vampire lord face, ruby eyes, fangs & stately Gilded Top Hat!
            var head = MakePart(s, "Head", new Vector3(0f, 1.42f, 0.02f));
            head.Builder.AddIcosphere("VampirePale", new Vector3(0f, 0.18f, 0f), new Vector3(0.19f, 0.22f, 0.20f), 3);
            head.Builder.AddBeveledBox("VampirePale", new Vector3(0f, 0.04f, 0.08f), new Vector3(0.14f, 0.10f, 0.14f), 0.04f, 2);
            AddSculptedEars(head.Builder, "VampirePale", "AbyssIndigo", 0.18f, 0.18f, 0.15f, 68f);
            head.Builder.AddBeveledBox("DarkHair", new Vector3(-0.068f, 0.24f, 0.175f), new Vector3(0.085f, 0.024f, 0.04f), 0.008f, 2, Quaternion.Euler(0f, 0f, -14f));
            head.Builder.AddBeveledBox("DarkHair", new Vector3( 0.068f, 0.24f, 0.175f), new Vector3(0.085f, 0.024f, 0.04f), 0.008f, 2, Quaternion.Euler(0f, 0f,  14f));
            head.Builder.AddCartoonEye(new Vector3(-0.068f, 0.19f, 0.185f), 0.042f, "DarkSocket", "EyeCrimson", null, "IvoryTooth", glowingOnly: true);
            head.Builder.AddCartoonEye(new Vector3( 0.068f, 0.19f, 0.185f), 0.042f, "DarkSocket", "EyeCrimson", null, "IvoryTooth", glowingOnly: true);
            head.Builder.AddCrystal("IvoryTooth", new Vector3(-0.042f, 0.085f, 0.185f), 0.014f, 0.048f, 4, false, Quaternion.Euler(180f, 0f, 0f));
            head.Builder.AddCrystal("IvoryTooth", new Vector3( 0.042f, 0.085f, 0.185f), 0.014f, 0.048f, 4, false, Quaternion.Euler(180f, 0f, 0f));
            // Aristocratic Satin Top Hat (dark obsidian crown + gilded brim + crimson ribbon + golden buckle!)
            head.Builder.AddLathe("GothicBlack", new Vector3(0f, 0.34f, 0f), new[]
            {
                (0.32f, 0.00f), (0.32f, 0.045f), (0.205f, 0.065f), (0.205f, 0.14f), (0.24f, 0.46f), (0.205f, 0.48f)
            }, 24);
            head.Builder.AddTorus("GoldArmor", new Vector3(0f, 0.36f, 0f), 0.32f, 0.022f, 24, 8); // Gilded brim rim
            head.Builder.AddTorus("CrimsonArmor", new Vector3(0f, 0.42f, 0f), 0.21f, 0.040f, 24, 10); // Crimson silk hatband
            head.Builder.AddBeveledBox("GoldArmor", new Vector3(0f, 0.42f, 0.23f), new Vector3(0.095f, 0.082f, 0.045f), 0.014f, 2);

            var armL = MakePart(s, "ArmL", new Vector3(-0.33f, 1.20f, 0f));
            armL.Builder.AddSweepTube("GothicBlack", new[] { Vector3.zero, new Vector3(-0.07f, -0.26f, 0.14f), new Vector3(0.05f, -0.40f, 0.26f) }, new[] { 0.098f, 0.084f, 0.074f }, 12);
            armL.Builder.AddTorus("GoldArmor", new Vector3(0.04f, -0.39f, 0.25f), 0.078f, 0.022f, 16, 8, Quaternion.Euler(45f, 0f, 0f));
            armL.Builder.AddSculptedHand("VampirePale", new Vector3(0.06f, -0.41f, 0.27f), 1.05f, -1);

            var armR = MakePart(s, "ArmR", new Vector3(0.33f, 1.20f, 0f));
            armR.Builder.AddSweepTube("GothicBlack", new[] { Vector3.zero, new Vector3(0.07f, -0.26f, 0.14f), new Vector3(-0.04f, -0.40f, 0.26f) }, new[] { 0.098f, 0.084f, 0.074f }, 12);
            armR.Builder.AddTorus("GoldArmor", new Vector3(-0.03f, -0.39f, 0.25f), 0.078f, 0.022f, 16, 8, Quaternion.Euler(45f, 0f, 0f));
            armR.Builder.AddSculptedHand("VampirePale", new Vector3(-0.05f, -0.41f, 0.27f), 1.05f, 1);
            // Ornate Obsidian & Gold Vampire Cane w/ ruby finial
            armR.Builder.AddLathe("GothicBlack", new Vector3(-0.05f, -1.18f, 0.29f), new[]
            {
                (0.026f, 0.00f), (0.034f, 0.08f), (0.034f, 0.74f), (0.048f, 0.79f)
            }, 14);
            armR.Builder.AddTorus("GoldArmor", new Vector3(-0.05f, -0.42f, 0.29f), 0.046f, 0.016f, 16, 8);
            armR.Builder.AddIcosphere("GoldArmor", new Vector3(-0.05f, -0.32f, 0.29f), Vector3.one * 0.086f, 3);
            armR.Builder.AddIcosphere("EyeCrimson", new Vector3(-0.05f, -0.32f, 0.36f), Vector3.one * 0.042f, 2);

            var legL = MakePart(s, "LegL", new Vector3(-0.125f, 0.56f, 0f));
            legL.Builder.AddSculptedLeg("GothicBlack", "DarkIron", "GoldArmor", 0.54f, 0.085f, false);
            var legR = MakePart(s, "LegR", new Vector3(0.125f, 0.56f, 0f));
            legR.Builder.AddSculptedLeg("GothicBlack", "DarkIron", "GoldArmor", 0.54f, 0.085f, false);

            return s;
        }

        // =====================================================================
        // ZONE 3: 15. ÁNGEL CAÍDO (Boss — Obsidian Core w/ Gold Filigree, Halo, 4 Layered Wings & Astrolabe Pendulum)
        // =====================================================================
        private static EnemyModelSpec BuildAngelCaido()
        {
            var s = new EnemyModelSpec
            {
                Id = "Z3_AngelCaido",
                PrefabPath = "Assets/Prefabs/Enemies/Zone3/EnemyBossPrefab3.prefab",
                Archetype = EnemyAnimArchetype.WingedAbyssal,
                ColliderHeight = 2.30f,
                ColliderRadius = 0.78f
            };

            var torso = MakePart(s, "Torso", new Vector3(0f, 1.22f, 0f));
            // Smooth high-detail obsidian sphere core + tilted golden astrolabe rings + radiant Seraphic Eye!
            torso.Builder.AddIcosphere("ObsidianBoss", Vector3.zero, Vector3.one * 0.50f, 3);
            torso.Builder.AddTorus("GoldArmor", Vector3.zero, 0.52f, 0.034f, 28, 12, Quaternion.Euler(0f, 0f, 35f));
            torso.Builder.AddTorus("GoldArmor", Vector3.zero, 0.52f, 0.034f, 28, 12, Quaternion.Euler(0f, 0f, -35f));
            torso.Builder.AddTorus("GoldArmor", Vector3.zero, 0.515f, 0.030f, 28, 12, Quaternion.Euler(90f, 0f, 0f));
            // Giant glowing Seraphic Eye framed in golden filigree right at center front!
            torso.Builder.AddTorus("GoldArmor", new Vector3(0f, 0.02f, 0.45f), 0.23f, 0.042f, 24, 10, Quaternion.Euler(90f, 0f, 0f));
            torso.Builder.AddIcosphere("DarkSocket", new Vector3(0f, 0.02f, 0.45f), new Vector3(0.21f, 0.21f, 0.09f), 2);
            torso.Builder.AddIcosphere("EyeYellow", new Vector3(0f, 0.02f, 0.51f), new Vector3(0.165f, 0.165f, 0.06f), 3);
            torso.Builder.AddIcosphere("EyeCrimson", new Vector3(0f, 0.02f, 0.55f), new Vector3(0.055f, 0.135f, 0.04f), 2); // Slit angelic iris
            torso.Builder.AddIcosphere("IvoryTooth", new Vector3(0.055f, 0.08f, 0.575f), Vector3.one * 0.030f, 2); // Glossy catchlight
            // Astrolabe pendulum tail
            torso.Builder.AddLathe("GoldArmor", new Vector3(0f, -1.00f, 0f), new[] { (0.034f, 0.08f), (0.034f, 0.52f) }, 12);
            torso.Builder.AddTorus("GoldArmor", new Vector3(0f, -1.00f, 0f), 0.165f, 0.036f, 22, 10, Quaternion.Euler(90f, 0f, 0f));
            torso.Builder.AddIcosphere("EyeYellow", new Vector3(0f, -1.00f, 0f), Vector3.one * 0.098f, 2);
            torso.Builder.AddCrystal("GoldArmor", new Vector3(0f, -1.16f, 0f), 0.078f, 0.22f, 6, false, Quaternion.Euler(180f, 0f, 0f));

            // HEAD: Tilted thick glowing GOLDEN HALO ringed with 6 floating sun-prongs
            var head = MakePart(s, "Head", new Vector3(0f, 1.92f, 0f));
            Quaternion haloTilt = Quaternion.Euler(15f, 0f, -10f);
            head.Builder.AddTorus("EyeYellow", Vector3.zero, 0.36f, 0.055f, 28, 12, haloTilt);
            head.Builder.AddTorus("GoldArmor", Vector3.zero, 0.36f, 0.032f, 28, 10, haloTilt * Quaternion.Euler(0f, 0f, 4f));
            for (int p = 0; p < 6; p++)
            {
                float a = p * 60f * Mathf.Deg2Rad;
                Vector3 rp = haloTilt * new Vector3(Mathf.Cos(a) * 0.42f, 0f, Mathf.Sin(a) * 0.42f);
                head.Builder.AddCrystal("GoldArmor", rp, 0.036f, 0.14f, 4, false, haloTilt * Quaternion.Euler(0f, -p * 60f, -90f));
            }

            // FOUR richly layered 7-feather black-and-gold angelic wings!
            var armL = MakePart(s, "ArmL", new Vector3(-0.40f, 1.44f, -0.04f));
            AddDetailedAngelicWing(armL.Builder, "ObsidianBoss", "GoldArmor", -1, span: 1.12f, height: 0.78f, upper: true);

            var armR = MakePart(s, "ArmR", new Vector3( 0.40f, 1.44f, -0.04f));
            AddDetailedAngelicWing(armR.Builder, "ObsidianBoss", "GoldArmor",  1, span: 1.12f, height: 0.78f, upper: true);

            var legL = MakePart(s, "LegL", new Vector3(-0.36f, 0.96f, -0.06f));
            AddDetailedAngelicWing(legL.Builder, "ObsidianBoss", "GoldArmor", -1, span: 0.86f, height: 0.62f, upper: false);

            var legR = MakePart(s, "LegR", new Vector3( 0.36f, 0.96f, -0.06f));
            AddDetailedAngelicWing(legR.Builder, "ObsidianBoss", "GoldArmor",  1, span: 0.86f, height: 0.62f, upper: false);

            return s;
        }
    }
}
#endif
