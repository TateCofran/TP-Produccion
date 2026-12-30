using UnityEngine;
using UnityEngine.SceneManagement;

public class MainMenuController : MonoBehaviour
{
    [SerializeField] private string gameSceneName = "GameScene";
    [SerializeField] private LoadoutPanelUI loadoutOverlay;

    private void Start()
    {
        ProgressionStore.ClaimPendingRun();
        var run = ProgressionStore.Recovered;
        ProgressionStore.ForgetRecovered();
        var canvas = FindMenuCanvas();
        if (run == null || canvas == null || run.blueGained + run.redGained <= 0) return;
        GameObject box = null;
        box = UiKit.Ask(canvas.transform, "Run recovered", $"Your last run closed before it ended.\nYou keep the essences you earned: {run.blueGained} Mortal and {run.redGained} Shadow.",
            null, null, "Got it", () => Destroy(box));
    }

    public void OnTutorialButton()
    {
        TutorialProgress.ForceTutorialThisRun = true;
        FirstTimeTips.ResetSeen();
        SceneManager.LoadScene(gameSceneName);
    }

    public void OnPlayButton()
    {
        if (ProgressionStore.Table != null && TryOpenLoadout()) return;
        StartGame();
    }

    public void StartGame()
    {
        TutorialProgress.ForceTutorialThisRun = false;
        RunLoadout.EnsureInitialized();
        SceneManager.LoadScene(gameSceneName);
    }

    /// <summary>
    /// The options live with the sound, in the object that survives the change of scene. Coming back from a run, the copy
    /// of this scene is destroyed: the button cannot point at it.
    /// </summary>
    public void OnOptionsButton()
    {
        if (SoundManager.instance != null && SoundManager.instance.TryGetComponent<OptionsMenu>(out var options)) options.BackToOptions();
    }

    private bool TryOpenLoadout()
    {
        if (loadoutOverlay == null)
        {
            var canvas = FindMenuCanvas();
            if (canvas == null) return false;
            var rt = UiKit.Fill(canvas.transform, "LoadoutOverlay");
            loadoutOverlay = rt.gameObject.AddComponent<LoadoutPanelUI>();
            loadoutOverlay.DimBackground = true;
        }
        loadoutOverlay.transform.SetAsLastSibling();
        loadoutOverlay.Open(StartGame, null);
        return true;
    }

    private Canvas FindMenuCanvas()
    {
        Canvas best = null;
        foreach (var c in FindObjectsByType<Canvas>(FindObjectsSortMode.None))
            if (c.isRootCanvas && c.renderMode == RenderMode.ScreenSpaceOverlay && (best == null || c.sortingOrder >= best.sortingOrder) && c.gameObject.name == "UI") best = c;
        if (best != null) return best;
        foreach (var c in FindObjectsByType<Canvas>(FindObjectsSortMode.None))
            if (c.isRootCanvas && (best == null || c.sortingOrder > best.sortingOrder)) best = c;
        return best;
    }
}
