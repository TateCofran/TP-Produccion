using UnityEngine;

[CreateAssetMenu(menuName = "UI/Effect Palette", fileName = "EffectPalette")]
public class EffectPaletteSO : ScriptableObject
{
    [Header("Tile effects")]
    public Color dps = new Color32(0xFF, 0x7A, 0x1A, 0xFF);
    public Color slow = new Color32(0x3F, 0xD0, 0xFF, 0xFF);
    public Color stun = new Color32(0xE8, 0xF0, 0xFF, 0xFF);
    public Color antiHeal = new Color32(0x7B, 0xC0, 0x43, 0xFF);
    public Color exposure = new Color32(0xA6, 0x6B, 0xFF, 0xFF);

    [Header("System")]
    [Tooltip("Normal reward zones and bounty.")]
    public Color reward = new Color32(0xFF, 0xD2, 0x3F, 0xFF);
    [Tooltip("Bosses, spawn warnings and cursed zones.")]
    public Color threat = new Color32(0xE5, 0x38, 0x3B, 0xFF);

    [Header("Realms")]
    public Color mortal = new Color32(0x4F, 0xA3, 0xFF, 0xFF);
    public Color shadow = new Color32(0xFF, 0x4D, 0x6D, 0xFF);

    private static EffectPaletteSO fallback;

    public static EffectPaletteSO Current
    {
        get
        {
            var settings = ProgressionSettingsSO.Instance;
            if (settings != null && settings.effectPalette != null) return settings.effectPalette;
            if (fallback == null)
            {
                fallback = CreateInstance<EffectPaletteSO>();
                fallback.name = "EffectPaletteDefault";
                fallback.hideFlags = HideFlags.DontSave;
            }
            return fallback;
        }
    }

    public Color For(TileEffectKind kind)
    {
        switch (kind)
        {
            case TileEffectKind.Dps: return dps;
            case TileEffectKind.Slow: return slow;
            case TileEffectKind.Stun: return stun;
            case TileEffectKind.AntiHeal: return antiHeal;
            case TileEffectKind.Exposure: return exposure;
            case TileEffectKind.WorldLockedSameWorld: return mortal;
            default: return reward;
        }
    }

    public Color For(TileLayout.PathModifiers mods, Color basic)
    {
        if (mods.exposure) return exposure;
        if (mods.antiHeal) return antiHeal;
        if (mods.stun > 0f) return stun;
        if (mods.slow > 0f) return slow;
        if (mods.dps > 0f) return dps;
        return basic;
    }

    public Color Realm(ShiftingWorldMechanic.World world) => world == ShiftingWorldMechanic.World.Normal ? mortal : shadow;
    public Color Realm(WorldAffinity affinity) => affinity == WorldAffinity.Other ? shadow : mortal;

    public static string Hex(Color c) => ColorUtility.ToHtmlStringRGB(c);
}
