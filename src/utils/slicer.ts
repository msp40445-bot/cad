import * as THREE from 'three';
import type { SliceSettings, SliceResult, SliceLayer, Sketch2DPoint } from '../types/cad';

export function sliceGeometry(
  geometry: THREE.BufferGeometry,
  matrix: THREE.Matrix4,
  settings: SliceSettings
): SliceResult {
  const geo = geometry.clone().applyMatrix4(matrix);
  geo.computeBoundingBox();
  const bbox = geo.boundingBox!;

  const minZ = bbox.min.y;
  const maxZ = bbox.max.y;
  const layerCount = Math.ceil((maxZ - minZ) / settings.layerHeight);

  const layers: SliceLayer[] = [];
  const positions = geo.index ? geo.toNonIndexed().getAttribute('position') : geo.getAttribute('position');

  for (let i = 0; i < layerCount; i++) {
    const z = minZ + i * settings.layerHeight;
    const intersections = findLayerIntersections(positions, z);
    const paths = buildContours(intersections);
    const infillPaths = generateInfill(paths, settings, bbox);

    layers.push({ z, paths, infillPaths });
  }

  const estimatedTime = calculatePrintTime(layers, settings);
  const materialUsage = calculateMaterialUsage(layers, settings);
  const gcode = generateGCode(layers, settings);

  return {
    layers,
    totalLayers: layerCount,
    estimatedTime,
    materialUsage,
    gcode,
  };
}

function findLayerIntersections(
  positions: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  z: number
): Sketch2DPoint[] {
  const points: Sketch2DPoint[] = [];

  for (let i = 0; i < positions.count; i += 3) {
    const triangle = [
      new THREE.Vector3(positions.getX(i), positions.getY(i), positions.getZ(i)),
      new THREE.Vector3(positions.getX(i + 1), positions.getY(i + 1), positions.getZ(i + 1)),
      new THREE.Vector3(positions.getX(i + 2), positions.getY(i + 2), positions.getZ(i + 2)),
    ];

    // Check each edge of the triangle for intersection with the Z plane (using Y as Z for printing)
    for (let j = 0; j < 3; j++) {
      const a = triangle[j];
      const b = triangle[(j + 1) % 3];

      if ((a.y <= z && b.y > z) || (b.y <= z && a.y > z)) {
        const t = (z - a.y) / (b.y - a.y);
        const x = a.x + t * (b.x - a.x);
        const y = a.z + t * (b.z - a.z);
        points.push({ x, y });
      }
    }
  }

  return points;
}

function buildContours(points: Sketch2DPoint[]): Sketch2DPoint[][] {
  if (points.length < 2) return [];

  // Simple contour building: pair up intersection points
  const contours: Sketch2DPoint[][] = [];
  const contour: Sketch2DPoint[] = [];

  // Sort by angle from center for simple cases
  if (points.length > 0) {
    const cx = points.reduce((s, p) => s + p.x, 0) / points.length;
    const cy = points.reduce((s, p) => s + p.y, 0) / points.length;

    points.sort((a, b) => {
      const angleA = Math.atan2(a.y - cy, a.x - cx);
      const angleB = Math.atan2(b.y - cy, b.x - cx);
      return angleA - angleB;
    });

    for (const p of points) {
      contour.push(p);
    }
    if (contour.length > 0) {
      contours.push(contour);
    }
  }

  return contours;
}

function generateInfill(
  contours: Sketch2DPoint[][],
  settings: SliceSettings,
  bbox: THREE.Box3
): Sketch2DPoint[][] {
  const paths: Sketch2DPoint[][] = [];
  if (settings.infillDensity <= 0 || contours.length === 0) return paths;

  const spacing = 1.0 / (settings.infillDensity / 100);
  const minX = bbox.min.x;
  const maxX = bbox.max.x;
  const minY = bbox.min.z;
  const maxY = bbox.max.z;

  switch (settings.infillPattern) {
    case 'lines': {
      for (let x = minX; x <= maxX; x += spacing) {
        paths.push([
          { x, y: minY },
          { x, y: maxY },
        ]);
      }
      break;
    }
    case 'grid': {
      for (let x = minX; x <= maxX; x += spacing) {
        paths.push([
          { x, y: minY },
          { x, y: maxY },
        ]);
      }
      for (let y = minY; y <= maxY; y += spacing) {
        paths.push([
          { x: minX, y },
          { x: maxX, y },
        ]);
      }
      break;
    }
    case 'triangles': {
      for (let x = minX; x <= maxX; x += spacing) {
        paths.push([
          { x, y: minY },
          { x: x + spacing / 2, y: maxY },
        ]);
        paths.push([
          { x: x + spacing / 2, y: maxY },
          { x: x + spacing, y: minY },
        ]);
      }
      break;
    }
    case 'honeycomb': {
      const hexSize = spacing;
      for (let row = 0; row * hexSize * 1.5 <= maxY - minY; row++) {
        for (let col = 0; col * hexSize * Math.sqrt(3) <= maxX - minX; col++) {
          const cx = minX + col * hexSize * Math.sqrt(3) + (row % 2 === 1 ? hexSize * Math.sqrt(3) / 2 : 0);
          const cy = minY + row * hexSize * 1.5;
          const hex: Sketch2DPoint[] = [];
          for (let i = 0; i < 6; i++) {
            const angle = (Math.PI / 3) * i - Math.PI / 6;
            hex.push({
              x: cx + hexSize * Math.cos(angle),
              y: cy + hexSize * Math.sin(angle),
            });
          }
          hex.push(hex[0]); // Close the hexagon
          paths.push(hex);
        }
      }
      break;
    }
  }

  return paths;
}

