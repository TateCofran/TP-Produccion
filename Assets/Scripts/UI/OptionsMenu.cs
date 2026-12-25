using UnityEngine;

/// <summary>Opens Options from the buttons of the menu and of the pause. What it shows is in <see cref="OptionsPanelUI"/>.</summary>
public class OptionsMenu : MonoBehaviour
{
    public GameObject optionsPanel;

    public void BackToOptions() => optionsPanel.SetActive(true);

    public void closepause(GameObject panel) => panel.SetActive(false);
}
