import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Image, Settings, Loader2, Bot, User, Sparkles } from 'lucide-react';
import { useCADStore } from '../../store/cadStore';
import { generateFromText, generateFromImage, checkOllamaConnection, listOllamaModels } from '../../utils/aiService';

export default function AIPanel() {
  const [input, setInput] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [connected, setConnected] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    aiMessages, addAIMessage, aiLoading, setAILoading,
    aiModelName, setAIModelName, aiEndpoint, setAIEndpoint,
    addObject,
  } = useCADStore();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [aiMessages]);

  useEffect(() => {
    checkOllamaConnection(aiEndpoint).then(setConnected);
    listOllamaModels(aiEndpoint).then(setAvailableModels);
  }, [aiEndpoint]);

  const handleSend = useCallback(async () => {
    if (!input.trim() || aiLoading) return;

    const prompt = input.trim();
    setInput('');
    addAIMessage({ role: 'user', content: prompt });
    setAILoading(true);

    try {
      const result = await generateFromText(prompt, aiEndpoint, aiModelName);

      // Add generated objects to scene
      for (const obj of result.objects) {
        addObject({
          type: obj.type,
          name: obj.name,
          position: obj.position,
          rotation: obj.rotation,
          scale: obj.scale,
          parameters: obj.parameters,
          material: {
            color: obj.color,
            metalness: 0.3,
            roughness: 0.7,
            opacity: 1,
            wireframe: false,
            emissive: '#000000',
            emissiveIntensity: 0,
          },
        });
      }

      addAIMessage({
        role: 'assistant',
        content: result.description,
      });
    } catch (err) {
      addAIMessage({
        role: 'assistant',
        content: `Error generating objects: ${err instanceof Error ? err.message : 'Unknown error'}. Make sure Ollama is running locally, or I'll use built-in object templates.`,
      });
    } finally {
      setAILoading(false);
    }
  }, [input, aiLoading, aiEndpoint, aiModelName, addAIMessage, setAILoading, addObject]);

  const handleImageDrop = useCallback(async (file: File) => {
    setAILoading(true);
    addAIMessage({ role: 'user', content: `[Dropped image: ${file.name}] Analyze and create 3D objects from this image.` });

    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64 = (e.target?.result as string).split(',')[1];
        const result = await generateFromImage(base64, 'Create 3D objects from this image', aiEndpoint, aiModelName);

        for (const obj of result.objects) {
          addObject({
            type: obj.type,
            name: obj.name,
            position: obj.position,
            rotation: obj.rotation,
            scale: obj.scale,
            parameters: obj.parameters,
            material: {
              color: obj.color,
              metalness: 0.3,
              roughness: 0.7,
              opacity: 1,
              wireframe: false,
              emissive: '#000000',
              emissiveIntensity: 0,
            },
          });
        }

        addAIMessage({ role: 'assistant', content: result.description });
        setAILoading(false);
      };
      reader.readAsDataURL(file);
    } catch (err) {
      addAIMessage({
        role: 'assistant',
        content: `Error processing image: ${err instanceof Error ? err.message : 'Unknown error'}`,
      });
      setAILoading(false);
    }
  }, [aiEndpoint, aiModelName, addAIMessage, setAILoading, addObject]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      handleImageDrop(file);
    }
  };

  return (
    <div
      className="w-80 bg-gray-900 border-l border-gray-800 flex flex-col h-full"
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* Header */}
      <div className="px-3 py-2 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-purple-400" />
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">AI Assistant</h3>
        </div>
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-400' : 'bg-red-400'}`} title={connected ? 'Ollama connected' : 'Ollama not connected'} />
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="text-gray-400 hover:text-white p-1"
          >
            <Settings size={14} />
          </button>
        </div>
      </div>

      {/* Settings */}
      {showSettings && (
        <div className="p-3 border-b border-gray-800 space-y-2 bg-gray-850">
          <div>
            <label className="text-xs text-gray-400 block mb-1">Ollama Endpoint</label>
            <input
              type="text"
              value={aiEndpoint}
              onChange={(e) => setAIEndpoint(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:border-blue-500 focus:outline-none"
              placeholder="http://localhost:11434"
            />
          </div>
          <div>
            <label className="text-xs text-gray-400 block mb-1">Model</label>
            {availableModels.length > 0 ? (
              <select
                value={aiModelName}
                onChange={(e) => setAIModelName(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:border-blue-500 focus:outline-none"
              >
                {availableModels.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={aiModelName}
                onChange={(e) => setAIModelName(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:border-blue-500 focus:outline-none"
                placeholder="llama3.2"
              />
            )}
          </div>
          <p className="text-xs text-gray-600">
            {connected
              ? `Connected to Ollama. ${availableModels.length} models available.`
              : 'Not connected. Install Ollama and run: ollama serve'}
          </p>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {aiMessages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-2 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div className={`
              w-6 h-6 rounded-full flex items-center justify-center shrink-0
              ${msg.role === 'user' ? 'bg-blue-600' : msg.role === 'system' ? 'bg-purple-600' : 'bg-green-600'}
            `}>
              {msg.role === 'user' ? <User size={12} /> : <Bot size={12} />}
            </div>
            <div className={`
              max-w-[85%] rounded-lg px-3 py-2 text-xs leading-relaxed
              ${msg.role === 'user'
                ? 'bg-blue-600/20 text-blue-200'
                : 'bg-gray-800 text-gray-300'
              }
            `}>
              {msg.content}
            </div>
          </div>
        ))}
        {aiLoading && (
          <div className="flex gap-2">
            <div className="w-6 h-6 rounded-full bg-green-600 flex items-center justify-center">
              <Loader2 size={12} className="animate-spin" />
            </div>
            <div className="bg-gray-800 rounded-lg px-3 py-2 text-xs text-gray-400">
              Generating objects...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Drop Zone Hint */}
      <div className="px-3 py-1">
        <div className="border border-dashed border-gray-700 rounded-lg p-2 text-center text-xs text-gray-600 hover:border-gray-500 transition-colors">
          Drop an image here for AI analysis
        </div>
      </div>

      {/* Input */}
      <div className="p-3 border-t border-gray-800">
        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImageDrop(file);
            }}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
            title="Upload image"
          >
            <Image size={16} />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Describe what to create..."
            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
            disabled={aiLoading}
          />
          <button
            onClick={handleSend}
            disabled={aiLoading || !input.trim()}
            className="p-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-lg transition-colors"
          >
            <Send size={16} />
          </button>
        </div>
        <p className="text-xs text-gray-600 mt-1.5">
          Try: "a table", "a house", "a car", "a snowman", "a rocket"
        </p>
      </div>
    </div>
  );
}
