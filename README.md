<div align="center">

![AeroSim 3D Studio Banner](docs/images/hero-banner.png)

# AeroSim 3D — PC Case Airflow & Thermal Physics Studio

**An interactive, WebGL-accelerated 3D PC cooling, fan aerodynamics, and thermal pressure simulator — runnable in the browser or packaged as a single standalone Windows executable.**

[![GitHub](https://img.shields.io/badge/GitHub-@Faishal--Monir-181717?style=flat-square&logo=github)](https://github.com/Faishal-Monir/AeroSim-3D-PC-Case-Airflow-Thermal-Physics-Studio)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL_2.0-000000?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)](LICENSE)

</div>

---

## Live Studio Preview

![AeroSim 3D Live Viewport](docs/images/app-preview.png)

> **Interactive 3D Workspace**: Orbit, pan, zoom, and drag GPUs, CPU coolers, or individual fans directly inside the chassis while curved aerodynamic streamlines update in real time.

---

## Key Capabilities

### 1. Real-Time 3D Hardware & Draggable Positioning
- **Direct 3D Drag & Full `X / Y / Z` Coordinate Sliders**: Reposition any standard or auxiliary fan (`X`: `±1.80`, `Y`: `±2.00`, `Z`: `±2.50`), CPU cooler, or GPU directly inside the viewport or via precision sliders.
- **Any-Plane Custom Fans & Airflow Tilt**: Add auxiliary fans in `XY` (Front/Rear), `XZ` (Top/Bottom), or `YZ` (Side) planes and rotate/tilt orientation (`-90°` to `+90°`) — both the 3D fan housing and particle jet vectors update instantaneously.
- **High-Detail Procedural Models**: Hollow-bore fan housings with 9 swept airfoil blades, finned motherboard VRM heatsinks + copper heatpipe, 4 DDR5 DIMMs, M.2 NVMe armor, steel-armored PCIe slots, and machined aluminum case feet.

### 2. Multi-Chassis & Multi-GPU Support
- **8 Case Architectures**:
  - `Standard ATX (Mesh)` • `Solid Front (Silent)` • `Inverted Layout (Reverse)` • `Exposed Bottom PSU`
  - `Panoramic Dual Chamber` • `Compact Mesh Mini-ITX (SFF)` • `Open-Air Test Bench Frame` • `Full-Tower E-ATX Showcase`
- **5 GPU Cooler Geometries** (up to 600W TDP):
  - `Triple Axial Fan` • `Dual Axial Fan` • `Founders Flow-Through (FE)` • `Turbine Blower` • `Liquid Hybrid Block (AIO)`
- **CPU Cooling**: Single Tower, Dual Tower, Low-Profile SFF, and 120/240/280/360mm Liquid AIO (Top, Front, or Side mount).

### 3. Fluid Particle Physics & Diagnostics
- **Curved 3-Point Aerodynamic Streamlines**: Blade swirl vorticity, solid GPU/CPU obstacle deflection, thermal buoyancy chimney rise, and inverse-square exhaust suction sinks.
- **Particle Blur & Texture Controls**: Toggle between **Crisp (Sharp)**, **Soft (Smoke)**, and **Glow (Bloom)** particle textures plus dynamic particle counts (`50` to `10,000+` scaled to detected local GPU).
- **Thermodynamic Verdict Card**: Computes Intake vs. Exhaust CFM, positive/negative pressure ratio, dust risk, predicted CPU/GPU idle & load temperatures, logarithmic acoustic dBA, and hotspot recommendations.
- **Automatic Local Persistence**: Every fan coordinate, custom fan, orientation angle, and setting auto-saves to browser `localStorage` until you click **Reset**.

---

## Architecture Overview

```mermaid
flowchart LR
    UI["Header & Control Panels<br/>(Fans, CPU, GPU, Physics)"] --> State["App.tsx + cacheManager.ts<br/>(Validated localStorage Cache)"]
    State --> Physics["physicsEngine.ts<br/>(CFM, dBA, Temps, Verdict)"]
    State --> Transform["fanTransform.ts<br/>(3D Coords, Tilt Quaternions, Case Bounds)"]
    Transform --> Meshes["CaseMeshBuilder.ts<br/>(Chassis, Motherboard, GPU, Swept Fans)"]
    Transform --> Particles["ParticleSimulator.ts<br/>(3D Wind Physics & Curved Ribbons)"]
    Meshes --> Canvas["SimulatorCanvas.tsx<br/>(Three.js WebGL + Raycast Drag)"]
    Particles --> Canvas
    Standalone["standalone/AeroSimLauncher.cs<br/>(.NET Loopback HTTP + Exit Token)"] -.->|"Embeds /dist into AeroSim3D.exe"| Canvas
```

---

## Folder Structure

```text
Pc-case-air-cooler-simulator/
├── .github/
│   └── workflows/
│       └── release.yml            # CI workflow to build & publish AeroSim3D.exe on tag v*
├── docs/
│   └── images/                    # README banner & live WebGL viewport screenshot
├── release/                       # Compiled standalone binary output (gitignored)
│   └── AeroSim3D.exe              # Self-contained Windows executable (~1 MB)
├── scripts/
│   ├── start_simulator.bat        # One-click dev server launcher (localhost only)
│   ├── build_simulator.bat        # Builds TypeScript & Vite production /dist
│   └── build_exe.bat              # Builds /dist + packages release\AeroSim3D.exe
├── standalone/
│   └── AeroSimLauncher.cs         # Embedded .NET loopback server & desktop control window
├── src/
│   ├── components/
│   │   ├── controls/              # FanConfigPanel, CpuCoolerPanel, GpuPanel, PhysicsSettingsPanel
│   │   ├── scene/                 # SimulatorCanvas, CaseMeshBuilder, ParticleSimulator
│   │   ├── ui/                    # Header (case/preset switcher, cache reset, standalone Exit)
│   │   └── verdict/               # AirflowVerdictCard telemetry dashboard
│   ├── types/                     # TypeScript domain definitions (simulator.ts)
│   ├── utils/                     # fanTransform, physicsEngine, cacheManager, presets, audio, GPU detect
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── .gitignore
├── .oxlintrc.json
├── index.html
├── LICENSE                        # MIT License
├── package.json
├── README.md
├── tsconfig.json
└── vite.config.ts
```

---

## Quick Start

### Option 1: Standalone Windows Executable (No Node.js Required)
1. Download `AeroSim3D.exe` from the [Releases](../../releases) page (or build it locally via `scripts\build_exe.bat`).
2. Double-click **`AeroSim3D.exe`** — it starts a loopback-only (`127.0.0.1`) in-memory server on a free port and opens the simulator in your default browser.
3. When finished, click **Exit** in the browser header (or **Exit Simulator** in the desktop window) to save your settings and close cleanly.

### Option 2: Run from Source (Windows Batch Scripts)
```bat
:: Start local development server at http://localhost:5173
scripts\start_simulator.bat

:: Build production /dist bundle
scripts\build_simulator.bat

:: Build production bundle + package standalone release\AeroSim3D.exe
scripts\build_exe.bat
```

### Option 3: Manual CLI Commands
```bash
npm install
npm run dev       # Start Vite dev server
npm run lint      # Run oxlint checks
npm run build     # Type-check and build production bundle into /dist
```

---

## 3D Viewport Controls

| Action | Control |
|---|---|
| **Orbit 360°** | `Left-Click` + Drag on background |
| **Pan Camera** | `Right-Click` + Drag |
| **Zoom In / Out** | Mouse Wheel / Trackpad Pinch |
| **Move Parts in 3D** | `Left-Click` & Drag any Fan, GPU, or CPU Cooler |
| **Quick Camera Views** | `Isometric`, `Side`, `Front`, `Top`, `Rear` pills (smooth eased transitions) |

---

## How to Launch a Release on GitHub

This repository includes [`.github/workflows/release.yml`](.github/workflows/release.yml), so publishing a release builds and attaches `AeroSim3D.exe` + its SHA-256 checksum automatically.

### Method A: Automated Release via Git Tag (Recommended)
1. Ensure all changes pass lint and build locally:
   ```bash
   npm run lint && npm run build
   ```
2. Commit your changes and push to `main`:
   ```bash
   git add .
   git commit -m "Prepare release v1.0.0"
   git push origin main
   ```
3. Create and push a semantic version tag (`v*`):
   ```bash
   git tag -a v1.0.0 -m "Release v1.0.0"
   git push origin v1.0.0
   ```
4. GitHub Actions automatically builds `release/AeroSim3D.exe`, computes `AeroSim3D.exe.sha256`, and publishes the **GitHub Release** under your repository's **Releases** tab.

### Method B: Manual Release (Local Build + Upload)
1. Build the standalone executable locally:
   ```bat
   scripts\build_exe.bat --no-pause
   ```
   This outputs **`release\AeroSim3D.exe`**.
2. Optionally generate a SHA-256 checksum in PowerShell:
   ```powershell
   Get-FileHash release\AeroSim3D.exe -Algorithm SHA256
   ```
3. Create the release via **GitHub Web UI** (*Releases → Draft a new release → Tag `v1.0.0` → Drag & drop `release/AeroSim3D.exe`*) or via **GitHub CLI**:
   ```bash
   gh release create v1.0.0 release/AeroSim3D.exe --title "AeroSim 3D v1.0.0" --generate-notes
   ```

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

```text
MIT License

Copyright (c) 2026 Faishal Monir (https://github.com/Faishal-Monir)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
