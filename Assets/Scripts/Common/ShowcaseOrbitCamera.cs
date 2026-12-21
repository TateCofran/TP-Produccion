using UnityEngine;

/// <summary>
/// Lightweight inspection camera for ToonMidPolyShowcase.unity.
/// Right-click drag to orbit, scroll to zoom, WASD/arrows to pan,
/// keys 0-6 jump to gallery sections.
/// </summary>
public sealed class ShowcaseOrbitCamera : MonoBehaviour
{
    [SerializeField] private Vector3 focusPoint = new Vector3(0f, 1.0f, 0f);
    [SerializeField] private float distance = 22f;
    [SerializeField] private float yaw = 0f;
    [SerializeField] private float pitch = 32f;

    [SerializeField] private float orbitSpeed = 4.5f;
    [SerializeField] private float panSpeed = 12f;
    [SerializeField] private float zoomSpeed = 8f;
    [SerializeField] private float minDistance = 3f;
    [SerializeField] private float maxDistance = 45f;

    private Vector3 _targetFocus;
    private float _targetDistance;
    private float _targetYaw;
    private float _targetPitch;

    private void Awake()
    {
        _targetFocus = focusPoint;
        _targetDistance = distance;
        _targetYaw = yaw;
        _targetPitch = pitch;
        ApplyTransform();
    }

    private void Update()
    {
        HandlePresets();
        HandleEnemyAnimPreview();

        if (Input.GetMouseButton(1) || Input.GetMouseButton(0))
        {
            _targetYaw += Input.GetAxis("Mouse X") * orbitSpeed;
            _targetPitch = Mathf.Clamp(_targetPitch - Input.GetAxis("Mouse Y") * orbitSpeed, 8f, 82f);
        }

        float scroll = Input.GetAxis("Mouse ScrollWheel");
        if (Mathf.Abs(scroll) > 0.0001f)
        {
            _targetDistance = Mathf.Clamp(_targetDistance - scroll * zoomSpeed * (_targetDistance * 0.2f), minDistance, maxDistance);
        }

        float h = Input.GetAxis("Horizontal");
        float v = Input.GetAxis("Vertical");
        if (Mathf.Abs(h) > 0.01f || Mathf.Abs(v) > 0.01f)
        {
            Vector3 forward = Vector3.ProjectOnPlane(transform.forward, Vector3.up).normalized;
            Vector3 right = Vector3.ProjectOnPlane(transform.right, Vector3.up).normalized;
            _targetFocus += (right * h + forward * v) * (panSpeed * Time.deltaTime);
        }

        float t = 1f - Mathf.Exp(-10f * Time.deltaTime);
        focusPoint = Vector3.Lerp(focusPoint, _targetFocus, t);
        distance = Mathf.Lerp(distance, _targetDistance, t);
        yaw = Mathf.Lerp(yaw, _targetYaw, t);
        pitch = Mathf.Lerp(pitch, _targetPitch, t);

        ApplyTransform();
    }

    private void HandlePresets()
    {
        if (Input.GetKeyDown(KeyCode.Alpha0)) SetView(new Vector3(0f, 1.0f, -1f), 26f, 0f, 36f);      // Overview
        else if (Input.GetKeyDown(KeyCode.Alpha1)) SetView(new Vector3(0f, 1.1f, 9f), 11f, 0f, 26f);   // Core, Board, Portal, Shield
        else if (Input.GetKeyDown(KeyCode.Alpha2)) SetView(new Vector3(0f, 0.7f, 4.5f), 11f, 0f, 32f); // Paths
        else if (Input.GetKeyDown(KeyCode.Alpha3)) SetView(new Vector3(0f, 1.0f, 0f), 16f, 0f, 26f);   // 13 Turrets
        else if (Input.GetKeyDown(KeyCode.Alpha4)) SetView(new Vector3(0f, 1.1f, -5f), 11f, 0f, 22f);  // Enemies Zone 1
        else if (Input.GetKeyDown(KeyCode.Alpha5)) SetView(new Vector3(0f, 1.1f, -9f), 11f, 0f, 22f);  // Enemies Zone 2
        else if (Input.GetKeyDown(KeyCode.Alpha6)) SetView(new Vector3(0f, 1.2f, -13f), 12f, 0f, 22f); // Enemies Zone 3
    }

    private void SetView(Vector3 focus, float dist, float newYaw, float newPitch)
    {
        _targetFocus = focus;
        _targetDistance = dist;
        _targetYaw = newYaw;
        _targetPitch = newPitch;
    }

    private void ApplyTransform()
    {
        Quaternion rot = Quaternion.Euler(pitch, yaw, 0f);
        transform.position = focusPoint - rot * (Vector3.forward * distance);
        transform.rotation = rot;
    }

    private void HandleEnemyAnimPreview()
    {
        if (Input.GetKeyDown(KeyCode.T))
            foreach (var a in FindObjectsByType<EnemyVisualAnimator>(FindObjectsSortMode.None)) { a.ResetForPool(); a.PlayAttack(); }
        else if (Input.GetKeyDown(KeyCode.Y))
            foreach (var a in FindObjectsByType<EnemyVisualAnimator>(FindObjectsSortMode.None)) { a.ResetForPool(); a.PlayAbility(); }
        else if (Input.GetKeyDown(KeyCode.U))
            foreach (var a in FindObjectsByType<EnemyVisualAnimator>(FindObjectsSortMode.None)) { a.ResetForPool(); a.PlayDeath(); }
        else if (Input.GetKeyDown(KeyCode.I))
            foreach (var a in FindObjectsByType<EnemyVisualAnimator>(FindObjectsSortMode.None)) a.ResetForPool();
    }

    private void OnGUI()
    {
        GUI.Box(new Rect(14, 14, 520, 74),
            "SHADOW REALMS — Toon Mid-Poly Asset Showcase\n" +
            "Drag: Orbit | Scroll: Zoom | WASD: Pan | [0] Todo [1] Core/Tablero [2] Paths [3] Torretas [4-6] Enemigos\n" +
            "Animaciones Enemigos: [T] Ataque | [Y] Habilidad | [U] Muerte | [I] Reiniciar Walk");
    }
}
