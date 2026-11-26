@echo off
setlocal enabledelayedexpansion
pushd "%~dp0.."

title AeroSim 3D - PC Airflow Simulator Launcher
color 0B

echo ===============================================================================
echo                AEROSIM 3D: PC AIRFLOW ^& COOLER SIMULATOR
echo         High-Performance 3D Wind Physics ^& Thermal Hardware Diagnostics
echo ===============================================================================
echo.

:: Check Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    color 0C
    echo [ERROR] Node.js is not found in your system PATH!
    echo Please install Node.js from https://nodejs.org/ and rerun this script.
    echo.
    popd
    if "%1" neq "--no-pause" pause
    exit /b 1
)

:: Display Node version
for /f "tokens=*" %%v in ('node -v') do set NODE_VERSION=%%v
echo [OK] Node.js detected: %NODE_VERSION%

:: Check node_modules
if not exist "node_modules\" (
    echo [INFO] node_modules not detected. Installing dependencies via npm.cmd...
    call npm.cmd install
    if %errorlevel% neq 0 (
        color 0C
        echo [ERROR] Failed to install dependencies.
        popd
        if "%1" neq "--no-pause" pause
        exit /b 1
    )
    echo [OK] Dependencies installed successfully.
) else (
    echo [OK] Dependencies verified.
)

echo.
echo ===============================================================================
echo Starting local GPU-accelerated Vite server (loopback only)...
echo Your default web browser will open automatically at http://localhost:5173
echo.
echo Press Ctrl+C in this terminal window anytime to stop the server.
echo ===============================================================================
echo.

call npm.cmd run dev -- --open

popd
if "%1" neq "--no-pause" pause
