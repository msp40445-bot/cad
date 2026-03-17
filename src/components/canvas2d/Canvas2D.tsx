import { useRef, useState, useEffect, useCallback } from 'react';
import { PenTool, Square, Circle, Minus, MousePointer, ArrowUpRight, Spline, Trash2 } from 'lucide-react';
import { useCADStore } from '../../store/cadStore';
import { extrudeFromPoints } from '../../utils/geometry';
import type { Sketch2DElement, Sketch2DPoint, DrawTool } from '../../types/cad';
import { v4 as uuidv4 } from 'uuid';

const TOOLS: { tool: DrawTool; icon: React.ComponentType<{ size?: string | number; className?: string }>; label: string }[] = [
  { tool: 'select', icon: MousePointer, label: 'Select' },
  { tool: 'line', icon: Minus, label: 'Line' },
  { tool: 'rectangle', icon: Square, label: 'Rectangle' },
  { tool: 'circle', icon: Circle, label: 'Circle' },
  { tool: 'polygon', icon: PenTool, label: 'Polygon' },
  { tool: 'bezier', icon: Spline, label: 'Bezier Curve' },
];

export default function Canvas2D() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);
  const [currentPoints, setCurrentPoints] = useState<Sketch2DPoint[]>([]);
  const [extrudeDepth, setExtrudeDepth] = useState(1);

  const {
    sketch2DElements, addSketchElement, clearSketch,
    activeDrawTool, setActiveDrawTool,
    drawColor, setDrawColor, drawLineWidth, setDrawLineWidth,
    addObject,
  } = useCADStore();

  const getCanvasCoords = useCallback((e: React.MouseEvent<HTMLCanvasElement>): Sketch2DPoint => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: ((e.clientX - rect.left) * scaleX - canvas.width / 2) / 50,
      y: -((e.clientY - rect.top) * scaleY - canvas.height / 2) / 50,
    };
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (activeDrawTool === 'select') return;
    const pt = getCanvasCoords(e);
    setDrawing(true);

    if (activeDrawTool === 'polygon' || activeDrawTool === 'bezier') {
      setCurrentPoints((prev) => [...prev, pt]);
    } else {
      setCurrentPoints([pt]);
    }
  }, [activeDrawTool, getCanvasCoords]);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawing || activeDrawTool === 'select') return;
    if (activeDrawTool === 'polygon' || activeDrawTool === 'bezier') return;
    const pt = getCanvasCoords(e);
    setCurrentPoints((prev) => {
      if (prev.length === 0) return [pt];
      return [prev[0], pt];
    });
  }, [drawing, activeDrawTool, getCanvasCoords]);

  const handleMouseUp = useCallback(() => {
    if (!drawing || activeDrawTool === 'select') return;
    if (activeDrawTool === 'polygon' || activeDrawTool === 'bezier') return;

    if (currentPoints.length >= 2) {
      const element: Sketch2DElement = {
        id: uuidv4(),
        type: activeDrawTool,
        points: [...currentPoints],
        closed: activeDrawTool === 'rectangle' || activeDrawTool === 'circle',
        color: drawColor,
        lineWidth: drawLineWidth,
      };
      addSketchElement(element);
    }

    setDrawing(false);
    setCurrentPoints([]);
  }, [drawing, activeDrawTool, currentPoints, drawColor, drawLineWidth, addSketchElement]);

  const handleDoubleClick = useCallback(() => {
    if ((activeDrawTool === 'polygon' || activeDrawTool === 'bezier') && currentPoints.length >= 2) {
      const element: Sketch2DElement = {
        id: uuidv4(),
        type: activeDrawTool,
        points: [...currentPoints],
        closed: true,
        color: drawColor,
        lineWidth: drawLineWidth,
      };
      addSketchElement(element);
      setCurrentPoints([]);
      setDrawing(false);
    }
  }, [activeDrawTool, currentPoints, drawColor, drawLineWidth, addSketchElement]);

  const handleExtrude = () => {
    // Collect all closed sketch elements and extrude them
    const closedElements = sketch2DElements.filter((el) => el.closed && el.points.length >= 3);
    if (closedElements.length === 0) return;

    for (const el of closedElements) {
      let points = el.points;

      // For rectangles, expand to 4 corners
      if (el.type === 'rectangle' && points.length === 2) {
        const [p1, p2] = points;
        points = [
          { x: p1.x, y: p1.y },
          { x: p2.x, y: p1.y },
          { x: p2.x, y: p2.y },
          { x: p1.x, y: p2.y },
        ];
      }

      // For circles, generate points
      if (el.type === 'circle' && points.length === 2) {
        const cx = (points[0].x + points[1].x) / 2;
        const cy = (points[0].y + points[1].y) / 2;
        const r = Math.sqrt(
          (points[1].x - points[0].x) ** 2 + (points[1].y - points[0].y) ** 2
        ) / 2;
        points = [];
        for (let i = 0; i < 32; i++) {
          const angle = (Math.PI * 2 * i) / 32;
          points.push({ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) });
        }
      }

      const geometry = extrudeFromPoints(points, extrudeDepth);
      addObject({
        type: 'extruded',
        name: `extruded-${el.type}`,
        geometry,
        parameters: { depth: extrudeDepth },
        material: {
          color: el.color === '#ffffff' ? '#4a90d9' : el.color,
          metalness: 0.3,
          roughness: 0.7,
          opacity: 1,
          wireframe: false,
          emissive: '#000000',
          emissiveIntensity: 0,
        },
      });
    }
  };

  // Draw canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    // Clear
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, w, h);

    // Grid
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 0.5;
    const gridStep = 50;
    for (let x = 0; x <= w; x += gridStep) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += gridStep) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    ctx.strokeStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();

    // Draw stored elements
    for (const el of sketch2DElements) {
      drawElement(ctx, el, w, h);
    }

    // Draw current element
    if (currentPoints.length > 0) {
      const tempEl: Sketch2DElement = {
        id: 'temp',
        type: activeDrawTool,
        points: currentPoints,
        closed: false,
        color: drawColor,
        lineWidth: drawLineWidth,
      };
      drawElement(ctx, tempEl, w, h);
    }
  }, [sketch2DElements, currentPoints, activeDrawTool, drawColor, drawLineWidth]);

  return (
    <div className="flex flex-col h-full bg-gray-950">
      {/* Toolbar */}
      <div className="flex items-center gap-1 px-3 py-2 bg-gray-900 border-b border-gray-800">
        {TOOLS.map(({ tool, icon: Icon, label }) => (
          <button
            key={tool}
            onClick={() => setActiveDrawTool(tool)}
            title={label}
            className={`p-2 rounded-lg transition-all ${
              activeDrawTool === tool
                ? 'bg-blue-600 text-white'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
            }`}
          >
            <Icon size={16} />
          </button>
        ))}

        <div className="w-px h-6 bg-gray-700 mx-1" />

        <input
          type="color"
          value={drawColor}
          onChange={(e) => setDrawColor(e.target.value)}
          className="w-7 h-7 border border-gray-700 rounded cursor-pointer bg-transparent"
          title="Stroke color"
        />

        <select
          value={drawLineWidth}
          onChange={(e) => setDrawLineWidth(parseInt(e.target.value))}
          className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white"
        >
          <option value={1}>1px</option>
          <option value={2}>2px</option>
          <option value={3}>3px</option>
          <option value={5}>5px</option>
        </select>

        <div className="w-px h-6 bg-gray-700 mx-1" />

        <button
          onClick={clearSketch}
          title="Clear sketch"
          className="p-2 text-gray-400 hover:text-red-400 hover:bg-gray-700 rounded-lg"
        >
          <Trash2 size={16} />
        </button>

        <div className="flex-1" />

        {/* Extrude */}
        <div className="flex items-center gap-2">
          <label className="text-xs text-gray-400">Depth:</label>
          <input
            type="number"
            value={extrudeDepth}
            onChange={(e) => setExtrudeDepth(parseFloat(e.target.value) || 1)}
            step={0.1}
            min={0.1}
            className="w-16 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white"
          />
          <button
            onClick={handleExtrude}
            disabled={sketch2DElements.filter((e) => e.closed).length === 0}
            className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white text-xs rounded-lg transition-colors flex items-center gap-1"
          >
            <ArrowUpRight size={14} />
            Extrude to 3D
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 flex items-center justify-center p-4">
        <canvas
          ref={canvasRef}
          width={800}
          height={600}
          className="border border-gray-800 rounded-lg cursor-crosshair max-w-full max-h-full"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onDoubleClick={handleDoubleClick}
        />
      </div>
    </div>
  );
}

