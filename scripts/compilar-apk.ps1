# Genera el APK release de DUTY firmado con la clave propia.
# Uso: powershell -ExecutionPolicy Bypass -File scripts\compilar-apk.ps1 -Firma <carpeta> [-Emulador]
# <carpeta> tiene duty-release.keystore y clave.txt (linea clave=...). Nunca dentro del repo.
param(
    [Parameter(Mandatory = $true)][string]$Firma,
    [switch]$Emulador,
    # versionCode del ultimo APK publicado: actualizarlo al publicar.
    [int]$UltimaPublicada = 7,
    # Ruta corta: el codigo nativo falla pasados los 260 caracteres.
    [string]$Trabajo = 'C:\dtb'
)
$ErrorActionPreference = 'Stop'
# Huella publica del certificado de los APK ya instalados (no es secreta).
$huella = '19fce4073504f98f8108cb0f4c7a36b0bb1cf16003955042b3c7d01d472a0fd1'

function Assert-Ok([string]$paso) { if ($LASTEXITCODE -ne 0) { throw "Fallo: $paso (codigo $LASTEXITCODE)" } }

# ---------- Requisitos ----------
$faltan = @()
foreach ($cmd in 'git', 'node', 'npm.cmd') { if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) { $faltan += "$cmd en el PATH" } }

$jdks = @($env:JAVA_HOME) + @(Get-Item "$env:ProgramFiles\Eclipse Adoptium\jdk-17*", "$env:ProgramFiles\Java\jdk-17*", "$env:ProgramFiles\Microsoft\jdk-17*" -ErrorAction SilentlyContinue | ForEach-Object FullName)
$jdk = $jdks | Where-Object { $_ -and (Test-Path "$_\release") -and (Select-String -Path "$_\release" -Pattern '^JAVA_VERSION="17\.' -Quiet) } | Select-Object -First 1
if (-not $jdk) { $faltan += 'JDK 17:  winget install EclipseAdoptium.Temurin.17.JDK' }

$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }
$apksigner = Get-ChildItem "$sdk\build-tools\*\apksigner.bat" -ErrorAction SilentlyContinue | Sort-Object FullName | Select-Object -Last 1
if (-not $apksigner) { $faltan += "Android SDK Build-Tools en $sdk (o definir ANDROID_HOME)" }
# El NDK y CMake los baja Gradle solo si las licencias estan aceptadas.
if (-not (Test-Path "$sdk\licenses\android-sdk-license")) { $faltan += 'Licencias del SDK aceptadas (Android Studio > SDK Manager)' }

