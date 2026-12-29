using UnityEngine;

[System.Flags]
public enum DamageFlags
{
    None = 0,
    IgnoreInvulnerable = 1
}

public class EnemyHealth : MonoBehaviour, IDamageable
{
    [Header("Stats")]
    [SerializeField] private float maxHealth;
    [SerializeField] private float defense;
    [SerializeField] private float currentHealth;

    [SerializeField] private bool shieldAuraApplied = false;

    [SerializeField] private bool invulnerable = false;

    private bool isDead = false;
    private EnemyEffects statusEffects;
    private float shieldExtra;

    public bool HasShield => invulnerable || shieldExtra > 0f || absorb > 0f;
    public bool HasHealthShield => shieldExtra > 0f;
    public float ShieldExtra => shieldExtra + absorb;

    private float absorb;
    private float guard = 1f;

    /// <summary>Damage that something in front of the body still takes. It does not add health.</summary>
    public float Absorb => absorb;
    public void SetAbsorb(float amount)
    {
        absorb = Mathf.Max(0f, amount);
        healthBarDisplay?.UpdateHealthBar(currentHealth, maxHealth);
    }

    /// <summary>Share of the damage that gets in while an ability protects it. 1 is all of it.</summary>
    public void SetGuard(float damageShare) => guard = Mathf.Clamp01(damageShare);

    private Enemy enemyReference;
    private IHealthDisplay healthBarDisplay;
    private IEnemyDeathHandler deathHandler;

    private EnemyHealthBar healthBarConcrete;

    public event System.Action<float, float> OnDamaged;
    public event System.Action OnDied;
    public event System.Action OnHealthReset;

    public event System.Func<bool> OnPreDeath;

    public void SetInvulnerable(bool value) => invulnerable = value;
    public bool IsInvulnerable() => invulnerable;

    private void Awake()
    {
        CacheDependencies();
        if (healthBarConcrete == null)
            healthBarConcrete = GetComponent<EnemyHealthBar>();
    }

    private void OnEnable()
    {
        CacheDependenciesIfMissing();
        if (isDead) isDead = false;
        healthBarDisplay?.UpdateHealthBar(currentHealth, maxHealth);
    }

    private void CacheDependencies()
    {
        enemyReference = GetComponent<Enemy>();
        if (healthBarDisplay == null) healthBarDisplay = GetComponent<IHealthDisplay>();
        if (deathHandler == null) deathHandler = GetComponent<IEnemyDeathHandler>();
        if (healthBarConcrete == null) healthBarConcrete = GetComponent<EnemyHealthBar>();
    }

    private void CacheDependenciesIfMissing()
    {
        if (enemyReference == null || ReferenceEquals(enemyReference, null))
            enemyReference = GetComponent<Enemy>();
        if (healthBarDisplay == null)
            healthBarDisplay = GetComponent<IHealthDisplay>();
        if (deathHandler == null)
            deathHandler = GetComponent<IEnemyDeathHandler>();
        if (healthBarConcrete == null)
            healthBarConcrete = GetComponent<EnemyHealthBar>();
    }

    public void Initialize(float maxHealth, float defense)
    {
        this.maxHealth = Mathf.Max(1f, maxHealth);
        this.defense = Mathf.Max(0f, defense);
        currentHealth = this.maxHealth;
        isDead = false;

        shieldAuraApplied = false;
        invulnerable = false;
        shieldExtra = 0f;
        absorb = 0f;
        guard = 1f;

        CacheDependenciesIfMissing();
        healthBarDisplay?.UpdateHealthBar(currentHealth, this.maxHealth);
        OnHealthReset?.Invoke();
    }

    public void InitializeFromData(EnemyData data)
    {
        if (data == null)
        {
            Initialize(10f, 0f);
            return;
        }
        Initialize(data.maxHealth, data.defense);
    }

    public void SetMaxHealth(float value)
    {
        maxHealth = Mathf.Max(1f, value);
        currentHealth = Mathf.Clamp(currentHealth, 0f, maxHealth);
        healthBarDisplay?.UpdateHealthBar(currentHealth, maxHealth);
    }

    public void SetCurrentHealth(float value)
    {
        currentHealth = Mathf.Clamp(value, 0f, maxHealth);
        isDead = (currentHealth <= 0f);
        healthBarDisplay?.UpdateHealthBar(currentHealth, maxHealth);
        OnHealthReset?.Invoke();
    }

    public void SetDefense(float value) => defense = Mathf.Max(0f, value);

    private float damageTakenMultiplier = 1f;
    public float DamageTakenMultiplier => damageTakenMultiplier;
    public void SetDamageTakenMultiplier(float value) => damageTakenMultiplier = Mathf.Max(0f, value);

    public void ReviveFull()
    {
        isDead = false;
        currentHealth = Mathf.Max(1f, maxHealth);

        shieldAuraApplied = false;
        shieldExtra = 0f;

        healthBarDisplay?.UpdateHealthBar(currentHealth, maxHealth);
    }

