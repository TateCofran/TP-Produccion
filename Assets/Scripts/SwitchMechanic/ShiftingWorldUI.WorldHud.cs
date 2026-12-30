using System;
using System.Collections;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;
using static ShiftingWorldMechanic;

// World meter, progress bars, world icon, cooldown ring and lanes label.
public partial class ShiftingWorldUI
{
    [Header("Progress Bars (Filled)")]
    [SerializeField] private Image normalWorldFill;
    [SerializeField] private Image otherWorldFill;
    [SerializeField] private Image worldToggleCooldownFill;

    [Header("Meter Shader Value (_MeterValue)")]
    [Tooltip("Graphic whose material uses the shader _MeterValue parameter.")]
    [SerializeField] private Graphic meterGraphic;
    [SerializeField, Range(0f, 1f)]
    private float meterValue = 0f;

    private Material meterMaterial;
    private static readonly int MeterValuePropertyId = Shader.PropertyToID("_MeterValue");

    [Header("World Icon")]
    [SerializeField] private Image worldIcon;
    [SerializeField] private Sprite normalWorldSprite;
    [SerializeField] private Sprite otherWorldSprite;
    [SerializeField] private float pulseScale = 1.2f;
    [SerializeField] private float pulseSpeed = 2.5f;

    [Header("References")]
    [SerializeField] private RectTransform uiContainer;

    private Coroutine blinkRoutine;
    [SerializeField] private float blinkSpeed = 0.6f;
    [SerializeField] private Color blinkColor = Color.white * 1.5f;

    private ShiftingWorldMechanic.World currentWorld;

    [Header("Cooldown Ring Shake")]
    [Tooltip("Shaken when the switch key is pressed during the cooldown. Uses the cooldown fill when empty.")]
    [SerializeField] private RectTransform cooldownRing;
    [SerializeField, Min(0f)] private float ringShakeDistance = 8f;
    [SerializeField, Min(0.01f)] private float ringShakeDuration = 0.25f;
    private Coroutine ringShakeRoutine;
    private Vector2 ringRestPosition;
    private bool ringShaking;

    public bool IsRingShaking => ringShaking;
    private void TryInitMeterMaterial()
    {
        if (meterGraphic == null) return;

        if (meterMaterial == null)
        {
            meterMaterial = meterGraphic.material;
        }
    }

    private void ApplyMeterValueToMaterial()
    {
        if (meterMaterial == null) return;

        if (meterMaterial.HasFloat(MeterValuePropertyId))
        {
            meterMaterial.SetFloat(MeterValuePropertyId, Mathf.Clamp01(meterValue));
        }
    }

    private void SetMeterValue(float normalized)
    {
        meterValue = Mathf.Clamp01(normalized);
        TryInitMeterMaterial();
        ApplyMeterValueToMaterial();
    }

    [Header("Lanes (MD15)")]
    [SerializeField] private TMP_Text lanesLabel;

    public void SetLanes(int lanes, float bonus)
    {
        if (lanesLabel == null) lanesLabel = CreateLanesLabel();
        if (lanesLabel == null) return;
        bool show = lanes > 1;
        lanesLabel.gameObject.SetActive(show);
        if (show) lanesLabel.text = $"Lanes: {lanes} (+{bonus * 100f:0}% build speed)";
    }

    private TMP_Text turretPaceLabel;

    /// <summary>Next to the lanes, only while the turrets placed slow their bar down.</summary>
    public void SetTurretPace(int turrets, float pace)
    {
        bool show = pace < 0.995f;
        if (turretPaceLabel == null && show && lanesLabel != null)
        {
            turretPaceLabel = Instantiate(lanesLabel, lanesLabel.transform.parent);
            turretPaceLabel.name = "TurretPace";
            turretPaceLabel.transform.SetSiblingIndex(lanesLabel.transform.GetSiblingIndex() + 1);
            Loc.Attach(turretPaceLabel);
        }
        if (turretPaceLabel == null) return;
        turretPaceLabel.gameObject.SetActive(show);
        if (show) turretPaceLabel.text = $"Turrets: {turrets} (bar speed -{(1f - pace) * 100f:0}%)";
    }

    private TMP_Text CreateLanesLabel()
    {
        var anchor = normalWorldFill != null ? normalWorldFill.rectTransform.parent as RectTransform : null;
        if (anchor == null) return null;
        var rt = UiKit.Rect(anchor, "LanesLabel", new Vector2(0f, 0f), new Vector2(1f, 0f), new Vector2(0f, -30f), new Vector2(0f, -4f));
        var text = rt.gameObject.AddComponent<TextMeshProUGUI>();
        text.fontSize = 18f;
        text.alignment = TextAlignmentOptions.Center;
        text.color = Color.white;
        text.raycastTarget = false;
        text.textWrappingMode = TextWrappingModes.NoWrap;
        return text;
    }

