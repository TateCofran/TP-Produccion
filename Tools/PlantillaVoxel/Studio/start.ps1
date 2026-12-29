param(
    [int]$Port = 5173,
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$StudioRoot = $PSScriptRoot
# El Studio vive en <proyecto>/Tools/VoxelStudio
$ProjectRoot = Split-Path -Parent (Split-Path -Parent $StudioRoot)
$ModelsRoot = Join-Path $ProjectRoot "Assets\Models"
$Prefix = "http://localhost:$Port/"

$MimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".png"  = "image/png"
    ".svg"  = "image/svg+xml"
}

function Send-Bytes($Response, [int]$Status, [string]$Type, [byte[]]$Bytes) {
    $Response.StatusCode = $Status
    $Response.ContentType = $Type
    $Response.ContentLength64 = $Bytes.Length
    $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
    $Response.OutputStream.Close()
}

function Send-Json($Response, [int]$Status, $Object) {
    Send-Bytes $Response $Status "application/json; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes(($Object | ConvertTo-Json -Compress)))
}

if (-not (Test-Path (Join-Path $ProjectRoot "Assets"))) {
    Write-Host "No encuentro la carpeta Assets en $ProjectRoot. El Studio tiene que estar en Tools\VoxelStudio del proyecto de Unity." -ForegroundColor Red
    exit 1
}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)
try {
    $Listener.Start()
} catch {
    Write-Host "No se pudo abrir el puerto $Port. Probá con otro: .\start.ps1 -Port 5174" -ForegroundColor Red
    exit 1
}

Write-Host "Voxel Studio: $Prefix" -ForegroundColor Cyan
Write-Host "Exporta a: $ModelsRoot"
Write-Host "Ctrl+C para cerrarlo."
if (-not $NoBrowser) { Start-Process $Prefix }

try {
    while ($Listener.IsListening) {
        $Context = $Listener.GetContext()
        $Request = $Context.Request
        $Response = $Context.Response
        $Response.Headers.Add("Cache-Control", "no-store")
        $Path = $Request.Url.AbsolutePath
        try {
            if ($Path -eq "/api/version") {
                $last = Get-ChildItem $StudioRoot -Recurse -File | Sort-Object LastWriteTimeUtc | Select-Object -Last 1
                Send-Json $Response 200 @{ version = $last.LastWriteTimeUtc.Ticks.ToString() }
                continue
            }

            if ($Path -eq "/api/export" -and $Request.HttpMethod -eq "POST") {
                # Otra página abierta en el navegador no puede escribir en el proyecto
                if ($Request.Headers["Origin"] -ne $Prefix.TrimEnd("/")) {
                    Send-Json $Response 403 @{ error = "Origen no permitido" }
                    continue
                }
                $name = $Request.QueryString["name"] -replace "[^a-zA-Z0-9_\-]", ""
                $category = $Request.QueryString["category"] -replace "[^a-zA-Z0-9_\-]", ""
                $buffer = New-Object System.IO.MemoryStream
                $Request.InputStream.CopyTo($buffer)
                if (-not $name -or -not $category -or $buffer.Length -eq 0) {
                    Send-Json $Response 400 @{ error = "Falta el nombre, la categoría o el modelo" }
                    continue
                }
                $folder = Join-Path $ModelsRoot $category
                New-Item -ItemType Directory -Path $folder -Force | Out-Null
                [IO.File]::WriteAllBytes((Join-Path $folder "$name.glb"), $buffer.ToArray())
                Write-Host "Assets/Models/$category/$name.glb" -ForegroundColor Green
                Send-Json $Response 200 @{ path = "Assets/Models/$category/$name.glb"; bytes = $buffer.Length }
                continue
            }

            $relative = [Uri]::UnescapeDataString($Path).TrimStart("/")
            if (-not $relative) { $relative = "index.html" }
            $file = [IO.Path]::GetFullPath((Join-Path $StudioRoot $relative))
            if (-not $file.StartsWith($StudioRoot + "\", [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $file -PathType Leaf)) {
                Send-Json $Response 404 @{ error = "No existe" }
                continue
            }
            $type = $MimeTypes[[IO.Path]::GetExtension($file).ToLowerInvariant()]
            if (-not $type) { $type = "application/octet-stream" }
            Send-Bytes $Response 200 $type ([IO.File]::ReadAllBytes($file))
        } catch {
            Write-Host "$Path : $($_.Exception.Message)" -ForegroundColor Red
            try { Send-Json $Response 500 @{ error = $_.Exception.Message } } catch {}
        }
    }
} finally {
    $Listener.Close()
}
