// Shadow casters that cannot darken anything on screen are not drawn into the shadow maps. A caster and the shadow it throws fill a
// widening beam that leads away from the light; if that whole beam lies on the outer side of one edge of the view, nobody can see it.
import * as THREE from 'three';

/** Metres of slack: the camera shakes after a map is drawn, soft shadows spread, and phones redraw a map only every other frame. */
const SLACK = 0.5, FLOOR = -1.5;
const at = new THREE.Vector3(), pv = new THREE.Matrix4();

/** The culling volume of one shadow map (or of the cube face being drawn), narrowed to casters whose shadow can be seen. */
export class Reach extends THREE.Frustum {
  /** The one whose map is being drawn. BatchedMesh culls its instances itself and asks here. */
  static now: Reach | null = null;
  private light: THREE.PointLight | THREE.DirectionalLight; private view: THREE.Frustum; private to: THREE.Vector3 | null;
  /** to: the direction towards a directional light; null for a point light. */
  constructor(light: THREE.PointLight | THREE.DirectionalLight, view: THREE.Frustum, to: THREE.Vector3 | null) { super(); this.light = light; this.view = view; this.to = to; }
  override setFromProjectionMatrix(...a: Parameters<THREE.Frustum['setFromProjectionMatrix']>): this { if (this.light) Reach.now = this; return super.setFromProjectionMatrix(...a); }
  override intersectsSphere(s: THREE.Sphere): boolean { return super.intersectsSphere(s) && this.seen(s.center, s.radius); }
  seen(c: THREE.Vector3, radius: number): boolean {
    const r = radius + SLACK; let grow = 1;
    if (this.to) at.copy(c).addScaledVector(this.to, -Math.max(0, c.y + radius - FLOOR) / this.to.y); // down to the lowest ground
    else { const l = this.light.position, d = c.distanceTo(l); if (d <= r) return true; grow = Math.max(1, (this.light as THREE.PointLight).distance / d); at.copy(l).lerp(c, grow); }
    for (const p of this.view.planes) if (p.distanceToPoint(c) < -r && p.distanceToPoint(at) < -r * grow) return false;
    return true;
  }
}
/** Give a light's shadow such a volume. Call aim() once per frame, after the camera has moved. */
export function narrow(moon: THREE.DirectionalLight, moonDir: THREE.Vector3, hero: THREE.PointLight, camera: THREE.Camera): { aim(): void } {
  const view = new THREE.Frustum();
  for (const [l, to] of [[moon, moonDir], [hero, null]] as const) (l.shadow as unknown as { _frustum: THREE.Frustum })._frustum = new Reach(l, view, to);
  return { aim() { view.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); } };
}
