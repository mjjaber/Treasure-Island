import type * as THREE from 'three';
import { SPECIES } from '../world/fish';
import { fishGeo } from './creatures';
/** Model of one species, 1 unit long, nose towards -z, centred. Vertex colour alpha = glow. Cached. */
export function speciesGeo(id: number): THREE.BufferGeometry { return fishGeo(SPECIES[id].id); }
