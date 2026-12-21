#if UNITY_EDITOR
using UnityEngine;

namespace ShadowRealms.Editor.ToonMidPoly
{
    /// <summary>
    /// Procedural Toon Mid-Poly geometry builders for all 13 defensive turrets in Shadow Realms.
    /// Every turret rests cleanly at y = 0 (BaseAnchor) and fits inside a ~0.88 x 0.88 footprint
    /// matching a 1x1 CellPrefab slot, with stylized beveled forms and a signature chibi operator.
    /// </summary>
    public static class ToonMidPolyTurretBuilder
    {
        // =====================================================================
        // SHARED CHIBI OPERATOR HELPER
        // =====================================================================
        private static void AddChibiOperator(
            MidPolyObjBuilder b,
            Vector3 feetPos,
            string bodyMat,
            string headMat,
            string hatMat,
            float scale = 1f,
            bool raisedArms = false,
            bool hooded = true,
            bool horned = false)
        {
            // Chunky tapered cloak/torso
            b.AddLathe(bodyMat, feetPos, new[]
            {
                (0.085f * scale, 0.00f),
                (0.095f * scale, 0.04f * scale),
                (0.072f * scale, 0.14f * scale),
                (0.062f * scale, 0.17f * scale)
            }, radialSegments: 10);

            // Round chibi head
            Vector3 headCenter = feetPos + Vector3.up * (0.225f * scale);
            b.AddIcosphere(headMat, headCenter, Vector3.one * (0.072f * scale), subdivisions: 2);

            // Hood / helmet dome
            if (hooded)
            {
                b.AddIcosphere(hatMat, headCenter + new Vector3(0f, 0.015f * scale, -0.015f * scale),
                    new Vector3(0.082f, 0.082f, 0.084f) * scale, subdivisions: 2);
                // Little pointy hood tip at back
                b.AddCrystal(hatMat, headCenter + new Vector3(0f, 0.03f * scale, -0.055f * scale),
                    0.045f * scale, 0.09f * scale, 5, false, Quaternion.Euler(-58f, 0f, 0f));
            }
            else
            {
                // Knight/engineer helmet dome + brim
                b.AddIcosphere(hatMat, headCenter + Vector3.up * (0.022f * scale),
                    new Vector3(0.084f, 0.072f, 0.084f) * scale, subdivisions: 2);
                b.AddLathe(hatMat, headCenter + Vector3.up * (0.01f * scale), new[]
                {
                    (0.092f * scale, 0f),
                    (0.092f * scale, 0.018f * scale)
                }, radialSegments: 12);
            }

            if (horned)
            {
                for (int s = -1; s <= 1; s += 2)
                {
                    b.AddCrystal(hatMat, headCenter + new Vector3(s * 0.055f * scale, 0.055f * scale, 0f),
                        0.022f * scale, 0.075f * scale, 5, false, Quaternion.Euler(0f, 0f, -s * 28f));
                }
            }

            // Little stubby chibi arms
            for (int s = -1; s <= 1; s += 2)
            {
                Vector3 shoulder = feetPos + new Vector3(s * 0.078f * scale, 0.135f * scale, 0.01f * scale);
                Vector3 hand = raisedArms
                    ? feetPos + new Vector3(s * 0.13f * scale, 0.255f * scale, 0.04f * scale)
                    : feetPos + new Vector3(s * 0.095f * scale, 0.105f * scale, 0.09f * scale);
                b.AddSweepTube(bodyMat, new[] { shoulder, hand }, new[] { 0.028f * scale, 0.024f * scale }, 7);
            }
        }

        // =====================================================================
        // 1. BASIC TURRET (Submeshes: Stone, CyanGlow, Steel, Rust, DarkSteel, Gold)
        // =====================================================================
        public static MidPolyObjBuilder BuildBasic()
        {
            var b = new MidPolyObjBuilder();

            // Chunky stone pedestal + 4 stubby corner buttress feet
            b.AddLathe("Stone", Vector3.zero, new[]
            {
                (0.41f, 0.00f),
                (0.42f, 0.06f),
                (0.38f, 0.24f),
                (0.35f, 0.28f)
            }, radialSegments: 8, angleOffsetRad: Mathf.PI / 8f);

            for (int i = 0; i < 4; i++)
            {
                float ang = (i * 90f + 45f) * Mathf.Deg2Rad;
                Vector3 pos = new Vector3(Mathf.Cos(ang) * 0.36f, 0.13f, Mathf.Sin(ang) * 0.36f);
                b.AddBeveledBox("Stone", pos, new Vector3(0.16f, 0.25f, 0.16f), 0.03f, 2, Quaternion.Euler(0f, -i * 90f - 45f, 0f));
            }

            // Glowing cyan energy collar ring
            b.AddLathe("CyanGlow", Vector3.zero, new[]
            {
                (0.33f, 0.27f),
                (0.36f, 0.31f),
                (0.36f, 0.35f),
                (0.32f, 0.37f)
            }, radialSegments: 18);

            // Riveted steel hemispherical war dome
            b.AddLathe("Steel", Vector3.zero, new[]
            {
                (0.32f, 0.36f),
                (0.33f, 0.44f),
                (0.31f, 0.56f),
                (0.25f, 0.67f),
                (0.16f, 0.74f),
                (0.11f, 0.75f)
            }, radialSegments: 16);

            // Warm-rust armor patch plates & rim rivets
            for (int i = 0; i < 4; i++)
            {
                float ang = (i * 90f + 30f) * Mathf.Deg2Rad;
                Vector3 p = new Vector3(Mathf.Cos(ang) * 0.295f, 0.52f, Mathf.Sin(ang) * 0.295f);
                b.AddBeveledBox("Rust", p, new Vector3(0.05f, 0.13f, 0.11f), 0.012f, 2, Quaternion.Euler(0f, -i * 90f - 30f, 22f));
            }

            // Oversized chunky cannon barrel pointing +Z
            b.AddLathe("DarkSteel", new Vector3(0f, 0.54f, 0.22f), new[]
            {
                (0.11f, 0.00f),
                (0.115f, 0.10f),
                (0.095f, 0.14f),
                (0.105f, 0.38f),
                (0.130f, 0.42f),
                (0.130f, 0.48f),
                (0.080f, 0.48f),
                (0.075f, 0.40f)
            }, radialSegments: 14, rotation: Quaternion.Euler(90f, 0f, 0f));

            // Tiny knight gunner peeking out top hatch
            AddChibiOperator(b, new Vector3(0f, 0.69f, -0.02f), "Steel", "Gold", "Steel", scale: 0.95f, raisedArms: false, hooded: false);

            return b;
        }

