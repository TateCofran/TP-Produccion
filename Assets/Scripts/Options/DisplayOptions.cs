using System;
using System.Collections.Generic;
using UnityEngine;

/// <summary>Window mode, resolution and quality chosen in Options. The first time the game uses the resolution of the monitor.</summary>
public static class DisplayOptions
{
    private const string ModeKey = "Options_WindowMode", WidthKey = "Options_Width", HeightKey = "Options_Height", QualityKey = "Options_Quality";
    private const int MinHeight = 720;

    public static readonly (string name, FullScreenMode mode)[] Modes =
    {
        ("Borderless", FullScreenMode.FullScreenWindow), ("Fullscreen", FullScreenMode.ExclusiveFullScreen), ("Windowed", FullScreenMode.Windowed)
    };

    /// <summary>Names of the levels in Project Settings, from light to heavy.</summary>
    public static readonly string[] Qualities = { "Low", "Medium", "High" };

    public static int Quality => Mathf.Clamp(PlayerPrefs.GetInt(QualityKey, Qualities.Length - 1), 0, Qualities.Length - 1);

    public static int Mode
    {
        get
        {
            int now = Array.FindIndex(Modes, m => m.mode == Screen.fullScreenMode);
            return Mathf.Clamp(PlayerPrefs.GetInt(ModeKey, Mathf.Max(0, now)), 0, Modes.Length - 1);
        }
    }

    public static Vector2Int Size => PlayerPrefs.HasKey(WidthKey)
        ? new Vector2Int(PlayerPrefs.GetInt(WidthKey), PlayerPrefs.GetInt(HeightKey))
        : new Vector2Int(Screen.width, Screen.height);

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
    private static void Load()
    {
        ApplyQuality(Quality);
        // The monitor can be another one since the last time
        if (!PlayerPrefs.HasKey(WidthKey) || Application.isEditor) return;
        var size = Size;
        if (Sizes().Contains(size)) Screen.SetResolution(size.x, size.y, Modes[Mode].mode);
    }

    /// <summary>Sizes the monitor supports, once each and from small to big.</summary>
    public static List<Vector2Int> Sizes()
    {
        var found = new List<Vector2Int>();
        foreach (var r in Screen.resolutions)
        {
            var size = new Vector2Int(r.width, r.height);
            if (size.y >= MinHeight && !found.Contains(size)) found.Add(size);
        }
        if (found.Count == 0) found.Add(new Vector2Int(Screen.width, Screen.height));
        found.Sort((a, b) => a.x != b.x ? a.x.CompareTo(b.x) : a.y.CompareTo(b.y));
        return found;
    }

    public static void Apply(int mode, Vector2Int size)
    {
        PlayerPrefs.SetInt(ModeKey, mode);
        PlayerPrefs.SetInt(WidthKey, size.x);
        PlayerPrefs.SetInt(HeightKey, size.y);
        PlayerPrefs.Save();
        Screen.SetResolution(size.x, size.y, Modes[mode].mode);
    }

    public static void SetQuality(int quality)
    {
        PlayerPrefs.SetInt(QualityKey, quality);
        PlayerPrefs.Save();
        ApplyQuality(quality);
    }

    private static void ApplyQuality(int quality)
    {
        int level = Array.IndexOf(QualitySettings.names, Qualities[quality]);
        if (level >= 0 && level != QualitySettings.GetQualityLevel()) QualitySettings.SetQualityLevel(level, true);
    }
}
