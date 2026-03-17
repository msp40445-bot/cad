import { useRef, useEffect, useCallback } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, TransformControls, Grid, GizmoHelper, GizmoViewport, Environment, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { useCADStore } from '../../store/cadStore';
import { createPrimitiveGeometry } from '../../utils/geometry';
import type { CADObject } from '../../types/cad';

function CADMesh({ obj }: { obj: CADObject }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const { selectObject, selectedObjectId, updateObject, transformMode } = useCADStore();
  const isSelected = selectedObjectId === obj.id;

  const geometry = obj.geometry || createPrimitiveGeometry(obj.type, obj.parameters);

  const handleClick = useCallback((e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    selectObject(obj.id);
  }, [obj.id, selectObject]);

  return (
    <>
      <mesh
        ref={meshRef}
        position={obj.position}
        rotation={obj.rotation}
        scale={obj.scale}
        onClick={handleClick}
        visible={obj.visible}
        castShadow
        receiveShadow
      >
        <primitive object={geometry} attach="geometry" />
        <meshStandardMaterial
          color={obj.material.color}
          metalness={obj.material.metalness}
          roughness={obj.material.roughness}
          opacity={obj.material.opacity}
          transparent={obj.material.opacity < 1}
          wireframe={obj.material.wireframe}
          emissive={obj.material.emissive}
          emissiveIntensity={obj.material.emissiveIntensity}
        />
      </mesh>
      {isSelected && meshRef.current && (
        <TransformControls
          object={meshRef.current}
          mode={transformMode}
          onObjectChange={() => {
            if (meshRef.current) {
              const pos = meshRef.current.position;
              const rot = meshRef.current.rotation;
              const scl = meshRef.current.scale;
              updateObject(obj.id, {
                position: [pos.x, pos.y, pos.z],
                rotation: [rot.x, rot.y, rot.z],
                scale: [scl.x, scl.y, scl.z],
              });
            }
          }}
        />
      )}
      {isSelected && (
        <lineSegments position={obj.position} rotation={obj.rotation} scale={obj.scale}>
          <edgesGeometry args={[geometry]} attach="geometry" />
          <lineBasicMaterial color="#00ff88" linewidth={2} />
        </lineSegments>
      )}
    </>
  );
}

function PhysicsSimulation() {
  const { objects, physicsRunning, gravity, updateObject } = useCADStore();
  const physicsEngineRef = useRef<import('../../utils/physics').PhysicsEngine | null>(null);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (physicsRunning && !initializedRef.current) {
      import('../../utils/physics').then(({ PhysicsEngine }) => {
        const engine = new PhysicsEngine(gravity);
        physicsEngineRef.current = engine;

        objects.forEach((obj) => {
          if (obj.physicsEnabled) {
            engine.addBody(obj);
          }
        });

        initializedRef.current = true;
      });
    } else if (!physicsRunning && physicsEngineRef.current) {
      physicsEngineRef.current.dispose();
      physicsEngineRef.current = null;
      initializedRef.current = false;
    }
  }, [physicsRunning, gravity, objects]);

  useFrame(() => {
    if (physicsRunning && physicsEngineRef.current) {
      const updates = physicsEngineRef.current.step();
      updates.forEach((update, id) => {
        updateObject(id, {
          position: update.position,
          rotation: update.rotation,
        });
      });
    }
  });

  return null;
}

function AnimationController() {
  const { objects, animationPlaying, animationTime, animationDuration, setAnimationTime, updateObject } = useCADStore();

  useFrame((_, delta) => {
    if (!animationPlaying) return;

    const newTime = (animationTime + delta) % animationDuration;
    setAnimationTime(newTime);

    objects.forEach((obj) => {
      if (!obj.animationKeyframes || obj.animationKeyframes.length < 2) return;

      const keyframes = obj.animationKeyframes.sort((a, b) => a.time - b.time);
      const normalizedTime = newTime / animationDuration;

      // Find surrounding keyframes
      let prevKF = keyframes[keyframes.length - 1];
      let nextKF = keyframes[0];

      for (let i = 0; i < keyframes.length - 1; i++) {
        if (normalizedTime >= keyframes[i].time && normalizedTime < keyframes[i + 1].time) {
          prevKF = keyframes[i];
          nextKF = keyframes[i + 1];
          break;
        }
      }

      // Interpolate
      const range = nextKF.time - prevKF.time;
      const t = range > 0 ? (normalizedTime - prevKF.time) / range : 0;

      updateObject(obj.id, {
        position: [
          prevKF.position[0] + t * (nextKF.position[0] - prevKF.position[0]),
          prevKF.position[1] + t * (nextKF.position[1] - prevKF.position[1]),
          prevKF.position[2] + t * (nextKF.position[2] - prevKF.position[2]),
        ],
        rotation: [
          prevKF.rotation[0] + t * (nextKF.rotation[0] - prevKF.rotation[0]),
          prevKF.rotation[1] + t * (nextKF.rotation[1] - prevKF.rotation[1]),
          prevKF.rotation[2] + t * (nextKF.rotation[2] - prevKF.rotation[2]),
        ],
        scale: [
          prevKF.scale[0] + t * (nextKF.scale[0] - prevKF.scale[0]),
          prevKF.scale[1] + t * (nextKF.scale[1] - prevKF.scale[1]),
          prevKF.scale[2] + t * (nextKF.scale[2] - prevKF.scale[2]),
        ],
      });
    });
  });

  return null;
}

function SceneContent() {
  const { objects, showGrid, showAxes, selectObject } = useCADStore();

  const handlePointerMissed = useCallback(() => {
    selectObject(null);
  }, [selectObject]);

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.4} />
      <directionalLight
        position={[10, 10, 5]}
        intensity={1}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-far={50}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
      />
      <directionalLight position={[-5, 5, -5]} intensity={0.3} />

      <Environment preset="studio" background={false} />
      <ContactShadows position={[0, -0.01, 0]} opacity={0.25} scale={20} blur={1.5} />

      {/* Grid */}
      {showGrid && (
        <Grid
          args={[100, 100]}
          position={[0, 0, 0]}
          cellSize={1}
          cellThickness={0.5}
          cellColor="#404040"
          sectionSize={5}
          sectionThickness={1}
          sectionColor="#606060"
          fadeDistance={50}
          infiniteGrid
        />
      )}

      {/* Axes */}
      {showAxes && <axesHelper args={[5]} />}

      {/* Objects */}
      <group onPointerMissed={handlePointerMissed}>
        {objects.map((obj) => (
          <CADMesh key={obj.id} obj={obj} />
        ))}
      </group>

      {/* Gizmo */}
      <GizmoHelper alignment="bottom-right" margin={[80, 80]}>
        <GizmoViewport axisColors={['#ff3653', '#0adb50', '#2c8fdf']} labelColor="white" />
      </GizmoHelper>

      {/* Physics & Animation */}
      <PhysicsSimulation />
      <AnimationController />

      {/* Controls */}
      <OrbitControls makeDefault enableDamping dampingFactor={0.1} />
    </>
  );
}

export default function Viewport3D() {
  return (
    <div className="w-full h-full bg-gradient-to-b from-gray-900 to-gray-950">
      <Canvas
        shadows
        camera={{ position: [5, 5, 5], fov: 50, near: 0.1, far: 1000 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.2 }}
        onCreated={({ gl }) => {
          gl.setClearColor('#1a1a2e');
          gl.shadowMap.enabled = true;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }}
      >
        <SceneContent />
      </Canvas>
    </div>
  );
}
