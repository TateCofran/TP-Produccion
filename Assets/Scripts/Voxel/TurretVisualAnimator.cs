using UnityEngine;

/// <summary>
/// Controla las animaciones Voxel (Build, Idle, Fire, Destroy) de cada torreta
/// exportada desde EnemyStudio sin interferir con el combate ni el targeting.
/// </summary>
[DisallowMultipleComponent]
public sealed class TurretVisualAnimator : MonoBehaviour
{
    public static readonly int HashBuild = Animator.StringToHash("Build");
    public static readonly int HashFire = Animator.StringToHash("Fire");
    public static readonly int HashDestroy = Animator.StringToHash("Destroy");
    public static readonly int HashFireSpeed = Animator.StringToHash("FireSpeed");

    [SerializeField] private Animator animator;

    private bool resolved;
    private bool hasFireSpeed;
    private float fireClipLength;

    /// <summary>Length in seconds of the Fire clip at speed 1 (0 when there is none).</summary>
    public float FireClipLength
    {
        get
        {
            ResolveAnimator();
            return fireClipLength;
        }
    }

    private void Awake()
    {
        ResolveAnimator();
    }

    private void ResolveAnimator()
    {
        if (animator == null)
        {
            animator = GetComponentInChildren<Animator>(true);
            resolved = false;
        }
        // animator.parameters is only filled while the Animator is active.
        if (resolved || animator == null || !animator.isActiveAndEnabled) return;
        var controller = animator.runtimeAnimatorController;
        if (controller == null) return;
        resolved = true;

        foreach (var clip in controller.animationClips)
            if (clip != null && (clip.name == "Fire" || clip.name.EndsWith("_Fire")))
                fireClipLength = clip.length;

        foreach (var p in animator.parameters)
            if (p.nameHash == HashFireSpeed && p.type == AnimatorControllerParameterType.Float)
                hasFireSpeed = true;
    }

    public void PlayBuild()
    {
        ResolveAnimator();
        if (animator == null || !animator.isActiveAndEnabled) return;
        animator.ResetTrigger(HashFire);
        animator.ResetTrigger(HashDestroy);
        animator.SetTrigger(HashBuild);
    }

    public void PlayFire() => PlayFire(1f);

    /// <summary>Plays the Fire clip; speed above 1 makes it fit faster fire rates.</summary>
    public void PlayFire(float speed)
    {
        ResolveAnimator();
        if (animator == null || !animator.isActiveAndEnabled) return;
        if (hasFireSpeed) animator.SetFloat(HashFireSpeed, Mathf.Max(0.01f, speed));
        animator.SetTrigger(HashFire);
    }

    public void PlayDestroy()
    {
        ResolveAnimator();
        if (animator == null || !animator.isActiveAndEnabled) return;
        animator.ResetTrigger(HashFire);
        animator.SetTrigger(HashDestroy);
    }
}