        // =====================================================================
        // 2. BALLISTA (Submeshes: Stone, Wood, WoodDark, CrimsonCloth, Steel, CyanGlow, GreenCloak)
        // =====================================================================
        public static MidPolyObjBuilder BuildBallista()
        {
            var b = new MidPolyObjBuilder();

            // 4 stone footing blocks + chunky timber tower legs & X-braces
            for (int sx = -1; sx <= 1; sx += 2)
            {
                for (int sz = -1; sz <= 1; sz += 2)
                {
                    b.AddBeveledBox("Stone", new Vector3(sx * 0.30f, 0.07f, sz * 0.30f), new Vector3(0.17f, 0.14f, 0.17f), 0.028f, 2);
                    b.AddBeveledBox("Wood",  new Vector3(sx * 0.29f, 0.46f, sz * 0.29f), new Vector3(0.11f, 0.72f, 0.11f), 0.02f, 2);
                }
            }

            // Cross braces on all 4 faces
            for (int side = 0; side < 4; side++)
            {
                Quaternion rot = Quaternion.Euler(0f, side * 90f, 0f);
                b.AddBeveledBox("WoodDark", rot * new Vector3(0f, 0.44f, 0.29f), new Vector3(0.62f, 0.07f, 0.06f), 0.015f, 2, rot * Quaternion.Euler(0f, 0f, 38f));
                b.AddBeveledBox("WoodDark", rot * new Vector3(0f, 0.44f, 0.29f), new Vector3(0.62f, 0.07f, 0.06f), 0.015f, 2, rot * Quaternion.Euler(0f, 0f, -38f));
            }

            // Platform deck & low rails
            b.AddBeveledBox("Wood", new Vector3(0f, 0.80f, 0f), new Vector3(0.76f, 0.10f, 0.76f), 0.025f, 2);
            b.AddBeveledBox("WoodDark", new Vector3(0f, 0.90f, -0.34f), new Vector3(0.72f, 0.10f, 0.07f), 0.018f, 2);
            b.AddBeveledBox("WoodDark", new Vector3(-0.34f, 0.90f, 0f), new Vector3(0.07f, 0.10f, 0.62f), 0.018f, 2);
            b.AddBeveledBox("WoodDark", new Vector3( 0.34f, 0.90f, 0f), new Vector3(0.07f, 0.10f, 0.62f), 0.018f, 2);

            // Draped crimson banners on front & sides
            b.AddBeveledBox("CrimsonCloth", new Vector3(0f, 0.63f, 0.37f), new Vector3(0.24f, 0.30f, 0.04f), 0.012f, 2);
            b.AddBeveledBox("CrimsonCloth", new Vector3(-0.37f, 0.66f, 0f), new Vector3(0.04f, 0.26f, 0.22f), 0.012f, 2);
            b.AddBeveledBox("CrimsonCloth", new Vector3( 0.37f, 0.66f, 0f), new Vector3(0.04f, 0.26f, 0.22f), 0.012f, 2);

            // Mounted heavy siege ballista crossbow on deck
            b.AddBeveledBox("WoodDark", new Vector3(0f, 0.96f, 0.06f), new Vector3(0.14f, 0.12f, 0.56f), 0.025f, 2);
            for (int s = -1; s <= 1; s += 2)
            {
                Vector3[] arm =
                {
                    new Vector3(s * 0.06f, 0.98f, 0.26f),
                    new Vector3(s * 0.24f, 0.99f, 0.22f),
                    new Vector3(s * 0.42f, 1.00f, 0.10f)
                };
                b.AddSweepTube("Wood", arm, new[] { 0.045f, 0.038f, 0.026f }, 8);
                // Bowstring back to stock
                b.AddSweepTube("Steel", new[] { arm[2], new Vector3(0f, 0.99f, -0.14f) }, new[] { 0.012f, 0.012f }, 6);
            }
            // Heavy bolt with glowing cyan crystal arrowhead
            b.AddLathe("Steel", new Vector3(0f, 1.03f, -0.12f), new[] { (0.022f, 0f), (0.022f, 0.50f) }, 8, rotation: Quaternion.Euler(90f, 0f, 0f));
            b.AddCrystal("CyanGlow", new Vector3(0f, 1.03f, 0.36f), 0.055f, 0.18f, 4, false, Quaternion.Euler(90f, 0f, 0f));

            // Hooded archer operator
            AddChibiOperator(b, new Vector3(-0.14f, 0.85f, -0.14f), "GreenCloak", "Wood", "WoodDark", scale: 0.92f, raisedArms: false, hooded: true);

            return b;
        }

