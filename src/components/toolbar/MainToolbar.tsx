import {
  Box, Circle, Triangle, Hexagon, Minus, Square,
  Move, RotateCw, Maximize2, Grid3x3, Magnet,
  Play, Pause, Eye, EyeOff, Trash2, Copy, Download, Upload,
  Layers, PenTool, MessageSquare,
  Crosshair, Film, Cone as ConeIcon,
} from 'lucide-react';
import { useCADStore } from '../../store/cadStore';
import { getDefaultParameters, geometryToSTL, createPrimitiveGeometry, parseSTL, parseOBJ } from '../../utils/geometry';
import type { ObjectType } from '../../types/cad';

function ToolButton({ icon: Icon, label, onClick, active, disabled }: {
  icon: React.ComponentType<{ size?: string | number; className?: string }>;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      className={`
        p-2 rounded-lg transition-all duration-150 flex items-center justify-center
        ${active
          ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
          : 'text-gray-400 hover:text-white hover:bg-gray-700'
        }
        ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
      `}
    >
      <Icon size={18} />
    </button>
  );
}

function Divider() {
  return <div className="w-px h-6 bg-gray-700 mx-1" />;
}

export default function MainToolbar() {
  const store = useCADStore();

  const addPrimitive = (type: ObjectType) => {
    const params = getDefaultParameters(type);
    store.addObject({
      type,
      name: `${type}-${store.objects.length + 1}`,
      parameters: params,
      position: [0, type === 'plane' ? 0 : 0.5, 0],
    });
  };

  const handleExportSTL = () => {
    const selected = store.objects.find((o) => o.id === store.selectedObjectId);
    if (!selected) return;
    const geo = selected.geometry || createPrimitiveGeometry(selected.type, selected.parameters);
    const stl = geometryToSTL(geo);
    downloadFile(stl, `${selected.name}.stl`, 'model/stl');
  };

  const importFile = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.stl,.obj';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target?.result as string;
        let geometry;
        if (file.name.endsWith('.stl')) {
          geometry = parseSTL(text);
        } else if (file.name.endsWith('.obj')) {
          geometry = parseOBJ(text);
        }
        if (geometry) {
          store.addObject({
            type: 'imported',
            name: file.name.replace(/\.[^.]+$/, ''),
            geometry,
            parameters: {},
          });
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  return (
    <div className="flex items-center gap-1 px-3 py-2 bg-gray-900 border-b border-gray-800">
      {/* Logo */}
      <div className="flex items-center gap-2 mr-4">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
          <Box size={16} className="text-white" />
        </div>
        <span className="text-sm font-bold text-white tracking-wide">CAD AI Studio</span>
      </div>

      <Divider />

      {/* Transform Tools */}
      <div className="flex items-center gap-0.5">
        <ToolButton icon={Move} label="Translate (G)" onClick={() => store.setTransformMode('translate')} active={store.transformMode === 'translate'} />
        <ToolButton icon={RotateCw} label="Rotate (R)" onClick={() => store.setTransformMode('rotate')} active={store.transformMode === 'rotate'} />
        <ToolButton icon={Maximize2} label="Scale (S)" onClick={() => store.setTransformMode('scale')} active={store.transformMode === 'scale'} />
      </div>

      <Divider />

      {/* Primitives */}
      <div className="flex items-center gap-0.5">
        <ToolButton icon={Box} label="Add Box" onClick={() => addPrimitive('box')} />
        <ToolButton icon={Circle} label="Add Sphere" onClick={() => addPrimitive('sphere')} />
        <ToolButton icon={Hexagon} label="Add Cylinder" onClick={() => addPrimitive('cylinder')} />
        <ToolButton icon={Triangle} label="Add Cone" onClick={() => addPrimitive('cone')} />
        <ToolButton icon={ConeIcon} label="Add Torus" onClick={() => addPrimitive('torus')} />
        <ToolButton icon={Square} label="Add Plane" onClick={() => addPrimitive('plane')} />
      </div>

      <Divider />

      {/* View Controls */}
      <div className="flex items-center gap-0.5">
        <ToolButton icon={Grid3x3} label="Toggle Grid" onClick={store.toggleGrid} active={store.showGrid} />
        <ToolButton icon={Magnet} label="Snap to Grid" onClick={store.toggleSnap} active={store.snapToGrid} />
      </div>

      <Divider />

      {/* Object Actions */}
      <div className="flex items-center gap-0.5">
        <ToolButton icon={Copy} label="Duplicate" onClick={() => store.selectedObjectId && store.duplicateObject(store.selectedObjectId)} disabled={!store.selectedObjectId} />
        <ToolButton icon={Trash2} label="Delete" onClick={() => store.selectedObjectId && store.removeObject(store.selectedObjectId)} disabled={!store.selectedObjectId} />
        <ToolButton
          icon={store.objects.find(o => o.id === store.selectedObjectId)?.visible ? Eye : EyeOff}
          label="Toggle Visibility"
          onClick={() => {
            if (store.selectedObjectId) {
              const obj = store.objects.find(o => o.id === store.selectedObjectId);
              if (obj) store.updateObject(obj.id, { visible: !obj.visible });
            }
          }}
          disabled={!store.selectedObjectId}
        />
      </div>

      <Divider />

      {/* Simulation */}
      <div className="flex items-center gap-0.5">
        <ToolButton
          icon={store.physicsRunning ? Pause : Play}
          label={store.physicsRunning ? 'Stop Physics' : 'Start Physics'}
          onClick={store.togglePhysics}
        />
        <ToolButton
          icon={store.animationPlaying ? Pause : Film}
          label={store.animationPlaying ? 'Stop Animation' : 'Play Animation'}
          onClick={store.toggleAnimation}
        />
      </div>

      <Divider />

      {/* Import/Export */}
      <div className="flex items-center gap-0.5">
        <ToolButton icon={Upload} label="Import (STL/OBJ)" onClick={importFile} />
        <ToolButton icon={Download} label="Export STL" onClick={handleExportSTL} disabled={!store.selectedObjectId} />
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Panel Toggles */}
      <div className="flex items-center gap-0.5">
        <ToolButton icon={Minus} label="Scene Tree" onClick={store.toggleSceneTree} active={store.showSceneTree} />
        <ToolButton icon={Crosshair} label="Properties" onClick={store.togglePropertyPanel} active={store.showPropertyPanel} />
        <ToolButton icon={PenTool} label="2D Canvas" onClick={store.toggle2DCanvas} active={store.show2DCanvas} />
        <ToolButton icon={MessageSquare} label="AI Chat" onClick={store.toggleAIPanel} active={store.showAIPanel} />
        <ToolButton icon={Layers} label="Slicer" onClick={store.toggleSlicerPanel} active={store.showSlicerPanel} />
      </div>
    </div>
  );
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
