using UnityEngine;

/// <summary>Noise and shading shared by everything the UI draws with blocks. Same formulas as voxelUi.js in Enemy Studio.</summary>
public static class VoxelArt
{
    /// <summary>Side of one UI block in canvas units (3 px of Enemy Studio at 1920x1080).</summary>
    public const float Block = 4.5f;

    public static float Hash(int x, int y = 0, int z = 0)
    {
        unchecked
        {
            uint h = (uint)(x * 374761393) ^ (uint)(y * 668265263) ^ (uint)(z * 1274126177);
            h = (h ^ (h >> 13)) * 1103515245u;
            return (h ^ (h >> 16)) / 4294967296f;
        }
    }

    /// <summary>Lightens (k above 0) or darkens (k below 0).</summary>
    public static Color32 Shade(Color c, float k)
    {
        var to = k > 0f ? Color.white : Color.black;
        to.a = c.a;
        return Color.Lerp(c, to, Mathf.Abs(k));
    }

    public static Color Hex(string hex) => ColorUtility.TryParseHtmlString(hex, out var c) ? c : Color.magenta;
}
