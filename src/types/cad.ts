import * as THREE from 'three';

export type ObjectType = 'box' | 'sphere' | 'cylinder' | 'cone' | 'torus' | 'plane' | 'extruded' | 'imported' | 'group' | 'ai-generated';

export type TransformMode = 'translate' | 'rotate' | 'scale';

export type DrawTool = 'select' | 'line' | 'rectangle' | 'circle' | 'arc' | 'bezier' | 'polygon' | 'text';

export type CSGOperation = 'union' | 'subtract' | 'intersect';

export type ViewMode = '3d' | '2d' | 'split';

export interface MaterialProperties {
  color: string;
  metalness: number;
  roughness: number;
  opacity: number;
  wireframe: boolean;
  emissive: string;
  emissiveIntensity: number;
}

export interface CADObject {
  id: string;
  name: string;
  type: ObjectType;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  geometry: THREE.BufferGeometry | null;
  material: MaterialProperties;
  visible: boolean;
  locked: boolean;
  children: string[];
  parentId: string | null;
  parameters: Record<string, number | string | boolean>;
  physicsEnabled: boolean;
  physicsBody?: PhysicsBodyConfig;
  animationKeyframes?: AnimationKeyframe[];
}

export interface PhysicsBodyConfig {
  mass: number;
  friction: number;
  restitution: number;
  type: 'dynamic' | 'static' | 'kinematic';
  shape: 'box' | 'sphere' | 'cylinder' | 'convex';
}

export interface AnimationKeyframe {
  time: number;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export interface Sketch2DPoint {
  x: number;
  y: number;
}

export interface Sketch2DElement {
  id: string;
  type: DrawTool;
  points: Sketch2DPoint[];
  closed: boolean;
  color: string;
  lineWidth: number;
}

export interface SliceSettings {
  layerHeight: number;
  infillDensity: number;
  infillPattern: 'grid' | 'lines' | 'triangles' | 'honeycomb';
  wallThickness: number;
  topBottomLayers: number;
  supportEnabled: boolean;
  supportAngle: number;
  bedTemperature: number;
  nozzleTemperature: number;
  printSpeed: number;
}

export interface SliceResult {
  layers: SliceLayer[];
  totalLayers: number;
  estimatedTime: number;
  materialUsage: number;
  gcode: string;
}

export interface SliceLayer {
  z: number;
  paths: Sketch2DPoint[][];
  infillPaths: Sketch2DPoint[][];
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  attachedImage?: string;
  generatedObjectId?: string;
}

export interface SceneLight {
  id: string;
  type: 'ambient' | 'directional' | 'point' | 'spot';
  color: string;
  intensity: number;
  position: [number, number, number];
  castShadow: boolean;
}
