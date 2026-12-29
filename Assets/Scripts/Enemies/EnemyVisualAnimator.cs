using UnityEngine;

/// <summary>
/// Drives the 4 Toon Mid-Poly enemy animations (Walk, Attack, Ability, Die)
/// via standard Animator parameters while staying compatible with EnemyPool reuse
/// and EnemyStatusVisuals speed scaling.
/// </summary>
[DisallowMultipleComponent]
public sealed class EnemyVisualAnimator : MonoBehaviour
{
    public static readonly int HashAttack = Animator.StringToHash("Attack");
    public static readonly int HashAbility = Animator.StringToHash("Ability");
    public static readonly int HashDie = Animator.StringToHash("Die");
    public static readonly int HashIsDead = Animator.StringToHash("IsDead");
    public static readonly int HashMoveSpeed = Animator.StringToHash("MoveSpeed");

    [SerializeField] private Animator animator;
    [SerializeField, Min(0.1f)] private float attackExitDuration = 0.42f;
    [SerializeField, Min(0.1f)] private float deathExitDuration = 0.65f;

    public bool IsPlayingExitAnimation { get; private set; }
    /// <summary>Speed of the death animation. 0 holds the pose while the body falls apart.</summary>
    public float ExitSpeed { get; set; } = 1f;
    public float AttackExitDuration => attackExitDuration;
    public float DeathExitDuration => deathExitDuration;

    private void Awake()
    {
        ResolveAnimator();
    }

    private void ResolveAnimator()
    {
        if (animator == null)
            animator = GetComponentInChildren<Animator>(true);
    }

    public void SetMoveSpeed(float speedMultiplier)
    {
        ResolveAnimator();
        if (animator == null || !animator.isActiveAndEnabled) return;
        if (IsPlayingExitAnimation) return;
        animator.SetFloat(HashMoveSpeed, Mathf.Clamp(speedMultiplier, 0f, 3f));
    }

    public void PlayAttack()
    {
        ResolveAnimator();
        IsPlayingExitAnimation = true;
        if (animator == null || !animator.isActiveAndEnabled) return;
        animator.speed = 1f;
        animator.ResetTrigger(HashAbility);
        animator.SetTrigger(HashAttack);
    }

    public void PlayAbility()
    {
        ResolveAnimator();
        if (IsPlayingExitAnimation) return;
        if (animator == null || !animator.isActiveAndEnabled) return;
        animator.SetTrigger(HashAbility);
    }

    public void PlayDeath()
    {
        ResolveAnimator();
        IsPlayingExitAnimation = true;
        if (animator == null || !animator.isActiveAndEnabled) return;
        animator.speed = 1f;
        animator.SetBool(HashIsDead, true);
        animator.ResetTrigger(HashAttack);
        animator.ResetTrigger(HashAbility);
        animator.SetTrigger(HashDie);
    }

    public void ResetForPool()
    {
        ResolveAnimator();
        IsPlayingExitAnimation = false;
        ExitSpeed = 1f;
        if (animator == null) return;
        animator.speed = 1f;
        if (animator.isActiveAndEnabled)
        {
            animator.SetBool(HashIsDead, false);
            animator.ResetTrigger(HashAttack);
            animator.ResetTrigger(HashAbility);
            animator.ResetTrigger(HashDie);
            animator.SetFloat(HashMoveSpeed, 1f);
            animator.Rebind();
            animator.Update(0f);
        }
    }
}
