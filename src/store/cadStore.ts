import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import type {
  CADObject,
  TransformMode,
  ViewMode,
  MaterialProperties,
  AIMessage,
  SliceSettings,
  SliceResult,
  Sketch2DElement,
  DrawTool,
  AnimationKeyframe,
  PhysicsBodyConfig,
} from '../types/cad';

interface CADState {
  // Scene objects
  objects: CADObject[];
  selectedObjectId: string | null;
  multiSelectedIds: string[];

  // View
  viewMode: ViewMode;
  showGrid: boolean;
  showAxes: boolean;
  snapToGrid: boolean;
  gridSize: number;

  // Transform
  transformMode: TransformMode;

  // 2D Drawing
  sketch2DElements: Sketch2DElement[];
  activeDrawTool: DrawTool;
  drawColor: string;
  drawLineWidth: number;

  // AI
  aiMessages: AIMessage[];
  aiModelName: string;
  aiEndpoint: string;
  aiLoading: boolean;

  // Physics
  physicsRunning: boolean;
  gravity: [number, number, number];

  // Slicer
  sliceSettings: SliceSettings;
  sliceResult: SliceResult | null;
  slicerVisible: boolean;

  // 4D Animation
  animationPlaying: boolean;
  animationTime: number;
  animationDuration: number;

  // UI panels
  showPropertyPanel: boolean;
  showSceneTree: boolean;
  showAIPanel: boolean;
  showSlicerPanel: boolean;
  show2DCanvas: boolean;

  // Actions
  addObject: (obj: Partial<CADObject> & { type: CADObject['type'] }) => string;
  removeObject: (id: string) => void;
  updateObject: (id: string, updates: Partial<CADObject>) => void;
  selectObject: (id: string | null) => void;
  duplicateObject: (id: string) => void;
  setTransformMode: (mode: TransformMode) => void;
  setViewMode: (mode: ViewMode) => void;
  toggleGrid: () => void;
  toggleAxes: () => void;
  toggleSnap: () => void;
  setGridSize: (size: number) => void;

  // 2D
  addSketchElement: (element: Sketch2DElement) => void;
  clearSketch: () => void;
  setActiveDrawTool: (tool: DrawTool) => void;
  setDrawColor: (color: string) => void;
  setDrawLineWidth: (width: number) => void;

  // AI
  addAIMessage: (msg: Omit<AIMessage, 'id' | 'timestamp'>) => void;
  setAILoading: (loading: boolean) => void;
  setAIModelName: (name: string) => void;
  setAIEndpoint: (endpoint: string) => void;

  // Physics
  togglePhysics: () => void;
  setGravity: (g: [number, number, number]) => void;
  setObjectPhysics: (id: string, config: PhysicsBodyConfig) => void;

  // Slicer
  updateSliceSettings: (settings: Partial<SliceSettings>) => void;
  setSliceResult: (result: SliceResult | null) => void;
  toggleSlicerPanel: () => void;

  // Animation
  toggleAnimation: () => void;
  setAnimationTime: (t: number) => void;
  setAnimationDuration: (d: number) => void;
  addKeyframe: (objectId: string, keyframe: AnimationKeyframe) => void;

  // UI
  togglePropertyPanel: () => void;
  toggleSceneTree: () => void;
  toggleAIPanel: () => void;
  toggle2DCanvas: () => void;

  // Material
  updateMaterial: (id: string, material: Partial<MaterialProperties>) => void;
}

const defaultMaterial: MaterialProperties = {
  color: '#4a90d9',
  metalness: 0.3,
  roughness: 0.7,
  opacity: 1,
  wireframe: false,
  emissive: '#000000',
  emissiveIntensity: 0,
};

const defaultSliceSettings: SliceSettings = {
  layerHeight: 0.2,
  infillDensity: 20,
  infillPattern: 'grid',
  wallThickness: 1.2,
  topBottomLayers: 3,
  supportEnabled: false,
  supportAngle: 45,
  bedTemperature: 60,
  nozzleTemperature: 200,
  printSpeed: 60,
};

