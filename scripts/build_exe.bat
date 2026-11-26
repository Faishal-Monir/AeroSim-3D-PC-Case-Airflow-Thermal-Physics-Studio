@echo off
setlocal enabledelayedexpansion
pushd "%~dp0.."

title AeroSim 3D - Build Standalone EXE
color 0B

echo ===============================================================================
echo          AEROSIM 3D: BUILDING STANDALONE WINDOWS EXECUTABLE (.EXE)
echo ===============================================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    color 0C
    echo [ERROR] Node.js is required to compile the frontend bundle.
    popd
    if "%1" neq "--no-pause" pause
    exit /b 1
)

echo [1/2] Building TypeScript and Vite production assets into /dist...
call npm.cmd run build
if %errorlevel% neq 0 (
    color 0C
    echo [ERROR] Frontend build failed.
    popd
    if "%1" neq "--no-pause" pause
    exit /b 1
)

if not exist "release\" mkdir "release"

echo.
echo [2/2] Packaging embedded assets into release\AeroSim3D.exe...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe';" ^
  "if (-not (Test-Path $csc)) { Write-Error 'Missing .NET Framework 4.0 csc.exe'; exit 1 };" ^
  "$root = (Get-Location).Path;" ^
  "$distFiles = Get-ChildItem -Path (Join-Path $root 'dist') -File -Recurse;" ^
  "$resArgs = @();" ^
  "foreach ($f in $distFiles) {" ^
  "  $rel = $f.FullName.Substring($root.Length + 1).Replace('\', '/');" ^
  "  $resArgs += ('/resource:' + $f.FullName + ',' + $rel)" ^
  "};" ^
  "$argsList = @('/nologo','/optimize+','/target:winexe','/out:release\AeroSim3D.exe','/reference:System.dll','/reference:System.Core.dll','/reference:System.Windows.Forms.dll','/reference:System.Drawing.dll') + $resArgs + @('standalone\AeroSimLauncher.cs');" ^
  "& $csc @argsList;" ^
  "exit $LASTEXITCODE"

if %errorlevel% neq 0 (
    color 0C
    echo [ERROR] Standalone EXE compilation failed.
    popd
    if "%1" neq "--no-pause" pause
    exit /b 1
)

echo.
echo ===============================================================================
echo [SUCCESS] Built standalone release\AeroSim3D.exe!
echo Copy or share release\AeroSim3D.exe - double-click anywhere to launch.
echo ===============================================================================
echo.
popd
if "%1" neq "--no-pause" pause
