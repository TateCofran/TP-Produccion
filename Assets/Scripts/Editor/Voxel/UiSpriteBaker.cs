#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;

namespace ShadowRealms.Editor.Voxel
{
    /// <summary>
    /// Draws every UI material with blocks (one pixel per block) and saves it in Resources/UI.
    /// Same recipes as voxelUi.js in Enemy Studio, so both UIs look the same.
    /// </summary>
    public static class UiSpriteBaker
    {
        public const string Folder = "Assets/Resources/UI";
        private const int Tile = 24;
        private const int Edge = 5;

        private static readonly Dictionary<string, string> Glyphs = new()
        {
            ["Pause"] = "...........|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|...........",
            ["Play"] = "...........|..##.......|..####.....|..######...|..########.|..#########|..########.|..######...|..####.....|..##.......|...........",
            ["Swap"] = "......#....|......##...|.########..|.#########.|......##...|......#....|...#.......|..##.......|.#########.|..########.|...##......",
            ["Fork"] = "...........|.###...###.|.##.....##.|.#.#...#.#.|....#.#....|.....#.....|.....#.....|.....#.....|.....#.....|.....#.....|...........",
            ["Core"] = ".....#.....|....###....|...##+##...|..##+++##..|.##+++++##.|.#########.|.##+++++##.|..##+++##..|...##+##...|....###....|.....#.....",
            ["Close"] = "...........|.##.....##.|.###...###.|..###.###..|...#####...|....###....|...#####...|..###.###..|.###...###.|.##.....##.|...........",
            ["Lock"] = "...........|...#####...|..##...##..|..##...##..|..##...##..|.#########.|.####+####.|.####+####.|.####+####.|.#########.|...........",
            ["Gear"] = "....###....|.##.###.##.|.#########.|..###+###..|####+++####|###+...+###|####+++####|..###+###..|.#########.|.##.###.##.|....###....",
            ["Exit"] = "#######....|#.....#....|#..........|#......#...|#......##..|#..#######.|#......##..|#......#...|#..........|#.....#....|#######....",
            ["Skull"] = "...#####...|..#######..|.#########.|.##..#..##.|.##..#..##.|.#########.|..###.###..|...#####...|...#.#.#...|...#.#.#...|...........",
            ["Sword"] = ".........##|........###|.......###.|......###..|.....###...|.#..###....|.##.##.....|..###......|..####.....|.##..##....|##.........",
            ["Range"] = "....###....|..##...##..|.#.......#.|.#..###..#.|#..##.##..#|#..#...#..#|#..##.##..#|.#..###..#.|.#.......#.|..##...##..|....###....",
            ["Bolt"] = "......##...|.....###...|....###....|...###.....|..#######..|..#######..|.....###...|....###....|...###.....|...##......|..#........",
            ["Fire"] = ".....#.....|....##.....|....###..#.|.#.#####.#.|.#########.|.####+####.|.###+++###.|.##+++++##.|.##+++++##.|..##+++##..|...#####...",
            ["Snow"] = ".....#.....|..#..#..#..|...#.#.#...|....###....|.#..###..#.|###########|.#..###..#.|....###....|...#.#.#...|..#..#..#..|.....#.....",
            ["Shield"] = ".#########.|.##+++++##.|.##+++++##.|.##+++++##.|.##+++++##.|.##+++++##.|..##+++##..|..##+++##..|...##+##...|....###....|.....#.....",
            ["Poison"] = "...........|....##.....|...####....|...####....|..######.#.|..######.##|.###+##....|.##++##..#.|.##+###.##.|..#####.##.|...###.....",
            ["Clock"] = "...#####...|..##...##..|.##..#..##.|##...#...##|#....#....#|#....###..#|#.........#|##.......##|.##.....##.|..##...##..|...#####...",
            ["Cards"] = "...........|.######....|.#....#....|.#.#######.|.#.#+++++#.|.#.#+++++#.|.#.#+++++#.|.###+++++#.|...#+++++#.|...#######.|...........",
            ["Up"] = ".....#.....|....###....|...#####...|..#######..|.#########.|....###....|....###....|....###....|....###....|....###....|...........",
            ["Down"] = "...........|....###....|....###....|....###....|....###....|....###....|.#########.|..#######..|...#####...|....###....|.....#.....",
            ["Eye"] = "...........|...........|...#####...|.###...###.|##..###..##|#..##+##..#|##..###..##|.###...###.|...#####...|...........|...........",
            ["Crown"] = "...........|.#...#...#.|.#...#...#.|.##.###.##.|.#########.|.#########.|.#########.|...........|.#########.|.#########.|...........",
            ["Boot"] = "...####....|...####....|...####....|...####....|...#####...|...#######.|...########|.##########|.##########|...........|.##.##.##..",
            ["Fog"] = "...........|....####...|..#######..|.#########.|###########|...........|.+++++++++.|...........|..+++++++..|...........|...........",
            ["Tile"] = ".....#.....|...#####...|.####+####.|####+++####|.####+####.|+.#####.+..|++..#..++..|.+++.+++...|...+++.....|...........|...........",
            ["Turret"] = ".........##|......#####|..#######..|..#####....|...###.....|..#####....|.#########.|.##.....##.|.##.....##.|.#########.|###########",
            ["Target"] = ".....#.....|.....#.....|...#####...|..#..#..#..|..#.....#..|####.#.####|..#.....#..|..#..#..#..|...#####...|.....#.....|.....#.....",
            ["Sound"] = ".....#.....|....##..#..|...###...#.|######.#..#|######..#.#|######..#.#|######..#.#|######.#..#|...###...#.|....##..#..|.....#.....",
            ["Screen"] = "###########|#+++++++++#|#+++++++++#|#+++++++++#|#+++++++++#|#+++++++++#|###########|.....#.....|....###....|..#######..|...........",
            ["Check"] = "...........|.........##|........###|.......###.|......###..|##...###...|###.###....|.#####.....|..###......|...#.......|...........",
        };

