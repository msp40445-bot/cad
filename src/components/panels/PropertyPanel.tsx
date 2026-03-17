import { useCADStore } from '../../store/cadStore';

function NumberInput({ label, value, onChange, step = 0.1, min, max }: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <label className="text-xs text-gray-400 w-20 shrink-0">{label}</label>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        step={step}
        min={min}
        max={max}
        className="flex-1 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:border-blue-500 focus:outline-none"
      />
    </div>
  );
}

function ColorInput({ label, value, onChange }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <label className="text-xs text-gray-400 w-20 shrink-0">{label}</label>
      <div className="flex items-center gap-2 flex-1">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-8 h-6 border border-gray-700 rounded cursor-pointer bg-transparent"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:border-blue-500 focus:outline-none"
        />
      </div>
    </div>
  );
}

function SliderInput({ label, value, onChange, min = 0, max = 1, step = 0.01 }: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <label className="text-xs text-gray-400 w-20 shrink-0">{label}</label>
      <input
        type="range"
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        min={min}
        max={max}
        step={step}
        className="flex-1 accent-blue-500"
      />
      <span className="text-xs text-gray-500 w-10 text-right">{value.toFixed(2)}</span>
    </div>
  );
}

function CheckboxInput({ label, value, onChange }: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <label className="text-xs text-gray-400 w-20 shrink-0">{label}</label>
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-blue-500"
      />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <h4 className="text-xs font-semibold text-gray-300 uppercase tracking-wider mb-2 px-1">{title}</h4>
      <div className="space-y-1.5 px-1">{children}</div>
    </div>
  );
}

