// Shared traffic-light cycle. Used by the road decorations (visual lamp color) and by
// the decorative car traffic (cars stop at a red light), so both always agree.
//
// Timeline per intersection (offset so intersections are not synchronized):
//   0 .. 5s   horizontal green   (vertical red)
//   5 .. 6s   horizontal yellow  (vertical red)
//   6 .. 11s  vertical green     (horizontal red)
//   11.. 12s  vertical yellow    (horizontal red)

export const TRAFFIC_CYCLE = 12;

export function trafficOffset(tx, ty) {
  return ((tx * 3.7 + ty * 5.3) % TRAFFIC_CYCLE + TRAFFIC_CYCLE) % TRAFFIC_CYCLE;
}

// axis: 'h' (east-west traffic) or 'v' (north-south traffic).
// Returns 'green' | 'yellow' | 'red'.
export function trafficState(nowMs, tx, ty, axis) {
  const t = ((nowMs / 1000) + trafficOffset(tx, ty)) % TRAFFIC_CYCLE;
  const horizontal = t < 5 ? 'green' : t < 6 ? 'yellow' : 'red';
  if (axis === 'h') return horizontal;
  if (t < 6) return 'red';
  return t < 11 ? 'green' : 'yellow';
}

// Frame index for the 3-frame animation-kit sprite (0 = red, 1 = yellow, 2 = green).
export function trafficFrame(state) {
  return state === 'red' ? 0 : state === 'yellow' ? 1 : 2;
}
