import * as THREE from 'three';
import type { CADObject, Sketch2DPoint } from '../types/cad';

export function createPrimitiveGeometry(
  type: CADObject['type'],
  params: Record<string, number | string | boolean>
): THREE.BufferGeometry {
  switch (type) {
    case 'box':
      return new THREE.BoxGeometry(
        (params.width as number) || 1,
        (params.height as number) || 1,
        (params.depth as number) || 1,
        (params.widthSegments as number) || 1,
        (params.heightSegments as number) || 1,
        (params.depthSegments as number) || 1
      );
    case 'sphere':
      return new THREE.SphereGeometry(
        (params.radius as number) || 0.5,
        (params.widthSegments as number) || 32,
        (params.heightSegments as number) || 32
      );
    case 'cylinder':
      return new THREE.CylinderGeometry(
        (params.radiusTop as number) || 0.5,
        (params.radiusBottom as number) || 0.5,
        (params.height as number) || 1,
        (params.radialSegments as number) || 32
      );
    case 'cone':
      return new THREE.ConeGeometry(
        (params.radius as number) || 0.5,
        (params.height as number) || 1,
        (params.radialSegments as number) || 32
      );
    case 'torus':
      return new THREE.TorusGeometry(
        (params.radius as number) || 0.5,
        (params.tube as number) || 0.2,
        (params.radialSegments as number) || 16,
        (params.tubularSegments as number) || 48
      );
    case 'plane':
      return new THREE.PlaneGeometry(
        (params.width as number) || 2,
        (params.height as number) || 2
      );
    default:
      return new THREE.BoxGeometry(1, 1, 1);
  }
}

export function getDefaultParameters(type: CADObject['type']): Record<string, number> {
  switch (type) {
    case 'box':
      return { width: 1, height: 1, depth: 1 };
    case 'sphere':
      return { radius: 0.5 };
    case 'cylinder':
      return { radiusTop: 0.5, radiusBottom: 0.5, height: 1 };
    case 'cone':
      return { radius: 0.5, height: 1 };
    case 'torus':
      return { radius: 0.5, tube: 0.2 };
    case 'plane':
      return { width: 2, height: 2 };
    default:
      return {};
  }
}

export function extrudeFromPoints(
  points: Sketch2DPoint[],
  depth: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  if (points.length < 2) return new THREE.BoxGeometry(1, 1, 1);

  shape.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i].x, points[i].y);
  }
  shape.closePath();

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth,
    bevelEnabled: false,
  };

  return new THREE.ExtrudeGeometry(shape, extrudeSettings);
}

// Simple CSG operations using clipping planes approach
export function performCSG(
  geomA: THREE.BufferGeometry,
  geomB: THREE.BufferGeometry,
  matA: THREE.Matrix4,
  matB: THREE.Matrix4,
  operation: 'union' | 'subtract' | 'intersect'
): THREE.BufferGeometry {
  // Apply transforms to geometries
  const a = geomA.clone().applyMatrix4(matA);
  const b = geomB.clone().applyMatrix4(matB);

  // For a basic implementation, we merge or use one geometry
  // A full CSG would require a dedicated library
  switch (operation) {
    case 'union': {
      const merged = mergeGeometries(a, b);
      return merged;
    }
    case 'subtract': {
      // Simplified: return geometry A (proper CSG would subtract B from A)
      return a;
    }
    case 'intersect': {
      // Simplified: return smaller geometry
      return a;
    }
    default:
      return a;
  }
}

function mergeGeometries(
  geomA: THREE.BufferGeometry,
  geomB: THREE.BufferGeometry
): THREE.BufferGeometry {
  const posA = geomA.getAttribute('position');
  const posB = geomB.getAttribute('position');
  const normalA = geomA.getAttribute('normal');
  const normalB = geomB.getAttribute('normal');

  const totalVertices = posA.count + posB.count;
  const positions = new Float32Array(totalVertices * 3);
  const normals = new Float32Array(totalVertices * 3);

  // Copy A
  for (let i = 0; i < posA.count * 3; i++) {
    positions[i] = (posA.array as Float32Array)[i];
    if (normalA) normals[i] = (normalA.array as Float32Array)[i];
  }

  // Copy B
  const offset = posA.count * 3;
  for (let i = 0; i < posB.count * 3; i++) {
    positions[offset + i] = (posB.array as Float32Array)[i];
    if (normalB) normals[offset + i] = (normalB.array as Float32Array)[i];
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));

  // Handle indices
  const idxA = geomA.getIndex();
  const idxB = geomB.getIndex();
  if (idxA && idxB) {
    const indices = new Uint32Array(idxA.count + idxB.count);
    for (let i = 0; i < idxA.count; i++) {
      indices[i] = idxA.array[i];
    }
    for (let i = 0; i < idxB.count; i++) {
      indices[idxA.count + i] = idxB.array[i] + posA.count;
    }
    merged.setIndex(new THREE.BufferAttribute(indices, 1));
  }

  return merged;
}