        private static readonly Dictionary<char, string> Letters = new()
        {
            ['S'] = ".####|##...|##...|.###.|...##|...##|####.",
            ['H'] = "##.##|##.##|##.##|#####|##.##|##.##|##.##",
            ['A'] = ".###.|##.##|##.##|#####|##.##|##.##|##.##",
            ['D'] = "####.|##.##|##.##|##.##|##.##|##.##|####.",
            ['O'] = ".###.|##.##|##.##|##.##|##.##|##.##|.###.",
            ['W'] = "#...#|#...#|#...#|#.#.#|#.#.#|#####|.#.#.",
            ['R'] = "####.|##.##|##.##|####.|##.#.|##.##|##.##",
            ['E'] = "#####|##...|##...|####.|##...|##...|#####",
            ['L'] = "##...|##...|##...|##...|##...|##...|#####",
            ['M'] = "#...#|##.##|#####|#.#.#|#...#|#...#|#...#",
        };

        private static readonly Dictionary<string, string> Tones = new()
        {
            ["Mortal"] = "#4fa3ff", ["Shadow"] = "#ff4d6d", ["Threat"] = "#e5383b", ["Core"] = "#55dcf5",
            ["Gold"] = "#ffc733", ["Ink"] = "#f3efe2", ["Good"] = "#8fd64f", ["Dim"] = "#3a3950",
        };

