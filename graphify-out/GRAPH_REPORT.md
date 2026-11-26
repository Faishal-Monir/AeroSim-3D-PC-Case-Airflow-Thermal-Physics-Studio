# Graph Report - Pc case air cooler simulator  (2026-11-26)

## Corpus Check
- 27 files · ~27,762 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .bat 3, (none) 2, .css 1)

## Summary
- 289 nodes · 545 edges · 13 communities (9 shown, 4 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `07ae78c1`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- package.json
- SimulatorCanvas.tsx
- cacheManager.ts
- App.tsx
- compilerOptions
- compilerOptions
- steps
- Program
- FanAudioSynthesizer
- .oxlintrc.json
- tsconfig.json
- AeroSimLauncher.cs
- AeroSim 3D — PC Case Airflow & Thermal Physics Studio

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 18 edges
2. `FanConfig` - 17 edges
3. `Program` - 16 edges
4. `GpuConfig` - 15 edges
5. `compilerOptions` - 15 edges
6. `App()` - 14 edges
7. `ParticleSimulator` - 14 edges
8. `CpuCoolerConfig` - 14 edges
9. `CaseChassisStyle` - 12 edges
10. `SimulationSettings` - 12 edges

## Surprising Connections (you probably didn't know these)
- `App()` --calls--> `SimulatorCanvas()`  [EXTRACTED]
  src/App.tsx → src/components/scene/SimulatorCanvas.tsx
- `App()` --calls--> `loadSimulatorCache()`  [EXTRACTED]
  src/App.tsx → src/utils/cacheManager.ts
- `CpuCoolerPanelProps` --references--> `CpuCoolerConfig`  [EXTRACTED]
  src/components/controls/CpuCoolerPanel.tsx → src/types/simulator.ts
- `FanConfigPanelProps` --references--> `FanConfig`  [EXTRACTED]
  src/components/controls/FanConfigPanel.tsx → src/types/simulator.ts
- `GpuPanelProps` --references--> `GpuConfig`  [EXTRACTED]
  src/components/controls/GpuPanel.tsx → src/types/simulator.ts

## Import Cycles
- None detected.

## Communities (13 total, 4 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.06
Nodes (45): author, dependencies, lucide-react@^1.70.0, react@^19.3.1, react-dom@^19.3.1, three@^0.187.0, devDependencies, autoprefixer@^10.6.2 (+37 more)

### Community 1 - "SimulatorCanvas.tsx"
Cohesion: 0.16
Nodes (17): three, buildGpuAssembly(), buildMotherboardGroup(), buildPcCaseComponents(), CaseMeshComponents, createFanUnit(), FanMeshGroup, MotherboardBuildOptions (+9 more)

### Community 2 - "cacheManager.ts"
Cohesion: 0.10
Nodes (22): AioPushPull, GpuFanDirection, CACHE_STORAGE_KEY, clampNum(), loadSimulatorCache(), safeColor(), safeEnum(), safeStr() (+14 more)

### Community 3 - "App.tsx"
Cohesion: 0.09
Nodes (49): lucide-react, react, App(), Window, CPU_TDP_PRESETS, CpuCoolerPanel(), CpuCoolerPanelProps, CASE_SIDES (+41 more)

### Community 4 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, erasableSyntaxOnly, jsx, lib, module, moduleDetection (+11 more)

### Community 5 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 6 - "steps"
Cohesion: 0.08
Nodes (23): runs-on, steps, jobs, build-windows-release, name, on, push, workflow_dispatch (+15 more)

### Community 9 - ".oxlintrc.json"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

### Community 12 - "AeroSim 3D — PC Case Airflow & Thermal Physics Studio"
Cohesion: 0.12
Nodes (17): 1. Real-Time 3D Hardware & Draggable Positioning, 2. Multi-Chassis & Multi-GPU Support, 3. Fluid Particle Physics & Diagnostics, 3D Viewport Controls, AeroSim 3D — PC Case Airflow & Thermal Physics Studio, Architecture Overview, Folder Structure, How to Launch a Release on GitHub (+9 more)

## Knowledge Gaps
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `App.tsx` to `package.json`, `SimulatorCanvas.tsx`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.056429232192414434 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `App.tsx` to `package.json`, `SimulatorCanvas.tsx`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Should `cacheManager.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10276679841897234 - nodes in this community are weakly interconnected._
- **Why does `three` connect `SimulatorCanvas.tsx` to `package.json`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.0893707033315706 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.1 - nodes in this community are weakly interconnected._