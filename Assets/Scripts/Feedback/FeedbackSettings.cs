using UnityEngine;

[CreateAssetMenu(menuName = "Shadow Realms/Feedback Settings", fileName = "FeedbackSettings")]
public class FeedbackSettings : ScriptableObject
{
    public const string ResourcePath = "FeedbackSettings";

    [Header("Camera Shake")]
    [Tooltip("Global multiplier for every camera shake.")]
    [Range(0f, 2f)] public float shakeIntensity = 1f;
    [Tooltip("Maximum position offset of the camera at trauma 1.")]
    [Min(0f)] public float shakeMaxOffset = 0.35f;
    [Tooltip("Maximum rotation offset in degrees at trauma 1.")]
    [Min(0f)] public float shakeMaxAngle = 1.5f;
    [Tooltip("Trauma lost per second.")]
    [Min(0.01f)] public float shakeDecay = 1.6f;
    [Min(0.1f)] public float shakeFrequency = 22f;

    [Header("Slow Motion")]
    public bool slowMotionEnabled = true;
    [Range(0.05f, 1f)] public float bossDeathSlowScale = 0.3f;
    [Min(0f)] public float bossDeathSlowDuration = 0.3f;
    [Range(0.05f, 1f)] public float worldShiftSlowScale = 0.3f;
    [Min(0f)] public float worldShiftSlowDuration = 0.15f;

    [Header("Flash")]
    public bool flashEnabled = true;
    [Tooltip("Reduces flash intensity for players sensitive to flashing lights.")]
    public bool reduceFlashes = false;
    [Range(0f, 1f)] public float reducedFlashMultiplier = 0.35f;

    [Header("Essence Orbs")]
    [Min(1)] public int maxOrbs = 20;
    [Min(0.05f)] public float orbMinDuration = 0.5f;
    [Min(0.05f)] public float orbMaxDuration = 0.7f;
    [Min(0f)] public float orbArcHeight = 140f;
    [Min(1f)] public float counterPunchScale = 1.15f;
    [Min(0.01f)] public float counterPunchDuration = 0.1f;

    [Header("Kill Chime")]
    [Min(0f)] public float chimePitchStep = 0.05f;
    [Min(0f)] public float chimeMaxPitchBonus = 0.5f;
    [Min(0.05f)] public float chimeChainWindow = 1f;

    [Header("Hits")]
    [Min(0f)] public float hitFlashDuration = 0.06f;
    [Min(1f)] public float hitPunchScale = 1.08f;
    [Min(0f)] public float hitPunchDuration = 0.08f;
    [Min(0f)] public float hitMinInterval = 0.05f;

    [Header("Sfx Limiter")]
    [Min(1)] public int sfxMaxInstancesPerClip = 5;
    [Min(0f)] public float sfxMinInterval = 0.04f;
    [Range(0f, 0.5f)] public float sfxPitchVariation = 0.06f;
    [Range(0f, 0.5f)] public float sfxVolumeVariation = 0.1f;

    [Header("Slow Motion At High Speed")]
    [Tooltip("When off, the world shift slow motion is skipped and the boss death slow motion is halved at x2 and x3.")]
    public bool slowMotionAtHighSpeed = false;

    [Header("World UI")]
    public Material rangeMaterial;
    public Material healthBarMaterial;
    [Tooltip("Sign over the enemies that can't be hurt now.")]
    public Material enemyMarkerMaterial;
    [Tooltip("Enemies that belong to the other realm. It takes the color of that realm.")]
    public Material phasedMaterial;
    [Tooltip("Text material of the title font, drawn over everything.")]
    public Material damageTextMaterial;

    [Header("Build")]
    [Tooltip("Materials that keep shader variants enabled at runtime (for example URP Lit with _EMISSION for the hit flash) included in builds.")]
    public Material[] shaderVariantMaterials;

    private static FeedbackSettings current;
    private static FeedbackSettings fallback;

    public static FeedbackSettings Current
    {
        get
        {
            if (current != null) return current;
            current = Resources.Load<FeedbackSettings>(ResourcePath);
            if (current != null) return current;
            if (fallback == null)
            {
                fallback = CreateInstance<FeedbackSettings>();
                fallback.name = "FeedbackSettingsDefault";
                fallback.hideFlags = HideFlags.DontSave;
            }
            return fallback;
        }
    }

    public float FlashMultiplier => !flashEnabled ? 0f : (reduceFlashes || ReduceFlashesOption ? reducedFlashMultiplier : 1f);

    public const string ReduceFlashesPrefKey = "Options_ReduceFlashes";

    /// <summary>What the player chose in Options.</summary>
    public static bool ReduceFlashesOption
    {
        get => PlayerPrefs.GetInt(ReduceFlashesPrefKey, 0) == 1;
        set
        {
            PlayerPrefs.SetInt(ReduceFlashesPrefKey, value ? 1 : 0);
            PlayerPrefs.Save();
        }
    }
}
