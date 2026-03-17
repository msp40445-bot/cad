import { useState } from 'react';
import { Layers, Download, Play, Settings } from 'lucide-react';
import { useCADStore } from '../../store/cadStore';
import { sliceGeometry } from '../../utils/slicer';
import { createPrimitiveGeometry } from '../../utils/geometry';
import * as THREE from 'three';

export default function SlicerPanel() {
  const {
    sliceSettings, updateSliceSettings,
    sliceResult, setSliceResult,
    objects, selectedObjectId,
  } = useCADStore();
  const [slicing, setSlicing] = useState(false);
  const [previewLayer, setPreviewLayer] = useState(0);

  const handleSlice = () => {
    const obj = objects.find((o) => o.id === selectedObjectId);
    if (!obj) return;

    setSlicing(true);
    setTimeout(() => {
      const geo = obj.geometry || createPrimitiveGeometry(obj.type, obj.parameters);
      const matrix = new THREE.Matrix4();
      matrix.compose(
        new THREE.Vector3(...obj.position),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...obj.rotation)),
        new THREE.Vector3(...obj.scale)
      );

      const result = sliceGeometry(geo, matrix, sliceSettings);
      setSliceResult(result);
      setSlicing(false);
    }, 100);
  };

  const downloadGCode = () => {
    if (!sliceResult) return;
    const blob = new Blob([sliceResult.gcode], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'output.gcode';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-72 bg-gray-900 border-l border-gray-800 flex flex-col h-full">
      <div className="px-3 py-2 border-b border-gray-800 flex items-center gap-2">
        <Layers size={14} className="text-orange-400" />
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">3D Print Slicer</h3>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* Settings */}
        <div>
          <h4 className="text-xs font-semibold text-gray-300 mb-2 flex items-center gap-1">
            <Settings size={12} /> Print Settings
          </h4>
          <div className="space-y-2">
            <SettingRow label="Layer Height" value={sliceSettings.layerHeight} unit="mm"
              onChange={(v) => updateSliceSettings({ layerHeight: v })} step={0.05} min={0.05} max={1} />
            <SettingRow label="Infill %" value={sliceSettings.infillDensity} unit="%"
              onChange={(v) => updateSliceSettings({ infillDensity: v })} step={5} min={0} max={100} />
            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-400 w-24 shrink-0">Infill Pattern</label>
              <select
                value={sliceSettings.infillPattern}
                onChange={(e) => updateSliceSettings({ infillPattern: e.target.value as typeof sliceSettings.infillPattern })}
                className="flex-1 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:border-blue-500 focus:outline-none"
              >
                <option value="grid">Grid</option>
                <option value="lines">Lines</option>
                <option value="triangles">Triangles</option>
                <option value="honeycomb">Honeycomb</option>
              </select>
            </div>
            <SettingRow label="Wall Thickness" value={sliceSettings.wallThickness} unit="mm"
              onChange={(v) => updateSliceSettings({ wallThickness: v })} step={0.2} min={0.2} max={5} />
            <SettingRow label="Top/Bottom" value={sliceSettings.topBottomLayers} unit="layers"
              onChange={(v) => updateSliceSettings({ topBottomLayers: v })} step={1} min={1} max={10} />
            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-400 w-24 shrink-0">Support</label>
              <input
                type="checkbox"
                checked={sliceSettings.supportEnabled}
                onChange={(e) => updateSliceSettings({ supportEnabled: e.target.checked })}
                className="accent-blue-500"
              />
            </div>
            <SettingRow label="Nozzle Temp" value={sliceSettings.nozzleTemperature} unit="C"
              onChange={(v) => updateSliceSettings({ nozzleTemperature: v })} step={5} min={150} max={300} />
            <SettingRow label="Bed Temp" value={sliceSettings.bedTemperature} unit="C"
              onChange={(v) => updateSliceSettings({ bedTemperature: v })} step={5} min={0} max={120} />
            <SettingRow label="Print Speed" value={sliceSettings.printSpeed} unit="mm/s"
              onChange={(v) => updateSliceSettings({ printSpeed: v })} step={5} min={10} max={200} />
          </div>
        </div>

        {/* Slice Button */}
        <button
          onClick={handleSlice}
          disabled={!selectedObjectId || slicing}
          className="w-full px-4 py-2 bg-orange-600 hover:bg-orange-700 disabled:opacity-40 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          <Play size={14} />
          {slicing ? 'Slicing...' : 'Slice Selected Object'}
        </button>

        {!selectedObjectId && (
          <p className="text-xs text-gray-600 text-center">Select an object to slice</p>
        )}

        {/* Results */}
        {sliceResult && (
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-gray-300">Slice Results</h4>
            <div className="grid grid-cols-2 gap-2">
              <StatCard label="Layers" value={sliceResult.totalLayers.toString()} />
              <StatCard label="Time" value={formatTime(sliceResult.estimatedTime)} />
              <StatCard label="Filament" value={`${(sliceResult.materialUsage / 1000).toFixed(1)}m`} />
              <StatCard label="G-code" value={`${(sliceResult.gcode.length / 1024).toFixed(0)}KB`} />
            </div>

            {/* Layer Preview */}
            <div>
              <label className="text-xs text-gray-400 block mb-1">
                Layer Preview: {previewLayer + 1} / {sliceResult.totalLayers}
              </label>
              <input
                type="range"
                value={previewLayer}
                onChange={(e) => setPreviewLayer(parseInt(e.target.value))}
                min={0}
                max={Math.max(0, sliceResult.totalLayers - 1)}
                className="w-full accent-orange-500"
              />
            </div>

            {/* Layer visualization */}
            <div className="bg-gray-800 rounded-lg p-2 aspect-square relative overflow-hidden">
              <svg viewBox="-5 -5 10 10" className="w-full h-full">
                {sliceResult.layers[previewLayer]?.paths.map((path, i) => (
                  <polyline
                    key={`p-${i}`}
                    points={path.map((p) => `${p.x},${-p.y}`).join(' ')}
                    fill="none"
                    stroke="#f97316"
                    strokeWidth="0.05"
                  />
                ))}
                {sliceResult.layers[previewLayer]?.infillPaths.map((path, i) => (
                  <polyline
                    key={`i-${i}`}
                    points={path.map((p) => `${p.x},${-p.y}`).join(' ')}
                    fill="none"
                    stroke="#60a5fa"
                    strokeWidth="0.02"
                    opacity={0.5}
                  />
                ))}
              </svg>
            </div>

            {/* Download */}
            <button
              onClick={downloadGCode}
              className="w-full px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Download size={14} />
              Download G-code
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function SettingRow({ label, value, unit, onChange, step, min, max }: {
  label: string;
  value: number;
  unit: string;
  onChange: (v: number) => void;
  step: number;
  min: number;
  max: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <label className="text-xs text-gray-400 w-24 shrink-0">{label}</label>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        step={step}
        min={min}
        max={max}
        className="flex-1 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:border-blue-500 focus:outline-none"
      />
      <span className="text-xs text-gray-600 w-8">{unit}</span>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-gray-800 rounded-lg p-2 text-center">
      <div className="text-xs text-gray-400">{label}</div>
      <div className="text-sm font-semibold text-white">{value}</div>
    </div>
  );
}

function formatTime(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(0)}s`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(0)}m`;
  return `${(seconds / 3600).toFixed(1)}h`;
}