export default function PropertyPanel() {
  const { objects, selectedObjectId, updateObject, updateMaterial, setObjectPhysics, addKeyframe, animationTime, animationDuration } = useCADStore();
  const selectedObj = objects.find((o) => o.id === selectedObjectId);

  if (!selectedObj) {
    return (
      <div className="w-72 bg-gray-900 border-l border-gray-800 flex flex-col h-full">
        <div className="px-3 py-2 border-b border-gray-800">
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Properties</h3>
        </div>
        <div className="flex-1 flex items-center justify-center p-4">
          <p className="text-gray-600 text-xs text-center">Select an object to view its properties</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-72 bg-gray-900 border-l border-gray-800 flex flex-col h-full">
      <div className="px-3 py-2 border-b border-gray-800">
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Properties</h3>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-4">
        {/* Name */}
        <Section title="Object">
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-400 w-20 shrink-0">Name</label>
            <input
              type="text"
              value={selectedObj.name}
              onChange={(e) => updateObject(selectedObj.id, { name: e.target.value })}
              className="flex-1 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-400 w-20 shrink-0">Type</label>
            <span className="text-xs text-gray-300">{selectedObj.type}</span>
          </div>
        </Section>

        {/* Transform */}
        <Section title="Transform">
          <div className="text-xs text-gray-500 mb-1">Position</div>
          <div className="grid grid-cols-3 gap-1">
            {['X', 'Y', 'Z'].map((axis, i) => (
              <div key={axis} className="flex flex-col">
                <label className="text-xs text-gray-500 mb-0.5 text-center">{axis}</label>
                <input
                  type="number"
                  step={0.1}
                  value={selectedObj.position[i]}
                  onChange={(e) => {
                    const pos = [...selectedObj.position] as [number, number, number];
                    pos[i] = parseFloat(e.target.value) || 0;
                    updateObject(selectedObj.id, { position: pos });
                  }}
                  className="bg-gray-800 border border-gray-700 rounded px-1 py-1 text-xs text-white text-center focus:border-blue-500 focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div className="text-xs text-gray-500 mb-1 mt-2">Rotation (rad)</div>
          <div className="grid grid-cols-3 gap-1">
            {['X', 'Y', 'Z'].map((axis, i) => (
              <div key={axis} className="flex flex-col">
                <label className="text-xs text-gray-500 mb-0.5 text-center">{axis}</label>
                <input
                  type="number"
                  step={0.1}
                  value={selectedObj.rotation[i]}
                  onChange={(e) => {
                    const rot = [...selectedObj.rotation] as [number, number, number];
                    rot[i] = parseFloat(e.target.value) || 0;
                    updateObject(selectedObj.id, { rotation: rot });
                  }}
                  className="bg-gray-800 border border-gray-700 rounded px-1 py-1 text-xs text-white text-center focus:border-blue-500 focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div className="text-xs text-gray-500 mb-1 mt-2">Scale</div>
          <div className="grid grid-cols-3 gap-1">
            {['X', 'Y', 'Z'].map((axis, i) => (
              <div key={axis} className="flex flex-col">
                <label className="text-xs text-gray-500 mb-0.5 text-center">{axis}</label>
                <input
                  type="number"
                  step={0.1}
                  value={selectedObj.scale[i]}
                  onChange={(e) => {
                    const scl = [...selectedObj.scale] as [number, number, number];
                    scl[i] = parseFloat(e.target.value) || 0;
                    updateObject(selectedObj.id, { scale: scl });
                  }}
                  className="bg-gray-800 border border-gray-700 rounded px-1 py-1 text-xs text-white text-center focus:border-blue-500 focus:outline-none"
                />
              </div>
            ))}
          </div>
        </Section>

        {/* Parameters */}
        {Object.keys(selectedObj.parameters).length > 0 && (
          <Section title="Parameters">
            {Object.entries(selectedObj.parameters).map(([key, value]) => {
              if (typeof value === 'number') {
                return (
                  <NumberInput
                    key={key}
                    label={key}
                    value={value}
                    onChange={(v) => {
                      updateObject(selectedObj.id, {
                        parameters: { ...selectedObj.parameters, [key]: v },
                      });
                    }}
                    step={0.1}
                    min={0}
                  />
                );
              }
              return null;
            })}
          </Section>
        )}

        {/* Material */}
        <Section title="Material">
          <ColorInput
            label="Color"
            value={selectedObj.material.color}
            onChange={(v) => updateMaterial(selectedObj.id, { color: v })}
          />
          <SliderInput
            label="Metalness"
            value={selectedObj.material.metalness}
            onChange={(v) => updateMaterial(selectedObj.id, { metalness: v })}
          />
          <SliderInput
            label="Roughness"
            value={selectedObj.material.roughness}
            onChange={(v) => updateMaterial(selectedObj.id, { roughness: v })}
          />
          <SliderInput
            label="Opacity"
            value={selectedObj.material.opacity}
            onChange={(v) => updateMaterial(selectedObj.id, { opacity: v })}
          />
          <CheckboxInput
            label="Wireframe"
            value={selectedObj.material.wireframe}
            onChange={(v) => updateMaterial(selectedObj.id, { wireframe: v })}
          />
          <ColorInput
            label="Emissive"
            value={selectedObj.material.emissive}
            onChange={(v) => updateMaterial(selectedObj.id, { emissive: v })}
          />
          <SliderInput
            label="Emissive Int."
            value={selectedObj.material.emissiveIntensity}
            onChange={(v) => updateMaterial(selectedObj.id, { emissiveIntensity: v })}
            max={5}
          />
        </Section>

        {/* Physics */}
        <Section title="Physics">
          <CheckboxInput
            label="Enabled"
            value={selectedObj.physicsEnabled}
            onChange={(v) => {
              if (v) {
                setObjectPhysics(selectedObj.id, {
                  mass: 1,
                  friction: 0.5,
                  restitution: 0.3,
                  type: 'dynamic',
                  shape: 'box',
                });
              } else {
                updateObject(selectedObj.id, { physicsEnabled: false });
              }
            }}
          />
          {selectedObj.physicsEnabled && selectedObj.physicsBody && (
            <>
              <NumberInput
                label="Mass"
                value={selectedObj.physicsBody.mass}
                onChange={(v) =>
                  setObjectPhysics(selectedObj.id, { ...selectedObj.physicsBody!, mass: v })
                }
                min={0}
              />
              <SliderInput
                label="Friction"
                value={selectedObj.physicsBody.friction}
                onChange={(v) =>
                  setObjectPhysics(selectedObj.id, { ...selectedObj.physicsBody!, friction: v })
                }
              />
              <SliderInput
                label="Restitution"
                value={selectedObj.physicsBody.restitution}
                onChange={(v) =>
                  setObjectPhysics(selectedObj.id, { ...selectedObj.physicsBody!, restitution: v })
                }
              />
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-400 w-20 shrink-0">Body Type</label>
                <select
                  value={selectedObj.physicsBody.type}
                  onChange={(e) =>
                    setObjectPhysics(selectedObj.id, {
                      ...selectedObj.physicsBody!,
                      type: e.target.value as 'dynamic' | 'static' | 'kinematic',
                    })
                  }
                  className="flex-1 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="dynamic">Dynamic</option>
                  <option value="static">Static</option>
                  <option value="kinematic">Kinematic</option>
                </select>
              </div>
            </>
          )}
        </Section>

        {/* 4D Animation */}
        <Section title="4D Animation">
          <button
            onClick={() => {
              addKeyframe(selectedObj.id, {
                time: animationTime / animationDuration,
                position: [...selectedObj.position],
                rotation: [...selectedObj.rotation],
                scale: [...selectedObj.scale],
              });
            }}
            className="w-full px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs rounded transition-colors"
          >
            Add Keyframe at t={animationTime.toFixed(2)}s
          </button>
          {selectedObj.animationKeyframes && selectedObj.animationKeyframes.length > 0 && (
            <div className="text-xs text-gray-500 mt-1">
              {selectedObj.animationKeyframes.length} keyframe(s)
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
