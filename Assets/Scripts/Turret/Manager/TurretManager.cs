using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using TMPro;

public class TurretManager : MonoBehaviour
{
    [Header("UI")]
    public GameObject turretUIPrefab;

    private List<Turret> activeTurrets = new List<Turret>();
    private static TurretManager instance;

    public static TurretManager Existing => instance;

    public static TurretManager Instance
    {
        get
        {
            if (instance == null && Application.isPlaying)
                instance = new GameObject("TurretManager").AddComponent<TurretManager>();
            return instance;
        }
    }

    private float globalTurretMissChance = 0f;

    private void Awake()
    {
        if (instance == null)
            instance = this;
        else if (instance != this)
            Destroy(gameObject);
    }

    private void OnDestroy()
    {
        if (instance == this) instance = null;
    }
    public event System.Action OnTurretsChanged;

    public void RegisterTurret(Turret turret)
    {
        if (turret == null || activeTurrets.Contains(turret)) return;
        activeTurrets.Add(turret);
        OnTurretsChanged?.Invoke();
    }

    public void UnregisterTurret(Turret turret)
    {
        if (activeTurrets.Remove(turret))
            OnTurretsChanged?.Invoke();
    }

    public IReadOnlyList<Turret> GetAllTurrets()
    {
        return activeTurrets;
    }

    public void SetGlobalTurretMissChance(float value)
    {
        globalTurretMissChance = Mathf.Clamp01(value);
    }

    public float GetGlobalTurretMissChance()
    {
        return globalTurretMissChance;
    }
}
