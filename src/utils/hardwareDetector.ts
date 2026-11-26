import type { DetectedHardware } from '../types/simulator';

export async function detectLocalHardware(): Promise<DetectedHardware> {
  let gpuRenderer = 'Generic WebGL Accelerator';
  let gpuVendor = 'Unknown';
  let webGlVersion = 'WebGL 2.0';
  let webGpuAvailable = false;

  // Check WebGPU if available in modern browsers
  if (typeof navigator !== 'undefined' && 'gpu' in navigator && (navigator as any).gpu) {
    try {
      const adapter = await (navigator as any).gpu.requestAdapter();
      if (adapter) {
        webGpuAvailable = true;
        if (adapter.info) {
          if (adapter.info.vendor) gpuVendor = adapter.info.vendor;
          if (adapter.info.architecture) gpuRenderer = `${adapter.info.vendor || ''} ${adapter.info.architecture}`.trim();
          if (adapter.info.description) gpuRenderer = adapter.info.description;
        }
      }
    } catch {
      // fallback to WebGL
    }
  }

  // Check WebGL unmasked renderer info
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (gl) {
      webGlVersion = gl instanceof WebGL2RenderingContext ? 'WebGL 2.0 (High Performance)' : 'WebGL 1.0';
      const debugInfo = (gl as any).getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        const unmaskedRenderer = (gl as any).getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
        const unmaskedVendor = (gl as any).getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
        if (unmaskedRenderer) gpuRenderer = unmaskedRenderer;
        if (unmaskedVendor) gpuVendor = unmaskedVendor;
      } else {
        const renderer = (gl as any).getParameter((gl as any).RENDERER);
        if (renderer) gpuRenderer = renderer;
      }
      // Immediately release the detection WebGL context so it never exhausts context limits
      (gl as any).getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    // Canvas context error fallback
  }

  // Parse GPU name and estimate tier and TDP
  const lower = gpuRenderer.toLowerCase();
  let estimatedTier: DetectedHardware['estimatedTier'] = 'Mid-Range';
  let suggestedParticleCount = 45000;
  let estimatedTdp = 200;

  if (
    lower.includes('5090') ||
    lower.includes('5080') ||
    lower.includes('4090') ||
    lower.includes('4080') ||
    lower.includes('7900 xt') ||
    lower.includes('7900 xtx') ||
    lower.includes('3090') ||
    lower.includes('m3 max') ||
    lower.includes('m4 max')
  ) {
    estimatedTier = 'Flagship';
    suggestedParticleCount = 80000;
    estimatedTdp = 380;
  } else if (
    lower.includes('5070') ||
    lower.includes('4070') ||
    lower.includes('3080') ||
    lower.includes('6800') ||
    lower.includes('6900') ||
    lower.includes('7800') ||
    lower.includes('9070') ||
    lower.includes('m2 max') ||
    lower.includes('m3 pro')
  ) {
    estimatedTier = 'High-End';
    suggestedParticleCount = 65000;
    estimatedTdp = 250;
  } else if (
    lower.includes('4060') ||
    lower.includes('3060') ||
    lower.includes('3070') ||
    lower.includes('2060') ||
    lower.includes('2070') ||
    lower.includes('2080') ||
    lower.includes('6600') ||
    lower.includes('6700') ||
    lower.includes('7600') ||
    lower.includes('apple m')
  ) {
    estimatedTier = 'Mid-Range';
    suggestedParticleCount = 45000;
    estimatedTdp = 160;
  } else if (
    lower.includes('intel') ||
    lower.includes('iris') ||
    lower.includes('uhd') ||
    lower.includes('vega') ||
    lower.includes('mali') ||
    lower.includes('adreno') ||
    lower.includes('basic render') ||
    lower.includes('swiftshader')
  ) {
    estimatedTier = 'Entry / Integrated';
    suggestedParticleCount = 20000;
    estimatedTdp = 45;
  }

  // Clean up Angle / Direct3D prefix if present
  let cleanName = gpuRenderer;
  if (cleanName.includes('ANGLE (')) {
    const match = cleanName.match(/ANGLE \([^,]+,\s*([^,]+)/);
    if (match && match[1]) {
      cleanName = match[1].replace(/Direct3D\d+.*$/, '').trim();
    }
  }

  return {
    gpuRenderer: cleanName,
    gpuVendor,
    webGpuAvailable,
    webGlVersion,
    estimatedTier,
    suggestedParticleCount,
    estimatedTdp,
  };
}
