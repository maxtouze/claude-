// Les petits soldats : corps moulé, tête et bras articulés, yeux peints, socle.
import { THREE, mat, clamp, lerp, prog, E, rng } from "./engine.js";
import { S, U, sub, mesh, mirX, cached, inter } from "./sculpt.js";
const sm = (a, b, k = 0.025) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const legs = () => {
  const fold = (p, y) => 0.0045 * Math.sin(p[1] * 46 + p[0] * 26 + p[2] * 17 + Math.sin(p[1] * 13 + p[2] * 9) * 2 + y) * (0.6 + 0.4 * Math.sin(p[1] * 11));
  const leg = U(0.05, S.cap([0.11, 0.84, 0], [0.145, 0.5, 0.035], 0.115, 0.095), S.cap([0.145, 0.5, 0.035], [0.155, 0.24, -0.01], 0.092, 0.085), S.ell(0.147, 0.51, 0.1, 0.07, 0.085, 0.045));
  const boot = U(0.03, S.cap([0.155, 0.27, -0.01], [0.155, 0.15, -0.01], 0.083, 0.08), S.ell(0.165, 0.115, 0.075, 0.082, 0.065, 0.165), S.box(0.165, 0.075, 0.055, 0.085, 0.022, 0.17, 0.02), S.tor(0.155, 0.28, -0.01, 0.075, 0.018));
  return mirX((p) => Math.min(leg(p) + fold(p, 0), boot(p)));
};
const base = () => { const c = S.cyl(0, 0.035, 0.03, 0.4, 0.035, 0.025, 1.12); return (p) => c(p) + 0.004 * Math.sin(p[0] * 31) * Math.sin(p[2] * 27); };
function bodyGeo({ vest, skirt, coat, step = 0.0215 }) {
  return cached(`body${!!vest}${!!skirt}${!!coat}`, () => {
    let torso = U(0.07, S.ell(0, 1.2, 0, 0.225, 0.2, 0.145), S.ell(0, 0.95, 0, 0.175, 0.17, 0.125), S.cap([-0.17, 1.31, 0], [0.17, 1.31, 0], 0.085), S.cap([0, 1.33, 0], [0, 1.47, 0.01], 0.075));
    const belt = S.cyl(0, 0.88, 0, 0.17, 0.03, 0.012, 1.18), buckle = S.box(0, 0.88, 0.17, 0.04, 0.034, 0.02, 0.01);
    let f = U(0.03, torso, U(0, belt, buckle));
    const shirt = mirX(U(0.01, S.box(0.1, 1.2, 0.135, 0.055, 0.06, 0.02, 0.012), S.box(0.1, 1.25, 0.145, 0.06, 0.016, 0.02, 0.01)));
    if (vest) {
      const plate = U(0.02, S.box(0, 1.16, 0.13, 0.17, 0.19, 0.05, 0.035), S.box(0, 1.16, -0.13, 0.17, 0.19, 0.045, 0.035), S.box(0, 1.06, 0, 0.225, 0.08, 0.13, 0.05));
      const strap = mirX(S.cap([0.12, 1.3, 0.13], [0.125, 1.41, 0], 0.04)), strap2 = mirX(S.cap([0.12, 1.3, -0.13], [0.125, 1.41, 0], 0.04));
      const pou = (x) => U(0.008, S.box(x, 1.05, 0.2, 0.048, 0.085, 0.032, 0.014), S.box(x, 1.1, 0.215, 0.052, 0.035, 0.028, 0.012));
      const mol = (y) => S.box(0, y, 0.182, 0.15, 0.011, 0.008, 0.004);
      const radio = U(0.01, S.box(-0.19, 1.24, 0.11, 0.035, 0.08, 0.03, 0.01), S.cap([-0.2, 1.3, 0.11], [-0.215, 1.5, 0.1], 0.009));
      f = U(0.012, f, plate, U(0.02, strap, strap2), pou(0), pou(-0.108), pou(0.108), mol(1.19), mol(1.235), mol(1.28), radio);
    } else if (!skirt && !coat) f = U(0.012, f, shirt);
    if (skirt) { const sk = (p) => { const y = clamp((0.92 - p[1]) / 0.42), R = lerp(0.18, 0.25, y); return Math.max(Math.hypot(p[0] / 1.05, p[2]) - R, Math.abs(p[1] - 0.7) - 0.22) * 0.8; }; const lap = mirX(S.box(0.06, 1.2, 0.14, 0.05, 0.13, 0.022, 0.015, 0, -0.35)); f = U(0.03, U(0.012, f, lap), sk); }
    if (coat) { const ck = (p) => { const y = clamp((1.3 - p[1]) / 1.0), R = lerp(0.19, 0.3, y); return (Math.max(Math.hypot(p[0] / 1.1, p[2]) - R - 0.008 * Math.sin(Math.atan2(p[0], p[2]) * 9) * y, Math.abs(p[1] - 0.78) - 0.52)) * 0.8; }; f = U(0.04, f, ck, S.tor(0, 1.42, 0, 0.12, 0.05)); }
    const all = U(0.02, U(0.03, f, legs()), base());
    return mesh(all, [-0.5, -0.02, -0.42], [0.5, 1.6, 0.48], step);
  });
}
function headGeo(kind) {
  return cached("head" + kind, () => {
    // origine : base du crâne
    let h = U(0.05, S.ell(0, 0.2, 0, 0.165, 0.19, 0.175), S.ell(0, 0.09, 0.045, 0.115, 0.095, 0.115), S.cap([0, 0.02, 0], [0, -0.06, -0.005], 0.078));
    h = U(0.035, h, S.ell(0, 0.16, 0.185, 0.03, 0.045, 0.035), mirX(S.ell(0.17, 0.175, -0.01, 0.028, 0.05, 0.035)));
    h = U(0.03, h, mirX(S.cap([0.03, 0.262, 0.155], [0.115, 0.268, 0.125], 0.017))); // arcade
    h = sub(h, mirX(S.ell(0.068, 0.212, 0.19, 0.045, 0.034, 0.045)), 0.03);
    h = U(0.02, h, S.cap([-0.03, 0.068, 0.148], [0.03, 0.068, 0.148], 0.015)); // lèvre
    const hollow = (o, i) => sub(o, i, 0.01);
    if (kind === "helmet") {
      const sh = (p) => { const o = U(0.03, S.ell(0, 0.27, -0.01, 0.235, 0.205, 0.25), S.tor(0, 0.225, 0.0, 0.225, 0.022)); return sm(o(p), 0.2 - 0.12 * clamp((-p[2] - 0.02) * 4) - p[1] + (p[2] > 0 ? 0.045 * clamp(p[2] * 6) : 0)); };
      const rail = mirX(S.box(0.235, 0.29, -0.01, 0.014, 0.022, 0.09, 0.008)), nvg = S.box(0, 0.38, 0.215, 0.04, 0.035, 0.022, 0.01, -0.35);
      const str = mirX(U(0.01, S.cap([0.175, 0.2, 0.05], [0.115, 0.03, 0.06], 0.019), S.cap([0.115, 0.03, 0.06], [0, -0.01, 0.12], 0.019)));
      h = U(0.008, h, U(0.008, sh, rail, nvg), str);
    } else if (kind === "beret") {
      const b = U(0.06, S.ell(-0.05, 0.36, 0.0, 0.235, 0.055, 0.215), S.ell(0, 0.3, 0, 0.185, 0.06, 0.19)); h = U(0.012, h, b, S.tor(0, 0.285, 0, 0.175, 0.018, 0.96), S.box(0.09, 0.335, 0.165, 0.03, 0.035, 0.015, 0.012));
    } else if (kind === "bun") {
      const hair = (p) => { const o = U(0.05, S.ell(0, 0.24, -0.02, 0.19, 0.185, 0.19), S.ball(0, 0.42, -0.09, 0.085)); return sm(o(p) + 0.003 * Math.sin(p[0] * 60), Math.min(p[2] * 0.9 - 0.05 + (0.29 - p[1]) * 0.9, 10) * 0.7); };
      h = U(0.012, h, hair);
    } else if (kind === "cap") {
      const c = (p) => sm(S.ell(0, 0.26, -0.005, 0.2, 0.18, 0.2)(p), 0.265 - p[1]); h = U(0.012, h, c, S.box(0, 0.275, 0.24, 0.13, 0.012, 0.09, 0.011, 0.12), S.ball(0, 0.44, 0, 0.018));
    } else if (kind === "hood") {
      const o = U(0.05, S.ell(0, 0.22, -0.02, 0.23, 0.25, 0.235), S.ell(0, 0.02, 0, 0.2, 0.09, 0.17)); h = hollow(o, S.ell(0, 0.19, 0.17, 0.145, 0.175, 0.2));
    } else if (kind === "hockey") {
      const c = (p) => sm(U(0.03, S.ell(0, 0.27, -0.02, 0.215, 0.19, 0.23), S.box(0, 0.4, -0.02, 0.05, 0.04, 0.17, 0.03))(p), 0.2 - p[1] + 0.09 * clamp(p[2] * 5)); h = U(0.01, h, c);
    } else if (kind === "short") { const c = (p) => sm(S.ell(0, 0.225, -0.02, 0.182, 0.19, 0.19)(p) + 0.004 * Math.sin(p[0] * 90) * Math.sin(p[2] * 80), Math.min(p[2] - 0.05 + (0.3 - p[1]) * 0.9, 10) * 0.7); h = U(0.012, h, c); }
    return mesh(h, [-0.33, -0.16, -0.32], [0.33, 0.55, 0.38], 0.0122);
  });
}
const upGeo = () => cached("up", () => mesh(U(0.03, S.ball(0, 0, 0, 0.09), (p) => S.cap([0, 0, 0], [0, -0.3, 0], 0.082, 0.066)(p) + 0.003 * Math.sin(p[1] * 45 + p[0] * 40)), [-0.12, -0.4, -0.12], [0.12, 0.12, 0.12], 0.018));
const foGeo = () => cached("fo", () => mesh(U(0.02, (p) => S.cap([0, 0, 0], [0, -0.22, 0], 0.068, 0.055)(p) + 0.003 * Math.sin(p[1] * 50 + p[2] * 30), S.tor(0, -0.23, 0, 0.048, 0.016), U(0.02, S.ell(0, -0.315, 0, 0.045, 0.062, 0.055), S.cap([0.025, -0.28, 0.035], [0.035, -0.325, 0.062], 0.019), S.box(0, -0.35, 0.015, 0.04, 0.035, 0.038, 0.02))), [-0.12, -0.42, -0.12], [0.12, 0.1, 0.14], 0.0155));

