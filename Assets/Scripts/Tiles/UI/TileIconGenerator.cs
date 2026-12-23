using System.Collections.Generic;
using UnityEngine;

public static class TileIconGenerator
{
    public const int CellPixels = 16;

    private const int EntryBorderPixels = 2;
    private const int ExitDotPixels = 6;

    private static readonly Dictionary<TileLayout, Texture2D> cache = new();
    private static readonly Dictionary<TileLayout, Texture2D> artCache = new();
    private static TileIconPalette palette;
    private static TileIconPalette defaultPalette;

    public static TileIconPalette Palette
    {
        get
        {
            if (palette != null) return palette;
            if (defaultPalette == null)
            {
                defaultPalette = ScriptableObject.CreateInstance<TileIconPalette>();
                defaultPalette.name = "TileIconPaletteDefault";
                defaultPalette.hideFlags = HideFlags.DontSave;
            }
            return defaultPalette;
        }
    }

    public static void SetPalette(TileIconPalette newPalette)
    {
        if (newPalette == palette) return;
        palette = newPalette;
        ClearCache();
    }

    public static Texture2D GetIcon(TileLayout layout)
    {
        if (layout == null) return null;
        if (cache.TryGetValue(layout, out var cached) && cached != null) return cached;

        var tex = Build(layout);
        cache[layout] = tex;
        return tex;
    }

    public static void ClearCache()
    {
        foreach (var map in new[] { cache, artCache })
        {
            foreach (var tex in map.Values)
            {
                if (tex == null) continue;
                if (Application.isPlaying) Object.Destroy(tex);
                else Object.DestroyImmediate(tex);
            }
            map.Clear();
        }
    }

    // --- Isometric drawing with the materials of the voxel tiles ---
    private const int ArtColumns = 3; // per cell
    private const int HalfWidth = 8; // of a column, in pixels
    private const int HalfHeight = 4;
    private const int LevelPixels = 3;

    private static readonly Color[] Grass = Palettes("#3f5a33", "#476439", "#38512e", "#4f6d3f");
    private static readonly Color[] Stone = Palettes("#c7bfb0", "#b5ac9b", "#d3ccbf", "#a89f8e");
    private static readonly Color[] Lava = Palettes("#33232a", "#41292c", "#2a1c22", "#4b2f2c");
    private static readonly Color[] Ice = Palettes("#8fd9f5", "#b9ecfb", "#6cc3ea", "#dff7ff");
    private static readonly Color[] Storm = Palettes("#4a4a5c", "#5a5a70", "#3e3e4e", "#66667e");
    private static readonly Color[] Toxic = Palettes("#4c5a34", "#5b6b3a", "#40492c", "#6b7d40");
    private static readonly Color[] LavaHot = Palettes("#ff7a1a", "#ffb02e");
    private static readonly Color[] StormHot = Palettes("#fff3a8", "#e8f0ff");
    private static readonly Color[] ToxicHot = Palettes("#9ae04f", "#7bc043");
    private static readonly Color[] Exposed = Palettes("#5a4a78", "#6a5690", "#4c3e68", "#7a64a4");
    private static readonly Color[] ExposedHot = Palettes("#a66bff", "#d0b0ff");

    private static Color[] Palettes(params string[] hex) => System.Array.ConvertAll(hex, VoxelArt.Hex);

    public static Texture2D GetArt(TileLayout layout)
    {
        if (layout == null) return null;
        if (artCache.TryGetValue(layout, out var cached) && cached != null) return cached;
        return artCache[layout] = BuildArt(layout);
    }

    private static Texture2D BuildArt(TileLayout layout)
    {
        int nx = Mathf.Max(1, layout.gridWidth) * ArtColumns, nz = Mathf.Max(1, layout.gridHeight) * ArtColumns;
        int w = (nx + nz) * HalfWidth, h = (nx + nz) * HalfHeight + 40;
        var tex = new Texture2D(w, h, TextureFormat.RGBA32, false) { filterMode = FilterMode.Bilinear, wrapMode = TextureWrapMode.Clamp, name = $"TileArt_{layout.name}", hideFlags = HideFlags.DontSave };
        var pixels = new Color32[w * h];

        // From the back row to the front one, each column covers what is behind it
        for (int z = 0; z < nz; z++)
            for (int x = 0; x < nx; x++)
            {
                var cell = new Vector2Int(x / ArtColumns, layout.gridHeight - 1 - z / ArtColumns);
                float r = VoxelArt.Hash(x, z, 5), r2 = VoxelArt.Hash(z, x, 9);
                ColumnOf(layout, cell, r, r2, out var color, out int height);
                int cx = (x - z + nz) * HalfWidth;
                int cy = (x + z) * HalfHeight + 26 + HalfHeight - height * LevelPixels;
                int side = height * LevelPixels + 8;
                Color32 top = VoxelArt.Shade(color, 0.1f), left = VoxelArt.Shade(color, -0.2f), right = VoxelArt.Shade(color, -0.42f);
                for (int dx = -HalfWidth; dx < HalfWidth; dx++)
                {
                    int px = cx + dx;
                    if (px < 0 || px >= w) continue;
                    int reach = HalfHeight - Mathf.Abs(dx < 0 ? dx + 1 : dx) / 2;
                    for (int y = cy - reach; y < cy + reach + side; y++)
                        if (y >= 0 && y < h) pixels[(h - 1 - y) * w + px] = y < cy + reach ? top : dx < 0 ? left : right;
                }
            }
        tex.SetPixels32(pixels);
        tex.Apply(false, false);
        return tex;
    }

