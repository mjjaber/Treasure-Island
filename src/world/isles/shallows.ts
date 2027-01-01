import { Isle } from '../isle';
/** Mothwing Atoll, Hushwater, Nobody's Inch, The Crumb, Last Biscuit, Spare Button. */
export const SHALLOWS: Record<string, Isle> = {
  "Nobody's Inch": {
    line: 'An inch of sand, and one chair to see it from.',
    build(i, t) {
      const p = t.find({ y: [1.2, 9], slope: 0.3, r: 3 }); if (!p) return; const q = t.site('chair', p.x, p.z, { yaw: 0.6, room: 3 });
      t.sight('chair', 'The Last Chair', 'Somebody carried a good chair all the way out here, and then left it.', q.x, q.z); t.spot({ x: q.x, z: q.z, r: 2, label: 'Sit down', icon: 'hand', deed: 'rest' }); t.lamp(q.x + 0.7, q.y + 1.1, q.z);
    },
  },
};
