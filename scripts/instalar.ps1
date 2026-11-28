#requires -Version 5.1
<#
  Instalador del Publicador Metricool.
  Lo llama INSTALAR.bat con doble clic. No hace falta saber PowerShell.

  Modo de prueba (sin preguntas, sin conexion):
    powershell -File scripts\instalar.ps1 -NoInteractivo -Nombre "Mi Marca" -BlogId 123456 -Whatsapp 5491100000000 -SinFfmpeg -SinConectar
#>

param(
  [switch]$NoInteractivo,
  [string]$Nombre,
  [string]$BlogId,
  [string]$Whatsapp,
  [string]$Sitio = "",
  [switch]$SinFfmpeg,
  [switch]$SinConectar
)

$ErrorActionPreference = "Stop"
$raiz = Split-Path -Parent $PSScriptRoot
$paquete = Join-Path $raiz "publicador-metricool"

function Titulo($texto) {
  Write-Host ""
  Write-Host "------------------------------------------------------------" -ForegroundColor DarkCyan
  Write-Host " $texto" -ForegroundColor Cyan
  Write-Host "------------------------------------------------------------" -ForegroundColor DarkCyan
}
function Ok($texto)    { Write-Host "  [OK]   $texto" -ForegroundColor Green }
function Aviso($texto) { Write-Host "  [OJO]  $texto" -ForegroundColor Yellow }
function Error2($texto){ Write-Host "  [FALLA] $texto" -ForegroundColor Red }

Titulo "PASO 1 de 5 - Comprobando que la PC tenga lo necesario"

# --- Node
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Error2 "No esta instalado Node.js, que es lo que hace funcionar todo."
  Write-Host ""
  Write-Host "  Que hacer:" -ForegroundColor White
  Write-Host "   1. Abri esta pagina: https://nodejs.org"
  Write-Host "   2. Baja el boton que dice LTS (el de la izquierda)."
  Write-Host "   3. Instalalo con Siguiente, Siguiente, Finalizar."
  Write-Host "   4. Volve a hacer doble clic en INSTALAR.bat"
  Write-Host ""
  Start-Process "https://nodejs.org"
  exit 1
}
$vNode = (& node --version).Trim()
Ok "Node.js $vNode"

# --- npm (viene con Node)
$npm = Get-Command npm -ErrorAction SilentlyContinue
if (-not $npm) {
  Error2 "Falta npm, que viene junto con Node.js. Reinstala Node desde nodejs.org"
  exit 1
}
Ok "npm disponible"

# --- Python (opcional, solo para generar imagenes)
$python = Get-Command python -ErrorAction SilentlyContinue
if (-not $python) { $python = Get-Command py -ErrorAction SilentlyContinue }
if ($python) { Ok "Python disponible (para generar imagenes)" }
else { Aviso "Python no encontrado. Todo funciona igual, salvo generar imagenes nuevas." }

Titulo "PASO 2 de 5 - Instalando el puente de conexion con Metricool"

$bridge = Join-Path $raiz ".mcp-bridge"
$proxy = Join-Path $bridge "node_modules\mcp-remote\dist\proxy.js"

if (Test-Path $proxy) {
  Ok "Ya estaba instalado"
} else {
  New-Item -ItemType Directory -Force -Path $bridge | Out-Null
  $pkg = Join-Path $bridge "package.json"
  if (-not (Test-Path $pkg)) {
    '{"name":"metricool-bridge","private":true,"version":"1.0.0"}' | Set-Content -LiteralPath $pkg -Encoding UTF8
  }
  Write-Host "  Instalando... (puede tardar un minuto)"
  Push-Location $bridge
  try { & npm install mcp-remote --no-audit --no-fund 2>&1 | Out-Null } finally { Pop-Location }
  if (Test-Path $proxy) { Ok "Instalado" }
  else { Error2 "No se pudo instalar el puente. Revisa tu conexion a internet."; exit 1 }
}

Titulo "PASO 3 de 5 - FFmpeg (solo para editar video)"

$ffDir = Join-Path $raiz ".video-skill"
$ffExe = Get-ChildItem -Path $ffDir -Recurse -Filter "ffmpeg.exe" -ErrorAction SilentlyContinue | Select-Object -First 1