        public static void Bake()
        {
            Directory.CreateDirectory(Folder);
            Slab("Slab", "#1d1b28", bricks: true);
            Slab("SlabGold", "#1d1b28", "#ffc733", true);
            Slab("SlabMortal", "#1d1b28", "#4fa3ff", true);
            Slab("SlabShadow", "#1d1b28", "#ff4d6d", true);
            Slab("Block", "#34324a");
            Slab("BlockHover", "#46435f");
            Slab("BlockGold", "#34324a", "#ffc733");
            Slab("BlockLocked", "#1a1824", depth: 1);
            Slab("Crate", "#4a3627", "#7a5a38", noise: 0.16f);
            Slab("Bone", "#f3efe2", depth: 1, noise: 0.04f);
            Slab("Gold", "#ffc733", noise: 0.1f);
            Slab("GoldHover", "#ffd766", noise: 0.08f);

            foreach (var (name, hex) in Tones) Cubes("Cube" + name, VoxelArt.Hex(hex));
            foreach (var name in new[] { "Core", "Dim", "Threat", "Gold" }) Crystal("Crystal" + name, VoxelArt.Hex(Tones[name]));

            Color rubber = VoxelArt.Hex("#3b3a4c"), orange = VoxelArt.Hex("#d98a2b"), wood = VoxelArt.Hex("#7a5a38");
            Save("BeltTop", 24, 3, (x, y) => VoxelArt.Shade(rubber, y == 0 ? (x % 8 < 2 ? 0.5f : 0.14f) : (x + y) % 8 < 2 ? 0.28f : -0.25f), repeat: true);
            Save("BeltBase", 24, 5, (x, y) =>
            {
                if (y == 0) return VoxelArt.Shade(orange, x % 12 < 1 ? -0.35f : 0.08f);
                float r = new Vector2(x % 12 - 5.5f, y - 2.5f).magnitude;
                return r < 0.8f ? orange : r < 2.2f ? VoxelArt.Shade(VoxelArt.Hex("#56536f"), y < 3 ? 0.18f : -0.1f) : y == 4 ? VoxelArt.Hex("#0b0a12") : VoxelArt.Shade(VoxelArt.Hex("#1d1b28"), -0.2f);
            }, repeat: true);
            Save("Plank", 24, 4, (x, y) => VoxelArt.Shade(wood, y == 0 ? 0.25f : y == 3 ? -0.6f : (x % 12 == 11 ? -0.4f : 0f) + (VoxelArt.Hash(x, y, 12) - 0.5f) * 0.18f - y * 0.08f), repeat: true);

            // Flat pieces with the stepped corner, tinted from code
            Save("Round", 3, 3, (x, y) => x != 1 && y != 1 ? Color.clear : Color.white, 1);
            Save("Frame", 7, 7, (x, y) =>
            {
                int dx = Mathf.Min(x, 6 - x), dy = Mathf.Min(y, 6 - y);
                return dx + dy == 0 ? Color.clear : dx == 0 || dy == 0 || dx + dy == 2 ? Color.white : Color.clear;
            }, 3);
            // Meter segment with its seam
            Save("Segment", 4, 4, (x, y) => y == 3 ? VoxelArt.Hex("#0b0a12") : Color.white, repeat: true);
            Save("White", 4, 4, (_, _) => Color.white);

            foreach (var (name, glyph) in Glyphs)
            {
                var rows = glyph.Split('|');
                Save(name, 11, 11, (x, y) => rows[y][x] == '#' ? Color.white : rows[y][x] == '+' ? new Color(1f, 1f, 1f, 0.5f) : Color.clear);
            }
            Essence("EssenceMortal", VoxelArt.Hex(Tones["Mortal"]), false);
            Essence("EssenceShadow", VoxelArt.Hex(Tones["Shadow"]), true);
            // Round stone behind the modifier rune
            Save("RuneStone", 20, 20, (x, y) => Mathf.Min(x, 19 - x) / 2 + Mathf.Min(y, 19 - y) / 2 < 3 ? Color.clear : Color.white);
            // Two links of the chain that holds the modifier cards, one seen from the front and one from the side
            Save("Chain", 5, 10, (x, y) =>
            {
                if (x == 2 && (y < 2 || y >= 4)) return VoxelArt.Hex("#6d6a86");
                if (y == 0 && x is > 0 and < 4 || x == 0 && y is > 0 and < 5) return VoxelArt.Hex("#8a87a5");
                return y == 5 && x is > 0 and < 4 || x == 4 && y is > 0 and < 5 ? VoxelArt.Hex("#56536f") : Color.clear;
            }, repeat: true);
            Logo();
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
            foreach (var (name, spec) in imports) Import(name, spec.border, spec.repeat);
            imports.Clear();
        }

        private static readonly Dictionary<string, (int border, bool repeat)> imports = new();