    private static void ColumnOf(TileLayout layout, Vector2Int cell, float r, float r2, out Color color, out int height)
    {
        int shade = Mathf.FloorToInt(r * 4f) % 4;
        if (!layout.IsPath(cell))
        {
            color = r2 > 0.965f ? UiKit.Ink : Grass[shade];
            height = r2 > 0.82f ? 5 : 4;
            return;
        }
        var mods = layout.GetPathModifiers(cell);
        height = r2 > 0.7f ? 3 : 2;
        Color[] ground = Stone, hot = null;
        if (mods.exposure) (ground, hot) = (Exposed, ExposedHot);
        else if (mods.antiHeal) (ground, hot) = (Toxic, ToxicHot);
        else if (mods.stun > 0f) (ground, hot) = (Storm, StormHot);
        else if (mods.slow > 0f) ground = Ice;
        else if (mods.dps > 0f) (ground, hot) = (Lava, LavaHot);
        color = hot != null && r > 0.62f ? hot[r2 > 0.5f ? 1 : 0] : ground[shade];
        if (ground == Ice && r > 0.88f) height = 5 + Mathf.FloorToInt(r2 * 4f);
        else if (ground == Storm && r > 0.94f) height = 7;
        else if (ground == Lava && r > 0.95f) height = 5;
    }

    private static Texture2D Build(TileLayout layout)
    {
        var pal = Palette;
        int w = Mathf.Max(1, layout.gridWidth) * CellPixels;
        int h = Mathf.Max(1, layout.gridHeight) * CellPixels;

        var tex = new Texture2D(w, h, TextureFormat.RGBA32, false)
        {
            filterMode = FilterMode.Point,
            wrapMode = TextureWrapMode.Clamp,
            name = $"TileIcon_{layout.name}",
            hideFlags = HideFlags.DontSave
        };

        var pixels = new Color32[w * h];

        for (int y = 0; y < layout.gridHeight; y++)
            for (int x = 0; x < layout.gridWidth; x++)
            {
                var cell = new Vector2Int(x, y);
                Color color = layout.IsPath(cell) ? pal.GetPathColor(layout.GetPathModifiers(cell)) : pal.grass;
                FillRect(pixels, w, x * CellPixels, y * CellPixels, CellPixels, CellPixels, color);
            }

        if (layout.IsInside(layout.entry))
            DrawBorder(pixels, w, layout.entry.x * CellPixels, layout.entry.y * CellPixels, CellPixels, EntryBorderPixels, pal.marker);

        if (layout.exits != null)
        {
            int offset = (CellPixels - ExitDotPixels) / 2;
            foreach (var exit in layout.exits)
            {
                if (!layout.IsInside(exit)) continue;
                FillRect(pixels, w, exit.x * CellPixels + offset, exit.y * CellPixels + offset, ExitDotPixels, ExitDotPixels, pal.marker);
            }
        }

        if (layout.IsDeadEnd)
        {
            var end = FarthestPathCell(layout);
            DrawCross(pixels, w, end.x * CellPixels, end.y * CellPixels, CellPixels, pal.deadEndMark);
        }

        if (layout.activeIn != WorldAffinity.Neutral)
        {
            var mark = layout.activeIn == WorldAffinity.Normal ? pal.normalWorldMark : pal.otherWorldMark;
            int size = CellPixels;
            for (int y = 0; y < size; y++)
                for (int x = 0; x < size - y; x++)
                    pixels[(h - 1 - y) * w + (w - size + x + y)] = mark;
        }

        tex.SetPixels32(pixels);
        tex.Apply(false, false);
        return tex;
    }

    private static void FillRect(Color32[] pixels, int texWidth, int x0, int y0, int width, int height, Color color)
    {
        Color32 c = color;
        int texHeight = pixels.Length / texWidth;
        for (int y = y0; y < y0 + height; y++)
        {
            if (y < 0 || y >= texHeight) continue;
            for (int x = x0; x < x0 + width; x++)
            {
                if (x < 0 || x >= texWidth) continue;
                pixels[y * texWidth + x] = c;
            }
        }
    }

    private static Vector2Int FarthestPathCell(TileLayout layout)
    {
        Vector2Int best = layout.entry;
        int bestDist = -1;
        for (int y = 0; y < layout.gridHeight; y++)
            for (int x = 0; x < layout.gridWidth; x++)
            {
                var c = new Vector2Int(x, y);
                if (!layout.IsPath(c)) continue;
                int d = Mathf.Abs(c.x - layout.entry.x) + Mathf.Abs(c.y - layout.entry.y);
                if (d > bestDist) { bestDist = d; best = c; }
            }
        return best;
    }

    private static void DrawCross(Color32[] pixels, int texWidth, int x0, int y0, int size, Color color)
    {
        Color32 c = color;
        int texHeight = pixels.Length / texWidth;
        for (int i = 2; i < size - 2; i++)
        {
            for (int t = -1; t <= 1; t++)
            {
                int ax = x0 + i + t, ay = y0 + i;
                int bx = x0 + size - 1 - i + t, by = y0 + i;
                if (ax >= 0 && ax < texWidth && ay >= 0 && ay < texHeight) pixels[ay * texWidth + ax] = c;
                if (bx >= 0 && bx < texWidth && by >= 0 && by < texHeight) pixels[by * texWidth + bx] = c;
            }
        }
    }

    private static void DrawBorder(Color32[] pixels, int texWidth, int x0, int y0, int size, int thickness, Color color)
    {
        FillRect(pixels, texWidth, x0, y0, size, thickness, color);
        FillRect(pixels, texWidth, x0, y0 + size - thickness, size, thickness, color);
        FillRect(pixels, texWidth, x0, y0, thickness, size, color);
        FillRect(pixels, texWidth, x0 + size - thickness, y0, thickness, size, color);
    }
}
