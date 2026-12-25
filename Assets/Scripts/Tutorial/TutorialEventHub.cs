using System;

public static class TutorialEventHub
{
    public static event Action CameraMoved;
    public static void RaiseCameraMoved() => CameraMoved?.Invoke();

    public static event Action TilePlaced;
    public static void RaiseTilePlaced() => TilePlaced?.Invoke();

    public static event Action TurretPlaced;
    public static void RaiseTurretPlaced() => TurretPlaced?.Invoke();

    public static event Action WaveStarted;
    public static void RaiseWaveStarted() => WaveStarted?.Invoke();

    public static event Action CoreDamaged;
    public static void RaiseCoreDamaged() => CoreDamaged?.Invoke();

    /// <summary>The cards of a bar are on the screen.</summary>
    public static event Action<ShiftingWorldMechanic.World> ChoiceOpened;
    public static void RaiseChoiceOpened(ShiftingWorldMechanic.World bar) => ChoiceOpened?.Invoke(bar);

    public static event Action<string> CustomStepCompleted;
    public static void RaiseCustomStepCompleted(string stepId) => CustomStepCompleted?.Invoke(stepId);

    public static event Action WorldSwitched;
    public static void RaiseWorldSwitched() => WorldSwitched?.Invoke();

    public static event Action WaveCompleted;
    public static void RaiseWaveCompleted() => WaveCompleted?.Invoke();

    public static event Action ModifierChosen;
    public static void RaiseModifierChosen() => ModifierChosen?.Invoke();

    public static event Action RewardClaimed;
    public static void RaiseRewardClaimed() => RewardClaimed?.Invoke();

    public static event Action ShrineActivated;
    public static void RaiseShrineActivated() => ShrineActivated?.Invoke();

    public static event Action ZoomedOut;
    public static void RaiseZoomedOut() => ZoomedOut?.Invoke();
}