        /// <summary>Block with stepped corners, a light edge on top and its thickness below.</summary>
        private static void Slab(string name, string baseHex, string rimHex = null, bool bricks = false, int depth = 2, float noise = 0.05f)
        {
            const int n = Edge * 2 + Tile;
            Color body = VoxelArt.Hex(baseHex);
            Save(name, n, n, (x, y) =>
            {
                int dx = Mathf.Min(x, n - 1 - x), dy = Mathf.Min(y, n - 1 - y);
                if (dx + dy < 2) return Color.clear;
                int tx = (x - Edge + Tile) % Tile, ty = (y - Edge + Tile) % Tile;
                float k = (VoxelArt.Hash(tx, ty, 7) - 0.5f) * noise;
                if (bricks)
                {
                    int row = ty / 6, bx = (tx + row % 2 * 6) % Tile;
                    k += (VoxelArt.Hash(bx / 12, row, 3) - 0.5f) * 0.06f;
                    if (ty % 6 == 5 || bx % 12 == 11) k -= 0.16f;
                    else if (ty % 6 == 0) k += 0.025f;
                }
                if (y >= n - depth) k = -0.52f;
                else if (y == n - depth - 1) k -= 0.14f;
                else if (y == 0 || (dx + dy == 2 && y < n / 2)) k = 0.3f;
                else if (dx == 0) k = x == 0 ? 0.14f : -0.22f;
                bool onRim = rimHex != null && y < n - depth && (dx == 1 || y == 1 || y == n - depth - 1) && dx >= 1 && y >= 1 && dx + dy >= 3;
                return onRim ? VoxelArt.Shade(VoxelArt.Hex(rimHex), (VoxelArt.Hash(x, y, 5) - 0.5f) * 0.24f - (y > n / 2 ? 0.12f : 0f)) : VoxelArt.Shade(body, k);
            }, Edge);
        }

        /// <summary>Four different cubes in a row, so a long bar does not look copied.</summary>
        private static void Cubes(string name, Color color) => Save(name, 16, 4, (px, y) =>
        {
            int i = px / 4, x = px % 4;
            float tone = (VoxelArt.Hash(i, 1, 11) - 0.5f) * 0.24f;
            return VoxelArt.Shade(color, x == 3 ? -0.55f : y == 0 ? 0.42f : x == 0 ? 0.2f : y == 3 ? -0.28f : tone);
        }, repeat: true);

        private static void Crystal(string name, Color color) => Save(name, 6, 9, (x, y) =>
        {
            int half = Mathf.Min(3, y < 4 ? y + 1 : 9 - y);
            float dx = x - 2.5f;
            if (Mathf.Abs(dx) > half) return Color.clear;
            return VoxelArt.Shade(color, Mathf.Abs(dx) > half - 1 || y == 0 ? -0.6f : dx < 0f ? 0.35f - y * 0.03f : -0.12f - y * 0.03f);
        });

        /// <summary>Mortal is a solid crystal and Shadow a hollow ember, so they differ without color.</summary>
        private static void Essence(string name, Color color, bool hollow) => Save(name, 12, 13, (x, y) =>
        {
            int dx = x < 6 ? 5 - x : x - 6; // 0 in the middle
            float top = dx * 0.5f, mid = 6f - top;
            if (y < Mathf.FloorToInt(top) || y >= Mathf.CeilToInt(mid + 6.5f)) return Color.clear;
            bool upper = y < mid;
            float v = y - mid;
            if (hollow && (upper ? dx < 3 && y > top + 1f && y < mid - 1.4f : dx > 1 && dx < 5 && v > 1.4f && v < 5f)) return VoxelArt.Hex("#1b0a12");
            if (!hollow && !upper && x is 1 or 2 && v > 1.5f && v < 4f) return VoxelArt.Shade(color, 0.7f);
            return upper ? VoxelArt.Shade(color, 0.45f) : x < 6 ? color : VoxelArt.Shade(color, -0.4f);
        });

