import { useCallback, useEffect } from 'react';
import { useCADStore } from './store/cadStore';
import MainToolbar from './components/toolbar/MainToolbar';
import Viewport3D from './components/viewport/Viewport3D';
import SceneTree from './components/panels/SceneTree';
import PropertyPanel from './components/panels/PropertyPanel';
import AIPanel from './components/ai/AIPanel';
import SlicerPanel from './components/slicer/SlicerPanel';
import Canvas2D from './components/canvas2d/Canvas2D';

function StatusBar() {
  const { objects, selectedObjectId, viewMode, physicsRunning, animationPlaying } = useCADStore();
  const selected = objects.find((o) => o.id === selectedObjectId);

  return (
    <div className="flex items-center justify-between px-3 py-1 bg-gray-900 border-t border-gray-800 text-xs text-gray-500">
      <div className="flex items-center gap-4">
        <span>{objects.length} objects</span>
        {selected && <span className="text-gray-400">Selected: {selected.name}</span>}
        {selected && (
          <span>
            Pos: [{selected.position.map((v) => v.toFixed(2)).join(', ')}]
          </span>
        )}
      </div>
      <div className="flex items-center gap-4">
        {physicsRunning && <span className="text-green-400">Physics Running</span>}
        {animationPlaying && <span className="text-purple-400">Animation Playing</span>}
        <span>Mode: {viewMode.toUpperCase()}</span>
        <span>CAD AI Studio v1.0</span>
      </div>
    </div>
  );
}

function ImageDropOverlay() {
  const { addObject } = useCADStore();

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.name.endsWith('.stl') || file.name.endsWith('.obj')) {
        const reader = new FileReader();
        reader.onload = async (ev) => {
          const text = ev.target?.result as string;
          const { parseSTL, parseOBJ } = await import('./utils/geometry');
          let geometry;
          if (file.name.endsWith('.stl')) {
            geometry = parseSTL(text);
          } else {
            geometry = parseOBJ(text);
          }
          if (geometry) {
            addObject({
              type: 'imported',
              name: file.name.replace(/\.[^.]+$/, ''),
              geometry,
              parameters: {},
            });
          }
        };
        reader.readAsText(file);
      }
    }
  }, [addObject]);

  return (
    <div
      className="absolute inset-0 pointer-events-none"
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    />
  );
}

export default function App() {
  const {
    showSceneTree, showPropertyPanel, showAIPanel,
    showSlicerPanel, show2DCanvas,
    setTransformMode,
    selectedObjectId, removeObject, duplicateObject,
  } = useCADStore();

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;

      switch (e.key.toLowerCase()) {
        case 'g':
          setTransformMode('translate');
          break;
        case 'r':
          setTransformMode('rotate');
          break;
        case 's':
          setTransformMode('scale');
          break;
        case 'delete':
        case 'backspace':
          if (selectedObjectId) removeObject(selectedObjectId);
          break;
        case 'd':
          if (e.ctrlKey && selectedObjectId) {
            e.preventDefault();
            duplicateObject(selectedObjectId);
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setTransformMode, selectedObjectId, removeObject, duplicateObject]);

  return (
    <div className="h-screen w-screen flex flex-col bg-gray-950 text-white overflow-hidden">
      {/* Top Toolbar */}
      <MainToolbar />

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Scene Tree (Left Panel) */}
        {showSceneTree && <SceneTree />}

        {/* Center: Viewport or 2D Canvas */}
        <div className="flex-1 flex flex-col overflow-hidden relative">
          {show2DCanvas ? (
            <Canvas2D />
          ) : (
            <Viewport3D />
          )}
          <ImageDropOverlay />
        </div>

        {/* Right Panels */}
        {showPropertyPanel && !showAIPanel && !showSlicerPanel && <PropertyPanel />}
        {showAIPanel && <AIPanel />}
        {showSlicerPanel && <SlicerPanel />}
      </div>

      {/* Status Bar */}
      <StatusBar />
    </div>
  );
}
