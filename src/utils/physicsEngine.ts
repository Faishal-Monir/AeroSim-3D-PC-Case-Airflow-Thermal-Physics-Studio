import type {
  FanConfig,
  CpuCoolerConfig,
  GpuConfig,
  SimulationSettings,
  SimulationMetrics,
  PressureType,
} from '../types/simulator';

/**
 * Calculates aerodynamic CFM for a given fan size and RPM
 */
export function calculateFanCfm(fan: FanConfig, isRadiatorFan = false, isChokedSolidFront = false): number {
  if (!fan.enabled || fan.direction === 'off') return 0;

  // Base CFM at 1500 RPM
  let baseCfmAt1500 = 55;
  if (fan.size === 140) baseCfmAt1500 = 82;
  if (fan.size === 200) baseCfmAt1500 = 145;

  // Linear scaling with RPM
  let nominalCfm = baseCfmAt1500 * (fan.rpm / 1500);

  // Impedance reduction:
  if (isRadiatorFan) {
    nominalCfm *= 0.72; // Radiator fin stack impedance
  }
  if (isChokedSolidFront && fan.position === 'front') {
    nominalCfm *= 0.38; // Solid sealed front panel restriction
  } else if (fan.position === 'front' || fan.position === 'bottom') {
    nominalCfm *= 0.90; // Standard mesh dust filter
  }

  return Math.round(nominalCfm * 10) / 10;
}

/**
 * Calculates acoustic noise level in dBA for a given fan
 */
export function calculateFanDba(rpm: number, size: number): number {
  const baseDba = 15;
  const rpmFactor = Math.pow(rpm / 800, 2.2);
  const sizeFactor = size === 140 ? 1.5 : size === 200 ? 2.2 : 1.0;
  return Math.min(52, Math.max(12, Math.round(baseDba + 8 * Math.log2(rpmFactor * sizeFactor))));
}

/**
 * Thermodynamic simulation of PC case airflow and component temperatures
 */
