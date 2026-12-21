using UnityEngine;

/// <summary>
/// Subtle stylized bob & spin animation for floating Toon Mid-Poly props
/// (Core nexus crystal, floating portal stones, Exposure crystals).
/// </summary>
public sealed class ToonFloatingVisual : MonoBehaviour
{
    [SerializeField] private float bobAmplitude = 0.06f;
    [SerializeField] private float bobFrequency = 1.8f;
    [SerializeField] private float spinSpeed = 28f;
    [SerializeField] private Vector3 spinAxis = Vector3.up;

    private Vector3 _baseLocalPos;
    private float _phaseOffset;

    private void Awake()
    {
        _baseLocalPos = transform.localPosition;
        _phaseOffset = (transform.position.x * 0.73f + transform.position.z * 1.19f);
    }

    private void Update()
    {
        if (bobAmplitude > 0.0001f)
        {
            float y = Mathf.Sin(Time.time * bobFrequency + _phaseOffset) * bobAmplitude;
            transform.localPosition = _baseLocalPos + Vector3.up * y;
        }

        if (Mathf.Abs(spinSpeed) > 0.01f)
        {
            transform.Rotate(spinAxis, spinSpeed * Time.deltaTime, Space.Self);
        }
    }
}
