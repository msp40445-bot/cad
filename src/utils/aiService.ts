import type { CADObject } from '../types/cad';
import { getDefaultParameters } from './geometry';

interface OllamaResponse {
  model: string;
  response: string;
  done: boolean;
}

interface AIGenerationResult {
  objects: Array<{
    type: CADObject['type'];
    name: string;
    position: [number, number, number];
    rotation: [number, number, number];
    scale: [number, number, number];
    parameters: Record<string, number>;
    color: string;
  }>;
  description: string;
}

const SYSTEM_PROMPT = `You are a CAD assistant that converts text descriptions into 3D object specifications.
When the user describes something, respond ONLY with a valid JSON object (no markdown, no code blocks).

The JSON must have this exact format:
{
  "objects": [
    {
      "type": "box|sphere|cylinder|cone|torus|plane",
      "name": "descriptive name",
      "position": [x, y, z],
      "rotation": [rx, ry, rz],
      "scale": [sx, sy, sz],
      "parameters": { ... type-specific params ... },
      "color": "#hexcolor"
    }
  ],
  "description": "brief description of what was created"
}

Parameter reference:
- box: { "width": n, "height": n, "depth": n }
- sphere: { "radius": n }
- cylinder: { "radiusTop": n, "radiusBottom": n, "height": n }
- cone: { "radius": n, "height": n }
- torus: { "radius": n, "tube": n }
- plane: { "width": n, "height": n }

Use reasonable real-world proportions. Coordinates are in meters. Center of scene is [0,0,0].
Compose complex objects from multiple primitives positioned relative to each other.
For example, a table = 1 box for tabletop + 4 cylinders for legs.
Be creative and use multiple objects to build complex shapes.`;

export async function generateFromText(
  prompt: string,
  endpoint: string,
  model: string
): Promise<AIGenerationResult> {
  try {
    const response = await fetch(`${endpoint}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt: `${SYSTEM_PROMPT}\n\nUser request: ${prompt}`,
        stream: false,
        format: 'json',
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status}`);
    }

    const data: OllamaResponse = await response.json();
    const parsed = JSON.parse(data.response);
    return validateAndFixResult(parsed);
  } catch (error) {
    // Fallback: use built-in parser for common objects
    return parsePromptLocally(prompt);
  }
}

export async function generateFromImage(
  imageBase64: string,
  prompt: string,
  endpoint: string,
  model: string
): Promise<AIGenerationResult> {
  try {
    // Use a vision model like llava
    const visionModel = model.includes('llava') ? model : 'llava';
    const response = await fetch(`${endpoint}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: visionModel,
        prompt: `${SYSTEM_PROMPT}\n\nAnalyze this image and create 3D objects that represent what you see. ${prompt}`,
        images: [imageBase64],
        stream: false,
        format: 'json',
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama Vision API error: ${response.status}`);
    }

    const data: OllamaResponse = await response.json();
    const parsed = JSON.parse(data.response);
    return validateAndFixResult(parsed);
  } catch (error) {
    return {
      objects: [
        {
          type: 'box',
          name: 'image-object',
          position: [0, 0.5, 0],
          rotation: [0, 0, 0],
          scale: [1, 1, 1],
          parameters: { width: 1, height: 1, depth: 1 },
          color: '#4a90d9',
        },
      ],
      description: 'Created a placeholder object from image. Connect to an Ollama vision model (llava) for accurate image-to-3D conversion.',
    };
  }
}

function validateAndFixResult(parsed: Record<string, unknown>): AIGenerationResult {
  const result: AIGenerationResult = {
    objects: [],
    description: (parsed.description as string) || 'AI generated objects',
  };

  const objects = parsed.objects;
  if (!Array.isArray(objects)) {
    return parsePromptLocally('a simple box');
  }

  for (const obj of objects) {
    const o = obj as Record<string, unknown>;
    const validTypes = ['box', 'sphere', 'cylinder', 'cone', 'torus', 'plane'];
    const type = (validTypes.includes(o.type as string) ? o.type : 'box') as CADObject['type'];

    result.objects.push({
      type,
      name: (o.name as string) || `${type}-ai`,
      position: validateVec3(o.position as number[]) as [number, number, number],
      rotation: validateVec3(o.rotation as number[]) as [number, number, number],
      scale: validateVec3(o.scale as number[], [1, 1, 1]) as [number, number, number],
      parameters: {
        ...getDefaultParameters(type),
        ...(typeof o.parameters === 'object' && o.parameters !== null ? o.parameters as Record<string, number> : {}),
      },
      color: (typeof o.color === 'string' ? o.color : '#4a90d9'),
    });
  }

  return result;
}