    public static event System.Action<EnemyHealth, float, Component> OnAnyDamageTaken;
    /// <summary>Before it goes back to the pool, so its place and its effects are still there.</summary>
    public static event System.Action<EnemyHealth> OnAnyDying;
    /// <summary>A hit that an invulnerable enemy ignored.</summary>
    public static event System.Action<EnemyHealth> OnAnyBlocked;
    /// <summary>Something hit it, but it belongs to the other realm.</summary>
    public static event System.Action<Enemy> OnAnyOutOfRealm;

    public void TakeDamage(float amount)
    {
        TakeDamage(amount, DamageFlags.None, null);
    }

    public void TakeDamage(float amount, Component source)
    {
        TakeDamage(amount, DamageFlags.None, source);
    }

    public void TakeDamage(float amount, DamageFlags flags)
    {
        TakeDamage(amount, flags, null);
    }

    public void TakeDamage(float amount, DamageFlags flags, Component source)
    {
        if (isDead || (enemyReference != null && enemyReference.IsUntouchable)) return;

        if (invulnerable && (flags & DamageFlags.IgnoreInvulnerable) == 0)
        {
            OnDamaged?.Invoke(currentHealth, maxHealth);
            if (healthBarConcrete != null) healthBarConcrete.ShowBlocked();
            OnAnyBlocked?.Invoke(this);
            return;
        }

        if (enemyReference != null && !enemyReference.IsTargetable())
        {
            OnAnyOutOfRealm?.Invoke(enemyReference);
            return;
        }

        if (statusEffects == null) statusEffects = GetComponent<EnemyEffects>();
        float modAmount = amount * damageTakenMultiplier * guard * (statusEffects != null ? statusEffects.DamageTakenMultiplier : 1f);
        if (GameModifiersManager.Instance != null)
            modAmount *= GameModifiersManager.Instance.enemyDamageTakenMultiplier;

        float realDamage = Mathf.Max(0f, modAmount - defense);
        if (realDamage <= 0f) return;

        if (absorb > 0f)
        {
            float taken = Mathf.Min(absorb, realDamage);
            absorb -= taken;
            realDamage -= taken;
            if (realDamage <= 0f)
            {
                healthBarDisplay?.UpdateHealthBar(currentHealth, maxHealth);
                OnDamaged?.Invoke(currentHealth, maxHealth);
                return;
            }
        }

        float applied = Mathf.Min(realDamage, currentHealth);
        currentHealth -= realDamage;
        if (currentHealth < 0f) currentHealth = 0f;
        if (shieldExtra > 0f) shieldExtra = Mathf.Max(0f, shieldExtra - realDamage);

        if (source != null && enemyReference != null) enemyReference.LastHitSource = source;

        healthBarDisplay?.UpdateHealthBar(currentHealth, maxHealth);

        OnDamaged?.Invoke(currentHealth, maxHealth);
        OnAnyDamageTaken?.Invoke(this, applied, source);

        if (currentHealth <= 0f)
        {
            if (enemyReference != null) enemyReference.KilledBy = source;
            Die();
        }
    }

    public bool TryApplyShieldAuraBoost(float multiplier)
    {
        if (shieldAuraApplied) return false;
        shieldAuraApplied = true;

        multiplier = Mathf.Max(0.01f, multiplier);

        float oldMax = maxHealth;
        float newMax = Mathf.Round(oldMax * multiplier);
        if (newMax < 1f) newMax = 1f;

        float extra = newMax - oldMax;

        maxHealth = newMax;
        currentHealth = Mathf.Min(maxHealth, currentHealth + extra);
        shieldExtra = Mathf.Max(0f, extra);

        healthBarDisplay?.UpdateHealthBar(currentHealth, maxHealth);
        return true;
    }

    /// <summary>False when nothing was healed: dead, at full health or heal blocked.</summary>
    public bool Heal(float amount)
    {
        if (isDead || amount <= 0f || currentHealth >= maxHealth) return false;
        if (statusEffects == null) statusEffects = GetComponent<EnemyEffects>();
        if (statusEffects != null && statusEffects.IsHealBlocked) return false;
        currentHealth = Mathf.Min(maxHealth, currentHealth + amount);
        healthBarDisplay?.UpdateHealthBar(currentHealth, maxHealth);
        OnDamaged?.Invoke(currentHealth, maxHealth);
        return true;
    }

    public void MultiplyMaxHealth(float multiplier)
    {
        multiplier = Mathf.Max(0.01f, multiplier);
        maxHealth = Mathf.Round(maxHealth * multiplier);
        if (maxHealth < 1f) maxHealth = 1f;

        currentHealth = Mathf.Min(currentHealth, maxHealth);
        healthBarDisplay?.UpdateHealthBar(currentHealth, maxHealth);
    }

    public void Die()
    {
        if (OnPreDeath != null)
        {
            foreach (System.Func<bool> handler in OnPreDeath.GetInvocationList())
            {
                try
                {
                    if (handler())
                        return;
                }
                catch (System.Exception ex)
                {
                    Debug.LogException(ex);
                }
            }
        }

        if (isDead) return;
        isDead = true;
        OnAnyDying?.Invoke(this);

        healthBarDisplay?.DestroyBar();
        deathHandler?.OnEnemyDeath(enemyReference);
        OnDied?.Invoke();
    }

    public bool IsDead() => isDead;
    public float GetCurrentHealth() => currentHealth;
    public float GetMaxHealth() => maxHealth;
    public float GetDefense() => defense;
}