function calculatePrintTime(layers: SliceLayer[], settings: SliceSettings): number {
  let totalDistance = 0;

  for (const layer of layers) {
    for (const path of [...layer.paths, ...layer.infillPaths]) {
      for (let i = 1; i < path.length; i++) {
        const dx = path[i].x - path[i - 1].x;
        const dy = path[i].y - path[i - 1].y;
        totalDistance += Math.sqrt(dx * dx + dy * dy);
      }
    }
  }

  // Convert distance to time (mm/s to seconds)
  return totalDistance / settings.printSpeed;
}

function calculateMaterialUsage(layers: SliceLayer[], settings: SliceSettings): number {
  let totalLength = 0;

  for (const layer of layers) {
    for (const path of [...layer.paths, ...layer.infillPaths]) {
      for (let i = 1; i < path.length; i++) {
        const dx = path[i].x - path[i - 1].x;
        const dy = path[i].y - path[i - 1].y;
        totalLength += Math.sqrt(dx * dx + dy * dy);
      }
    }
  }

  // Estimate filament usage (1.75mm diameter)
  const crossSection = Math.PI * (0.4 / 2) ** 2; // nozzle area
  const volume = totalLength * crossSection * settings.layerHeight;
  const filamentCrossSection = Math.PI * (1.75 / 2) ** 2;
  return volume / filamentCrossSection; // length of filament in mm
}

function generateGCode(layers: SliceLayer[], settings: SliceSettings): string {
  let gcode = '';

  // Header
  gcode += '; Generated by CAD AI Studio Slicer\n';
  gcode += `; Layer height: ${settings.layerHeight}mm\n`;
  gcode += `; Infill: ${settings.infillDensity}%\n`;
  gcode += `; Total layers: ${layers.length}\n\n`;

  // Start sequence
  gcode += 'G21 ; Set units to mm\n';
  gcode += 'G90 ; Absolute positioning\n';
  gcode += `M104 S${settings.nozzleTemperature} ; Set nozzle temp\n`;
  gcode += `M140 S${settings.bedTemperature} ; Set bed temp\n`;
  gcode += `M109 S${settings.nozzleTemperature} ; Wait for nozzle temp\n`;
  gcode += `M190 S${settings.bedTemperature} ; Wait for bed temp\n`;
  gcode += 'G28 ; Home all axes\n';
  gcode += 'G1 Z5 F5000 ; Lift nozzle\n\n';

  let e = 0; // Extruder position

  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    gcode += `; Layer ${i + 1} / ${layers.length}\n`;
    gcode += `G1 Z${layer.z.toFixed(3)} F${settings.printSpeed * 60}\n`;

    // Print perimeter
    for (const path of layer.paths) {
      if (path.length < 2) continue;

      // Move to start
      gcode += `G0 X${path[0].x.toFixed(3)} Y${path[0].y.toFixed(3)} F${settings.printSpeed * 60}\n`;

      // Print path
      for (let j = 1; j < path.length; j++) {
        const dx = path[j].x - path[j - 1].x;
        const dy = path[j].y - path[j - 1].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        e += dist * settings.layerHeight * 0.4 / (Math.PI * (1.75 / 2) ** 2);
        gcode += `G1 X${path[j].x.toFixed(3)} Y${path[j].y.toFixed(3)} E${e.toFixed(4)} F${settings.printSpeed * 60}\n`;
      }
    }

    // Print infill
    for (const path of layer.infillPaths) {
      if (path.length < 2) continue;
      gcode += `G0 X${path[0].x.toFixed(3)} Y${path[0].y.toFixed(3)} F${settings.printSpeed * 60}\n`;
      for (let j = 1; j < path.length; j++) {
        const dx = path[j].x - path[j - 1].x;
        const dy = path[j].y - path[j - 1].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        e += dist * settings.layerHeight * 0.4 / (Math.PI * (1.75 / 2) ** 2);
        gcode += `G1 X${path[j].x.toFixed(3)} Y${path[j].y.toFixed(3)} E${e.toFixed(4)} F${settings.printSpeed * 60}\n`;
      }
    }

    gcode += '\n';
  }

  // End sequence
  gcode += 'G1 E-2 F2400 ; Retract\n';
  gcode += 'G1 Z10 F3000 ; Lift nozzle\n';
  gcode += 'G28 X Y ; Home X Y\n';
  gcode += 'M104 S0 ; Turn off nozzle\n';
  gcode += 'M140 S0 ; Turn off bed\n';
  gcode += 'M84 ; Disable motors\n';

  return gcode;
}