        // =====================================================================
        // 3. SNIPER TURRET (Submeshes: Stone, Wood, WoodDark, CrimsonCloth, DarkSteel, Brass, GreenCloak)
        // =====================================================================
        public static MidPolyObjBuilder BuildSniper()
        {
            var b = new MidPolyObjBuilder();

            // Stone lower tower base + timber-framed upper watchtower
            b.AddBeveledBox("Stone", new Vector3(0f, 0.22f, 0f), new Vector3(0.66f, 0.44f, 0.66f), 0.04f, 3);
            b.AddBeveledBox("WoodDark", new Vector3(0f, 0.16f, 0.33f), new Vector3(0.20f, 0.28f, 0.05f), 0.015f, 2); // Door
            b.AddBeveledBox("Wood", new Vector3(0f, 0.66f, 0f), new Vector3(0.56f, 0.48f, 0.56f), 0.035f, 2);

            // Corner vertical posts & flared top observation deck
            for (int sx = -1; sx <= 1; sx += 2)
                for (int sz = -1; sz <= 1; sz += 2)
                    b.AddBeveledBox("WoodDark", new Vector3(sx * 0.28f, 0.66f, sz * 0.28f), new Vector3(0.08f, 0.52f, 0.08f), 0.015f, 2);

            b.AddBeveledBox("Wood", new Vector3(0f, 0.95f, 0f), new Vector3(0.74f, 0.10f, 0.74f), 0.025f, 2);
            b.AddBeveledBox("WoodDark", new Vector3(0f, 1.07f, -0.33f), new Vector3(0.72f, 0.14f, 0.07f), 0.018f, 2);
            b.AddBeveledBox("WoodDark", new Vector3(-0.33f, 1.07f, 0f), new Vector3(0.07f, 0.14f, 0.60f), 0.018f, 2);
            b.AddBeveledBox("WoodDark", new Vector3( 0.33f, 1.07f, 0f), new Vector3(0.07f, 0.14f, 0.60f), 0.018f, 2);

            // Tall flag mast + fluttering crimson pennant
            b.AddLathe("WoodDark", new Vector3(-0.28f, 0.98f, -0.28f), new[] { (0.028f, 0f), (0.022f, 0.56f) }, 8);
            b.AddBeveledBox("CrimsonCloth", new Vector3(-0.28f, 1.42f, -0.44f), new Vector3(0.035f, 0.15f, 0.32f), 0.01f, 2, Quaternion.Euler(0f, 14f, 0f));

            // Side arrow quiver
            b.AddLathe("WoodDark", new Vector3(0.32f, 0.56f, 0.05f), new[] { (0.06f, 0f), (0.08f, 0.28f) }, 10, rotation: Quaternion.Euler(0f, 0f, -15f));

            // Long precision arcane sniper rifle + brass scope pointing +Z
            b.AddBeveledBox("WoodDark", new Vector3(0.05f, 1.14f, 0.06f), new Vector3(0.08f, 0.09f, 0.36f), 0.018f, 2);
            b.AddLathe("DarkSteel", new Vector3(0.05f, 1.16f, 0.16f), new[]
            {
                (0.035f, 0.00f), (0.030f, 0.44f), (0.044f, 0.48f), (0.044f, 0.54f), (0.022f, 0.54f)
            }, 10, rotation: Quaternion.Euler(90f, 0f, 0f));
            b.AddLathe("Brass", new Vector3(0.05f, 1.22f, 0.08f), new[] { (0.032f, 0f), (0.026f, 0.14f), (0.038f, 0.22f) }, 10, rotation: Quaternion.Euler(90f, 0f, 0f));

            // Green-hooded sharpshooter operator
            AddChibiOperator(b, new Vector3(-0.04f, 1.00f, -0.10f), "GreenCloak", "Brass", "GreenCloak", scale: 0.92f, raisedArms: false, hooded: true);

            return b;
        }

