using System;
using Unity.Cinemachine;
using UnityEngine;
using UnityEngine.EventSystems;

[DisallowMultipleComponent]
public class CameraController : MonoBehaviour
{
    [Header("Movement")]
    public float moveSpeed = 10f;
    [Tooltip("Pan speed scales with height: speed = moveSpeed * height / minHeight.")]
    public bool scalePanWithHeight = true;

    [Header("Zoom")]
    [Tooltip("Height change per scroll step.")]
    public float zoomSpeed = 5f;
    [Tooltip("Lowest camera height (closest).")]
    public float minHeight = 10f;
    [Tooltip("Highest camera height (farthest).")]
    public float maxHeight = 32f;
    [Tooltip("Fixed field of view. The wheel moves the camera along its view axis instead of changing the FOV.")]
    [Range(10f, 90f)] public float fixedFov = 60f;
    [Tooltip("How fast the height reaches the target. Higher is snappier.")]
    [Min(0.01f)] public float zoomSmoothing = 10f;
    [Tooltip("Normalized zoom above which the camera counts as zoomed out (tutorial event).")]
    [Range(0f, 1f)] public float zoomedOutThreshold = 0.8f;

    [Header("Fog Fit")]
    [Tooltip("Raises the max height when needed so the whole initial fog grid fits on screen at max zoom, centered on the core.")]
    public bool fitFogAtMaxZoom = true;
    [SerializeField] private FogOfWarSystem fog;
    [SerializeField, Min(0f)] private float fogFitMargin = 1f;

    public event Action<float> OnZoomChanged;

    public float ZoomNormalized => Mathf.Approximately(maxHeight, minHeight) ? 0f : Mathf.InverseLerp(minHeight, maxHeight, currentHeight);
    public float CurrentHeight => currentHeight;

    private Camera cam;
    private CinemachineCamera cinemachineCamera;
    private float targetHeight;
    private float currentHeight;
    private float lastNotifiedZoom = -1f;
    private bool zoomedOut;
    private bool initialized;
    private Vector3? focus;
    private float moved;

    private void Start()
    {
        cam = GetComponent<Camera>();
        if (cam == null) cam = Camera.main;
        cinemachineCamera = GetComponent<CinemachineCamera>();

        if (cam == null && cinemachineCamera == null)
        {
            Debug.LogWarning("[CameraController] No Camera or CinemachineCamera found. Assign the main camera");
            return;
        }

        WriteFov(fixedFov);

        currentHeight = Mathf.Clamp(transform.position.y, minHeight, maxHeight);
        targetHeight = currentHeight;
        ApplyHeight(currentHeight);
        initialized = true;

        if (fog == null) fog = FindFirstObjectByType<FogOfWarSystem>();
        if (fitFogAtMaxZoom && fog != null)
        {
            if (fog.IsInitialized) FitFog();
            else fog.OnGridInitialized += FitFog;
        }

        NotifyZoom();
    }

    private void OnDestroy()
    {
        if (fog != null) fog.OnGridInitialized -= FitFog;
    }

    private void Update()
    {
        if (!initialized) return;
        HandleMovement();
        HandleDrag();
        HandleZoom();
    }

    private Vector2 pan;

    /// <summary>From -1 to 1, reached little by little. The arrows always work.</summary>
    private static float Axis(float value, GameKey less, KeyCode lessArrow, GameKey more, KeyCode moreArrow)
    {
        float target = 0f;
        if (GameKeys.Held(less) || Input.GetKey(lessArrow)) target -= 1f;
        if (GameKeys.Held(more) || Input.GetKey(moreArrow)) target += 1f;
        if (value * target < 0f) value = 0f;
        return Mathf.MoveTowards(value, target, PanResponse * Time.unscaledDeltaTime);
    }

    private const float PanResponse = 3f;

    private void HandleMovement()
    {
        float horizontal = pan.x = Axis(pan.x, GameKey.MoveLeft, KeyCode.LeftArrow, GameKey.MoveRight, KeyCode.RightArrow);
        float vertical = pan.y = Axis(pan.y, GameKey.MoveDown, KeyCode.DownArrow, GameKey.MoveUp, KeyCode.UpArrow);

        float speed = moveSpeed;
        if (scalePanWithHeight && minHeight > 0.01f) speed *= Mathf.Max(1f, currentHeight / minHeight);

        Vector3 direction = new Vector3(horizontal, 0f, vertical);
        transform.Translate(direction * speed * Time.deltaTime, Space.World);

        if (direction.sqrMagnitude > 0.01f) CountMovement(Time.unscaledDeltaTime);
        else if (focus.HasValue) MoveToFocus();
    }

    private void CountMovement(float seconds)
    {
        focus = null;
        moved += seconds;
        if (moved < 0.4f) return;
        moved = 0f;
        TutorialEventHub.RaiseCameraMoved();
    }

    private int grabbedWith; // 0: the ground is not grabbed
    private Vector2 grabbedAt;

    /// <summary>The ground follows the cursor while the right or the middle button is held.</summary>
    private void HandleDrag()
    {
        Vector2 mouse = Input.mousePosition;
        for (int button = MouseDrag.Right; button <= MouseDrag.Middle; button++)
        {
            if (!Input.GetMouseButtonDown(button) || grabbedWith != 0 || IsPointerOverUI()) continue;
            grabbedWith = button;
            grabbedAt = mouse;
        }
        if (grabbedWith == 0) return;
        if (!Input.GetMouseButton(grabbedWith) || GameTime.IsPaused)
        {
            grabbedWith = 0;
            return;
        }
        if (!MouseDrag.Dragging(grabbedWith) || mouse == grabbedAt) return;

        var lens = cam != null ? cam : Camera.main;
        if (lens != null && TryGround(lens, grabbedAt, out var before) && TryGround(lens, mouse, out var now))
        {
            var step = before - now;
            step.y = 0f;
            transform.position += step;
            CountMovement(Time.unscaledDeltaTime);
        }
        grabbedAt = mouse;
    }

