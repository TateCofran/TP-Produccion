using Unity.Cinemachine;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

public class Core : MonoBehaviour
{
    [Header("Health")]
    [SerializeField] private int maxHealth = 10;
    private int currentHealth;

    [Header("Debug / Cheats")]
    [SerializeField] private bool infiniteHealth = false;
    public bool InfiniteHealth => infiniteHealth;

    [Header("Screen Shake")]
    [SerializeField] private CinemachineImpulseSource impulseSource;

    [Tooltip("Volume with an old red vignette. It stays off: CoreHitFeedback draws the hit.")]
    [SerializeField] private Volume damageVolume;

    public static Core Active { get; private set; }

    private void OnEnable()
    {
        Active = this;
    }

    private void OnDisable()
    {
        if (Active == this) Active = null;
    }

    private void Start()
    {
        int collapseLoss = GameModifiersManager.Instance != null ? GameModifiersManager.Instance.ConsumeCollapseCoreLoss() : 0;
        if (collapseLoss > 0) maxHealth = Mathf.Max(1, maxHealth - collapseLoss);
        currentHealth = maxHealth;
        UIController.Instance?.UpdateCoreHealth(currentHealth, maxHealth);

        if (damageVolume != null && damageVolume.profile.TryGet(out Vignette vignette)) vignette.intensity.value = 0f;
    }

    public int MaxHealth => maxHealth;
    public int CurrentHealth => currentHealth;

    public void ModifyMaxHealth(int delta)
    {
        if (delta == 0) return;

        int newMax = Mathf.Max(1, maxHealth + delta);
        int appliedDelta = newMax - maxHealth;
        maxHealth = newMax;
        currentHealth = Mathf.Clamp(currentHealth + appliedDelta, 1, maxHealth);

        UIController.Instance?.UpdateCoreHealth(currentHealth, maxHealth);
        CoreHitFeedback.NotifyHealth(currentHealth, maxHealth);
        Debug.Log($"[Core] Max health changed by {appliedDelta}. Health: {currentHealth}/{maxHealth}");
    }

    public void SetInfiniteHealth(bool enabled)
    {
        infiniteHealth = enabled;
        currentHealth = maxHealth;
        UIController.Instance?.UpdateCoreHealth(currentHealth, maxHealth);
    }

    public void TakeDamage(int amount)
    {
        if (!infiniteHealth)
        {
            currentHealth -= amount;
            if (currentHealth < 0) currentHealth = 0;
        }
        else
        {
            currentHealth = maxHealth;
        }

        UIController.Instance?.UpdateCoreHealth(currentHealth, maxHealth);
        UIController.Instance?.PulseCoreHealth();
        CoreHitFeedback.NotifyHit(currentHealth, maxHealth);

        if (impulseSource != null)
        {
            impulseSource.GenerateImpulse();
        }

        TutorialEventHub.RaiseCoreDamaged();

        if (!infiniteHealth && currentHealth <= 0)
        {
            Debug.Log("[Core] Core destroyed");
            if (GameManager.Instance != null)
                GameManager.Instance.GameOver();
        }
    }
}
