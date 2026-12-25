using UnityEngine;
using TMPro;

public class EventUIController : MonoBehaviour
{
    public TMP_Text currentEventText;
    public TMP_Text nextEventText;

    private void Start()
    {
    }

    private void OnDestroy()
    {
    }

    private void OnWaveChanged(int waveNumber, int totalEnemies)
    {
        UpdateEventUI(waveNumber);
    }

    private void UpdateEventUI(int currentWave)
    {
        string currentEvent = GetEventNameForWave(currentWave);
        int nextEventWave = GetNextEventWave(currentWave + 1);
        string nextEvent = GetEventNameForWave(nextEventWave);

        currentEventText.text = $"{currentEvent}";

        int roundsLeft = nextEventWave - currentWave;
        nextEventText.text = $"In {roundsLeft} waves {nextEvent}";
    }

    private string GetEventNameForWave(int wave)
    {
        if (wave <= 0) return "";
        if (WaveManager.IsBossWave(wave)) return "Boss";
        if (WaveManager.Instance != null && WaveManager.Instance.IsMiniBossWave(wave)) return "Mini Boss";
        if (wave % ModifierWaveTrigger.Interval == 0) return "Modifier Selection";
        return "None";
    }

    private int GetNextEventWave(int fromWave)
    {
        int interval = ModifierWaveTrigger.Interval;
        int perZone = WaveManager.WavesPerZone;
        int nextMod = ((fromWave - 1) / interval + 1) * interval;
        int nextBoss = ((fromWave - 1) / perZone + 1) * perZone;
        int nextEventWave = Mathf.Min(nextMod, nextBoss);

        var waves = WaveManager.Instance;
        if (waves != null && fromWave <= waves.MaxWaves) nextEventWave = Mathf.Min(nextEventWave, waves.MaxWaves);
        if (waves != null)
            for (int w = Mathf.Max(1, fromWave); w < nextEventWave; w++)
                if (waves.IsMiniBossWave(w)) return w;
        return nextEventWave;
    }
}