export function geometryToSTL(geometry: THREE.BufferGeometry, matrix?: THREE.Matrix4): string {
  const geo = geometry.clone();
  if (matrix) geo.applyMatrix4(matrix);

  // Make sure we have non-indexed geometry
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  const positions = nonIndexed.getAttribute('position');
  const normals = nonIndexed.getAttribute('normal');

  let stl = 'solid cad_export\n';

  for (let i = 0; i < positions.count; i += 3) {
    const nx = normals ? normals.getX(i) : 0;
    const ny = normals ? normals.getY(i) : 0;
    const nz = normals ? normals.getZ(i) : 1;

    stl += `  facet normal ${nx} ${ny} ${nz}\n`;
    stl += '    outer loop\n';

    for (let j = 0; j < 3; j++) {
      const x = positions.getX(i + j);
      const y = positions.getY(i + j);
      const z = positions.getZ(i + j);
      stl += `      vertex ${x} ${y} ${z}\n`;
    }

    stl += '    endloop\n';
    stl += '  endfacet\n';
  }

  stl += 'endsolid cad_export\n';
  return stl;
}

export function geometryToOBJ(geometry: THREE.BufferGeometry, matrix?: THREE.Matrix4): string {
  const geo = geometry.clone();
  if (matrix) geo.applyMatrix4(matrix);

  const positions = geo.getAttribute('position');
  const normals = geo.getAttribute('normal');
  const index = geo.getIndex();

  let obj = '# CAD AI Studio Export\n';
  obj += `# Vertices: ${positions.count}\n\n`;

  // Write vertices
  for (let i = 0; i < positions.count; i++) {
    obj += `v ${positions.getX(i)} ${positions.getY(i)} ${positions.getZ(i)}\n`;
  }

  // Write normals
  if (normals) {
    obj += '\n';
    for (let i = 0; i < normals.count; i++) {
      obj += `vn ${normals.getX(i)} ${normals.getY(i)} ${normals.getZ(i)}\n`;
    }
  }

  // Write faces
  obj += '\n';
  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      const a = index.array[i] + 1;
      const b = index.array[i + 1] + 1;
      const c = index.array[i + 2] + 1;
      if (normals) {
        obj += `f ${a}//${a} ${b}//${b} ${c}//${c}\n`;
      } else {
        obj += `f ${a} ${b} ${c}\n`;
      }
    }
  } else {
    for (let i = 0; i < positions.count; i += 3) {
      const a = i + 1;
      const b = i + 2;
      const c = i + 3;
      obj += `f ${a} ${b} ${c}\n`;
    }
  }

  return obj;
}

export function parseOBJ(text: string): THREE.BufferGeometry {
  const vertices: number[] = [];
  const normals: number[] = [];
  const faceVertices: number[] = [];
  const faceNormals: number[] = [];

  const lines = text.split('\n');

  for (const line of lines) {
    const parts = line.trim().split(/\s+/);
    if (parts[0] === 'v') {
      vertices.push(parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3]));
    } else if (parts[0] === 'vn') {
      normals.push(parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3]));
    } else if (parts[0] === 'f') {
      const faceIndices: number[] = [];
      const faceNormalIndices: number[] = [];

      for (let i = 1; i < parts.length; i++) {
        const indices = parts[i].split('/');
        faceIndices.push(parseInt(indices[0]) - 1);
        if (indices[2]) faceNormalIndices.push(parseInt(indices[2]) - 1);
      }

      // Triangulate
      for (let i = 1; i < faceIndices.length - 1; i++) {
        const idxA = faceIndices[0];
        const idxB = faceIndices[i];
        const idxC = faceIndices[i + 1];

        faceVertices.push(
          vertices[idxA * 3], vertices[idxA * 3 + 1], vertices[idxA * 3 + 2],
          vertices[idxB * 3], vertices[idxB * 3 + 1], vertices[idxB * 3 + 2],
          vertices[idxC * 3], vertices[idxC * 3 + 1], vertices[idxC * 3 + 2]
        );

        if (faceNormalIndices.length > 0) {
          const nIdxA = faceNormalIndices[0];
          const nIdxB = faceNormalIndices[i];
          const nIdxC = faceNormalIndices[i + 1];
          faceNormals.push(
            normals[nIdxA * 3], normals[nIdxA * 3 + 1], normals[nIdxA * 3 + 2],
            normals[nIdxB * 3], normals[nIdxB * 3 + 1], normals[nIdxB * 3 + 2],
            normals[nIdxC * 3], normals[nIdxC * 3 + 1], normals[nIdxC * 3 + 2]
          );
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(faceVertices, 3));
  if (faceNormals.length > 0) {
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(faceNormals, 3));
  } else {
    geometry.computeVertexNormals();
  }

  return geometry;
}

export function parseSTL(text: string): THREE.BufferGeometry {
  const vertices: number[] = [];
  const normals: number[] = [];

  const lines = text.split('\n');
  let currentNormal: number[] = [0, 0, 0];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('facet normal')) {
      const parts = trimmed.split(/\s+/);
      currentNormal = [parseFloat(parts[2]), parseFloat(parts[3]), parseFloat(parts[4])];
    } else if (trimmed.startsWith('vertex')) {
      const parts = trimmed.split(/\s+/);
      vertices.push(parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3]));
      normals.push(currentNormal[0], currentNormal[1], currentNormal[2]);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));

  return geometry;
}
