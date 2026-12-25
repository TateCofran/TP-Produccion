using System;

public enum TutorialEventType
{
    /// <summary>Waits for the Continue button.</summary>
    Manual,
    CameraMoved,
    ZoomedOut,
    TileChoiceOpened,
    TilePlaced,
    WorldSwitched,
    TurretChoiceOpened,
    TurretPlaced,
    WaveStarted,
    WaveCompleted,
    ModifierChosen
}

/// <summary>What the marker of a step points at.</summary>
public enum TutorialFocus
{
    None,
    Core,
    Shrine,
    Lair,
    RewardZone,
    TileBar,
    ShiftButton,
    TurretBar,
    WaveButton
}

public class TutorialStep
{
    public string title;
    public string text;
    /// <summary>What the player has to do. Empty in the steps that are only read.</summary>
    public string goal = "";
    public string button = "Continue";
    public TutorialEventType waitFor = TutorialEventType.Manual;
    public TutorialFocus focus = TutorialFocus.None;

    public bool allowTiles;
    public bool allowTurrets;
    public bool allowWave;
    public bool allowWorld;
    /// <summary>The run stands still while it is read.</summary>
    public bool pause;
    public Action onEnter;
}
