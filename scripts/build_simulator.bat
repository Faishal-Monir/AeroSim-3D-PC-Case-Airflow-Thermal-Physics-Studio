@echo off
setlocal enabledelayedexpansion
pushd "%~dp0.."

title AeroSim 3D - Build Production Distribution
color 0B

echo ===============================================================================
echo                AEROSIM 3D: BUILDING PRODUCTION DISTRIBUTION
echo ===============================================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    color 0C
    echo [ERROR] Node.js is required in your system PATH!
    popd
    if "%1" neq "--no-pause" pause
    exit /b 1
)

echo [INFO] Running TypeScript compile and Vite production build...
call npm.cmd run build

if %errorlevel% neq 0 (
    color 0C
    echo [ERROR] Build failed. Please inspect the output above.
    popd
    if "%1" neq "--no-pause" pause
    exit /b 1
)

echo.
echo ===============================================================================
echo [SUCCESS] Production build complete! Output files are located in: /dist
echo Run "npm.cmd run preview" to test /dist, or "scripts\build_exe.bat" for EXE.
echo ===============================================================================
echo.
popd
if "%1" neq "--no-pause" pause
