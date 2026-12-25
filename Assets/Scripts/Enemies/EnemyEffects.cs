using System.Collections;
using System.Collections.Generic;
using UnityEngine;

[DisallowMultipleComponent]
public class EnemyEffects : MonoBehaviour, IPathAffectable, ISlowable
{
    [SerializeField] private EnemyHealth health;

    public bool IsStunned => _stunUntil > Time.time;
    public bool IsExposed => _exposedUntil > Time.time;
    public bool IsHealBlocked => _healBlockedUntil > Time.time;
    public float SlowAmount => _slowUntil > Time.time ? _currentSlow : 0f;

    private float _exposedUntil;
    private float _healBlockedUntil;
    private float _steamedUntil;
    private float _steamBonus;
    private float _burstUntil;
    private float _nextChain;
    private ParticleSystem _steamFx;
    private ParticleSystem _healBlockFx;
    private static Material _healBlockMaterial;

    public void ApplyExposure(float duration)
    {
        if (duration <= 0f) return;
        _exposedUntil = Mathf.Max(_exposedUntil, Time.time + duration);
    }

    public bool IsSteamed => _steamedUntil > Time.time;
    public float DamageTakenMultiplier => IsSteamed ? 1f + _steamBonus : 1f;
    /// <summary>It explodes if it dies now.</summary>
    public bool IsBurstReady => _burstUntil > Time.time;

    public void ApplySteam(float damageTaken, float duration)
    {
        if (duration <= 0f) return;
        _steamBonus = damageTaken;
        _steamedUntil = Mathf.Max(_steamedUntil, Time.time + duration);
        if (_steamFx == null) _steamFx = CreateFx("SteamFx", new Color(0.92f, 0.95f, 1f, 0.8f), 0.9f);
        if (!_steamFx.isPlaying) _steamFx.Play();
    }

    public void ReadyBurst(float duration) => _burstUntil = Mathf.Max(_burstUntil, Time.time + duration);

    /// <summary>True once per cooldown: the same enemy cannot start or get chains all the time.</summary>
    public bool TryConsumeChain(float cooldown)
    {
        if (Time.time < _nextChain) return false;
        _nextChain = Time.time + cooldown;
        return true;
    }

    public bool CanChain => Time.time >= _nextChain;

    public void ApplyHealBlock(float duration)
    {
        if (duration <= 0f) return;
        _healBlockedUntil = Mathf.Max(_healBlockedUntil, Time.time + duration);
        if (_healBlockFx == null) _healBlockFx = CreateFx("HealBlockFx", new Color(0.12f, 0.3f, 0.12f, 0.85f), 0.4f);
        if (!_healBlockFx.isPlaying) _healBlockFx.Play();
    }

    public void ClearStatus()
    {
        _exposedUntil = 0f;
        _healBlockedUntil = 0f;
        _steamedUntil = 0f;
        _burstUntil = 0f;
        _nextChain = 0f;
        if (_steamFx != null) _steamFx.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
        _stunUntil = 0f;
        _slowUntil = 0f;
        _currentSlow = 0f;
        if (_healBlockFx != null) _healBlockFx.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
    }

    private ParticleSystem CreateFx(string fxName, Color color, float speed)
    {
        var go = new GameObject(fxName);
        go.transform.SetParent(transform, false);
        go.transform.localPosition = new Vector3(0f, 1.2f, 0f);
        var fx = go.AddComponent<ParticleSystem>();
        fx.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
        var main = fx.main;
        main.loop = true;
        main.startLifetime = 0.8f;
        main.startSpeed = speed;
        main.startSize = new ParticleSystem.MinMaxCurve(0.12f, 0.22f);
        main.startColor = color;
        main.simulationSpace = ParticleSystemSimulationSpace.World;
        main.maxParticles = 24;
        var emission = fx.emission;
        emission.rateOverTime = 10f;
        var shape = fx.shape;
        shape.shapeType = ParticleSystemShapeType.Sphere;
        shape.radius = 0.3f;
        var r = go.GetComponent<ParticleSystemRenderer>();
        if (_healBlockMaterial == null)
        {
            var shader = Shader.Find("Universal Render Pipeline/Particles/Unlit");
            _healBlockMaterial = new Material(shader != null ? shader : Shader.Find("Sprites/Default")) { hideFlags = HideFlags.DontSave };
        }
        r.sharedMaterial = _healBlockMaterial;
        return fx;
    }