function drawElement(
  ctx: CanvasRenderingContext2D,
  el: Sketch2DElement,
  w: number,
  h: number
) {
  if (el.points.length < 1) return;

  ctx.strokeStyle = el.color;
  ctx.lineWidth = el.lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const toScreen = (p: Sketch2DPoint): [number, number] => [
    p.x * 50 + w / 2,
    -p.y * 50 + h / 2,
  ];

  switch (el.type) {
    case 'line': {
      if (el.points.length < 2) return;
      const [x1, y1] = toScreen(el.points[0]);
      const [x2, y2] = toScreen(el.points[1]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      break;
    }
    case 'rectangle': {
      if (el.points.length < 2) return;
      const [x1, y1] = toScreen(el.points[0]);
      const [x2, y2] = toScreen(el.points[1]);
      ctx.beginPath();
      ctx.rect(x1, y1, x2 - x1, y2 - y1);
      ctx.stroke();
      if (el.closed) {
        ctx.fillStyle = el.color + '20';
        ctx.fill();
      }
      break;
    }
    case 'circle': {
      if (el.points.length < 2) return;
      const [cx, cy] = toScreen({
        x: (el.points[0].x + el.points[1].x) / 2,
        y: (el.points[0].y + el.points[1].y) / 2,
      });
      const [ex, ey] = toScreen(el.points[1]);
      const [sx, sy] = toScreen(el.points[0]);
      const rx = Math.abs(ex - sx) / 2;
      const ry = Math.abs(ey - sy) / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (el.closed) {
        ctx.fillStyle = el.color + '20';
        ctx.fill();
      }
      break;
    }
    case 'polygon':
    case 'bezier': {
      if (el.points.length < 2) return;
      ctx.beginPath();
      const [sx2, sy2] = toScreen(el.points[0]);
      ctx.moveTo(sx2, sy2);

      if (el.type === 'bezier' && el.points.length >= 3) {
        // Draw smooth bezier through points
        for (let i = 1; i < el.points.length - 1; i++) {
          const [cpx, cpy] = toScreen(el.points[i]);
          const [nx, ny] = toScreen(el.points[i + 1]);
          const midX = (cpx + nx) / 2;
          const midY = (cpy + ny) / 2;
          ctx.quadraticCurveTo(cpx, cpy, midX, midY);
        }
        const last = toScreen(el.points[el.points.length - 1]);
        ctx.lineTo(last[0], last[1]);
      } else {
        for (let i = 1; i < el.points.length; i++) {
          const [px, py] = toScreen(el.points[i]);
          ctx.lineTo(px, py);
        }
      }

      if (el.closed) {
        ctx.closePath();
        ctx.fillStyle = el.color + '20';
        ctx.fill();
      }
      ctx.stroke();

      // Draw control points
      for (const pt of el.points) {
        const [px, py] = toScreen(pt);
        ctx.fillStyle = el.color;
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    default: {
      if (el.points.length < 2) return;
      ctx.beginPath();
      const [s, e] = [toScreen(el.points[0]), toScreen(el.points[1])];
      ctx.moveTo(s[0], s[1]);
      ctx.lineTo(e[0], e[1]);
      ctx.stroke();
    }
  }
}