# El ninja que viene con CMake 3.22 (1.10) no admite rutas de mas de 260 caracteres. En una PC nueva,
# Gradle lo baja en la primera compilacion, que falla; la segunda lo detecta aca.
foreach ($ninja in Get-ChildItem "$sdk\cmake\*\bin\ninja.exe" -ErrorAction SilentlyContinue) {
    if ([version](& $ninja.FullName --version) -lt [version]'1.12') { $faltan += "Reemplazar $($ninja.FullName) por ninja 1.12 o posterior (github.com/ninja-build/ninja/releases)" }
}
if ((Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem').LongPathsEnabled -ne 1) { $faltan += 'Habilitar las rutas largas de Windows (LongPathsEnabled = 1)' }

$Firma = (Resolve-Path -LiteralPath $Firma).Path
$keystore = Join-Path $Firma 'duty-release.keystore'
foreach ($f in $keystore, (Join-Path $Firma 'clave.txt')) { if (-not (Test-Path -LiteralPath $f)) { $faltan += "Archivo $f" } }

if ($faltan) { throw "Falta:`n - $($faltan -join "`n - ")" }

# ---------- Repo ----------
$repo = Split-Path $PSScriptRoot -Parent
git -C $repo fetch --quiet origin main; Assert-Ok 'git fetch'
$head = git -C $repo rev-parse HEAD
$remoto = git -C $repo rev-parse origin/main
if ($head -ne $remoto) { throw 'El repo no esta igual que origin/main: hace git pull (o git push) antes de compilar.' }
if (git -C $repo status --porcelain --untracked-files=no) { Write-Warning 'Hay cambios sin commitear: NO entran en el APK.' }

$app = (git -C $repo show HEAD:app.json | Out-String | ConvertFrom-Json).expo
$codigo = [int]$app.android.versionCode
if (-not $Emulador -and $codigo -le $UltimaPublicada) {
    throw "android.versionCode es $codigo y la ultima publicada es $UltimaPublicada. Subilo en app.json, commitea y pushea."
}

# ---------- Copia limpia ----------
$marca = Join-Path $Trabajo '.duty-build'
if (Test-Path -LiteralPath $Trabajo) {
    if (-not (Test-Path -LiteralPath $marca)) { throw "$Trabajo ya existe y no lo creo este script. Usa -Trabajo con otra carpeta." }
    cmd /c rmdir /s /q "$Trabajo"  # Remove-Item no puede con rutas largas
    if (Test-Path -LiteralPath $Trabajo) { throw "No se pudo borrar $Trabajo (hay algo usandolo?)." }
}
New-Item -ItemType Directory -Path $Trabajo | Out-Null
New-Item -ItemType File -Path $marca | Out-Null
$copia = Join-Path $Trabajo 'app'
git clone --quiet $repo $copia; Assert-Ok 'git clone'

# ---------- Compilar ----------
$abis = if ($Emulador) { 'x86_64' } else { 'arm64-v8a,armeabi-v7a' }
$secretos = 'ORG_GRADLE_PROJECT_android.injected.signing.store.password', 'ORG_GRADLE_PROJECT_android.injected.signing.key.password'
$variables = @('JAVA_HOME', 'ANDROID_HOME', 'NODE_ENV', 'EXPO_PUBLIC_API_URL') + $secretos
$antes = @{}
foreach ($v in $variables) { $antes[$v] = [Environment]::GetEnvironmentVariable($v) }
try {
    $env:JAVA_HOME = $jdk
    $env:ANDROID_HOME = $sdk
    Push-Location $copia
    try {
        npm.cmd ci; Assert-Ok 'npm ci'
        npx.cmd expo prebuild --platform android --no-install; Assert-Ok 'expo prebuild'
        $env:NODE_ENV = 'production'
        $env:EXPO_PUBLIC_API_URL = 'https://duty.sage-eva.com.ar'
        # La clave va por variable de entorno: no aparece en la consola ni en la linea de comandos.
        $clave = (Get-Content -LiteralPath (Join-Path $Firma 'clave.txt') | Where-Object { $_ -like 'clave=*' } | Select-Object -First 1) -replace '^clave=', ''
        if (-not $clave) { throw 'clave.txt no tiene la linea clave=...' }
        foreach ($s in $secretos) { [Environment]::SetEnvironmentVariable($s, $clave) }
        Set-Location android
        .\gradlew.bat :app:assembleRelease --no-daemon "-PreactNativeArchitectures=$abis" "-Pandroid.injected.signing.store.file=$keystore" "-Pandroid.injected.signing.key.alias=duty"
        Assert-Ok 'gradlew assembleRelease'
    }
    finally { Pop-Location }

    # ---------- Verificar y entregar ----------
    $sufijo = if ($Emulador) { '-emulador-x86_64' } else { '' }
    $destino = "$env:USERPROFILE\Downloads\duty-$($app.version)-$codigo$sufijo.apk"
    $apk = "$copia\android\app\build\outputs\apk\release\app-release.apk"
    $firmas = & $apksigner.FullName verify --print-certs $apk; Assert-Ok 'apksigner verify'
    $firmas
    if (-not ($firmas -match $huella)) { throw "El APK no esta firmado con la clave de DUTY. Queda sin copiar en $apk" }
    Copy-Item -LiteralPath $apk -Destination $destino -Force
    Write-Host "`nAPK firmado y verificado: $destino" -ForegroundColor Green
}
finally {
    foreach ($v in $variables) { [Environment]::SetEnvironmentVariable($v, $antes[$v]) }
}
