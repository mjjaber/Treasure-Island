import * as THREE from 'three';

const T = new THREE.Matrix4();
/**
 * The sun's shadow map is not drawn in every frame. In between it stays with the ship under our feet: fixed in the world, the
 * shadows of mast, rails and crew would lie a step behind on the deck and jump back again, thirty times a second.
 */
export class Pin {
  private map = new THREE.Matrix4(); private at = new THREE.Matrix4(); private ship: THREE.Matrix4 | null = null;
  /** The map has just been drawn with the matrix `m`. `ship`: where the ship under us is, always the same object for the same ship. */
  cast(m: THREE.Matrix4, ship: THREE.Matrix4 | null) { this.map.copy(m); this.ship = ship; if (ship) this.at.copy(ship); }
  /** A frame that uses the old map: `m` moves, rolls and pitches with the ship. */
  hold(m: THREE.Matrix4, ship: THREE.Matrix4 | null) { m.copy(this.map); if (ship && ship === this.ship) m.multiply(this.at).multiply(T.copy(ship).invert()); }
}