    public void SetWorldProgress(float normal01, float other01)
    {
        if (normalWorldFill)
        {
            if (normalWorldFill.type != Image.Type.Filled) normalWorldFill.type = Image.Type.Filled;
            normalWorldFill.fillAmount = Mathf.Clamp01(normal01);
        }

        if (otherWorldFill)
        {
            if (otherWorldFill.type != Image.Type.Filled) otherWorldFill.type = Image.Type.Filled;
            otherWorldFill.fillAmount = Mathf.Clamp01(other01);
        }
    }

    public void SetWorldToggleCooldown(float normalized)
    {
        float clamped = Mathf.Clamp01(normalized);

        if (worldToggleCooldownFill)
        {
            if (worldToggleCooldownFill.type != Image.Type.Filled)
                worldToggleCooldownFill.type = Image.Type.Filled;

            worldToggleCooldownFill.fillAmount = clamped;
        }

        SetMeterValue(clamped);

        if (clamped >= 1f)
        {
            if (blinkRoutine == null)
                blinkRoutine = StartCoroutine(BlinkWorldIcon());
        }
        else
        {
            if (blinkRoutine != null)
            {
                StopCoroutine(blinkRoutine);
                blinkRoutine = null;
                ResetWorldIconColor();
            }
        }
    }
    private Color GetCurrentWorldBaseColor()
    {
        return currentWorld == ShiftingWorldMechanic.World.Normal
            ? Color.blue
            : Color.red;
    }

    private void ResetWorldIconColor()
    {
        if (worldIcon == null) return;
        worldIcon.color = GetCurrentWorldBaseColor();
    }

    private IEnumerator BlinkWorldIcon()
    {
        if (worldIcon == null)
            yield break;

        bool toggle = false;

        while (true)
        {
            toggle = !toggle;

            worldIcon.color = toggle ? blinkColor : GetCurrentWorldBaseColor();

            yield return new WaitForSeconds(blinkSpeed);
        }
    }

    public void ShakeCooldownRing()
    {
        var ring = cooldownRing != null ? cooldownRing : (worldToggleCooldownFill != null ? worldToggleCooldownFill.rectTransform : null);
        if (ring == null) return;
        if (ringShakeRoutine != null)
        {
            StopCoroutine(ringShakeRoutine);
            ring.anchoredPosition = ringRestPosition;
        }
        ringShakeRoutine = StartCoroutine(RingShake(ring));
    }

    private IEnumerator RingShake(RectTransform ring)
    {
        ringShaking = true;
        ringRestPosition = ring.anchoredPosition;
        float t = 0f;
        while (t < ringShakeDuration)
        {
            t += Time.unscaledDeltaTime;
            float k = Mathf.Clamp01(t / ringShakeDuration);
            float offset = Mathf.Sin(k * Mathf.PI * 8f) * ringShakeDistance * (1f - k);
            ring.anchoredPosition = ringRestPosition + new Vector2(offset, 0f);
            yield return null;
        }
        ring.anchoredPosition = ringRestPosition;
        ringShaking = false;
        ringShakeRoutine = null;
    }

    public void SetWorldIcon(ShiftingWorldMechanic.World world)
    {
        if (worldIcon == null) return;

        currentWorld = world;

        switch (world)
        {
            case ShiftingWorldMechanic.World.Normal:
                worldIcon.sprite = normalWorldSprite;
                worldIcon.color = Color.blue;
                break;

            case ShiftingWorldMechanic.World.Other:
                worldIcon.sprite = otherWorldSprite;
                worldIcon.color = Color.red;
                break;
        }

        if (uiContainer != null)
        {
            StopAllCoroutines();
            ringShaking = false;
            ringShakeRoutine = null;
            blinkRoutine = null;
            StartCoroutine(AnimatePulse(uiContainer));
        }
    }

    private IEnumerator AnimatePulse(RectTransform target)
    {
        Vector3 originalScale = target.localScale;
        Vector3 targetScale = originalScale * pulseScale;
        float t = 0f;

        while (t < 1f)
        {
            t += Time.deltaTime / pulseSpeed;
            target.localScale = Vector3.Lerp(originalScale, targetScale, t);
            yield return null;
        }

        t = 0f;
        while (t < 1f)
        {
            t += Time.deltaTime / pulseSpeed;
            target.localScale = Vector3.Lerp(targetScale, originalScale, t);
            yield return null;
        }

        target.localScale = originalScale;
    }
}
