<#
.SYNOPSIS
Copia el pipeline voxel (Studio, Unity y documentos) a un proyecto de Unity que ya existe.
.EXAMPLE
.\Instalar.ps1 -Proyecto "D:\Unity\MiJuego" -Nombre "Mi Juego"
#>
param(
    [Parameter(Mandatory)][string]$Proyecto,
    [Parameter(Mandatory)][string]$Nombre
)

$ErrorActionPreference = "Stop"
$Utf8 = New-Object System.Text.UTF8Encoding($false)
$Manifest = Join-Path $Proyecto "Packages\manifest.json"

if (-not (Test-Path $Manifest) -or -not (Test-Path (Join-Path $Proyecto "Assets"))) { throw "No es un proyecto de Unity: $Proyecto" }
if ($Nombre -notmatch "^[\p{L}\p{N} _-]+$") { throw "El nombre solo puede tener letras, números, espacios y guiones." }
if (Test-Path (Join-Path $Proyecto "Temp\UnityLockfile")) { throw "Cerrá Unity en ese proyecto antes de instalar." }
$Proyecto = (Resolve-Path $Proyecto).Path

$Copias = [ordered]@{
    "Studio" = Join-Path $Proyecto "Tools\VoxelStudio"
    "Unity"  = Join-Path $Proyecto "Assets\VoxelPipeline"
    "Vault"  = Join-Path $Proyecto "Docs\$Nombre"
}
# Se revisa todo antes de copiar nada: así no queda a medias ni pisa trabajo
foreach ($destino in $Copias.Values) { if (Test-Path $destino) { throw "Ya existe, no lo piso: $destino" } }

$json = [IO.File]::ReadAllText($Manifest)
$paquetes = ($json | ConvertFrom-Json).dependencies

foreach ($origen in $Copias.Keys) {
    $destino = $Copias[$origen]
    New-Item -ItemType Directory -Path (Split-Path $destino) -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot $origen) -Destination $destino -Recurse
    $slug = $Nombre.ToLowerInvariant() -replace "\s+", "-"
    Get-ChildItem $destino -Recurse -File -Force -Include *.md, *.html | ForEach-Object {
        $texto = [IO.File]::ReadAllText($_.FullName)
        $nuevo = $texto.Replace("{{PROYECTO}}", $Nombre).Replace("{{SLUG}}", $slug).Replace("{{FECHA}}", (Get-Date -Format "yyyy-MM-dd"))
        if ($nuevo -ne $texto) { [IO.File]::WriteAllText($_.FullName, $nuevo, $Utf8) }
    }
    Write-Host "Copiado: $destino" -ForegroundColor Green
}

# Sin los módulos de imagen, glTFast importa los modelos sin la paleta y quedan blancos
$necesarios = [ordered]@{
    "com.unity.cloud.gltfast"                  = "6.22.0"
    "com.unity.modules.animation"              = "1.0.0"
    "com.unity.modules.imageconversion"        = "1.0.0"
    "com.unity.modules.unitywebrequesttexture" = "1.0.0"
}
$faltan = @($necesarios.Keys | Where-Object { -not $paquetes.$_ })
if ($faltan.Count -gt 0) {
    $lineas = ($faltan | ForEach-Object { "`r`n    `"$_`": `"$($necesarios[$_])`"," }) -join ""
    $json = ([regex]'"dependencies"\s*:\s*\{').Replace($json, "`$0$lineas", 1)
    [IO.File]::WriteAllText($Manifest, $json, $Utf8)
    Write-Host "Agregado al manifest: $($faltan -join ', ')" -ForegroundColor Green
}
if (-not $paquetes."com.unity.render-pipelines.universal") {
    Write-Host "Aviso: el proyecto no tiene URP. Sin URP no compilan los scripts ni el shader de la plantilla." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Listo. Sigue así:"
Write-Host "  1. Abrí Tools\VoxelStudio\Abrir_VoxelStudio.bat y tocá Guardar todos."
Write-Host "  2. Abrí el proyecto en Unity y usá el menú Voxel Pipeline > Instalar modelos."
Write-Host "  3. Completá Docs\$Nombre\Implementación\00_PROMPT.md."
