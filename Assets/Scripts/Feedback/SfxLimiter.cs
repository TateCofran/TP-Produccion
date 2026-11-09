using System.Collections.Generic;
using UnityEngine;

public class SfxLimiter : MonoBehaviour
{
    private class ClipState
    {
        public float lastPlay = -999f;
        public readonly List<float> endTimes = new List<float>(8);
    }

    private static SfxLimiter instance;

    private readonly Dictionary<AudioClip, ClipState> states = new();
    private readonly List<AudioSource> sources = new();
    private readonly List<float> sourceEnd = new();

    public static int Played { get; private set; }
    public static int Skipped { get; private set; }
    public static int MaxConcurrentSeen { get; private set; }

    private static SfxLimiter Instance
    {
        get
        {
            if (instance == null && Application.isPlaying)
            {
                var go = new GameObject("SfxLimiter");
                instance = go.AddComponent<SfxLimiter>();
            }
            return instance;
        }
    }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetStatics()
    {
        instance = null;
        Played = 0;
        Skipped = 0;
        MaxConcurrentSeen = 0;
    }

    private void OnDestroy()
    {
        if (instance == this) instance = null;
    }

    public static bool Play(AudioClip clip, Vector3 position, float volume, AudioSource template)
    {
        if (clip == null) return false;
        var limiter = Instance;
        return limiter != null && limiter.PlayInternal(clip, position, volume, template);
    }

    public static int ActiveInstances(AudioClip clip)
    {
        if (instance == null || clip == null || !instance.states.TryGetValue(clip, out var state)) return 0;
        instance.Prune(state, Time.unscaledTime);
        return state.endTimes.Count;
    }

    private bool PlayInternal(AudioClip clip, Vector3 position, float volume, AudioSource template)
    {
        var settings = FeedbackSettings.Current;
        float now = Time.unscaledTime;
        if (!states.TryGetValue(clip, out var state))
        {
            state = new ClipState();
            states[clip] = state;
        }
        Prune(state, now);

        if (state.endTimes.Count >= settings.sfxMaxInstancesPerClip || now - state.lastPlay < settings.sfxMinInterval)
        {
            Skipped++;
            return false;
        }

        float pitch = 1f + Random.Range(-settings.sfxPitchVariation, settings.sfxPitchVariation);
        float vol = volume * (1f + Random.Range(-settings.sfxVolumeVariation, settings.sfxVolumeVariation));

        var source = GetSource(now);
        source.transform.position = position;
        if (template != null)
        {
            source.outputAudioMixerGroup = template.outputAudioMixerGroup;
            source.spatialBlend = template.spatialBlend;
            source.minDistance = template.minDistance;
            source.maxDistance = template.maxDistance;
            source.rolloffMode = template.rolloffMode;
            source.dopplerLevel = template.dopplerLevel;
            vol *= template.volume;
        }
        source.pitch = pitch;
        source.PlayOneShot(clip, Mathf.Max(0f, vol));

        float end = now + clip.length / Mathf.Max(0.01f, pitch);
        state.endTimes.Add(end);
        state.lastPlay = now;
        sourceEnd[sources.IndexOf(source)] = end;
        Played++;
        if (state.endTimes.Count > MaxConcurrentSeen) MaxConcurrentSeen = state.endTimes.Count;
        return true;
    }

    private void Prune(ClipState state, float now)
    {
        for (int i = state.endTimes.Count - 1; i >= 0; i--)
            if (state.endTimes[i] <= now) state.endTimes.RemoveAt(i);
    }

    private AudioSource GetSource(float now)
    {
        for (int i = 0; i < sources.Count; i++)
            if (sources[i] != null && sourceEnd[i] <= now) return sources[i];

        var go = new GameObject("SfxVoice");
        go.transform.SetParent(transform, false);
        var src = go.AddComponent<AudioSource>();
        src.playOnAwake = false;
        sources.Add(src);
        sourceEnd.Add(0f);
        return src;
    }
}