        /// <summary>Block letters with thickness: SHADOW burns on its side and REALMS is crystal.</summary>
        private static void Logo()
        {
            const int B = 13, D = 9, words = 35;
            int w = (words * 2 + 4) * B + D, h = 7 * B + D + 10;
            var pixels = new Color32[w * h];
            void Rect(float x0, int y0, int rw, int rh, Color c)
            {
                for (int y = y0; y < y0 + rh && y < h; y++)
                    for (int x = Mathf.RoundToInt(x0); x < x0 + rw && x < w; x++)
                    {
                        int at = (h - 1 - y) * w + x;
                        pixels[at] = c.a < 1f ? Color.Lerp(pixels[at], new Color(c.r, c.g, c.b), c.a) : c;
                    }
            }
            string[] text = { "SHADOW", "REALMS" };
            Color[] sides = { VoxelArt.Hex("#ff4d6d"), VoxelArt.Hex("#4fa3ff") };
            for (int pass = 0; pass < 2; pass++)
                for (int t = 0; t < 2; t++)
                    for (int i = 0; i < 6; i++)
                    {
                        var rows = Letters[text[t][i]].Split('|');
                        for (int y = 0; y < rows.Length; y++)
                            for (int x = 0; x < rows[y].Length; x++)
                            {
                                if (rows[y][x] != '#') continue;
                                int px = (t * (words + 4) + i * 6 + x) * B, py = y * B;
                                if (pass == 0)
                                {
                                    for (int d = D; d > 0; d--)
                                        Rect(px + d * 0.35f, py + d, B, B + (d == D ? 4 : 0), d == D ? VoxelArt.Hex("#0b0a12") : VoxelArt.Shade(sides[t], -0.12f - (float)d / D * 0.5f + (VoxelArt.Hash(x + i * 7, y, t) - 0.5f) * 0.2f));
                                    continue;
                                }
                                Rect(px, py, B, B, VoxelArt.Shade(VoxelArt.Hex("#ece4d2"), (VoxelArt.Hash(x + i * 5, y, t + 3) - 0.62f) * 0.2f));
                                Rect(px, py, B, 2, new Color(1f, 1f, 1f, 0.55f));
                                Rect(px, py + B - 2, B, 2, new Color(0.24f, 0.19f, 0.16f, 0.22f));
                            }
                    }
            Write("Logo", w, h, pixels);
            imports["Logo"] = (0, false);
        }

        private static void Save(string name, int w, int h, Func<int, int, Color> color, int border = 0, bool repeat = false)
        {
            var pixels = new Color32[w * h];
            for (int y = 0; y < h; y++)
                for (int x = 0; x < w; x++) pixels[(h - 1 - y) * w + x] = color(x, y);
            Write(name, w, h, pixels);
            imports[name] = (border, repeat);
        }

        private static void Write(string name, int w, int h, Color32[] pixels)
        {
            var tex = new Texture2D(w, h, TextureFormat.RGBA32, false);
            tex.SetPixels32(pixels);
            File.WriteAllBytes($"{Folder}/{name}.png", tex.EncodeToPNG());
            UnityEngine.Object.DestroyImmediate(tex);
        }

        private static void Import(string name, int border, bool repeat)
        {
            var importer = (TextureImporter)AssetImporter.GetAtPath($"{Folder}/{name}.png");
            var settings = new TextureImporterSettings();
            importer.ReadTextureSettings(settings);
            settings.textureType = TextureImporterType.Sprite;
            settings.spriteMode = (int)SpriteImportMode.Single;
            settings.spriteMeshType = SpriteMeshType.FullRect;
            settings.spriteBorder = Vector4.one * border;
            settings.alphaIsTransparency = true;
            settings.mipmapEnabled = false;
            settings.filterMode = FilterMode.Point;
            settings.wrapMode = repeat ? TextureWrapMode.Repeat : TextureWrapMode.Clamp;
            settings.npotScale = TextureImporterNPOTScale.None;
            importer.SetTextureSettings(settings);
            importer.textureCompression = TextureImporterCompression.Uncompressed;
            importer.SaveAndReimport();
        }
    }
}
#endif
