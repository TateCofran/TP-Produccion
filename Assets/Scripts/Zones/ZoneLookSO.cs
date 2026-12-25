using System;
using UnityEngine;

/// <summary>Look of one zone. The same values as zones.js in Enemy Studio.</summary>
[Serializable]
public class ZoneLook
{
    public string name;
    public Color accent = Color.white;

    [Header("Ground")]
    [Tooltip("Off: the grass keeps its own colours.")]
    public bool paintGrass;
    public Color grassDark, grassMid, grassLight;
    [Tooltip("Multiplies stone and dirt.")]
    public Color stone = Color.white;
    [Tooltip("Multiplies the dead grass of the Shadow Realm.")]
    public Color veil = Color.white;
    [Tooltip("Glow at the bottom of the broken ground.")]
    public Color deep = Color.white;
    [Tooltip("Half of the map in each realm at the same time.")]
    public bool split;

    [Header("Light")]
    public Color sky;
    public Color ambientSky = Color.white, ambientGround = Color.gray;
    [Min(0f)] public float ambient = 0.95f;
    public Color sun = Color.white;
    [Min(0f)] public float sunPower = 2f;

    [Header("Air")]
    public Color mote = Color.white;
    [Tooltip("Metres per second. Negative falls.")]
    public float moteRise, moteDrift;
    [Min(0f)] public float moteSize = 0.03f;

    [Header("Things around the shrines")]
    public GameObject[] props = new GameObject[0];
}

/// <summary>Look of every zone, in order. The one after the last zone is the final battle.</summary>
[CreateAssetMenu(fileName = "ZoneLooks", menuName = "Shadow Realms/Zone Looks")]
public class ZoneLookSO : ScriptableObject
{
    public ZoneLook[] zones = new ZoneLook[0];

    /// <summary>Zone from 1.</summary>
    public ZoneLook Of(int zone) => zones.Length == 0 ? null : zones[Mathf.Clamp(zone, 1, zones.Length) - 1];
}