    private const float MaxSpeedBuff = 2f;

    public float CurrentSpeedMultiplier
    {
        get
        {
            if (IsStunned) return 0f;

            float mult = 1f;

            PurgeExpired(_speedMults);

            foreach (var kv in _speedMults)
                mult *= Mathf.Max(0f, kv.Value.value);

            // Cap the buffs before the slow: otherwise a big buff absorbs it
            return Mathf.Min(mult, MaxSpeedBuff) * Mathf.Clamp01(1f - _currentSlow);
        }
    }

    private struct TimedValue<T> { public T value; public float until; }
    private readonly Dictionary<object, TimedValue<float>> _speedMults = new();
    private static readonly List<object> _toRemove = new();

    private float _currentSlow, _slowUntil, _stunUntil;
    private Coroutine _dotCo;

    private void Awake()
    {
        if (!health) health = GetComponent<EnemyHealth>();
    }

    private void Update()
    {
        if (Time.time > _slowUntil) _currentSlow = 0f;
        if (_steamFx != null && _steamFx.isPlaying && !IsSteamed) _steamFx.Stop(true, ParticleSystemStopBehavior.StopEmitting);
        if (_healBlockFx != null && _healBlockFx.isPlaying && !IsHealBlocked) _healBlockFx.Stop(true, ParticleSystemStopBehavior.StopEmitting);
    }

    public void AddSpeedMultiplier(object key, float multiplier)
    {
        if (key == null) key = this;
        _speedMults[key] = new TimedValue<float> { value = multiplier, until = 0f };
    }

    public void AddSpeedMultiplier(object key, float multiplier, float duration)
    {
        if (key == null) key = this;
        float until = duration > 0f ? Time.time + duration : 0f;
        _speedMults[key] = new TimedValue<float> { value = multiplier, until = until };
    }

    public void RemoveSpeedMultiplier(object key)
    {
        if (key == null) key = this;
        _speedMults.Remove(key);
    }

    private void PurgeExpired(Dictionary<object, TimedValue<float>> dict)
    {
        if (dict.Count == 0) return;
        float now = Time.time;
        _toRemove.Clear();
        foreach (var kv in dict)
        {
            if (kv.Value.until > 0f && now > kv.Value.until)
                _toRemove.Add(kv.Key);
        }
        for (int i = 0; i < _toRemove.Count; i++)
            dict.Remove(_toRemove[i]);
        _toRemove.Clear();
    }

    private float nextTileTick;

    public float NextTileTick => nextTileTick;

    public void ApplyInstantDamage(int amount)
    {
        ApplyInstantDamage((float)amount);
    }

    public void ApplyInstantDamage(float amount)
    {
        ApplyInstantDamage(amount, null);
    }

    public void ApplyInstantDamage(float amount, Component source)
    {
        if (amount <= 0f || health == null) return;
        health.TakeDamage(amount, source);
    }

    public bool TryConsumeTileTick(float now, float interval)
    {
        if (now < nextTileTick) return false;
        nextTileTick = now + Mathf.Max(0.01f, interval);
        return true;
    }

    public void ApplyDoT(float dps, float duration)
    {
        if (dps <= 0f || duration <= 0f || health == null) return;
        if (_dotCo != null) StopCoroutine(_dotCo);
        _dotCo = StartCoroutine(DotRoutine(dps, duration));
    }
    public void ApplySlow(float slowPercent, float duration)
    {
        if (slowPercent <= 0f || duration <= 0f) return;
        _currentSlow = Mathf.Max(_currentSlow, Mathf.Clamp01(slowPercent));
        _slowUntil = Mathf.Max(_slowUntil, Time.time + duration);
    }
    public void ApplyStun(float stunSeconds)
    {
        if (stunSeconds <= 0f || (TryGetComponent<Enemy>(out var enemy) && enemy.IsUntouchable)) return;
        _stunUntil = Mathf.Max(_stunUntil, Time.time + stunSeconds);
    }

    private IEnumerator DotRoutine(float dps, float duration)
    {
        float end = Time.time + duration, last = Time.time;
        while (Time.time < end)
        {
            float now = Time.time, dt = now - last; last = now;
            int dmg = Mathf.CeilToInt(dps * dt);
            if (dmg > 0 && health != null) health.TakeDamage(dmg);
            yield return null;
        }
        _dotCo = null;
    }
}