if ($ffExe) {
  Ok "Ya estaba descargado"
} elseif ($SinFfmpeg) {
  Aviso "Omitido por parametro"
} else {
  Write-Host "  FFmpeg sirve para editar y generar video. Son unos 200 MB."
  if ($NoInteractivo) {
    $respuesta = "s"
  } else {
    $respuesta = Read-Host "  Descargarlo ahora? Escribi S para si, N para saltear"
  }
  if ($respuesta -match '^[sS]') {
    New-Item -ItemType Directory -Force -Path $ffDir | Out-Null
    $zip = Join-Path $ffDir "ffmpeg.zip"
    $url = "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip"
    Write-Host "  Bajando... puede tardar varios minutos. Espera."
    try {
      [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
      Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
      Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $ffDir "ffmpeg") -Force
      $ffExe = Get-ChildItem -Path $ffDir -Recurse -Filter "ffmpeg.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
      if ($ffExe) { Ok "FFmpeg listo" } else { Aviso "Se bajo pero no se encontro el ejecutable" }
    } catch {
      Aviso "No se pudo bajar FFmpeg: $($_.Exception.Message)"
      Write-Host "  Podes seguir igual: solo no vas a poder generar video."
    }
  } else {
    Aviso "Salteado"
  }
}

Titulo "PASO 4 de 5 - Tres preguntas para configurar tu marca"

$configDir = Join-Path $paquete "config"
New-Item -ItemType Directory -Force -Path $configDir | Out-Null

if (-not $NoInteractivo) {
  Write-Host ""
  Write-Host "  Vas a necesitar tu cuenta de Metricool abierta." -ForegroundColor White
  Write-Host ""
  Write-Host "  Pregunta 1: como se llama tu marca?" -ForegroundColor White
  Write-Host "  (el nombre que ves arriba a la izquierda en Metricool)"
}

if (-not $Nombre) { $Nombre = Read-Host "  Nombre de la marca" }
while ([string]::IsNullOrWhiteSpace($Nombre)) { $Nombre = Read-Host "  Escribi un nombre para continuar" }

Write-Host ""
if (-not $NoInteractivo) {
  Write-Host "  Pregunta 2: cual es tu blogId?" -ForegroundColor White
  Write-Host "  (en Metricool, mira la direccion del navegador: dice blogId= y un numero)" -ForegroundColor Gray
}
if (-not $BlogId) { $BlogId = Read-Host "  blogId (solo numeros)" }
$BlogId = ($BlogId -replace '\D', '')
while ([string]::IsNullOrWhiteSpace($BlogId)) { $BlogId = (Read-Host "  Escribi el blogId (solo numeros)") -replace '\D', '' }

Write-Host ""
if (-not $NoInteractivo) {
  Write-Host "  Pregunta 3: tu WhatsApp con codigo de pais, solo numeros?" -ForegroundColor White
  Write-Host "  (ejemplo Argentina: 5491100000000)" -ForegroundColor Gray
}
if (-not $Whatsapp) { $Whatsapp = Read-Host "  WhatsApp (solo numeros)" }
$Whatsapp = ($Whatsapp -replace '\D', '')
while ([string]::IsNullOrWhiteSpace($Whatsapp)) { $Whatsapp = (Read-Host "  Escribi el WhatsApp (solo numeros)") -replace '\D', '' }

$slug = ($Nombre.ToLower() -replace '[^a-z0-9]+', '-' -replace '^-|-$', '')
if ([string]::IsNullOrWhiteSpace($slug)) { $slug = "mi-marca" }