        // =====================================================================
        // 4. MORTAR (Submeshes: Earth, StoneDark, Brass, DarkSteel, LavaGlow, Wood)
        // =====================================================================
        public static MidPolyObjBuilder BuildMortar()
        {
            var b = new MidPolyObjBuilder();

            // Chunky rounded earthen boulders around base
            for (int i = 0; i < 8; i++)
            {
                float ang = i * 45f * Mathf.Deg2Rad;
                Vector3 p = new Vector3(Mathf.Cos(ang) * 0.37f, 0.09f, Mathf.Sin(ang) * 0.37f);
                b.AddIcosphere("Earth", p, new Vector3(0.16f, 0.11f, 0.15f), 2, null, 0.18f, i + 1);
            }

            // Stocky volcanic-stone siege bunker cylinder
            b.AddLathe("StoneDark", Vector3.zero, new[]
            {
                (0.40f, 0.00f),
                (0.41f, 0.10f),
                (0.37f, 0.36f),
                (0.34f, 0.40f)
            }, radialSegments: 10);

            // Riveted bronze-brass collar ring
            b.AddLathe("Brass", Vector3.zero, new[]
            {
                (0.37f, 0.35f),
                (0.39f, 0.39f),
                (0.39f, 0.45f),
                (0.34f, 0.46f)
            }, radialSegments: 14);

            // Thick angled mortar cannon tube pointing up-forward (+Z, +Y)
            Quaternion mortarRot = Quaternion.Euler(46f, 0f, 0f);
            b.AddLathe("DarkSteel", new Vector3(0f, 0.46f, -0.04f), new[]
            {
                (0.22f, 0.00f),
                (0.24f, 0.12f),
                (0.20f, 0.38f),
                (0.21f, 0.48f)
            }, radialSegments: 16, rotation: mortarRot);

            // Wide brass muzzle rim & glowing molten mouth
            b.AddLathe("Brass", new Vector3(0f, 0.46f, -0.04f), new[]
            {
                (0.20f, 0.46f),
                (0.25f, 0.50f),
                (0.25f, 0.59f),
                (0.16f, 0.59f),
                (0.15f, 0.50f)
            }, radialSegments: 16, rotation: mortarRot);

            b.AddIcosphere("LavaGlow", new Vector3(0f, 0.78f, 0.29f), new Vector3(0.14f, 0.14f, 0.14f), 2);

            // Cheerful helmeted bombardier operator beside the mortar
            AddChibiOperator(b, new Vector3(0.22f, 0.44f, -0.14f), "Wood", "Brass", "Brass", scale: 0.90f, raisedArms: true, hooded: false);

            return b;
        }

        // =====================================================================
        // 5. FIRE TURRET (Submeshes: StoneDark, Obsidian, LavaGlow, OrangeCloak)
        // =====================================================================
        public static MidPolyObjBuilder BuildFire()
        {
            var b = new MidPolyObjBuilder();

            // Rocky volcanic boulder ring at base
            for (int i = 0; i < 8; i++)
            {
                float ang = i * 45f * Mathf.Deg2Rad;
                Vector3 p = new Vector3(Mathf.Cos(ang) * 0.36f, 0.11f, Mathf.Sin(ang) * 0.36f);
                b.AddIcosphere("StoneDark", p, new Vector3(0.16f, 0.13f, 0.15f), 2, null, 0.22f, i + 20);
            }

            // Inner glowing molten magma core column (peeks out through vertical stone slabs!)
            b.AddLathe("LavaGlow", Vector3.zero, new[]
            {
                (0.31f, 0.04f),
                (0.29f, 0.45f),
                (0.27f, 0.76f)
            }, radialSegments: 14);

            // 6 chunky fractured obsidian armor plates wrapping the magma tower
            for (int i = 0; i < 6; i++)
            {
                float ang = i * 60f * Mathf.Deg2Rad;
                Vector3 p = new Vector3(Mathf.Cos(ang) * 0.28f, 0.40f, Mathf.Sin(ang) * 0.28f);
                b.AddBeveledBox("Obsidian", p, new Vector3(0.11f, 0.68f, 0.23f), 0.025f, 2, Quaternion.Euler(0f, -i * 60f, 5f));
            }

            // Top stone platform + battlements
            b.AddLathe("Obsidian", Vector3.zero, new[]
            {
                (0.32f, 0.72f),
                (0.36f, 0.78f),
                (0.36f, 0.85f),
                (0.33f, 0.87f)
            }, radialSegments: 12);

            for (int i = 0; i < 6; i++)
            {
                float ang = (i * 60f + 30f) * Mathf.Deg2Rad;
                Vector3 p = new Vector3(Mathf.Cos(ang) * 0.31f, 0.92f, Mathf.Sin(ang) * 0.31f);
                b.AddBeveledBox("StoneDark", p, new Vector3(0.11f, 0.12f, 0.14f), 0.02f, 2, Quaternion.Euler(0f, -i * 60f - 30f, 0f));
            }

            // Glowing fiery rune disc on top deck
            b.AddLathe("LavaGlow", Vector3.zero, new[] { (0.20f, 0.87f), (0.20f, 0.895f) }, 16);

            // Pyromancer chibi operator raising both arms with fire orbs!
            AddChibiOperator(b, new Vector3(0f, 0.89f, 0f), "OrangeCloak", "LavaGlow", "OrangeCloak", scale: 1.0f, raisedArms: true, hooded: true);
            b.AddIcosphere("LavaGlow", new Vector3(-0.14f, 1.18f, 0.04f), Vector3.one * 0.052f, 1);
            b.AddIcosphere("LavaGlow", new Vector3( 0.14f, 1.18f, 0.04f), Vector3.one * 0.052f, 1);

            return b;
        }