export const beretGeo = () => cached("beretProp", () => mesh(U(0.012, U(0.06, S.ell(-0.05, 0.36, 0.0, 0.235, 0.055, 0.215), S.ell(0, 0.3, 0, 0.185, 0.06, 0.19)), S.tor(0, 0.285, 0, 0.175, 0.018, 0.96), S.box(0.09, 0.335, 0.165, 0.03, 0.035, 0.015, 0.012)), [-0.33, 0.2, -0.32], [0.33, 0.48, 0.32], 0.0122));
export const OLIVE = 0x4b5a2a, TAN = 0xa88a5c, NAVY = 0x25384f, GREY = 0x6d7378, BLUEG = 0x5b7a92, BLACKP = 0x1c1d20, MAROON = 0x5c1f25, SAND = 0xb99a68;
const UP = 0.3, FO = 0.31;
export function fig(o = {}) {
  const { color = OLIVE, head = "helmet", vest = false, skirt = false, coat = false, s = 1 } = o;
  const g = new THREE.Group(); g.scale.setScalar(s);
  const m = mat(color, { rough: 0.38, wear: 0.16, bump: 0.35, dust: 0.12 }); g.userData.m = m;
  const hm = o.headColor ? mat(o.headColor, { rough: 0.4, wear: 0.16, bump: 0.35 }) : m;
  const add = (p, geo, mm = m) => { const x = new THREE.Mesh(geo, mm); x.castShadow = x.receiveShadow = true; p.add(x); return x; };
  const tilt = new THREE.Group(); g.add(tilt); // tout le jouet bascule autour de son socle
  add(tilt, bodyGeo({ vest, skirt, coat }));
  const hd = new THREE.Group(); hd.position.set(0, 1.485, 0.01); tilt.add(hd); add(hd, headGeo(head), hm);
  // yeux peints
  const eyes = new THREE.Group(); hd.add(eyes);
  const wM = mat(0xe9e6dc, { rough: 0.25, wear: 0.05, bump: 0 }), bM = mat(0x0a0a0c, { rough: 0.15, wear: 0, bump: 0, dust: 0 });
  const lids = [], pups = [], lm = mat(o.headColor || color, { rough: 0.38, wear: 0.05, bump: 0.1, dust: 0 });
  for (const sx of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(0.068 * sx, 0.208, 0.139); eyes.add(e);
    const b = add(e, cached("eye", () => new THREE.SphereGeometry(0.038, 20, 14)), wM); b.scale.set(1.12, 0.92, 0.7);
    const pv = new THREE.Group(); e.add(pv); const p = add(pv, cached("pup", () => new THREE.SphereGeometry(0.0195, 14, 10)), bM); p.position.set(0, 0, 0.022); p.scale.z = 0.5; pups.push(pv);
    const lid = add(e, cached("lid", () => new THREE.SphereGeometry(0.0415, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2)), lm); lid.scale.set(1.14, 0.96, 0.76); lids.push(lid);
  }
  const mouth = add(hd, cached("mouth", () => { const q = new THREE.CapsuleGeometry(0.0055, 0.06, 4, 8); q.rotateZ(Math.PI / 2); return q; }), bM); mouth.position.set(0, 0.078, 0.166);
  const arms = {};
  for (const [k, sx] of [["R", -1], ["L", 1]]) { const u = new THREE.Group(); u.position.set(0.255 * sx, 1.31, 0); tilt.add(u); add(u, upGeo()); const f = new THREE.Group(); f.position.y = -UP; u.add(f); add(f, foGeo()); const hand = new THREE.Group(); hand.position.set(0, -FO, 0.02); f.add(hand); arms[k] = { u, f, hand, sx }; }
  Object.assign(g, {
    tilt, hd, eyes, arms, mouth, mat: m, hmat: hm,
    // main vers un point (repère de la figurine)
    reach(k, x, y, z, pole = 0.25) {
      const a = arms[k], from = a.u.position, d = V(x, y, z).sub(from), D = clamp(d.length(), 0.1, UP + FO - 0.005); d.normalize();
      const pv = V(a.sx * pole, -1, -0.45).normalize(); const n = pv.clone().sub(d.clone().multiplyScalar(pv.dot(d))).normalize();
      const ca = clamp((UP * UP + D * D - FO * FO) / (2 * UP * D), -1, 1), sa = Math.sqrt(1 - ca * ca);
      const elbow = d.clone().multiplyScalar(UP * ca).add(n.clone().multiplyScalar(UP * sa)), wrist = d.clone().multiplyScalar(D);
      const q = (dir, fw) => { const Y = dir.clone().negate().normalize(), X = V().crossVectors(Y, fw).normalize(), Z = V().crossVectors(X, Y); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); };
      const fw = Math.abs(d.z) > 0.9 ? V(0, 1, 0) : V(0, 0, 1);
      const qu = q(elbow, fw), qf = q(wrist.clone().sub(elbow), fw); a.u.quaternion.copy(qu); a.f.quaternion.copy(qu.clone().invert().multiply(qf)); return g;
    },
    rest() { g.reach("L", 0.33, 0.78, 0.05); g.reach("R", -0.33, 0.78, 0.05); return g; },
    // paupière 0 = ouvert, 1 = fermé ; regard x,y
    face({ lid = 0.42, x = 0, y = 0, tilt: tl = 0 } = {}) { lids.forEach((l, i) => { l.rotation.set(lerp(-0.62, 1.45, lid), 0, (i ? -1 : 1) * tl); }); pups.forEach((p) => { p.rotation.set(-y * 0.5, x * 0.55, 0); }); return g; },
    head(yaw = 0, pitch = 0, roll = 0) { hd.rotation.set(pitch, yaw, roll, "YXZ"); return g; },
    at(x, y, z, ry = 0) { g.position.set(x, y, z); g.rotation.y = ry; return g; },
    // déplacement de petit soldat : il se dandine sur son socle
    hop(t, a, b, t0, t1, o2 = {}) { const n = o2.n || Math.max(1, Math.round((t1 - t0) * 3.6)), k = prog(t, t0, t1 - t0), ph = k * n, on = k > 0 && k < 1, u = ph % 1; g.position.set(lerp(a[0], b[0], (Math.floor(ph) + E.io(u)) / n), lerp(a[1], b[1], k) + (on ? Math.sin(u * Math.PI) * (o2.h ?? 0.1) : 0), lerp(a[2], b[2], (Math.floor(ph) + E.io(u)) / n)); if (o2.turn !== false && (a[0] !== b[0] || a[2] !== b[2])) g.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]); const sd = Math.floor(ph) % 2 ? 1 : -1; tilt.rotation.set(on ? 0.06 : 0, on ? sd * 0.14 * Math.sin(u * Math.PI) : 0, on ? sd * Math.sin(u * Math.PI) * 0.12 : 0); return g; },
  });
  g.rest().face();
  return g;
}
// foule : géométrie fusionnée légère, instanciée
export function crowdGeo(kind = "helmet", vest = true) {
  return cached("crowd" + kind + vest, () => {
    const h = S.ell(0, 1.75, 0, 0.23, 0.2, 0.24), f = U(0.04, S.ell(0, 1.2, 0, 0.25, 0.22, 0.17), S.box(0, 1.16, 0.08, 0.17, 0.18, 0.14, 0.04), mirX(S.cap([0.11, 0.85, 0], [0.15, 0.12, 0.02], 0.11, 0.09)), S.ell(0, 1.62, 0.02, 0.16, 0.18, 0.17), (p) => Math.max(h(p), 1.7 - p[1]), S.cyl(0, 0.035, 0.03, 0.4, 0.035, 0.02, 1.1), mirX(U(0.03, S.cap([0.27, 1.32, 0], [0.3, 1.02, 0.06], 0.08), S.cap([0.3, 1.02, 0.06], [0.1, 1.06, 0.28], 0.065))), S.cap([-0.22, 0.95, 0.3], [0.24, 1.25, 0.3], 0.035));
    return mesh(f, [-0.5, -0.03, -0.4], [0.5, 2.02, 0.48], kind === "lo" ? 0.085 : 0.045);
  });
}