export function evaluateSystemAirflow(
  fans: FanConfig[],
  cpu: CpuCoolerConfig,
  gpu: GpuConfig,
  settings: SimulationSettings
): SimulationMetrics {
  const ambient = settings.ambientTempC;
  const isSolidFront = settings.caseStyle === 'solid_front';
  const isInverted = settings.caseStyle === 'inverted_layout';
  const isExposedPsu = settings.caseStyle === 'exposed_bottom_psu';
  const isOpenFrame = settings.caseStyle === 'open_frame';
  const isMiniItx = settings.caseStyle === 'mesh_mini_itx';
  const isFullTower = settings.caseStyle === 'tall_full_tower';

  // 1. Calculate Total Intake & Exhaust CFM
  let totalIntakeCFM = 0;
  let totalExhaustCFM = 0;
  const fanNoiseList: number[] = [];

  fans.forEach((f) => {
    if (!f.enabled || f.direction === 'off') return;

    const isAioRadFan =
      cpu.type === 'aio_liquid' &&
      ((cpu.aioMountLocation === 'top' && f.position === 'top') ||
        (cpu.aioMountLocation === 'front' && f.position === 'front') ||
        (cpu.aioMountLocation === 'side' && f.position === 'side'));

    const cfm = calculateFanCfm(f, isAioRadFan, isSolidFront);
    fanNoiseList.push(calculateFanDba(f.rpm, f.size));

    if (f.direction === 'intake') {
      totalIntakeCFM += cfm;
    } else if (f.direction === 'exhaust') {
      totalExhaustCFM += cfm;
    }
  });

  // Include CPU cooler fan noise
  fanNoiseList.push(calculateFanDba(cpu.fanRpm, 120));
  if (gpu.enabled) {
    fanNoiseList.push(calculateFanDba(gpu.fanRpm, 95));
  }
  if (isExposedPsu) {
    fanNoiseList.push(22); // subtle PSU floor fan hum
  }

  // Calculate cumulative noise in dBA
  let totalNoiseSum = 0;
  fanNoiseList.forEach((dba) => {
    totalNoiseSum += Math.pow(10, dba / 10);
  });
  const noiseLevelDba = Math.round(10 * Math.log10(Math.max(1, totalNoiseSum)));

  totalIntakeCFM = Math.round(totalIntakeCFM * 10) / 10;
  totalExhaustCFM = Math.round(totalExhaustCFM * 10) / 10;

  // 2. Case Pressure calculation
  const cfmRatio =
    totalExhaustCFM > 0
      ? Math.round((totalIntakeCFM / totalExhaustCFM) * 100) / 100
      : totalIntakeCFM > 0
      ? 2.5
      : 1.0;

  let pressureType: PressureType = 'Balanced';
  let dustRisk: SimulationMetrics['dustRisk'] = 'Low';

  if (totalIntakeCFM === 0 && totalExhaustCFM === 0) {
    pressureType = 'Balanced';
    dustRisk = 'Low';
  } else if (cfmRatio >= 1.35) {
    pressureType = 'High Positive';
    dustRisk = 'Very Low';
  } else if (cfmRatio >= 1.05) {
    pressureType = 'Slightly Positive';
    dustRisk = 'Low';
  } else if (cfmRatio >= 0.95) {
    pressureType = 'Balanced';
    dustRisk = 'Low';
  } else if (cfmRatio >= 0.70) {
    pressureType = 'Negative';
    dustRisk = 'High';
  } else {
    pressureType = 'Severe Negative';
    dustRisk = 'Severe';
  }

  // 3. Thermal Equilibrium Calculations
  const grossAirflow = Math.max(8, (totalIntakeCFM + totalExhaustCFM) / 2);
  const totalInternalWatts = (gpu.enabled ? gpu.tdpWatts : 0) + cpu.tdpWatts;

  let internalChamberRise = (totalInternalWatts * 1.22) / grossAirflow;
  if (isSolidFront) internalChamberRise *= 1.25; // Choked front chamber penalty
  if (isMiniItx) internalChamberRise *= 1.14; // Tight SFF thermal density factor
  if (isFullTower) internalChamberRise *= 0.88; // Spacious E-ATX thermal volume headroom
  if (isOpenFrame) internalChamberRise = Math.min(internalChamberRise * 0.45, 5.5); // Open-air unrestricted convection
  internalChamberRise = Math.max(2.0, Math.min(32.0, internalChamberRise));

  let cpuAirTemp = ambient;
  let gpuAirTemp = ambient;

  if (cpu.type === 'aio_liquid') {
    if (cpu.aioMountLocation === 'front' && cpu.aioDirection === 'intake') {
      cpuAirTemp = ambient;
      const aioHeatDump = (cpu.tdpWatts * 0.85) / Math.max(20, totalIntakeCFM);
      gpuAirTemp = ambient + internalChamberRise + aioHeatDump;
    } else if (cpu.aioMountLocation === 'top' && cpu.aioDirection === 'exhaust') {
      const gpuPlumeFactor = gpu.enabled && !isInverted ? (gpu.tdpWatts * 0.035) : 0;
      cpuAirTemp = ambient + internalChamberRise * 0.8 + gpuPlumeFactor;
      gpuAirTemp = ambient + internalChamberRise * 0.4;
    } else {
      cpuAirTemp = ambient + internalChamberRise * 0.5;
      gpuAirTemp = ambient + internalChamberRise * 0.6;
    }
  } else {
    // Air cooler
    if (isInverted) {
      // In inverted case, CPU is at the bottom, receiving cool intake air
      cpuAirTemp = ambient + internalChamberRise * 0.4;
      gpuAirTemp = ambient + internalChamberRise * 0.6;
    } else {
      cpuAirTemp = ambient + internalChamberRise * 0.7;
      gpuAirTemp = ambient + internalChamberRise * 0.5;
    }
  }

  // CPU Cooler Thermal Resistance (Rth in °C/W)
  let cpuRth = 0.16;
  if (cpu.type === 'air_single_tower') cpuRth = 0.18;
  else if (cpu.type === 'air_dual_tower') cpuRth = 0.11;
  else if (cpu.type === 'air_low_profile') cpuRth = 0.25;
  else if (cpu.type === 'aio_liquid') {
    if (cpu.aioRadiatorSize === 120) cpuRth = 0.17;
    else if (cpu.aioRadiatorSize === 240) cpuRth = 0.098;
    else if (cpu.aioRadiatorSize === 280) cpuRth = 0.082;
    else if (cpu.aioRadiatorSize === 360) cpuRth = 0.064;
    if (cpu.aioPushPull === 'push_pull') cpuRth *= 0.91;
  }

  const cpuRpmFactor = Math.pow(1500 / Math.max(600, cpu.fanRpm), 0.35);
  cpuRth *= cpuRpmFactor;

  const predictedCpuIdleC = Math.round(cpuAirTemp + 8 + (cpu.tdpWatts * 0.05 * cpuRth));
  let predictedCpuLoadC = Math.round(cpuAirTemp + cpu.tdpWatts * cpuRth);

  // GPU Thermal Resistance
  let predictedGpuIdleC = 34;
  let predictedGpuLoadC = 68;

  if (gpu.enabled) {
    let gpuRth = 0.12;
    if (gpu.coolingType === 'open_air_triple') gpuRth = 0.095;
    else if (gpu.coolingType === 'open_air_dual') gpuRth = 0.13;
    else if (gpu.coolingType === 'flow_through_fe') gpuRth = 0.102;
    else if (gpu.coolingType === 'blower') gpuRth = 0.16;
    else if (gpu.coolingType === 'hybrid_aio_gpu') gpuRth = 0.068;

    if (gpu.mounting === 'vertical') {
      const bottomIntakeCount = fans.filter((f) => f.position === 'bottom' && f.direction === 'intake' && f.enabled).length;
      if (bottomIntakeCount === 0) {
        gpuRth *= 1.20; // Starved against glass side panel
      } else {
        gpuRth *= 1.05;
      }
    }

    const bottomFans = fans.filter((f) => f.position === 'bottom' && f.direction === 'intake' && f.enabled);
    if (bottomFans.length > 0 && gpu.mounting === 'horizontal' && !isInverted) {
      gpuRth *= 0.89; // Direct floor feed
    }

    const gpuRpmFactor = Math.pow(1800 / Math.max(800, gpu.fanRpm), 0.32);
    gpuRth *= gpuRpmFactor;

    predictedGpuIdleC = Math.round(gpuAirTemp + 7 + (gpu.tdpWatts * 0.04 * gpuRth));
    predictedGpuLoadC = Math.round(gpuAirTemp + gpu.tdpWatts * gpuRth);
  }

  // 4. Hotspots & Recommendations
  const recommendations: string[] = [];
  const hotspots: string[] = [];

  if (isSolidFront) {
    const frontFans = fans.filter((f) => f.position === 'front' && f.enabled);
    if (frontFans.length > 0) {
      recommendations.push(
        'Solid Front Restriction: The front panel has no direct ventilation opening. Front fans are throttled by side slit gills. Consider auxiliary bottom intake.'
      );
      hotspots.push('Front Gills Choke: High static pressure restriction at front bezel.');
    }
  }

  if (isInverted) {
    hotspots.push('Inverted Thermal Stack: GPU exhausts toward upper exhaust ports; CPU is stationed low.');
  }

  if (totalIntakeCFM === 0 && totalExhaustCFM === 0) {
    recommendations.push(
      'Passive Configuration: No active chassis fans detected. Natural convection only.'
    );
  } else if (totalIntakeCFM === 0 && totalExhaustCFM > 0) {
    recommendations.push(
      'Negative Pressure: Air is pulled through unfiltered chassis seams and rear I/O brackets.'
    );
    hotspots.push('Seam Infiltration: Unfiltered dust entry at rear PCIe slots.');
  } else if (totalExhaustCFM === 0 && totalIntakeCFM > 0) {
    recommendations.push(
      'Positive Trapped Air: No dedicated exhaust fan. Air vents passively through rear grilles.'
    );
    predictedCpuLoadC += 4;
    if (gpu.enabled) predictedGpuLoadC += 3;
  }

  // 5. Thermal Throttling Risk & Overall Efficiency Score
  let thermalThrottlingRisk: SimulationMetrics['thermalThrottlingRisk'] = 'None';
  if (predictedCpuLoadC >= 95 || predictedGpuLoadC >= 90) {
    thermalThrottlingRisk = 'Critical';
  } else if (predictedCpuLoadC >= 88 || predictedGpuLoadC >= 84) {
    thermalThrottlingRisk = 'High';
  } else if (predictedCpuLoadC >= 82 || predictedGpuLoadC >= 78) {
    thermalThrottlingRisk = 'Moderate';
  } else if (predictedCpuLoadC >= 75 || predictedGpuLoadC >= 72) {
    thermalThrottlingRisk = 'Low';
  }

  // Overall Efficiency Score (0 to 100)
  let efficiencyScore = 78;
  if (pressureType === 'Slightly Positive') efficiencyScore += 12;
  else if (pressureType === 'High Positive') efficiencyScore += 8;
  else if (pressureType === 'Balanced') efficiencyScore += 6;
  else if (pressureType === 'Negative') efficiencyScore -= 12;
  else if (pressureType === 'Severe Negative') efficiencyScore -= 26;

  if (predictedCpuLoadC <= 68) efficiencyScore += 8;
  else if (predictedCpuLoadC >= 85) efficiencyScore -= 15;

  if (gpu.enabled) {
    if (predictedGpuLoadC <= 68) efficiencyScore += 8;
    else if (predictedGpuLoadC >= 82) efficiencyScore -= 15;
  }

  if (grossAirflow < 30) efficiencyScore -= 14;
  else if (grossAirflow > 120) efficiencyScore += 4;

  efficiencyScore = Math.max(10, Math.min(100, Math.round(efficiencyScore)));

  let verdictRating: SimulationMetrics['verdictRating'] = 'Good Airflow';
  let summaryVerdict = '';

  if (efficiencyScore >= 88) {
    verdictRating = 'Optimal / Enthusiast Grade';
    summaryVerdict = 'Well-balanced airflow architecture. Sustained positive pressure and clear front-to-back displacement keep component temperatures low.';
  } else if (efficiencyScore >= 72) {
    verdictRating = 'Good Airflow';
    summaryVerdict = 'Stable operating temperatures across all standard workloads. Thermal headroom is sufficient.';
  } else if (efficiencyScore >= 52) {
    verdictRating = 'Suboptimal / Hotspots';
    summaryVerdict = 'Minor airflow restriction detected. Consider adjusting intake/exhaust ratio or fan speeds.';
  } else {
    verdictRating = 'Poor / Choked';
    summaryVerdict = 'Airflow restriction or pressure deficit. Hardware may encounter thermal throttling under sustained load.';
  }

  return {
    totalIntakeCFM,
    totalExhaustCFM,
    cfmRatio,
    pressureType,
    dustRisk,
    predictedCpuIdleC,
    predictedCpuLoadC,
    predictedGpuIdleC,
    predictedGpuLoadC,
    thermalThrottlingRisk,
    noiseLevelDba,
    efficiencyScore,
    verdictRating,
    summaryVerdict,
    recommendations,
    hotspots,
  };
}
