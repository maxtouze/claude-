import * as X from "./engine.js"; const { THREE, FPS, W, H, renderer, renderStage, PASSES, clamp, E, prog } = X;
import { scenes } from "./scenes.js";
const Q = new URLSearchParams(location.search), out = document.getElementById("c"); out.width = +(Q.get("ow") || 1080); out.height = (out.width * 16) / 9; const c2 = out.getContext("2d"), K = out.width / 1080;
for (const [n, f, w] of [["Inter8", "Inter-800", "800"], ["Inter8", "Inter-600", "600"], ["Ops", "BlackOpsOne", "400"]]) { const ff = new FontFace(n, `url(/fonts/${f}.woff2)`, { weight: w }); document.fonts.add(await ff.load()); }
// minutage : chaque réplique dure le temps de se lire, plus une pause
const RATE = { hook: [1.02, 1.45], apres: [1, 1], galere: [1.1, 1.1], depot: [1, 1], algo: [1, 1], ancienne: [1, 1], modo: [1, 1], cout: [0.85, 1.1], escrow: [0.87, 1.1], amazonie: [0.95, 1.15], fin: [0.95, 1.2] }, RATE0 = [0.93, 1.3]; // [pendant une réplique, dans les silences]
function warp(cues, dur, [a, b]) { const h = 1 / 120, n = Math.ceil(dur / h), r = Array.from({ length: n + 1 }, (_, i) => (cues.some((q) => i * h > q.at - 0.05 && i * h < q.end) ? a : b)), w = 20, F = [0]; for (let i = 0; i < n; i++) { let s = 0, k = 0; for (let j = Math.max(0, i - w); j <= Math.min(n, i + w); j++) (s += r[j]), k++; F.push(F[i] + h / (s / k)); } const len = Math.round((F[n] * (dur / (n * h))) * FPS) / FPS, z = len / F[n]; for (let i = 0; i <= n; i++) F[i] *= z; const H = dur / n;
  return { len, F: (t) => { if (t >= dur) return len + (t - dur) / b; const u = Math.max(0, t) / H, i = Math.min(n - 1, Math.floor(u)); return F[i] + (F[i + 1] - F[i]) * (u - i) + Math.min(0, t); }, inv: (f) => { let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; F[m] <= f ? (lo = m) : (hi = m); } return (lo + (f - F[lo]) / (F[hi] - F[lo])) * H; } }; }
const only = Q.get("only"); let T = 0; const shots = [];
for (const s of scenes) { let t = s.lead ?? 0.1; const cues = (s.cues || []).map(([raw, hold = 0.2, o = {}]) => { const text = raw.replace(/« /g, '«\u00a0').replace(/ ([»?!:;€])/g, '\u00a0$1').replace(/(\d) (?=\d{3})/g, '$1\u00a0'); const n = text.replace(/[|█]/g, "").length, d = o.d ?? Math.max(1.0, 0.3 + n / (s.cps || 20.5)); const q = { text, at: t, end: t + d, ...o }; t += d + hold; return q; }); const dur = Math.round(Math.max(t, s.min || 0) * FPS) / FPS; const W_ = warp(cues, dur, RATE[s.key] || RATE0); const sh = { ...s, cues, dur, W: W_, from: T, to: T + W_.len }; if (!only || only.split(",").includes(s.key)) { shots.push(sh); T += W_.len; } }
const built = {};
function wrap(txt, max) { const out = []; for (const seg of txt.split("|")) { let l = ""; for (const w of seg.trim().split(" ")) { const n = l ? l + " " + w : w; if (c2.measureText(n).width > max && l) { out.push(l); l = w; } else l = n; } out.push(l); } return out; }
// équilibre : pages de 2 lignes au plus, lignes de longueurs voisines, jamais un mot seul
function paginate(text) { const bal = (words, k) => { if (k < 2) return [words.join(" ")]; const tot = words.join(" ").length, out = []; let l = [], n = 0; for (const w of words) { const cur = l.join(" ").length; if (out.length < k - 1 && l.length && n + cur + w.length / 2 > (tot * (out.length + 1)) / k) { out.push(l.join(" ")); n += cur + 1; l = []; } l.push(w); } out.push(l.join(" ")); return out; };
  const pages = []; for (const seg of text.split("|")) { const words = seg.trim().split(" "), n = wrap(seg, 930).length; const P = bal(words, Math.ceil(n / 2)); for (const p of P) { const m = Math.min(2, wrap(p, 930).length); let L = bal(p.split(" "), m); if (L.some((x) => c2.measureText(x).width > 980)) L = wrap(p, 930); pages.push(L); } } return pages; }
