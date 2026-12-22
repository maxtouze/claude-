// Sculpture : volumes implicites (SDF) fondus entre eux puis maillés (surface nets) : l'aspect plastique moulé des figurines.
import { THREE, clamp, lerp } from "./engine.js";
const L = Math.hypot;
export const S = {
  ball: (x, y, z, r) => (p) => L(p[0] - x, p[1] - y, p[2] - z) - r,
  ell: (x, y, z, a, b, c) => (p) => { const X = (p[0] - x) / a, Y = (p[1] - y) / b, Z = (p[2] - z) / c, k = L(X, Y, Z), g = L(X / a, Y / b, Z / c); return g < 1e-6 ? -Math.min(a, b, c) : (k * (k - 1)) / g; },
  cap: (a, b, r, r2 = r) => (p) => { const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2]; const h = clamp((px * ax + py * ay + pz * az) / (ax * ax + ay * ay + az * az)); return L(px - ax * h, py - ay * h, pz - az * h) - lerp(r, r2, h); },
  box: (x, y, z, a, b, c, r = 0.02, rx = 0, rz = 0) => { const cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz); return (p) => { let X = p[0] - x, Y = p[1] - y, Z = p[2] - z; let t = X * cz + Y * sz; Y = -X * sz + Y * cz; X = t; t = Y * cx + Z * sx; Z = -Y * sx + Z * cx; Y = t; const qx = Math.abs(X) - a + r, qy = Math.abs(Y) - b + r, qz = Math.abs(Z) - c + r; return L(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; }; },
  cyl: (x, y, z, R, h, r = 0.02, sx = 1) => (p) => { const q = L((p[0] - x) / sx, p[2] - z) - R + r, w = Math.abs(p[1] - y) - h + r; return L(Math.max(q, 0), Math.max(w, 0)) + Math.min(Math.max(q, w), 0) - r; },
  tor: (x, y, z, R, r, sx = 1) => (p) => L(L((p[0] - x) / sx, p[2] - z) - R, p[1] - y) - r,
};
export const U = (k, ...f) => (p) => { let d = f[0](p); for (let i = 1; i < f.length; i++) { const e = f[i](p); if (k > 0) { const h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; } else d = Math.min(d, e); } return d; };
export const sub = (a, b, k = 0.02) => (p) => { const d = a(p), e = -b(p), h = Math.max(k - Math.abs(d - e), 0) / k; return Math.max(d, e) + h * h * k * 0.25; };
export const inter = (a, b) => (p) => Math.max(a(p), b(p));
export const mirX = (f) => (p) => f([Math.abs(p[0]), p[1], p[2]]);
export function mesh(f, min, max, step) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / step) + 1), [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  const p = [0, 0, 0];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { p[0] = min[0] + i * step; p[1] = min[1] + j * step; p[2] = min[2] + k * step; v[id(i, j, k)] = f(p); }
  const cell = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], Ed = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const w = C.map((c) => v[id(i + c[0], j + c[1], k + c[2])]); let s = 0; for (const x of w) if (x < 0) s++; if (!s || s === 8) continue;
    let X = 0, Y = 0, Z = 0, m = 0;
    for (const [a, b] of Ed) if (w[a] < 0 !== w[b] < 0) { const t = w[a] / (w[a] - w[b]); X += lerp(C[a][0], C[b][0], t); Y += lerp(C[a][1], C[b][1], t); Z += lerp(C[a][2], C[b][2], t); m++; }
    cell[id(i, j, k)] = P.length / 3; P.push(min[0] + (i + X / m) * step, min[1] + (j + Y / m) * step, min[2] + (k + Z / m) * step);
  }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[id(i, j, k)] < 0;
    if (s !== v[id(i + 1, j, k)] < 0) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], s);
    if (s !== v[id(i, j + 1, k)] < 0) quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], s);
    if (s !== v[id(i, j, k + 1)] < 0) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], s);
  }
  const N = new Float32Array(P.length), e = step * 0.4;
  for (let q = 0; q < P.length; q += 3) { const [x, y, z] = [P[q], P[q + 1], P[q + 2]]; let a = f([x + e, y, z]) - f([x - e, y, z]), b = f([x, y + e, z]) - f([x, y - e, z]), c = f([x, y, z + e]) - f([x, y, z - e]); const l = L(a, b, c) || 1; N[q] = a / l; N[q + 1] = b / l; N[q + 2] = c / l; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setIndex(I); return g;
}
const memo = {}; export const cached = (k, f) => memo[k] || (memo[k] = f());
