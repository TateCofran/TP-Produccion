param(
    [int]$Port = 5173,
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"

$StudioRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent (Split-Path -Parent $StudioRoot)
$UnityModelsRoot = Join-Path $ProjectRoot "Assets\Models"
$UnityEnemiesRoot = Join-Path $UnityModelsRoot "Enemies"
$UnityTurretsRoot = Join-Path $UnityModelsRoot "Turrets"
$UnityTilesRoot = Join-Path $UnityModelsRoot "Tiles"
$UnityImpactsRoot = Join-Path $UnityModelsRoot "Impacts"
$UnityAbilitiesRoot = Join-Path $UnityModelsRoot "Abilities"
$UnityHubRoot = Join-Path $UnityModelsRoot "Hub"
$VfxPresetsRoot = Join-Path $StudioRoot "presets\vfx"

$MimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".mjs"  = "application/javascript; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".glb"  = "model/gltf-binary"
    ".gltf" = "model/gltf+json"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".svg"  = "image/svg+xml"
    ".ico"  = "image/x-icon"
}

function Send-JsonResponse {
    param($Response, [int]$StatusCode, $Object)
    $json = $Object | ConvertTo-Json -Depth 12 -Compress
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    $Response.StatusCode = $StatusCode
    $Response.ContentType = "application/json; charset=utf-8"
    $Response.ContentLength64 = $bytes.Length
    $Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $Response.OutputStream.Close()
}

function Send-RawJsonResponse {
    param($Response, [int]$StatusCode, [string]$JsonText)
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($JsonText)
    $Response.StatusCode = $StatusCode
    $Response.ContentType = "application/json; charset=utf-8"
    $Response.ContentLength64 = $bytes.Length
    $Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $Response.OutputStream.Close()
}

function Get-SourceVersion {
    $srcDir = Join-Path $StudioRoot "src"
    $maxTicks = 0L
    if (Test-Path $srcDir) {
        Get-ChildItem -Path $srcDir -Recurse -File | ForEach-Object {
            if ($_.LastWriteTimeUtc.Ticks -gt $maxTicks) {
                $maxTicks = $_.LastWriteTimeUtc.Ticks
            }
        }
    }
    foreach ($rootFile in @("index.html", "styles.css")) {
        $p = Join-Path $StudioRoot $rootFile
        if (Test-Path $p) {
            $t = (Get-Item $p).LastWriteTimeUtc.Ticks
            if ($t -gt $maxTicks) { $maxTicks = $t }
        }
    }
    return $maxTicks.ToString()
}

$Prefix = "http://localhost:$Port/"
$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)

try {
    $Listener.Start()
} catch {
    Write-Host "No se pudo abrir el puerto $Port. Probá otro puerto con: .\start.ps1 -Port 5174" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor DarkRed
    exit 1
}

Write-Host ""
Write-Host "  Enemy Studio activo en: $Prefix" -ForegroundColor Cyan
Write-Host "  Carpeta de exportación Unity: $UnityEnemiesRoot" -ForegroundColor Gray
Write-Host "  Presioná Ctrl+C para detener el servidor." -ForegroundColor DarkGray
Write-Host ""

if (-not $NoBrowser) {
    Start-Process $Prefix
}

