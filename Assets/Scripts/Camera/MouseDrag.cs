using UnityEngine;

/// <summary>The right and middle buttons move the camera when they drag and act when they click, so a click counts on release.</summary>
public static class MouseDrag
{
    public const int Right = 1, Middle = 2;
    private const float Threshold = 8f; // pixels, on a 1080p screen

    private static readonly Vector2[] from = new Vector2[3];
    private static readonly bool[] dragging = new bool[3];
    private static readonly bool[] pressed = new bool[3];
    private static int readAt = -1;

    /// <summary>Released without having moved.</summary>
    public static bool Clicked(int button)
    {
        Read();
        return pressed[button] && Input.GetMouseButtonUp(button) && !dragging[button];
    }

    public static bool Dragging(int button)
    {
        Read();
        return dragging[button] && Input.GetMouseButton(button);
    }

    public static bool IsDrag(Vector2 from, Vector2 to, float screenHeight) => (to - from).magnitude > Threshold * Mathf.Max(1f, screenHeight / 1080f);

    // Whoever asks first in the frame reads the mouse for all
    private static void Read()
    {
        if (readAt == Time.frameCount) return;
        readAt = Time.frameCount;
        for (int button = Right; button <= Middle; button++)
        {
            if (Input.GetMouseButtonDown(button))
            {
                from[button] = Input.mousePosition;
                dragging[button] = false;
                pressed[button] = true;
            }
            else if (Input.GetMouseButton(button) || Input.GetMouseButtonUp(button)) dragging[button] |= IsDrag(from[button], Input.mousePosition, Screen.height);
            else pressed[button] = dragging[button] = false;
        }
    }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetStatics()
    {
        readAt = -1;
        for (int i = 0; i < pressed.Length; i++) pressed[i] = dragging[i] = false;
    }
}
