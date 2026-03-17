import { Eye, EyeOff, Lock, Unlock, Trash2, Box, Circle, Hexagon, Triangle, Cone, Square, FileQuestion } from 'lucide-react';
import { useCADStore } from '../../store/cadStore';
import type { ObjectType } from '../../types/cad';

function getObjectIcon(type: ObjectType) {
  switch (type) {
    case 'box': return Box;
    case 'sphere': return Circle;
    case 'cylinder': return Hexagon;
    case 'cone': return Triangle;
    case 'torus': return Cone;
    case 'plane': return Square;
    default: return FileQuestion;
  }
}

export default function SceneTree() {
  const { objects, selectedObjectId, selectObject, updateObject, removeObject } = useCADStore();

  return (
    <div className="w-64 bg-gray-900 border-r border-gray-800 flex flex-col h-full">
      <div className="px-3 py-2 border-b border-gray-800">
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Scene Tree</h3>
      </div>

      <div className="flex-1 overflow-y-auto p-1">
        {objects.length === 0 && (
          <div className="text-gray-600 text-xs p-3 text-center">
            No objects in scene.
            <br />
            Use the toolbar to add primitives or the AI panel to generate objects.
          </div>
        )}

        {objects.map((obj) => {
          const Icon = getObjectIcon(obj.type);
          const isSelected = obj.id === selectedObjectId;

          return (
            <div
              key={obj.id}
              className={`
                flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer group text-sm
                ${isSelected
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-600/30'
                  : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200 border border-transparent'
                }
              `}
              onClick={() => selectObject(obj.id)}
            >
              <Icon size={14} className={isSelected ? 'text-blue-400' : 'text-gray-500'} />
              <span className="flex-1 truncate text-xs">{obj.name}</span>

              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  className="p-0.5 hover:text-white"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateObject(obj.id, { visible: !obj.visible });
                  }}
                  title={obj.visible ? 'Hide' : 'Show'}
                >
                  {obj.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                </button>
                <button
                  className="p-0.5 hover:text-white"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateObject(obj.id, { locked: !obj.locked });
                  }}
                  title={obj.locked ? 'Unlock' : 'Lock'}
                >
                  {obj.locked ? <Lock size={12} /> : <Unlock size={12} />}
                </button>
                <button
                  className="p-0.5 hover:text-red-400"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeObject(obj.id);
                  }}
                  title="Delete"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="px-3 py-2 border-t border-gray-800 text-xs text-gray-500">
        {objects.length} object{objects.length !== 1 ? 's' : ''} in scene
      </div>
    </div>
  );
}