try {
    while ($Listener.IsListening) {
        $Context = $Listener.GetContext()
        $Request = $Context.Request
        $Response = $Context.Response
        $Response.Headers.Add("Cache-Control", "no-store")

        $RawPath = $Request.Url.AbsolutePath

        try {
            # API: version para auto-recarga al guardar archivos en src/
            if ($RawPath -eq "/api/version" -and $Request.HttpMethod -eq "GET") {
                Send-JsonResponse -Response $Response -StatusCode 200 -Object @{
                    version = (Get-SourceVersion)
                    unityExportAvailable = $true
                }
                continue
            }

            # API: exportar .glb directo a Assets/Models/Enemies/<Zona>/ o Assets/Models/Turrets/
            if ($RawPath -eq "/api/export" -and $Request.HttpMethod -eq "POST") {
                $nameParam = $Request.QueryString["name"]
                $zoneParam = $Request.QueryString["zone"]
                $catParam  = $Request.QueryString["category"]

                if ([string]::IsNullOrWhiteSpace($nameParam)) {
                    Send-JsonResponse -Response $Response -StatusCode 400 -Object @{ error = "Falta parámetro 'name'" }
                    continue
                }

                # Sanitizar nombre de archivo
                $safeName = [System.Text.RegularExpressions.Regex]::Replace($nameParam, "[^a-zA-Z0-9_\-]", "")
                if ([string]::IsNullOrWhiteSpace($safeName)) {
                    Send-JsonResponse -Response $Response -StatusCode 400 -Object @{ error = "Nombre de archivo inválido" }
                    continue
                }
                if (-not $safeName.EndsWith(".glb", [System.StringComparison]::OrdinalIgnoreCase)) {
                    $safeName = "$safeName.glb"
                }

                # Determinar carpeta base segura según categoría (Enemies, Turrets, Tiles, Impacts o Abilities)
                $baseRoot = if ($catParam -eq "Turrets") { $UnityTurretsRoot } elseif ($catParam -eq "Tiles") { $UnityTilesRoot } elseif ($catParam -eq "Impacts") { $UnityImpactsRoot } elseif ($catParam -eq "Abilities") { $UnityAbilitiesRoot } elseif ($catParam -eq "Hub") { $UnityHubRoot } elseif ($catParam -in "Shrines", "Props") { Join-Path $UnityModelsRoot $catParam } else { $UnityEnemiesRoot }
                $targetDir = $baseRoot

                if ($catParam -eq "Enemies" -and -not [string]::IsNullOrWhiteSpace($zoneParam)) {
                    $safeZone = [System.Text.RegularExpressions.Regex]::Replace($zoneParam, "[^a-zA-Z0-9_\- ]", "").Trim()
                    if (-not [string]::IsNullOrWhiteSpace($safeZone)) {
                        $targetDir = Join-Path $baseRoot $safeZone
                    }
                }

                $fullTargetDir = [System.IO.Path]::GetFullPath($targetDir)
                $fullBaseRoot = [System.IO.Path]::GetFullPath($baseRoot)
                if (-not $fullTargetDir.StartsWith($fullBaseRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
                    Send-JsonResponse -Response $Response -StatusCode 403 -Object @{ error = "Ruta destino no permitida" }
                    continue
                }

                if (-not (Test-Path $fullTargetDir)) {
                    New-Item -ItemType Directory -Path $fullTargetDir -Force | Out-Null
                }

                $destPath = Join-Path $fullTargetDir $safeName

                $ms = New-Object System.IO.MemoryStream
                $Request.InputStream.CopyTo($ms)
                $bytes = $ms.ToArray()
                $ms.Dispose()

                if ($bytes.Length -eq 0) {
                    Send-JsonResponse -Response $Response -StatusCode 400 -Object @{ error = "Archivo GLB vacío" }
                    continue
                }

                [System.IO.File]::WriteAllBytes($destPath, $bytes)

                $relPath = $destPath.Substring($ProjectRoot.Length + 1).Replace("\", "/")
                Write-Host "[EXPORT] $relPath ($([math]::Round($bytes.Length / 1024, 1)) KB)" -ForegroundColor Green

                Send-JsonResponse -Response $Response -StatusCode 200 -Object @{
                    ok = $true
                    path = $relPath
                    bytes = $bytes.Length
                }
                continue
            }

            # API: presets JSON del Editor Visual de VFX (GET lista, POST guarda, DELETE borra)
            if ($RawPath -eq "/api/vfx-presets") {
                if ($Request.HttpMethod -eq "GET") {
                    $items = New-Object System.Collections.Generic.List[string]
                    if (Test-Path $VfxPresetsRoot) {
                        Get-ChildItem -Path $VfxPresetsRoot -Filter "*.json" -File | Sort-Object Name | ForEach-Object {
                            try {
                                $txt = [System.IO.File]::ReadAllText($_.FullName, [System.Text.Encoding]::UTF8).Trim()
                                if ($txt.StartsWith("{")) { $items.Add($txt) }
                            } catch {}
                        }
                    }
                    $joined = ($items -join ",")
                    Send-RawJsonResponse -Response $Response -StatusCode 200 -JsonText "{`"presets`":[$joined]}"
                    continue
                }

                if ($Request.HttpMethod -eq "POST") {
                    $nameParam = $Request.QueryString["name"]
                    $safeName = if ($nameParam) { [System.Text.RegularExpressions.Regex]::Replace($nameParam, "[^a-zA-Z0-9_\-]", "") } else { "" }
                    if ([string]::IsNullOrWhiteSpace($safeName)) {
                        Send-JsonResponse -Response $Response -StatusCode 400 -Object @{ error = "Nombre de preset inválido" }
                        continue
                    }
                    if (-not (Test-Path $VfxPresetsRoot)) {
                        New-Item -ItemType Directory -Path $VfxPresetsRoot -Force | Out-Null
                    }
                    $ms = New-Object System.IO.MemoryStream
                    $Request.InputStream.CopyTo($ms)
                    $bytes = $ms.ToArray()
                    $ms.Dispose()
                    if ($bytes.Length -eq 0) {
                        Send-JsonResponse -Response $Response -StatusCode 400 -Object @{ error = "Preset JSON vacío" }
                        continue
                    }
                    $destPath = Join-Path $VfxPresetsRoot "$safeName.json"
                    [System.IO.File]::WriteAllBytes($destPath, $bytes)
                    Write-Host "[VFX-PRESET] Guardado presets/vfx/$safeName.json" -ForegroundColor Magenta
                    Send-JsonResponse -Response $Response -StatusCode 200 -Object @{ ok = $true; name = $safeName; path = "Tools/EnemyStudio/presets/vfx/$safeName.json" }
                    continue
                }

                if ($Request.HttpMethod -eq "DELETE") {
                    $nameParam = $Request.QueryString["name"]
                    $safeName = if ($nameParam) { [System.Text.RegularExpressions.Regex]::Replace($nameParam, "[^a-zA-Z0-9_\-]", "") } else { "" }
                    if ([string]::IsNullOrWhiteSpace($safeName)) {
                        Send-JsonResponse -Response $Response -StatusCode 400 -Object @{ error = "Nombre de preset inválido" }
                        continue
                    }
                    $destPath = Join-Path $VfxPresetsRoot "$safeName.json"
                    if (Test-Path $destPath) {
                        Remove-Item $destPath -Force
                        Write-Host "[VFX-PRESET] Eliminado presets/vfx/$safeName.json" -ForegroundColor Yellow
                    }
                    Send-JsonResponse -Response $Response -StatusCode 200 -Object @{ ok = $true; name = $safeName }
                    continue
                }
            }

            # Archivos estáticos
            $RelUrlPath = $RawPath.TrimStart("/")
            if ([string]::IsNullOrEmpty($RelUrlPath)) {
                $RelUrlPath = "index.html"
            }
            $LocalPath = [System.IO.Path]::GetFullPath((Join-Path $StudioRoot ($RelUrlPath -replace "/", "\")))
            $FullStudioRoot = [System.IO.Path]::GetFullPath($StudioRoot)
            # /unity/... = modelos que hoy están en Assets/Models (solo lectura, para prueba-detalle.html)
            if ($RelUrlPath -like "unity/*.glb") {
                $FullStudioRoot = [System.IO.Path]::GetFullPath((Join-Path $ProjectRoot "Assets\Models")) + "\"
                $LocalPath = [System.IO.Path]::GetFullPath((Join-Path $FullStudioRoot ([System.Uri]::UnescapeDataString($RelUrlPath.Substring(6)) -replace "/", "\")))
            }

            if (-not $LocalPath.StartsWith($FullStudioRoot, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $LocalPath -PathType Leaf)) {
                $Response.StatusCode = 404
                $notFound = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
                $Response.OutputStream.Write($notFound, 0, $notFound.Length)
                $Response.OutputStream.Close()
                continue
            }

            $ext = [System.IO.Path]::GetExtension($LocalPath).ToLowerInvariant()
            $Response.ContentType = if ($MimeTypes.ContainsKey($ext)) { $MimeTypes[$ext] } else { "application/octet-stream" }

            $fileBytes = [System.IO.File]::ReadAllBytes($LocalPath)
            $Response.StatusCode = 200
            $Response.ContentLength64 = $fileBytes.Length
            $Response.OutputStream.Write($fileBytes, 0, $fileBytes.Length)
            $Response.OutputStream.Close()
        } catch {
            Write-Host "[ERROR] $($Request.HttpMethod) $RawPath : $($_.Exception.Message)" -ForegroundColor Red
            try {
                Send-JsonResponse -Response $Response -StatusCode 500 -Object @{ error = $_.Exception.Message }
            } catch {}
        }
    }
} finally {
    $Listener.Stop()
    $Listener.Close()
}