function subs(sh, t) {
  const q = sh.cues.find((q) => t >= q.at && t < q.end + 0.12); if (!q || !q.text) return;
  c2.save(); c2.scale(K, K); const size = 66; c2.font = `800 ${size}px Inter8`; c2.textAlign = "left"; c2.textBaseline = "middle"; c2.lineJoin = "round";
  // blocs de deux lignes au plus
  const pages = q.pages || (q.pages = paginate(q.text));
  const len = pages.map((p) => p.join(" ").length + 6), tot = len.reduce((a, b) => a + b, 0), u = clamp((t - q.at) / (q.end - q.at), 0, 0.9999) * tot; let i = 0, a = 0; while (u >= a + len[i]) a += len[i++];
  const p = pages[i], t0 = q.at + (a / tot) * (q.end - q.at), Y = sh.subY || 1420; let wi = 0;
  if (sh.subBg) { const w = Math.max(...p.map((l) => c2.measureText(l).width)) + 72, h = p.length * size * 1.2 + 34; c2.save(); c2.globalAlpha = 0.74 * prog(t, t0, 0.12); c2.fillStyle = "#0b0e12"; c2.beginPath(); c2.roundRect(540 - w / 2, Y - h / 2, w, h, 26); c2.fill(); c2.restore(); }
  p.forEach((l, j) => { let x = 540 - c2.measureText(l).width / 2; const y = Y + (j - (p.length - 1) / 2) * size * 1.2; for (const w of l.split(" ")) { const k = prog(t, t0 + wi * 0.035, 0.14); if (k > 0) { c2.save(); c2.globalAlpha = k; c2.translate(0, (1 - E.out(k)) * 16); if (/█/.test(w)) { c2.fillStyle = "#000"; const ww = c2.measureText(w).width; c2.fillRect(x - 4, y - 38, ww + 8, 74); } else { c2.shadowColor = "rgba(0,0,0,.55)"; c2.shadowBlur = 22 * K; c2.strokeStyle = "rgba(6,8,10,.82)"; c2.lineWidth = 13; c2.strokeText(w, x, y); c2.shadowBlur = 0; c2.fillStyle = "#fff"; c2.fillText(w, x, y); } c2.restore(); } x += c2.measureText(w + " ").width; wi++; } });
  c2.restore();
}
function seek(t) {
  t = clamp(t, 0, T - 1e-4); const sh = shots.find((s) => t < s.to) || shots[shots.length - 1], lt = sh.W.inv(t - sh.from), id = sh.set || sh.key;
  if (!built[id]) { for (const k in built) if (k !== id) { built[k].st.scene.traverse((o) => { if (o.shadow?.map) { o.shadow.map.dispose(); o.shadow.map = null; } }); delete built[k]; } built[id] = sh.build(); }
  const b = built[id], fn = b[sh.fn || "update"]; const cut = b.cutAt; renderStage(b.st, (x) => fn(x, sh.cues, sh.dur), lt, sh.n || PASSES, (sh.shutter ?? 0.5 / FPS) * 1.15);
  c2.drawImage(renderer.domElement, 0, 0, out.width, out.height); if (b.overlay) { c2.save(); c2.scale(K, K); b.overlay(c2, lt, sh.cues, sh.key); c2.restore(); } if (!sh.noSubs) subs(sh, lt);
}
window.FILM = { FPS, T, shots: shots.map((s) => ({ key: s.key, from: s.from, to: s.to, cues: s.cues.map((q) => ({ text: q.text, at: s.from + s.W.F(q.at), end: s.from + s.W.F(q.end) })), sfx: (typeof s.sfx === "function" ? s.sfx(s.cues, s.dur) : []).map(([n, a, v]) => [n, +(s.from + s.W.F(a)).toFixed(3), v === s.dur ? s.W.len : v ?? 1]), map: Array.from({ length: Math.ceil(s.dur * 10) + 1 }, (_, i) => +s.W.F(i / 10).toFixed(4)) })), seek, grab: (t, q = 0.93) => { seek(t); return out.toDataURL("image/jpeg", q); } };
window.ready = true;
