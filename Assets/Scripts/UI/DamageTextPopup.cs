using System;
using TMPro;
using UnityEngine;

/// <summary>Number that jumps out of an enemy, follows it and falls. DamageNumbers reuses them.</summary>
[DisallowMultipleComponent]
public class DamageTextPopup : MonoBehaviour
{
    private const float PopTime = 0.16f;
    private const float EndTime = 0.2f;

    public event Action<DamageTextPopup> Finished;

    private TMP_Text label;
    private Transform followed;
    private Vector3 anchor;
    private Vector2 speed, moved;
    private Color color;
    private float age, life, scale, punch, flash, tilt, gravity, slam;

    private void Awake() => label = GetComponent<TMP_Text>();

    /// <param name="strength">0 for a small hit, 1 for one that slams in and stays longer.</param>
    public void Play(Transform target, Vector3 at, string text, Color tint, float size, float strength)
    {
        followed = target;
        anchor = target != null ? at - target.position : at;
        label.text = text;
        color = tint;
        scale = size;
        slam = strength;
        life = Mathf.Lerp(0.7f, 1.05f, strength);
        float side = UnityEngine.Random.Range(-1f, 1f);
        speed = new Vector2(side * Mathf.Lerp(1.5f, 0.5f, strength), Mathf.Lerp(3.4f, 2.6f, strength));
        gravity = Mathf.Lerp(7.5f, 5f, strength);
        tilt = -side * Mathf.Lerp(9f, 5f, strength);
        moved = Vector2.zero;
        age = punch = 0f;
        flash = 1f;
    }

    /// <summary>More damage for the same number: it jumps again without leaving its place.</summary>
    public void Add(string text)
    {
        label.text = text;
        punch = 1f;
        flash = 1f;
        age = Mathf.Min(age, PopTime);
        speed.y = Mathf.Max(speed.y, 0.6f);
    }

    /// <summary>False when it ended.</summary>
    public bool Tick(float dt, Camera cam)
    {
        age += dt;
        if (age >= life)
        {
            Finish();
            return false;
        }

        // It slows down up there instead of falling through the enemy
        speed.y = Mathf.Max(speed.y - gravity * dt, moved.y > 0.5f ? -0.5f : 0.2f);
        speed.x *= Mathf.Exp(-3f * dt);
        moved += speed * dt;
        punch = Mathf.MoveTowards(punch, 0f, dt * 6f);
        flash = Mathf.MoveTowards(flash, 0f, dt * 7f);

        if (followed != null && !followed.gameObject.activeInHierarchy) Release();
        var origin = followed != null ? followed.position + anchor : anchor;
        float zoom = HealthBarBillboarder.ZoomScale(cam, origin);
        var view = cam.transform;
        transform.position = origin + (view.right * moved.x + view.up * moved.y) * zoom;

        float k = Mathf.Clamp01(age / PopTime);
        float grow = slam > 0.5f ? Mathf.Lerp(2.1f, 1f, 1f - (1f - k) * (1f - k)) : k < 0.55f ? Mathf.Lerp(0.3f, 1.3f, k / 0.55f) : Mathf.Lerp(1.3f, 1f, (k - 0.55f) / 0.45f);
        float end = Mathf.InverseLerp(life - EndTime, life, age);
        float shiver = slam > 0.5f ? Mathf.Sin(age * 80f) * Mathf.Max(0f, 0.28f - age) * 16f : 0f;
        transform.rotation = view.rotation * Quaternion.Euler(0f, 0f, tilt * (1f - 0.5f * k) + shiver);
        transform.localScale = new Vector3(1f + 0.25f * end, 1f - end * end, 1f) * (scale * zoom * grow * (1f + 0.28f * punch));
        var c = Color.Lerp(color, Color.white, flash * 0.85f);
        c.a = 1f - end * end;
        label.color = c;
        return true;
    }

    private void Release()
    {
        anchor += followed.position;
        followed = null;
    }

    public void Finish()
    {
        if (!gameObject.activeSelf) return;
        followed = null;
        gameObject.SetActive(false);
        Finished?.Invoke(this);
    }
}