function validateVec3(v: unknown, fallback: number[] = [0, 0, 0]): number[] {
  if (!Array.isArray(v) || v.length < 3) return fallback;
  return [
    typeof v[0] === 'number' ? v[0] : fallback[0],
    typeof v[1] === 'number' ? v[1] : fallback[1],
    typeof v[2] === 'number' ? v[2] : fallback[2],
  ];
}

// Built-in local parser for when Ollama is not available
function parsePromptLocally(prompt: string): AIGenerationResult {
  const lower = prompt.toLowerCase();
  const objects: AIGenerationResult['objects'] = [];

  // Parse common object descriptions
  type AIObj = AIGenerationResult['objects'][number];
  const p = (type: AIObj['type'], name: string, position: [number,number,number], rotation: [number,number,number], scale: [number,number,number], parameters: Record<string,number>, color: string): AIObj => ({ type, name, position, rotation, scale, parameters, color });

  const patterns: Array<{
    keywords: string[];
    create: () => AIObj[];
  }> = [
    {
      keywords: ['table'],
      create: () => [
        p('box', 'tabletop', [0, 0.75, 0], [0, 0, 0], [1, 1, 1], { width: 2, height: 0.08, depth: 1 }, '#8B4513'),
        p('cylinder', 'leg-1', [-0.85, 0.35, -0.4], [0, 0, 0], [1, 1, 1], { radiusTop: 0.04, radiusBottom: 0.04, height: 0.7 }, '#8B4513'),
        p('cylinder', 'leg-2', [0.85, 0.35, -0.4], [0, 0, 0], [1, 1, 1], { radiusTop: 0.04, radiusBottom: 0.04, height: 0.7 }, '#8B4513'),
        p('cylinder', 'leg-3', [-0.85, 0.35, 0.4], [0, 0, 0], [1, 1, 1], { radiusTop: 0.04, radiusBottom: 0.04, height: 0.7 }, '#8B4513'),
        p('cylinder', 'leg-4', [0.85, 0.35, 0.4], [0, 0, 0], [1, 1, 1], { radiusTop: 0.04, radiusBottom: 0.04, height: 0.7 }, '#8B4513'),
      ],
    },
    {
      keywords: ['chair'],
      create: () => [
        p('box', 'seat', [0, 0.45, 0], [0, 0, 0], [1, 1, 1], { width: 0.5, height: 0.05, depth: 0.5 }, '#654321'),
        p('box', 'backrest', [0, 0.75, -0.225], [0, 0, 0], [1, 1, 1], { width: 0.5, height: 0.6, depth: 0.05 }, '#654321'),
        p('cylinder', 'leg-1', [-0.2, 0.225, -0.2], [0, 0, 0], [1, 1, 1], { radiusTop: 0.025, radiusBottom: 0.025, height: 0.45 }, '#654321'),
        p('cylinder', 'leg-2', [0.2, 0.225, -0.2], [0, 0, 0], [1, 1, 1], { radiusTop: 0.025, radiusBottom: 0.025, height: 0.45 }, '#654321'),
        p('cylinder', 'leg-3', [-0.2, 0.225, 0.2], [0, 0, 0], [1, 1, 1], { radiusTop: 0.025, radiusBottom: 0.025, height: 0.45 }, '#654321'),
        p('cylinder', 'leg-4', [0.2, 0.225, 0.2], [0, 0, 0], [1, 1, 1], { radiusTop: 0.025, radiusBottom: 0.025, height: 0.45 }, '#654321'),
      ],
    },
    {
      keywords: ['house', 'building'],
      create: () => [
        p('box', 'walls', [0, 1.5, 0], [0, 0, 0], [1, 1, 1], { width: 4, height: 3, depth: 3 }, '#DEB887'),
        p('cone', 'roof', [0, 3.75, 0], [0, 0, 0], [1, 1, 1], { radius: 3, height: 1.5 }, '#8B0000'),
        p('box', 'door', [0, 0.75, 1.51], [0, 0, 0], [1, 1, 1], { width: 0.8, height: 1.5, depth: 0.05 }, '#654321'),
        p('box', 'window-1', [-1.2, 1.8, 1.51], [0, 0, 0], [1, 1, 1], { width: 0.6, height: 0.6, depth: 0.05 }, '#87CEEB'),
        p('box', 'window-2', [1.2, 1.8, 1.51], [0, 0, 0], [1, 1, 1], { width: 0.6, height: 0.6, depth: 0.05 }, '#87CEEB'),
      ],
    },
    {
      keywords: ['car', 'vehicle'],
      create: () => [
        p('box', 'body', [0, 0.4, 0], [0, 0, 0], [1, 1, 1], { width: 2, height: 0.5, depth: 1 }, '#CC0000'),
        p('box', 'cabin', [0, 0.8, 0], [0, 0, 0], [1, 1, 1], { width: 1.2, height: 0.4, depth: 0.9 }, '#CC0000'),
        p('cylinder', 'wheel-fl', [-0.7, 0.15, 0.55], [Math.PI / 2, 0, 0], [1, 1, 1], { radiusTop: 0.2, radiusBottom: 0.2, height: 0.1 }, '#333333'),
        p('cylinder', 'wheel-fr', [0.7, 0.15, 0.55], [Math.PI / 2, 0, 0], [1, 1, 1], { radiusTop: 0.2, radiusBottom: 0.2, height: 0.1 }, '#333333'),
        p('cylinder', 'wheel-bl', [-0.7, 0.15, -0.55], [Math.PI / 2, 0, 0], [1, 1, 1], { radiusTop: 0.2, radiusBottom: 0.2, height: 0.1 }, '#333333'),
        p('cylinder', 'wheel-br', [0.7, 0.15, -0.55], [Math.PI / 2, 0, 0], [1, 1, 1], { radiusTop: 0.2, radiusBottom: 0.2, height: 0.1 }, '#333333'),
      ],
    },
    {
      keywords: ['tree'],
      create: () => [
        p('cylinder', 'trunk', [0, 0.75, 0], [0, 0, 0], [1, 1, 1], { radiusTop: 0.15, radiusBottom: 0.2, height: 1.5 }, '#8B4513'),
        p('cone', 'canopy-1', [0, 2.0, 0], [0, 0, 0], [1, 1, 1], { radius: 1, height: 1.5 }, '#228B22'),
        p('cone', 'canopy-2', [0, 2.5, 0], [0, 0, 0], [1, 1, 1], { radius: 0.8, height: 1.2 }, '#2E8B57'),
        p('cone', 'canopy-3', [0, 3.0, 0], [0, 0, 0], [1, 1, 1], { radius: 0.6, height: 1.0 }, '#32CD32'),
      ],
    },
    {
      keywords: ['sphere', 'ball'],
      create: () => [
        p('sphere', 'sphere', [0, 0.5, 0], [0, 0, 0], [1, 1, 1], { radius: 0.5 }, '#4a90d9'),
      ],
    },
    {
      keywords: ['cube', 'box'],
      create: () => [
        p('box', 'box', [0, 0.5, 0], [0, 0, 0], [1, 1, 1], { width: 1, height: 1, depth: 1 }, '#4a90d9'),
      ],
    },
    {
      keywords: ['cylinder', 'pipe', 'tube'],
      create: () => [
        p('cylinder', 'cylinder', [0, 0.5, 0], [0, 0, 0], [1, 1, 1], { radiusTop: 0.5, radiusBottom: 0.5, height: 1 }, '#4a90d9'),
      ],
    },
    {
      keywords: ['donut', 'ring', 'torus'],
      create: () => [
        p('torus', 'torus', [0, 0.5, 0], [0, 0, 0], [1, 1, 1], { radius: 0.5, tube: 0.2 }, '#DAA520'),
      ],
    },
    {
      keywords: ['pyramid', 'cone'],
      create: () => [
        p('cone', 'cone', [0, 0.5, 0], [0, 0, 0], [1, 1, 1], { radius: 0.5, height: 1 }, '#CD853F'),
      ],
    },
    {
      keywords: ['snowman'],
      create: () => [
        p('sphere', 'bottom', [0, 0.5, 0], [0, 0, 0], [1, 1, 1], { radius: 0.5 }, '#FFFFFF'),
        p('sphere', 'middle', [0, 1.2, 0], [0, 0, 0], [1, 1, 1], { radius: 0.35 }, '#FFFFFF'),
        p('sphere', 'head', [0, 1.7, 0], [0, 0, 0], [1, 1, 1], { radius: 0.25 }, '#FFFFFF'),
        p('cone', 'nose', [0, 1.7, 0.25], [Math.PI / 2, 0, 0], [1, 1, 1], { radius: 0.05, height: 0.2 }, '#FF6600'),
        p('cylinder', 'hat-brim', [0, 1.95, 0], [0, 0, 0], [1, 1, 1], { radiusTop: 0.25, radiusBottom: 0.25, height: 0.03 }, '#333333'),
        p('cylinder', 'hat-top', [0, 2.1, 0], [0, 0, 0], [1, 1, 1], { radiusTop: 0.15, radiusBottom: 0.15, height: 0.3 }, '#333333'),
      ],
    },
    {
      keywords: ['rocket', 'spaceship'],
      create: () => [
        p('cylinder', 'body', [0, 1.5, 0], [0, 0, 0], [1, 1, 1], { radiusTop: 0.3, radiusBottom: 0.4, height: 3 }, '#C0C0C0'),
        p('cone', 'nosecone', [0, 3.5, 0], [0, 0, 0], [1, 1, 1], { radius: 0.3, height: 1 }, '#FF0000'),
        p('box', 'fin-1', [0.4, 0.3, 0], [0, 0, 0.3], [1, 1, 1], { width: 0.5, height: 0.6, depth: 0.05 }, '#FF0000'),
        p('box', 'fin-2', [-0.4, 0.3, 0], [0, 0, -0.3], [1, 1, 1], { width: 0.5, height: 0.6, depth: 0.05 }, '#FF0000'),
        p('box', 'fin-3', [0, 0.3, 0.4], [0.3, 0, 0], [1, 1, 1], { width: 0.05, height: 0.6, depth: 0.5 }, '#FF0000'),
        p('cylinder', 'window', [0, 2.5, 0.31], [Math.PI / 2, 0, 0], [1, 1, 1], { radiusTop: 0.12, radiusBottom: 0.12, height: 0.02 }, '#87CEEB'),
      ],
    },
  ];

  for (const pattern of patterns) {
    if (pattern.keywords.some((kw) => lower.includes(kw))) {
      objects.push(...pattern.create());
      break;
    }
  }

  // If no pattern matched, create a generic box
  if (objects.length === 0) {
    objects.push(p('box', 'generated-object', [0, 0.5, 0], [0, 0, 0], [1, 1, 1], { width: 1, height: 1, depth: 1 }, '#4a90d9'));
  }

  return {
    objects,
    description: `Created ${objects.length} object(s) from: "${prompt}". For smarter generation, connect to a local Ollama model.`,
  };
}

export async function checkOllamaConnection(endpoint: string): Promise<boolean> {
  try {
    const response = await fetch(`${endpoint}/api/tags`, { signal: AbortSignal.timeout(3000) });
    return response.ok;
  } catch {
    return false;
  }
}

export async function listOllamaModels(endpoint: string): Promise<string[]> {
  try {
    const response = await fetch(`${endpoint}/api/tags`);
    if (!response.ok) return [];
    const data = await response.json();
    return (data.models || []).map((m: { name: string }) => m.name);
  } catch {
    return [];
  }
}
