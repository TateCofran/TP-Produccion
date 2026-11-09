using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

[RequireComponent(typeof(AudioSource))]
public class UIAudioManager : MonoBehaviour
{
    public static UIAudioManager instance;

    [Header("Click Sound")]
    [SerializeField] private AudioClip clickSound;

    private AudioSource audioSource;
    private PointerEventData pointerData;
    private EventSystem pointerOwner;
    private readonly List<RaycastResult> raycastResults = new();

    private void Start()
    {
        audioSource = GetComponent<AudioSource>();
    }

    private void Update()
    {
        if (!Input.GetMouseButtonUp(0)) return;
        var eventSystem = EventSystem.current;
        if (eventSystem == null) return;

        if (pointerData == null || pointerOwner != eventSystem)
        {
            pointerData = new PointerEventData(eventSystem);
            pointerOwner = eventSystem;
        }
        pointerData.position = Input.mousePosition;
        raycastResults.Clear();
        eventSystem.RaycastAll(pointerData, raycastResults);
        if (raycastResults.Count == 0) return;

        var button = raycastResults[0].gameObject.GetComponentInParent<Button>();
        if (button != null && button.IsInteractable()) PlayClickSound();
    }

    private void PlayClickSound()
    {
        if (clickSound && audioSource)
            audioSource.PlayOneShot(clickSound);
    }
}
