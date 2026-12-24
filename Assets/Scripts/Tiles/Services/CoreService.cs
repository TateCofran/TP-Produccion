using UnityEngine;

public sealed class CoreService : ICoreService
{
    private readonly GameObject _corePrefab;
    private readonly Transform _root;
    private GameObject _coreInstance;
    private CoreVisual _visual;

    public bool HasCore => _coreInstance != null;
    public Vector3 Position => _coreInstance ? _coreInstance.transform.position : Vector3.zero;

    public Vector3 Entrance => _coreInstance && _visual ? _visual.Entrance : Position;

    public CoreService(GameObject corePrefab, Transform root)
    {
        _corePrefab = corePrefab;
        _root = root;
    }

    public void SpawnCore(Vector3 pos, Quaternion rot)
    {
        if (_coreInstance != null)
            Object.Destroy(_coreInstance);

        if (_corePrefab == null)
        {
            Debug.LogWarning("[CoreService] corePrefab is not assigned");
            return;
        }

        _coreInstance = Object.Instantiate(_corePrefab, pos, rot, _root);
        _visual = _coreInstance.GetComponent<CoreVisual>();
        _coreInstance.name = "Core";

        if (_coreInstance.GetComponent<Core>() == null)
            _coreInstance.AddComponent<Core>();

        if (_coreInstance.GetComponent<Collider>() == null)
        {
            var col = _coreInstance.AddComponent<BoxCollider>();
            col.isTrigger = true;
        }

        _coreInstance.tag = "Core";
    }

    public void ClearCore()
    {
        if (_coreInstance != null)
            Object.Destroy(_coreInstance);
        _coreInstance = null;
    }
}
