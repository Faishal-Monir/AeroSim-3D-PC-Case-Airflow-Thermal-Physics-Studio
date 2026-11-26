import * as THREE from 'three';
import type { FanConfig, CaseChassisStyle } from '../types/simulator';

export interface FanTransformResult {
  position: THREE.Vector3;
  directionVector: THREE.Vector3;
  quaternion: THREE.Quaternion;
  rotationEuler: THREE.Euler;
  radius: number;
  rotationAxis: THREE.Vector3;
}

export interface CaseDimensions {
  width: number;
  height: number;
  depth: number;
  mbTrayX: number;
  frontZ: number;
  rearZ: number;
  topY: number;
  bottomY: number;
}

/**
 * Shared chassis dimensions and fan mounting rail coordinates across all case styles.
 */
export function getCaseDimensions(caseStyle: CaseChassisStyle = 'standard_atx'): CaseDimensions {
  let width = 2.4;
  let height = 4.2;
  let depth = 4.4;
  let mbTrayX = -1.12;
  let bottomY = -1.25;

  switch (caseStyle) {
    case 'dual_chamber':
      width = 2.8;
      mbTrayX = -0.4;
      break;
    case 'inverted_layout':
      mbTrayX = 1.12;
      break;
    case 'mesh_mini_itx':
      width = 2.1;
      height = 3.45;
      depth = 3.55;
      mbTrayX = -0.96;
      bottomY = -1.05;
      break;
    case 'open_frame':
      width = 2.4;
      height = 4.2;
      depth = 4.4;
      mbTrayX = -1.05;
      bottomY = -1.35;
      break;
    case 'tall_full_tower':
      width = 2.6;
      height = 4.7;
      depth = 4.9;
      mbTrayX = -1.2;
      bottomY = -1.42;
      break;
    default:
      break;
  }

  return {
    width,
    height,
    depth,
    mbTrayX,
    frontZ: depth * 0.466,
    rearZ: -depth * 0.466,
    topY: height * 0.488,
    bottomY,
  };
}

/**
 * Calculates the exact 3D world position, orientation Euler & Quaternion,
 * and airflow blowing direction vector for any fan (standard, tilted, or custom plane).
 */
export function getFanTransform(
  fan: FanConfig,
  caseStyle: CaseChassisStyle = 'standard_atx'
): FanTransformResult {
  const scale = fan.size === 200 ? 1.5 : fan.size === 140 ? 1.15 : 1.0;
  const radius = 0.5 * scale;
  const fanSpacing = fan.size === 140 ? 1.4 : fan.size === 200 ? 1.8 : 1.2;

  const isInverted = caseStyle === 'inverted_layout';
  const dims = getCaseDimensions(caseStyle);
  const mbTrayX = dims.mbTrayX;

  const position = new THREE.Vector3();
  const directionVector = new THREE.Vector3(0, 0, -1);

  const tiltRad = ((fan.rotationAngle || 0) * Math.PI) / 180;
  const offsetX = fan.offsetX || 0;
  const offsetY = fan.offsetY || 0;
  const offsetZ = fan.offsetZ || 0;

  if (fan.position === 'front') {
    const startY = caseStyle === 'mesh_mini_itx' ? 0.55 : caseStyle === 'tall_full_tower' ? 1.05 : 0.8;
    const yPos = startY - fan.index * (fanSpacing * 0.9) + offsetY;
    position.set(offsetX, yPos, dims.frontZ + offsetZ);

    if (fan.direction === 'intake') {
      directionVector.set(0, 0, -1);
    } else {
      directionVector.set(0, 0, 1);
    }
    directionVector.applyAxisAngle(new THREE.Vector3(1, 0, 0), tiltRad);
  } else if (fan.position === 'rear') {
    const baseRearY = isInverted ? -0.4 : caseStyle === 'mesh_mini_itx' ? 0.48 : 0.7;
    const yPos = baseRearY + offsetY;
    position.set(offsetX, yPos, dims.rearZ + offsetZ);

    if (fan.direction === 'exhaust') {
      directionVector.set(0, 0, -1);
    } else {
      directionVector.set(0, 0, 1);
    }
    directionVector.applyAxisAngle(new THREE.Vector3(1, 0, 0), tiltRad);
  } else if (fan.position === 'top') {
    const startZ = caseStyle === 'mesh_mini_itx' ? 0.65 : 1.0;
    const zPos = startZ - fan.index * (fanSpacing * 0.9) + offsetZ;
    position.set(offsetX, dims.topY + offsetY, zPos);

    if (fan.direction === 'exhaust') {
      directionVector.set(0, 1, 0);
    } else {
      directionVector.set(0, -1, 0);
    }
    directionVector.applyAxisAngle(new THREE.Vector3(1, 0, 0), tiltRad);
  } else if (fan.position === 'bottom' || fan.position === 'psu_shroud') {
    const startZ = caseStyle === 'mesh_mini_itx' ? 0.55 : 0.8;
    const zPos = startZ - fan.index * (fanSpacing * 0.85) + offsetZ;
    position.set(0.2 + offsetX, dims.bottomY + offsetY, zPos);

    if (fan.direction === 'intake') {
      directionVector.set(0, 1, 0);
    } else {
      directionVector.set(0, -1, 0);
    }
    directionVector.applyAxisAngle(new THREE.Vector3(1, 0, 0), tiltRad);
  } else if (fan.position === 'side') {
    const yPos = 0.8 - fan.index * (fanSpacing * 0.85) + offsetY;
    position.set(mbTrayX + 0.05 + offsetX, yPos, 0.6 + offsetZ);

    if (fan.direction === 'intake') {
      directionVector.set(1, 0, 0);
    } else {
      directionVector.set(-1, 0, 0);
    }
    directionVector.applyAxisAngle(new THREE.Vector3(0, 0, 1), tiltRad);
  } else {
    // Custom Free-Placed Fan on ANY plane
    position.set(offsetX, offsetY, offsetZ);
    const plane = fan.plane || 'xy_front_rear';

    if (plane === 'xy_front_rear') {
      if (fan.direction === 'intake') {
        directionVector.set(0, 0, -1);
      } else {
        directionVector.set(0, 0, 1);
      }
      directionVector.applyAxisAngle(new THREE.Vector3(1, 0, 0), tiltRad);
    } else if (plane === 'xz_top_bottom') {
      if (fan.direction === 'intake') {
        directionVector.set(0, 1, 0);
      } else {
        directionVector.set(0, -1, 0);
      }
      directionVector.applyAxisAngle(new THREE.Vector3(1, 0, 0), tiltRad);
    } else {
      if (fan.direction === 'intake') {
        directionVector.set(1, 0, 0);
      } else {
        directionVector.set(-1, 0, 0);
      }
      directionVector.applyAxisAngle(new THREE.Vector3(0, 0, 1), tiltRad);
    }
  }

  directionVector.normalize();

  const defaultDir = new THREE.Vector3(0, 0, 1);
  const quaternion = new THREE.Quaternion();

  if (directionVector.dot(defaultDir) < -0.999999) {
    quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  } else if (directionVector.dot(defaultDir) > 0.999999) {
    quaternion.identity();
  } else {
    quaternion.setFromUnitVectors(defaultDir, directionVector);
  }

  const rotationEuler = new THREE.Euler().setFromQuaternion(quaternion, 'XYZ');
  const rotationAxis = directionVector.clone();

  return {
    position,
    directionVector,
    quaternion,
    rotationEuler,
    radius,
    rotationAxis,
  };
}
