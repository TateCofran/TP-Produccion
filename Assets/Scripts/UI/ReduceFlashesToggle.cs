using UnityEngine;
using UnityEngine.UI;

/// <summary>"Reduce flashes" in Options. The flash effects read it from FeedbackSettings.</summary>
[RequireComponent(typeof(Toggle))]
public class ReduceFlashesToggle : MonoBehaviour
{
    private Toggle toggle;

    private void Awake()
    {
        toggle = GetComponent<Toggle>();
        toggle.onValueChanged.AddListener(on => FeedbackSettings.ReduceFlashesOption = on);
    }

    private void OnEnable() => toggle.SetIsOnWithoutNotify(FeedbackSettings.ReduceFlashesOption);
}
