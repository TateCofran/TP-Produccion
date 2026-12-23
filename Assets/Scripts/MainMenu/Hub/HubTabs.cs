using TMPro;
using UnityEngine;
using UnityEngine.UI;

/// <summary>Marks the tab of the open hall.</summary>
[DisallowMultipleComponent]
public class HubTabs : MonoBehaviour
{
    [SerializeField] private CameraPanelManager manager;
    [SerializeField] private Button[] tabs;
    [Tooltip("Camera key each tab goes to, in the same order.")]
    [SerializeField] private string[] keys;

    private string shown;

    private void OnEnable() => shown = null;

    private void Update()
    {
        if (manager.CurrentKey == shown) return;
        shown = manager.CurrentKey;
        for (int i = 0; i < tabs.Length; i++)
        {
            bool on = keys[i] == shown;
            UiKit.Skin(tabs[i], on ? "Bone" : "Slab", on ? "Bone" : "Block");
            Color ink = on ? UiKit.DarkInk : UiKit.Ink2;
            tabs[i].GetComponentInChildren<TMP_Text>().color = ink;
            tabs[i].transform.Find("TabIcon").GetComponent<Image>().color = ink;
        }
    }
}
