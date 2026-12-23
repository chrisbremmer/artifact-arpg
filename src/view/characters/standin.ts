// Plain capsule. Used only until a character's sculpted view exists; delete this file when all three do.
import * as THREE from 'three';
import type { CharacterFactory } from '../contracts.ts';
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const createStandin: CharacterFactory = (def, _seed, ctx) => {
  const root = new THREE.Group(), h = def === 'hero' ? 1.9 : def === 'waster' ? 2.1 : def === 'kneader' ? 3.3 : 1.3, r = def === 'hero' ? 0.25 : def === 'waster' ? 0.7 : def === 'kneader' ? 1.2 : 0.4;
  const mat = new THREE.MeshStandardMaterial({ color: def === 'hero' ? '#e8dfd0' : '#a4512e', roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(r, h - 2 * r, 8, 24), mat); body.position.y = h / 2; body.castShadow = body.receiveShadow = true; root.add(body);
  const base = new THREE.Vector3(), tip = new THREE.Vector3();
  return {
    root,
    update(a, _w, alpha) { root.position.set(lerp(a.px, a.x, alpha), lerp(a.py, a.y, alpha), lerp(a.pz, a.z, alpha)); root.rotation.y = a.facing; },
    shatter(nx, nz, force) { root.visible = false; ctx.vfx.burst('chip', root.position.x, h / 2, root.position.z, { nx, nz, speed: force }); },
    point(name, out) {
      base.set(0, name === 'head' ? h * 0.9 : h * 0.6, name === 'weaponTip' ? 1.9 : name === 'weaponBase' ? 0.5 : 0.1); tip.copy(base);
      return out.copy(root.localToWorld(tip));
    },
    dispose() { body.geometry.dispose(); mat.dispose(); },
  };
};
