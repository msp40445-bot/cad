import * as CANNON from 'cannon-es';
import type { CADObject } from '../types/cad';

export class PhysicsEngine {
  world: CANNON.World;
  bodies: Map<string, CANNON.Body> = new Map();
  private lastTime: number = 0;

  constructor(gravity: [number, number, number] = [0, -9.81, 0]) {
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(gravity[0], gravity[1], gravity[2]),
    });
    this.world.broadphase = new CANNON.NaiveBroadphase();
    (this.world.solver as CANNON.GSSolver).iterations = 10;

    // Add ground plane
    const groundBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      shape: new CANNON.Plane(),
    });
    groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(groundBody);
  }

  addBody(object: CADObject): CANNON.Body {
    const config = object.physicsBody || {
      mass: 1,
      friction: 0.5,
      restitution: 0.3,
      type: 'dynamic' as const,
      shape: 'box' as const,
    };

    let shape: CANNON.Shape;
    const params = object.parameters;

    switch (config.shape) {
      case 'sphere':
        shape = new CANNON.Sphere((params.radius as number) || 0.5);
        break;
      case 'cylinder':
        shape = new CANNON.Cylinder(
          (params.radiusTop as number) || 0.5,
          (params.radiusBottom as number) || 0.5,
          (params.height as number) || 1,
          16
        );
        break;
      default: {
        const halfExtents = new CANNON.Vec3(
          ((params.width as number) || 1) * object.scale[0] / 2,
          ((params.height as number) || 1) * object.scale[1] / 2,
          ((params.depth as number) || 1) * object.scale[2] / 2
        );
        shape = new CANNON.Box(halfExtents);
        break;
      }
    }

    let bodyType: typeof CANNON.Body.DYNAMIC | typeof CANNON.Body.STATIC | typeof CANNON.Body.KINEMATIC;
    switch (config.type) {
      case 'static':
        bodyType = CANNON.Body.STATIC;
        break;
      case 'kinematic':
        bodyType = CANNON.Body.KINEMATIC;
        break;
      default:
        bodyType = CANNON.Body.DYNAMIC;
    }

    const body = new CANNON.Body({
      mass: config.type === 'dynamic' ? config.mass : 0,
      shape,
      position: new CANNON.Vec3(object.position[0], object.position[1], object.position[2]),
      type: bodyType,
      material: new CANNON.Material({
        friction: config.friction,
        restitution: config.restitution,
      }),
    });

    body.quaternion.setFromEuler(object.rotation[0], object.rotation[1], object.rotation[2]);

    this.world.addBody(body);
    this.bodies.set(object.id, body);

    return body;
  }

  removeBody(id: string): void {
    const body = this.bodies.get(id);
    if (body) {
      this.world.removeBody(body);
      this.bodies.delete(id);
    }
  }

  step(deltaTime?: number): Map<string, { position: [number, number, number]; rotation: [number, number, number] }> {
    const now = performance.now();
    const dt = deltaTime || (this.lastTime ? (now - this.lastTime) / 1000 : 1 / 60);
    this.lastTime = now;

    this.world.step(Math.min(dt, 1 / 30));

    const updates = new Map<string, { position: [number, number, number]; rotation: [number, number, number] }>();

    this.bodies.forEach((body, id) => {
      const euler = new CANNON.Vec3();
      body.quaternion.toEuler(euler);

      updates.set(id, {
        position: [body.position.x, body.position.y, body.position.z],
        rotation: [euler.x, euler.y, euler.z],
      });
    });

    return updates;
  }

  setGravity(gravity: [number, number, number]): void {
    this.world.gravity.set(gravity[0], gravity[1], gravity[2]);
  }

  applyForce(id: string, force: [number, number, number]): void {
    const body = this.bodies.get(id);
    if (body) {
      body.applyForce(new CANNON.Vec3(force[0], force[1], force[2]));
    }
  }

  applyImpulse(id: string, impulse: [number, number, number]): void {
    const body = this.bodies.get(id);
    if (body) {
      body.applyImpulse(new CANNON.Vec3(impulse[0], impulse[1], impulse[2]));
    }
  }

  reset(): void {
    this.bodies.forEach((body) => {
      this.world.removeBody(body);
    });
    this.bodies.clear();
    this.lastTime = 0;
  }

  dispose(): void {
    this.reset();
  }
}