    private static bool TryGround(Camera lens, Vector2 pixel, out Vector3 point)
    {
        var ray = lens.ScreenPointToRay(pixel);
        point = default;
        if (ray.direction.y > -0.1f) return false; // near the horizon it would jump
        point = ray.GetPoint(ray.origin.y / -ray.direction.y);
        return true;
    }

    /// <summary>Glides until a point of the ground is in the middle of the screen. Moving the camera cancels it.</summary>
    public void FocusOn(Vector3 point, float zoom)
    {
        focus = point;
        targetHeight = Mathf.Lerp(minHeight, maxHeight, zoom);
    }

    public bool IsZoomedOut => ZoomNormalized >= zoomedOutThreshold;

    private void MoveToFocus()
    {
        Vector3 forward = transform.forward;
        if (forward.y > -0.05f)
        {
            focus = null;
            return;
        }
        Vector3 center = transform.position + forward * ((transform.position.y - focus.Value.y) / -forward.y);
        Vector3 left = focus.Value - center;
        left.y = 0f;
        transform.position += left * (1f - Mathf.Exp(-4f * Time.unscaledDeltaTime));
        if (left.sqrMagnitude < 0.01f) focus = null;
    }

    private void HandleZoom()
    {
        float dt = Time.unscaledDeltaTime;

        float scroll = Input.GetAxis("Mouse ScrollWheel");
        if (Mathf.Abs(scroll) > 0.0001f && (ModifierPanelSelection.IsPeeking || !IsPointerOverUI()))
            targetHeight -= scroll * zoomSpeed * 10f;

        if (GameKeys.Held(GameKey.ZoomIn))
            targetHeight -= zoomSpeed * dt;

        if (GameKeys.Held(GameKey.ZoomOut))
            targetHeight += zoomSpeed * dt;

        targetHeight = Mathf.Clamp(targetHeight, minHeight, maxHeight);

        float t = 1f - Mathf.Exp(-zoomSmoothing * dt);
        float next = Mathf.Lerp(currentHeight, targetHeight, t);
        if (Mathf.Abs(next - targetHeight) < 0.01f) next = targetHeight;

        if (!Mathf.Approximately(next, currentHeight))
        {
            ApplyHeight(next);
            currentHeight = next;
        }

        NotifyZoom();
    }

    private void ApplyHeight(float height)
    {
        Vector3 forward = transform.forward;
        float dy = height - transform.position.y;
        if (Mathf.Abs(dy) < 0.0001f) return;

        if (forward.y < -0.01f)
            transform.position -= forward * (dy / -forward.y);
        else
            transform.position += Vector3.up * dy;
    }

    private void FitFog()
    {
        if (fog == null || !fog.IsInitialized) return;

        float halfExtent = (fog.RadiusInTiles + 0.5f) * fog.Step + fogFitMargin;
        float required = RequiredHeightForSquare(halfExtent);
        if (required > maxHeight)
        {
            Debug.Log($"[CameraController] Max height raised from {maxHeight:0.#} to {required:0.#} to fit the fog grid");
            maxHeight = required;
        }
    }

    private float RequiredHeightForSquare(float halfExtent)
    {
        float pitch = Vector3.Angle(Vector3.ProjectOnPlane(transform.forward, Vector3.up), transform.forward) * Mathf.Deg2Rad;
        if (pitch < 0.05f) return maxHeight;

        float vHalf = fixedFov * 0.5f * Mathf.Deg2Rad;
        float aspect = cam != null ? cam.aspect : 16f / 9f;
        float hTan = Mathf.Tan(vHalf) * aspect;

        float nearAngle = Mathf.Min(pitch + vHalf, Mathf.PI * 0.5f - 0.001f);
        float farAngle = pitch - vHalf;

        float best = maxHeight;
        for (float h = minHeight; h <= 400f; h += 0.5f)
        {
            float centerDist = h / Mathf.Tan(pitch);
            float nearReach = centerDist - h / Mathf.Tan(nearAngle);
            bool farOk = farAngle <= 0f || h / Mathf.Tan(farAngle) - centerDist >= halfExtent;
            if (nearReach < halfExtent || !farOk) continue;

            float nearGround = centerDist - halfExtent;
            float nearDepth = nearGround * Mathf.Cos(pitch) + h * Mathf.Sin(pitch);
            if (nearDepth * hTan < halfExtent) continue;

            best = h;
            break;
        }
        return best;
    }

    private static bool IsPointerOverUI()
    {
        return EventSystem.current != null && EventSystem.current.IsPointerOverGameObject();
    }

    private void WriteFov(float fov)
    {
        if (cinemachineCamera != null)
        {
            var lens = cinemachineCamera.Lens;
            lens.FieldOfView = fov;
            cinemachineCamera.Lens = lens;
        }

        if (cam != null) cam.fieldOfView = fov;
    }

    private void NotifyZoom()
    {
        float z = ZoomNormalized;
        if (Mathf.Abs(z - lastNotifiedZoom) < 0.0005f) return;
        lastNotifiedZoom = z;
        OnZoomChanged?.Invoke(z);

        bool nowZoomedOut = z >= zoomedOutThreshold;
        if (nowZoomedOut && !zoomedOut) TutorialEventHub.RaiseZoomedOut();
        zoomedOut = nowZoomedOut;
    }
}