export const useCADStore = create<CADState>((set, get) => ({
  objects: [],
  selectedObjectId: null,
  multiSelectedIds: [],
  viewMode: '3d',
  showGrid: true,
  showAxes: true,
  snapToGrid: false,
  gridSize: 1,
  transformMode: 'translate',
  sketch2DElements: [],
  activeDrawTool: 'select',
  drawColor: '#ffffff',
  drawLineWidth: 2,
  aiMessages: [
    {
      id: 'system-1',
      role: 'system',
      content: 'Welcome to CAD AI Studio! I can help you create 3D objects from text descriptions. Try describing what you want to build, or drop an image for me to analyze.',
      timestamp: Date.now(),
    },
  ],
  aiModelName: 'llama3.2',
  aiEndpoint: 'http://localhost:11434',
  aiLoading: false,
  physicsRunning: false,
  gravity: [0, -9.81, 0],
  sliceSettings: defaultSliceSettings,
  sliceResult: null,
  slicerVisible: false,
  animationPlaying: false,
  animationTime: 0,
  animationDuration: 5,
  showPropertyPanel: true,
  showSceneTree: true,
  showAIPanel: false,
  showSlicerPanel: false,
  show2DCanvas: false,

  addObject: (obj) => {
    const id = uuidv4();
    const newObj: CADObject = {
      id,
      name: obj.name || `${obj.type}-${get().objects.length + 1}`,
      type: obj.type,
      position: obj.position || [0, 0, 0],
      rotation: obj.rotation || [0, 0, 0],
      scale: obj.scale || [1, 1, 1],
      geometry: obj.geometry || null,
      material: obj.material || { ...defaultMaterial },
      visible: obj.visible !== undefined ? obj.visible : true,
      locked: obj.locked || false,
      children: obj.children || [],
      parentId: obj.parentId || null,
      parameters: obj.parameters || {},
      physicsEnabled: obj.physicsEnabled || false,
      physicsBody: obj.physicsBody,
      animationKeyframes: obj.animationKeyframes || [],
    };
    set((state) => ({ objects: [...state.objects, newObj], selectedObjectId: id }));
    return id;
  },

  removeObject: (id) =>
    set((state) => ({
      objects: state.objects.filter((o) => o.id !== id),
      selectedObjectId: state.selectedObjectId === id ? null : state.selectedObjectId,
    })),

  updateObject: (id, updates) =>
    set((state) => ({
      objects: state.objects.map((o) => (o.id === id ? { ...o, ...updates } : o)),
    })),

  selectObject: (id) => set({ selectedObjectId: id }),

  duplicateObject: (id) => {
    const obj = get().objects.find((o) => o.id === id);
    if (!obj) return;
    const newId = uuidv4();
    const clone: CADObject = {
      ...obj,
      id: newId,
      name: `${obj.name}-copy`,
      position: [obj.position[0] + 1, obj.position[1], obj.position[2]],
    };
    set((state) => ({ objects: [...state.objects, clone], selectedObjectId: newId }));
  },

  setTransformMode: (mode) => set({ transformMode: mode }),
  setViewMode: (mode) => set({ viewMode: mode }),
  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
  toggleAxes: () => set((s) => ({ showAxes: !s.showAxes })),
  toggleSnap: () => set((s) => ({ snapToGrid: !s.snapToGrid })),
  setGridSize: (size) => set({ gridSize: size }),

  addSketchElement: (element) =>
    set((s) => ({ sketch2DElements: [...s.sketch2DElements, element] })),
  clearSketch: () => set({ sketch2DElements: [] }),
  setActiveDrawTool: (tool) => set({ activeDrawTool: tool }),
  setDrawColor: (color) => set({ drawColor: color }),
  setDrawLineWidth: (width) => set({ drawLineWidth: width }),

  addAIMessage: (msg) =>
    set((s) => ({
      aiMessages: [...s.aiMessages, { ...msg, id: uuidv4(), timestamp: Date.now() }],
    })),
  setAILoading: (loading) => set({ aiLoading: loading }),
  setAIModelName: (name) => set({ aiModelName: name }),
  setAIEndpoint: (endpoint) => set({ aiEndpoint: endpoint }),

  togglePhysics: () => set((s) => ({ physicsRunning: !s.physicsRunning })),
  setGravity: (g) => set({ gravity: g }),
  setObjectPhysics: (id, config) =>
    set((s) => ({
      objects: s.objects.map((o) =>
        o.id === id ? { ...o, physicsEnabled: true, physicsBody: config } : o
      ),
    })),

  updateSliceSettings: (settings) =>
    set((s) => ({ sliceSettings: { ...s.sliceSettings, ...settings } })),
  setSliceResult: (result) => set({ sliceResult: result }),
  toggleSlicerPanel: () => set((s) => ({ showSlicerPanel: !s.showSlicerPanel, slicerVisible: !s.slicerVisible })),

  toggleAnimation: () => set((s) => ({ animationPlaying: !s.animationPlaying })),
  setAnimationTime: (t) => set({ animationTime: t }),
  setAnimationDuration: (d) => set({ animationDuration: d }),
  addKeyframe: (objectId, keyframe) =>
    set((s) => ({
      objects: s.objects.map((o) =>
        o.id === objectId
          ? { ...o, animationKeyframes: [...(o.animationKeyframes || []), keyframe] }
          : o
      ),
    })),

  togglePropertyPanel: () => set((s) => ({ showPropertyPanel: !s.showPropertyPanel })),
  toggleSceneTree: () => set((s) => ({ showSceneTree: !s.showSceneTree })),
  toggleAIPanel: () => set((s) => ({ showAIPanel: !s.showAIPanel })),
  toggle2DCanvas: () => set((s) => ({ show2DCanvas: !s.show2DCanvas })),

  updateMaterial: (id, material) =>
    set((s) => ({
      objects: s.objects.map((o) =>
        o.id === id ? { ...o, material: { ...o.material, ...material } } : o
      ),
    })),
}));
