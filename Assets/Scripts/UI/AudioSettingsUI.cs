using UnityEngine;
using UnityEngine.UI;

public class AudioSettingsUI : MonoBehaviour
{
    public Slider musicSlider;
    public Slider sfxSlider;

    private void Start()
    {
        // It is created in the menu: there is none when GameScene is played directly
        if (SoundManager.instance == null) return;

        musicSlider.value = SoundManager.instance.GetMusic();
        sfxSlider.value = SoundManager.instance.GetSFX();

        musicSlider.onValueChanged.RemoveAllListeners();
        sfxSlider.onValueChanged.RemoveAllListeners();

        musicSlider.onValueChanged.AddListener(volume => SoundManager.instance.SetMusic(volume));
        sfxSlider.onValueChanged.AddListener(volume => SoundManager.instance.SetSFX(volume));
    }
}