        // =====================================================================
        // 6. TESLA TURRET (Submeshes: Steel, CreamStone, ElectricGlow, Brass, YellowSuit)
        // =====================================================================
        public static MidPolyObjBuilder BuildTesla()
        {
            var b = new MidPolyObjBuilder();

            // Stepped circular platform with glowing yellow conduit bands
            b.AddLathe("Steel", Vector3.zero, new[]
            {
                (0.44f, 0.00f), (0.44f, 0.12f), (0.37f, 0.15f), (0.37f, 0.25f), (0.28f, 0.28f)
            }, radialSegments: 16);

            b.AddLathe("ElectricGlow", Vector3.zero, new[]
            {
                (0.45f, 0.04f), (0.45f, 0.09f)
            }, radialSegments: 16, capBottom: false, capTop: false);

            b.AddLathe("ElectricGlow", Vector3.zero, new[]
            {
                (0.38f, 0.17f), (0.38f, 0.22f)
            }, radialSegments: 16, capBottom: false, capTop: false);

            b.AddLathe("CreamStone", Vector3.zero, new[]
            {
                (0.30f, 0.27f), (0.30f, 0.36f), (0.27f, 0.38f)
            }, radialSegments: 16);

            // Central tall 5-ring tapered Tesla coil
            b.AddLathe("Steel", new Vector3(0f, 0.37f, 0f), new[]
            {
                (0.085f, 0.00f), (0.060f, 0.56f)
            }, radialSegments: 12);

            for (int r = 0; r < 5; r++)
            {
                float y = 0.44f + r * 0.105f;
                float rad = Mathf.Lerp(0.175f, 0.095f, r / 4f);
                b.AddLathe("Brass", new Vector3(0f, y, 0f), new[]
                {
                    (rad * 0.80f, -0.025f), (rad, 0f), (rad, 0.032f), (rad * 0.80f, 0.052f)
                }, radialSegments: 16);
            }

            // Glowing electric plasma sphere crowning the coil
            b.AddIcosphere("ElectricGlow", new Vector3(0f, 1.03f, 0f), Vector3.one * 0.115f, 2);

            // Yellow-suited goggled engineer operator
            AddChibiOperator(b, new Vector3(0.19f, 0.36f, 0.12f), "YellowSuit", "CreamStone", "YellowSuit", scale: 0.90f, raisedArms: false, hooded: false);

            return b;
        }

        // =====================================================================
        // 7. ENERGY TURRET / GENERATOR
        // IMPORTANT: Submesh 0 = WhiteCeramic, Submesh 1 = EnergyCore (swapped by TurretEnergyMaterialSwitcher!),
        //            Submesh 2 = Steel, Submesh 3 = PurpleCloak
        // =====================================================================
        public static MidPolyObjBuilder BuildEnergy()
        {
            var b = new MidPolyObjBuilder();

            // Submesh 0: Sleek white ceramic reactor cylinder
            b.AddLathe("WhiteCeramic", Vector3.zero, new[]
            {
                (0.34f, 0.04f),
                (0.36f, 0.10f),
                (0.35f, 0.72f),
                (0.32f, 0.78f)
            }, radialSegments: 16);

            // Submesh 1: EnergyCore (dynamically swapped Blue <-> Red by TurretEnergyMaterialSwitcher!)
            b.AddLathe("EnergyCore", Vector3.zero, new[]
            {
                (0.365f, 0.12f), (0.365f, 0.18f)
            }, radialSegments: 16, capBottom: false, capTop: false);

            b.AddLathe("EnergyCore", Vector3.zero, new[]
            {
                (0.355f, 0.65f), (0.355f, 0.73f)
            }, radialSegments: 16, capBottom: false, capTop: false);

            b.AddIcosphere("EnergyCore", new Vector3(0f, 0.96f, 0f), Vector3.one * 0.155f, 2);

            // Submesh 2: Chunky gunmetal steel buttress fins & base collar
            b.AddLathe("Steel", Vector3.zero, new[]
            {
                (0.41f, 0.00f), (0.41f, 0.07f), (0.36f, 0.10f)
            }, radialSegments: 16);

            for (int i = 0; i < 6; i++)
            {
                float ang = i * 60f * Mathf.Deg2Rad;
                Vector3 p = new Vector3(Mathf.Cos(ang) * 0.37f, 0.42f, Mathf.Sin(ang) * 0.37f);
                b.AddBeveledBox("Steel", p, new Vector3(0.09f, 0.76f, 0.10f), 0.02f, 2, Quaternion.Euler(0f, -i * 60f, 0f));
            }

            // Submesh 3: Cute purple-hooded arcane mage channeling the core
            AddChibiOperator(b, new Vector3(0f, 0.78f, -0.20f), "PurpleCloak", "WhiteCeramic", "PurpleCloak", scale: 0.92f, raisedArms: true, hooded: true);

            return b;
        }