# Cada marca tiene su propia identidad visual. Se crea si no existe.
$marcaDir = Join-Path $paquete "marca"
New-Item -ItemType Directory -Force -Path $marcaDir | Out-Null
$identidad = $slug
$rutaMarca = Join-Path $marcaDir "$slug.json"
if (-not (Test-Path $rutaMarca)) {
  $kitGenerico = [ordered]@{
    _leeme = "Tu identidad de marca. Edita los colores y tipografias: todo lo que el sistema genera los toma de aca."
    institucion = [ordered]@{ nombre = $Nombre; nombre_completo = $Nombre; pie = $Nombre; sitio = $Sitio }
    colores = [ordered]@{
      yale_blue      = [ordered]@{ hex = "#1F3A5F"; rgb = @(31, 58, 95); uso = "color dominante" }
      air_force_blue = [ordered]@{ hex = "#7D8CA3"; rgb = @(125, 140, 163); uso = "secundario" }
      lavender       = [ordered]@{ hex = "#E8E4DC"; rgb = @(232, 228, 220); uso = "acento claro" }
      blanco         = [ordered]@{ hex = "#FFFFFF"; rgb = @(255, 255, 255); uso = "texto" }
    }
    tipografias = [ordered]@{ titulos = "sans-serif negrita"; secundaria = "Open Sans / Helvetica" }
    reglas_de_pieza = [ordered]@{
      zona_segura_vertical = [ordered]@{ y_min = 200; y_max = 1300; x_min = 90; x_max = 930 }
      texto_minimo_px = 40
      fps = 30
      audio_lufs = -14
      audio_pico_max_dbtp = -1
    }
  }
  $kitGenerico | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $rutaMarca -Encoding UTF8
  Ok "Creada tu identidad visual: marca\$slug.json (edita ahi tus colores)"
}

$config = [ordered]@{
  proyecto  = $Nombre
  identidad = $identidad
  modalidad = ""
  marca     = [ordered]@{
    id          = $BlogId
    nombre      = $Nombre
    zona        = "America/Argentina/Buenos_Aires"
    offsetHoras = -3
  }
  redes     = @("facebook", "instagram", "gmb")
  contacto  = [ordered]@{
    whatsapp_texto = "+$Whatsapp"
    whatsapp_url   = "https://wa.me/$Whatsapp"
    sitio          = $Sitio
  }
  antiguedad = ""
  fuentes    = [ordered]@{
    copies   = ""
    imagenes = ""
  }
  copy       = [ordered]@{
    minChars           = 300
    maxChars           = 1100
    maxGmb             = 1500
    hashtagsMin        = 6
    hashtagsMax        = 9
    exigirPregunta     = $false
    exigirVoseo        = $false
    requeridos         = @("https://wa.me/$Whatsapp")
    exigirBloqueContacto = $true
  }
  auth       = [ordered]@{
    configDir = (Join-Path $raiz ".mcp-bridge\auth")
  }
  registro   = (Join-Path $paquete "registro\publicaciones-$slug.csv")
}

$configPath = Join-Path $configDir "$slug.json"
$config | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $configPath -Encoding UTF8
Ok "Configuracion creada: config\$slug.json"

Titulo "PASO 5 de 5 - Conectando con tu cuenta de Metricool"

if ($SinConectar) {
  Aviso "Omitido por parametro"
} else {
  Write-Host "  Se va a abrir el navegador. Entra con tu cuenta de Metricool" -ForegroundColor White
  Write-Host "  y apreta Autorizar. Despues volve a esta ventana." -ForegroundColor White
  Write-Host ""
  $conectar = Join-Path $paquete "scripts\conectar.mjs"
  Push-Location $paquete
  try { & node $conectar --config $configPath --bridge $bridge } finally { Pop-Location }
}

Write-Host ""
& node (Join-Path $paquete "scripts\doctor.mjs") --config $configPath

Titulo "LISTO"
Write-Host "  Tu configuracion: publicador-metricool\config\$slug.json"
Write-Host ""
Write-Host "  Comandos que podes usar (siempre desde $paquete):" -ForegroundColor White
Write-Host "    node scripts\doctor.mjs   --config config\$slug.json   (verificar)"
Write-Host "    node scripts\listar.mjs   --config config\$slug.json   (ver el calendario)"
Write-Host "    node scripts\proponer.mjs --config config\$slug.json   (armar un borrador)"
Write-Host "    node scripts\programar.mjs --config config\$slug.json  (publicar)"
Write-Host ""
Write-Host "  Guia completa: DONDE-ESTA-TODO.md" -ForegroundColor Gray
Write-Host ""
