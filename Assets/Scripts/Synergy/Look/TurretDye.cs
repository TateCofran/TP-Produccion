using System;
using System.Collections.Generic;
using UnityEngine;
using Object = UnityEngine.Object;

/// <summary>
/// Paints the metal of a turret with the colour of the effect that helps it. Works on the palette of the model:
/// one copy per turret type and effect, shared by all of them.
/// </summary>
public sealed class TurretDye : IDisposable
{
    // Palette of the turrets (TURRET_PALETTE in turretsCore.js): 16 colours by 6 tones, in squares of 4 pixels
    private static readonly int PaletteId = Shader.PropertyToID("baseColorTexture");
    private const int Square = 4, Columns = 16, Tones = 6;
    private const int Copper = 8, Gold = 9, Blue = 10, Fire = 11;
    private static readonly float[] ToneLight = { 0.4f, 0.58f, 0.79f, 1f, 1.17f, 1.34f };

    private readonly Dictionary<(Material, int), Material> copies = new();
    private readonly Dictionary<Material, Material> originals = new();
    private readonly List<Texture2D> textures = new();

    private static (Color32 main, Color32 second) Trim(TileEffectKind kind) => kind switch
    {
        TileEffectKind.Slow => (new Color32(0x73, 0xCC, 0xFF, 255), new Color32(0xDC, 0xEE, 0xFF, 255)),
        TileEffectKind.Stun => (new Color32(0xE8, 0xF0, 0xFF, 255), new Color32(0xB8, 0x78, 0x36, 255)),
        TileEffectKind.AntiHeal => (new Color32(0x7B, 0xC0, 0x43, 255), new Color32(0x35, 0x59, 0x1F, 255)),
        _ => (new Color32(0xFF, 0x8A, 0x24, 255), new Color32(0xD9, 0x33, 0x33, 255))
    };

    /// <summary>The first effect takes the copper, the second one takes the gold.</summary>
    public void Apply(GameObject turret, IReadOnlyList<TileEffectKind> effects)
    {
        int second = effects.Count > 1 ? GlowMesh.IndexOf(effects[1]) + 1 : 0;
        int id = GlowMesh.IndexOf(effects[0]) * 8 + second;
        foreach (var r in turret.GetComponentsInChildren<Renderer>(true))
        {
            var mats = r.sharedMaterials;
            bool changed = false;
            for (int i = 0; i < mats.Length; i++)
            {
                if (mats[i] == null) continue;
                var source = originals.TryGetValue(mats[i], out var original) ? original : mats[i];
                if (!IsPalette(source)) continue;
                mats[i] = Copy(source, id, effects);
                changed = true;
            }
            if (changed) r.sharedMaterials = mats;
        }
    }

    // The crew has its own palette and keeps its clothes
    private static bool IsPalette(Material m)
    {
        var texture = m.HasProperty(PaletteId) ? m.GetTexture(PaletteId) : null;
        return texture != null && texture.width == Columns * Square && texture.height == Tones * Square;
    }

    private Material Copy(Material source, int id, IReadOnlyList<TileEffectKind> effects)
    {
        if (copies.TryGetValue((source, id), out var copy) && copy != null) return copy;
        copy = new Material(source) { name = $"{source.name} (Synergy)", hideFlags = HideFlags.DontSave };
        copy.SetTexture(PaletteId, Paint(source.GetTexture(PaletteId), effects));
        copies[(source, id)] = copy;
        originals[copy] = source;
        return copy;
    }

    private Texture2D Paint(Texture source, IReadOnlyList<TileEffectKind> effects)
    {
        // The texture of the model cannot be read from the CPU
        var target = RenderTexture.GetTemporary(source.width, source.height, 0, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB);
        var before = RenderTexture.active;
        Graphics.Blit(source, target);
        RenderTexture.active = target;
        var texture = new Texture2D(source.width, source.height, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point, hideFlags = HideFlags.DontSave };
        texture.ReadPixels(new Rect(0, 0, source.width, source.height), 0, 0);
        RenderTexture.active = before;
        RenderTexture.ReleaseTemporary(target);

        var (main, gold) = Trim(effects[0]);
        if (effects.Count > 1) gold = Trim(effects[1]).main;
        foreach (int column in new[] { Copper, Blue, Fire }) Column(texture, column, main);
        Column(texture, Gold, gold);
        texture.Apply(false, true);
        textures.Add(texture);
        return texture;
    }

    /// <summary>Same tones as createToneTexture in voxelDetail.js: cold shadows and warm edges.</summary>
    private static void Column(Texture2D texture, int column, Color32 color)
    {
        for (int tone = 0; tone < Tones; tone++)
        {
            float k = ToneLight[tone];
            var tint = k < 1f ? new Vector3(k * 0.95f, k * 0.98f, k + (1f - k) * 0.12f) : new Vector3(k, k * 0.99f, k * 0.95f);
            var c = new Color(color.r / 255f * tint.x, color.g / 255f * tint.y, color.b / 255f * tint.z, 1f);
            for (int x = 0; x < Square; x++)
                for (int y = 0; y < Square; y++) texture.SetPixel(column * Square + x, (Tones - 1 - tone) * Square + y, c);
        }
    }

    public void Dispose()
    {
        foreach (var m in copies.Values) if (m != null) Object.Destroy(m);
        foreach (var t in textures) if (t != null) Object.Destroy(t);
        copies.Clear();
        originals.Clear();
        textures.Clear();
    }
}