        // =====================================================================
        // 8. GUILLOTINE (Submeshes: WoodDark, Wood, Steel, BurgundyCloth, IceBlade, TealCloak)
        // =====================================================================
        public static MidPolyObjBuilder BuildGuillotine()
        {
            var b = new MidPolyObjBuilder();

            // Dark-wood scaffold platform & legs
            for (int sx = -1; sx <= 1; sx += 2)
                for (int sz = -1; sz <= 1; sz += 2)
                    b.AddBeveledBox("WoodDark", new Vector3(sx * 0.32f, 0.24f, sz * 0.32f), new Vector3(0.11f, 0.48f, 0.11f), 0.02f, 2);

            b.AddBeveledBox("Wood", new Vector3(0f, 0.50f, 0f), new Vector3(0.80f, 0.10f, 0.80f), 0.025f, 2);

            // Corner iron spikes & draped burgundy banners
            for (int sx = -1; sx <= 1; sx += 2)
                for (int sz = -1; sz <= 1; sz += 2)
                    b.AddCrystal("Steel", new Vector3(sx * 0.35f, 0.55f, sz * 0.35f), 0.045f, 0.15f, 4);

            b.AddBeveledBox("BurgundyCloth", new Vector3(0f, 0.34f, 0.39f), new Vector3(0.28f, 0.28f, 0.04f), 0.01f, 2);
            b.AddBeveledBox("BurgundyCloth", new Vector3(-0.39f, 0.36f, 0f), new Vector3(0.04f, 0.24f, 0.24f), 0.01f, 2);

            // Towering guillotine upright rails & top crossbar
            b.AddBeveledBox("WoodDark", new Vector3(-0.22f, 1.00f, 0.06f), new Vector3(0.09f, 0.94f, 0.10f), 0.02f, 2);
            b.AddBeveledBox("WoodDark", new Vector3( 0.22f, 1.00f, 0.06f), new Vector3(0.09f, 0.94f, 0.10f), 0.02f, 2);
            b.AddBeveledBox("Wood",     new Vector3( 0.00f, 1.44f, 0.06f), new Vector3(0.58f, 0.12f, 0.13f), 0.025f, 2);
            b.AddBeveledBox("WoodDark", new Vector3( 0.00f, 0.64f, 0.06f), new Vector3(0.38f, 0.16f, 0.09f), 0.02f, 2); // Stocks block

            // Gleaming oversized slanted icy-steel executioner blade suspended near top
            b.AddBeveledBox("IceBlade", new Vector3(0f, 1.18f, 0.06f), new Vector3(0.34f, 0.26f, 0.035f), 0.01f, 2, Quaternion.Euler(0f, 0f, -12f));

            // Teal-hooded executioner operator
            AddChibiOperator(b, new Vector3(-0.26f, 0.55f, -0.18f), "TealCloak", "Steel", "TealCloak", scale: 0.92f, raisedArms: false, hooded: true);

            return b;
        }

        // =====================================================================
        // 9. PURIFIER (Submeshes: IvoryStone, Gold, SunGlow)
        // =====================================================================
        public static MidPolyObjBuilder BuildPurifier()
        {
            var b = new MidPolyObjBuilder();

            // Stepped ivory-and-gold sacred temple pedestal
            b.AddBeveledBox("IvoryStone", new Vector3(0f, 0.10f, 0f), new Vector3(0.84f, 0.20f, 0.84f), 0.035f, 2);
            b.AddBeveledBox("Gold",       new Vector3(0f, 0.22f, 0f), new Vector3(0.76f, 0.06f, 0.76f), 0.02f, 2);
            b.AddBeveledBox("IvoryStone", new Vector3(0f, 0.36f, 0f), new Vector3(0.68f, 0.24f, 0.68f), 0.035f, 2);
            b.AddBeveledBox("Gold",       new Vector3(0f, 0.50f, 0f), new Vector3(0.58f, 0.07f, 0.58f), 0.02f, 2);

            // Glowing sun medallions on all 4 sides
            for (int side = 0; side < 4; side++)
            {
                Quaternion rot = Quaternion.Euler(0f, side * 90f, 0f);
                b.AddIcosphere("SunGlow", rot * new Vector3(0f, 0.36f, 0.34f), new Vector3(0.09f, 0.09f, 0.03f), 2);
            }

            // Sleek golden solar beam emitter cannon + halo ring
            b.AddBeveledBox("Gold", new Vector3(0f, 0.63f, 0f), new Vector3(0.24f, 0.22f, 0.28f), 0.03f, 2);
            b.AddLathe("Gold", new Vector3(0f, 0.78f, -0.10f), new[]
            {
                (0.11f, 0.00f), (0.14f, 0.12f), (0.10f, 0.42f), (0.14f, 0.52f), (0.13f, 0.58f)
            }, radialSegments: 14, rotation: Quaternion.Euler(82f, 0f, 0f));

            // Glowing solar emitter lens at cannon tip
            b.AddIcosphere("SunGlow", new Vector3(0f, 0.87f, 0.48f), Vector3.one * 0.11f, 2);

            // Golden-robed light acolyte operator
            AddChibiOperator(b, new Vector3(0f, 0.54f, -0.22f), "IvoryStone", "SunGlow", "Gold", scale: 0.90f, raisedArms: false, hooded: true);

            return b;
        }

