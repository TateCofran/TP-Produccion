using TMPro;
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
        var shade = UiKit.Fill(transform, "Leave run");
        shade.gameObject.AddComponent<LayoutElement>().ignoreLayout = true;
        UiKit.Image(shade, new Color(0f, 0f, 0f, 0.7f), true);
        confirm = shade.gameObject;

        var box = UiKit.Sized(shade, "Box", new Vector2(900f, 420f));
        UiKit.Slab(box, "Slab", true);
        UiKit.Title(box, "Title", "Leave the run?", 48f, TextAlignmentOptions.Top, UiKit.Ink).margin = new Vector4(0f, 36f, 0f, 0f);

        var essences = FindFirstObjectByType<WorldSwitchPoints>();
        int mortal = essences != null ? essences.TotalBlue : 0, shadow = essences != null ? essences.TotalRed : 0;
        UiKit.Text(box, "Text", $"The run cannot be continued later.\nYou keep the essences you earned: {mortal} Mortal and {shadow} Shadow.", 28f, TextAlignmentOptions.Center, UiKit.Ink2)
            .margin = new Vector4(48f, 90f, 48f, 130f);

        var stay = UiKit.Button(box, "Stay", "Keep playing", new Vector2(360f, 84f), () => CloseConfirm(), true);
        var leave = UiKit.Button(box, "Leave", "Leave", new Vector2(360f, 84f), () => GameManager.Instance?.LeaveRun());
        ((RectTransform)stay.transform).anchoredPosition = new Vector2(-200f, -136f);
        ((RectTransform)leave.transform).anchoredPosition = new Vector2(200f, -136f);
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
