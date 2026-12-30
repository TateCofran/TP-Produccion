using System;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using UnityEngine;

public enum GameKey { MoveUp, MoveDown, MoveLeft, MoveRight, ZoomIn, ZoomOut, SwitchRealm, SeeBoard, NextPlace, PlaceTile, TurnTile }

/// <summary>Keys the player can change in Options. Esc, the numbers, the arrows and the mouse are fixed.</summary>
public static class GameKeys
{
    public enum Result { Changed, Swapped, Reserved }

    private const string Prefix = "Key_";

    private static readonly (string name, KeyCode key)[] Defaults =
    {
        ("Move up", KeyCode.W), ("Move down", KeyCode.S), ("Move left", KeyCode.A), ("Move right", KeyCode.D),
        ("Zoom in", KeyCode.Q), ("Zoom out", KeyCode.R), ("Switch realm", KeyCode.J), ("See the board", KeyCode.V),
        ("Next place", KeyCode.Tab), ("Place the tile", KeyCode.Return), ("Turn the tile", KeyCode.E)
    };

    private static KeyCode[] keys;

    /// <summary>Options is waiting for a key: the game must not use it.</summary>
    public static bool Listening { get; set; }

    public static IReadOnlyList<GameKey> All { get; } = (GameKey[])Enum.GetValues(typeof(GameKey));

    private static KeyCode[] Keys
    {
        get
        {
            if (keys != null) return keys;
            keys = new KeyCode[Defaults.Length];
            for (int i = 0; i < keys.Length; i++) keys[i] = (KeyCode)PlayerPrefs.GetInt(Prefix + (GameKey)i, (int)Defaults[i].key);
            return keys;
        }
    }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void Forget()
    {
        keys = null;
        Listening = false;
    }

    public static string NameOf(GameKey key) => Defaults[(int)key].name;
    public static KeyCode CodeOf(GameKey key) => Keys[(int)key];
    public static bool Down(GameKey key) => !Listening && Input.GetKeyDown(CodeOf(key));
    public static bool Held(GameKey key) => !Listening && Input.GetKey(CodeOf(key));

    public static bool IsReserved(KeyCode code) =>
        code is KeyCode.None or KeyCode.Escape or KeyCode.UpArrow or KeyCode.DownArrow or KeyCode.LeftArrow or KeyCode.RightArrow
        || code is >= KeyCode.Alpha0 and <= KeyCode.Alpha9 || code >= KeyCode.Mouse0;

    /// <summary>A key that another action was using goes to the other one.</summary>
    public static Result Set(GameKey key, KeyCode code)
    {
        if (IsReserved(code)) return Result.Reserved;
        int other = Array.IndexOf(Keys, code), own = (int)key;
        if (other == own) return Result.Changed;
        if (other >= 0) Save((GameKey)other, Keys[own]);
        Save(key, code);
        PlayerPrefs.Save();
        Loc.Refresh();
        return other >= 0 ? Result.Swapped : Result.Changed;
    }

    public static void Reset()
    {
        keys = null;
        foreach (var key in All) PlayerPrefs.DeleteKey(Prefix + key);
        PlayerPrefs.Save();
        Loc.Refresh();
    }

    private static void Save(GameKey key, KeyCode code)
    {
        Keys[(int)key] = code;
        PlayerPrefs.SetInt(Prefix + key, (int)code);
    }

    /// <summary>English name of the key, as it is written on the keyboard.</summary>
    public static string Label(GameKey key) => Label(CodeOf(key));

    public static string Label(KeyCode code) => code switch
    {
        KeyCode.Return => "Enter",
        KeyCode.Comma => ",",
        KeyCode.Period => ".",
        KeyCode.Minus => "-",
        KeyCode.Equals => "=",
        KeyCode.Slash => "/",
        KeyCode.Backslash => "\\",
        KeyCode.Semicolon => ";",
        KeyCode.Quote => "'",
        KeyCode.BackQuote => "`",
        KeyCode.LeftBracket => "[",
        KeyCode.RightBracket => "]",
        KeyCode.Less => "Less",
        >= KeyCode.Keypad0 and <= KeyCode.Keypad9 => "Num " + (code - KeyCode.Keypad0),
        KeyCode.KeypadEnter => "Num Enter",
        _ => Regex.Replace(code.ToString(), "(?<=[a-z])(?=[A-Z])", " ")
    };
}