        // =====================================================================
        // 10. REAPER (Submeshes: Obsidian, DeepPurple, VioletGlow, DarkSteel, SilverBlade)
        // =====================================================================
        public static MidPolyObjBuilder BuildReaper()
        {
            var b = new MidPolyObjBuilder();

            // Spiked obsidian base
            b.AddLathe("Obsidian", Vector3.zero, new[]
            {
                (0.43f, 0.00f), (0.43f, 0.08f), (0.37f, 0.28f), (0.34f, 0.32f)
            }, radialSegments: 8, angleOffsetRad: Mathf.PI / 8f);

            // Electric violet energy ring
            b.AddLathe("VioletGlow", Vector3.zero, new[]
            {
                (0.34f, 0.31f), (0.37f, 0.35f), (0.37f, 0.39f), (0.33f, 0.41f)
            }, radialSegments: 18);

            // Sinister deep-purple war dome
            b.AddLathe("DeepPurple", Vector3.zero, new[]
            {
                (0.32f, 0.40f), (0.33f, 0.50f), (0.30f, 0.62f), (0.23f, 0.72f), (0.14f, 0.77f)
            }, radialSegments: 14);

            // Heavy obsidian cannon barrel pointing +Z
            b.AddLathe("DarkSteel", new Vector3(0f, 0.58f, 0.20f), new[]
            {
                (0.11f, 0.00f), (0.10f, 0.36f), (0.135f, 0.42f), (0.135f, 0.49f), (0.08f, 0.49f)
            }, radialSegments: 12, rotation: Quaternion.Euler(90f, 0f, 0f));

            // Twin dramatic curved silver scythe blades jutting from left & right sides
            for (int s = -1; s <= 1; s += 2)
            {
                Vector3[] shaft =
                {
                    new Vector3(s * 0.26f, 0.54f, -0.02f),
                    new Vector3(s * 0.44f, 0.68f,  0.02f),
                    new Vector3(s * 0.52f, 0.56f,  0.14f),
                    new Vector3(s * 0.50f, 0.36f,  0.22f)
                };
                b.AddSweepTube("SilverBlade", shaft, new[] { 0.032f, 0.052f, 0.044f, 0.012f }, 7);
            }

            // Horned shadowy reaper chibi gunner
            AddChibiOperator(b, new Vector3(0f, 0.73f, -0.06f), "DeepPurple", "VioletGlow", "Obsidian", scale: 0.94f, raisedArms: false, hooded: false, horned: true);

            return b;
        }

        // =====================================================================
        // 11. RIFT CANNON (Submeshes: Obsidian, Amethyst, MagentaGlow, VioletGlow)
        // =====================================================================
        public static MidPolyObjBuilder BuildRiftCannon()
        {
            var b = new MidPolyObjBuilder();

            // Stepped Other-World amethyst & obsidian circular platform
            b.AddLathe("Obsidian", Vector3.zero, new[]
            {
                (0.45f, 0.00f), (0.45f, 0.11f), (0.37f, 0.14f), (0.37f, 0.24f), (0.28f, 0.28f)
            }, radialSegments: 12);

            b.AddLathe("Amethyst", Vector3.zero, new[]
            {
                (0.30f, 0.27f), (0.30f, 0.36f), (0.27f, 0.39f)
            }, radialSegments: 12);

            // Glowing dimensional rune ring on base step
            b.AddLathe("MagentaGlow", Vector3.zero, new[]
            {
                (0.39f, 0.135f), (0.39f, 0.165f)
            }, radialSegments: 16, capBottom: false, capTop: false);

            // Heavy crystalline rift cannon cradle & barrel pointing +Z
            b.AddBeveledBox("Amethyst", new Vector3(0f, 0.54f, 0f), new Vector3(0.28f, 0.32f, 0.32f), 0.035f, 2);
            b.AddLathe("Amethyst", new Vector3(0f, 0.68f, -0.06f), new[]
            {
                (0.12f, 0.00f), (0.15f, 0.14f), (0.14f, 0.44f), (0.17f, 0.50f)
            }, radialSegments: 8, rotation: Quaternion.Euler(84f, 0f, 0f));

            // Glowing floating void rift crystal jutting from the cannon muzzle
            b.AddCrystal("MagentaGlow", new Vector3(0f, 0.74f, 0.44f), 0.105f, 0.36f, 6, true, Quaternion.Euler(84f, 0f, 0f));
            b.AddCrystal("VioletGlow",  new Vector3(-0.14f, 0.80f, 0.28f), 0.045f, 0.16f, 5, true, Quaternion.Euler(65f, -20f, 15f));
            b.AddCrystal("VioletGlow",  new Vector3( 0.14f, 0.80f, 0.28f), 0.045f, 0.16f, 5, true, Quaternion.Euler(65f,  20f, -15f));

            // Lavender-robed void wizard operator
            AddChibiOperator(b, new Vector3(0f, 0.70f, -0.18f), "Amethyst", "MagentaGlow", "Amethyst", scale: 0.90f, raisedArms: true, hooded: true);

            return b;
        }

