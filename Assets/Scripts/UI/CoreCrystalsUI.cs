using System.Collections;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

/// <summary>Core health around the portal: one crystal for each point. A hit turns the lost ones red and drops them.</summary>
[DisallowMultipleComponent]
public class CoreCrystalsUI : MonoBehaviour
{
    private const float Arc = 66f;
    private const int MaxCrystals = 24;

    [SerializeField] private RectTransform center;
    [Tooltip("Shakes with every hit.")]
    [SerializeField] private RectTransform heart;
    [SerializeField] private TMP_Text label;
    [SerializeField] private Image labelBack;
    [SerializeField, Min(1f)] private float radius = 135f;
    [SerializeField, Min(0)] private int lowHealth = 3;

    private int shown = -1, shownMax = -1;
    private float hitAt = -10f;
    private Coroutine shake;
    private Vector2 heartRest;

    private void Awake() => heartRest = heart.anchoredPosition;

    private void Update()
    {
        var core = Core.Active;
        if (core == null) return;
        int health = core.CurrentHealth, max = core.MaxHealth;
        if (health != shown || max != shownMax)
        {
            int before = max == shownMax ? shown : health;
            shown = health;
            shownMax = max;
            Build(before);
            if (health < before) Hit();
        }

        bool low = health <= lowHealth;
        bool hurt = Time.unscaledTime - hitAt < 0.8f;
        labelBack.color = low || hurt ? EffectPaletteSO.Current.threat : UiKit.Well;
        label.color = low || hurt ? Color.white : (Color)new Color32(0x55, 0xdc, 0xf5, 255);
        if (!low) return;
        // The last crystals blink
        float alpha = Time.unscaledTime % 0.8f < 0.4f ? 1f : 0.45f;
        foreach (Transform t in center)
            if (t.name == "On") t.GetComponent<Image>().color = new Color(1f, 1f, 1f, alpha);
    }

    private void Build(int before)
    {
        for (int i = center.childCount - 1; i >= 0; i--)
            if (center.GetChild(i).name != "Lost") Destroy(center.GetChild(i).gameObject);

        int count = Mathf.Min(MaxCrystals, shownMax);
        int on = Mathf.CeilToInt((float)shown / shownMax * count), was = Mathf.CeilToInt((float)before / shownMax * count);
        for (int i = 0; i < count; i++)
        {
            float angle = count > 1 ? -Arc + Arc * 2f * i / (count - 1) : 0f;
            Crystal(i < on ? "On" : "Off", i >= on ? "CrystalDim" : shown <= lowHealth ? "CrystalThreat" : "CrystalCore", angle);
            if (i >= on && i < was) StartCoroutine(Fall(Crystal("Lost", "CrystalThreat", angle), angle));
        }
        label.text = $"{shown}/{shownMax}";
    }

    private Image Crystal(string name, string sprite, float angle)
    {
        var image = UiKit.Glyph(center, sprite, Color.white, 40.5f);
        image.name = name;
        image.rectTransform.sizeDelta = new Vector2(27f, 40.5f);
        Place(image.rectTransform, angle, radius);
        return image;
    }

    private static void Place(RectTransform rt, float angle, float distance)
    {
        var turn = Quaternion.Euler(0f, 0f, -angle);
        rt.localRotation = turn;
        rt.anchoredPosition = turn * new Vector2(0f, distance);
    }

    private void Hit()
    {
        hitAt = Time.unscaledTime;
        if (shake != null) StopCoroutine(shake);
        shake = StartCoroutine(Shake());
    }

    private IEnumerator Shake()
    {
        float strength = CameraShake.OptionMultiplier * 10f;
        for (float t = 0f; t < 0.42f; t += Time.unscaledDeltaTime)
        {
            float k = 1f - t / 0.42f;
            heart.anchoredPosition = heartRest + new Vector2(Mathf.Sin(t * 55f), Mathf.Cos(t * 41f) * 0.4f) * (strength * k);
            yield return null;
        }
        heart.anchoredPosition = heartRest;
        shake = null;
    }

    private IEnumerator Fall(Image crystal, float angle)
    {
        const float duration = 0.8f;
        for (float t = 0f; t < duration; t += Time.unscaledDeltaTime)
        {
            float k = Mathf.Floor(t / duration * 12f) / 12f; // in steps, like the voxel animations
            Place(crystal.rectTransform, angle, radius + Mathf.Lerp(0f, 90f, k * k));
            crystal.rectTransform.localRotation *= Quaternion.Euler(0f, 0f, -120f * k);
            crystal.rectTransform.localScale = Vector3.one * Mathf.Lerp(1.7f, 0.5f, k);
            crystal.color = new Color(1f, 1f, 1f, k < 0.35f ? 1f : 1f - (k - 0.35f) / 0.65f);
            yield return null;
        }
        Destroy(crystal.gameObject);
    }
}
