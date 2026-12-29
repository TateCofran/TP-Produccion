using UnityEngine;
using UnityEngine.UI;

[DisallowMultipleComponent]
public class PauseMenuAutoWire : MonoBehaviour
{
    [Header("Pause Menu Buttons")]
    [SerializeField] private Button resumeButton;
    [SerializeField] private Button restartButton;
    [SerializeField] private Button menuButton;

    private static GameObject confirm;

    /// <summary>Closes the question about leaving the run. False if it was not open.</summary>
    public static bool CloseConfirm()
    {
        if (confirm == null) return false;
        Destroy(confirm);
        confirm = null;
        return true;
    }

    private void OnDisable() => CloseConfirm();

    private void AskToLeave()
    {
        CloseConfirm();
        var essences = FindFirstObjectByType<WorldSwitchPoints>();
        int mortal = essences != null ? essences.TotalBlue : 0, shadow = essences != null ? essences.TotalRed : 0;
        confirm = UiKit.Ask(transform, "Leave the run?", $"The run cannot be continued later.\nYou keep the essences you earned: {mortal} Mortal and {shadow} Shadow.",
            "Keep playing", () => CloseConfirm(), "Leave", () => GameManager.Instance?.LeaveRun());
    }

    private void OnEnable()
    {
        WireButtons();
    }

    private void Start()
    {
        WireButtons();
    }

    private void WireButtons()
    {
        var gm = GameManager.Instance;
        if (gm == null) return;

        if (resumeButton != null)
        {
            resumeButton.onClick.RemoveAllListeners();
            resumeButton.onClick.AddListener(gm.ResumeGame);
        }

        if (restartButton != null)
        {
            restartButton.onClick.RemoveAllListeners();

            restartButton.onClick.AddListener(gm.OnPlayAgainButton);
        }

        if (menuButton != null)
        {
            menuButton.onClick.RemoveAllListeners();
            menuButton.onClick.AddListener(AskToLeave);
        }
    }
}