        // =====================================================================
        // 12. WAR BANNER (Submeshes: Sandstone, Brass, WoodDark, CrimsonCloth, Gold, GoldGlow, Steel)
        // =====================================================================
        public static MidPolyObjBuilder BuildWarBanner()
        {
            var b = new MidPolyObjBuilder();

            // Glowing golden aura ring around the base
            b.AddLathe("GoldGlow", Vector3.zero, new[]
            {
                (0.47f, 0.01f), (0.47f, 0.045f), (0.42f, 0.045f), (0.42f, 0.01f)
            }, radialSegments: 24, capBottom: false, capTop: false);

            // Chunky sandstone miniature keep with battlements
            b.AddLathe("Sandstone", Vector3.zero, new[]
            {
                (0.41f, 0.00f), (0.41f, 0.08f), (0.36f, 0.42f), (0.34f, 0.45f)
            }, radialSegments: 10);

            for (int i = 0; i < 8; i++)
            {
                float ang = i * 45f * Mathf.Deg2Rad;
                Vector3 p = new Vector3(Mathf.Cos(ang) * 0.33f, 0.50f, Mathf.Sin(ang) * 0.33f);
                b.AddBeveledBox("Sandstone", p, new Vector3(0.11f, 0.12f, 0.13f), 0.02f, 2, Quaternion.Euler(0f, -i * 45f, 0f));
            }
            b.AddBeveledBox("Brass", new Vector3(0f, 0.17f, 0.36f), new Vector3(0.18f, 0.28f, 0.06f), 0.02f, 2);

            // Tall timber & brass standard pole with spearhead finial
            b.AddLathe("WoodDark", new Vector3(0f, 0.42f, 0f), new[] { (0.045f, 0f), (0.036f, 1.05f) }, 10);
            b.AddCrystal("Gold", new Vector3(0f, 1.44f, 0f), 0.065f, 0.22f, 4);
            b.AddBeveledBox("Brass", new Vector3(0f, 1.38f, 0f), new Vector3(0.24f, 0.05f, 0.05f), 0.012f, 2);

            // Waving crimson battle flag (3 stepped wavy panels) + golden emblem
            b.AddBeveledBox("CrimsonCloth", new Vector3(0.16f, 1.24f,  0.00f), new Vector3(0.28f, 0.28f, 0.035f), 0.01f, 2, Quaternion.Euler(0f,  6f, 0f));
            b.AddBeveledBox("CrimsonCloth", new Vector3(0.40f, 1.26f, -0.03f), new Vector3(0.26f, 0.24f, 0.035f), 0.01f, 2, Quaternion.Euler(0f, -10f, 3f));
            b.AddBeveledBox("CrimsonCloth", new Vector3(0.60f, 1.29f,  0.02f), new Vector3(0.18f, 0.16f, 0.030f), 0.01f, 2, Quaternion.Euler(0f,  12f, 6f));
            b.AddIcosphere("Gold", new Vector3(0.22f, 1.24f, 0.025f), new Vector3(0.07f, 0.07f, 0.02f), 1);

            // Plumed standard-bearer chibi knight
            AddChibiOperator(b, new Vector3(-0.18f, 0.45f, 0.12f), "CrimsonCloth", "Gold", "Steel", scale: 0.90f, raisedArms: true, hooded: false);

            return b;
        }

        // =====================================================================
        // 13. WARDEN (Submeshes: IceSteel, CyanGlow, Steel, Gold)
        // Note: WardenDome_Toon translucent bubble is attached as a child using ShieldDome_ToonMidPoly!
        // =====================================================================
        public static MidPolyObjBuilder BuildWarden()
        {
            var b = new MidPolyObjBuilder();

            // Chunky ice-steel bastion cylinder + 6 angular crystalline buttress ribs
            b.AddLathe("IceSteel", Vector3.zero, new[]
            {
                (0.40f, 0.00f), (0.40f, 0.10f), (0.35f, 0.62f), (0.37f, 0.68f), (0.34f, 0.72f)
            }, radialSegments: 12);

            for (int i = 0; i < 6; i++)
            {
                float ang = i * 60f * Mathf.Deg2Rad;
                Vector3 ribP = new Vector3(Mathf.Cos(ang) * 0.35f, 0.38f, Mathf.Sin(ang) * 0.35f);
                b.AddBeveledBox("IceSteel", ribP, new Vector3(0.10f, 0.74f, 0.12f), 0.022f, 2, Quaternion.Euler(0f, -i * 60f, 0f));

                Vector3 glowP = new Vector3(Mathf.Cos(ang) * 0.385f, 0.42f, Mathf.Sin(ang) * 0.385f);
                b.AddBeveledBox("CyanGlow", glowP, new Vector3(0.045f, 0.56f, 0.055f), 0.01f, 2, Quaternion.Euler(0f, -i * 60f, 0f));
            }

            // Glowing top bastion ring
            b.AddLathe("CyanGlow", Vector3.zero, new[] { (0.28f, 0.72f), (0.28f, 0.745f) }, 16);

            // Guardian chibi knight with round shield on top
            AddChibiOperator(b, new Vector3(0f, 0.73f, 0f), "IceSteel", "Gold", "IceSteel", scale: 0.98f, raisedArms: false, hooded: false);
            b.AddLathe("Steel", new Vector3(0.11f, 0.86f, 0.09f), new[]
            {
                (0.095f, 0f), (0.095f, 0.03f)
            }, radialSegments: 12, rotation: Quaternion.Euler(90f, 20f, 0f));

            return b;
        }
    }
}
#endif
