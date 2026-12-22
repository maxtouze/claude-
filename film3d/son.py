# Bande-son du film 3D, entièrement synthétisée (aucun échantillon, aucun droit). python3 son.py info.json sortie.wav
import json, sys, wave
import numpy as np
SR = 44100; info = json.load(open(sys.argv[1])); T = info["T"] + 0.3; N = int(T * SR); rs = np.random.default_rng(7)
fx = np.zeros((N, 2)); mu = np.zeros((N, 2)); rev = np.zeros(N)
tt = lambda d: np.arange(int(d * SR)) / SR
def ex(d, k): return np.exp(-tt(d) * k)
def nz(d, lo=20, hi=16000):
    n = max(int(d * SR), 8); f = np.fft.rfftfreq(n, 1 / SR); X = np.fft.rfft(rs.standard_normal(n)); X *= 1 / (1 + (np.maximum(lo, 1) / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4); y = np.fft.irfft(X, n); return y / (np.std(y) + 1e-9) * 0.3
def sw(f0, f1, d, p=1.0):
    t = tt(d); f = f0 * (f1 / f0) ** ((t / d) ** p); return np.sin(2 * np.pi * np.cumsum(f) / SR)
def put(b, t, y, g=1.0, pan=0.0, wet=0.0):
    i = int(t * SR); y = np.array(y, float); k = min(200, len(y) // 4); y[:20] *= np.linspace(0, 1, 20); y[-k:] *= np.linspace(1, 0, k); y = y[: max(0, N - i)]
    if i < 0 or not len(y): return
    b[i:i + len(y), 0] += y * g * (1 - max(0, pan)); b[i:i + len(y), 1] += y * g * (1 + min(0, pan)); rev[i:i + len(y)] += y * g * wet
def fade(y, a, r):
    e = np.ones(len(y)); a = min(int(a * SR), len(y)); r = min(max(1, int(r * SR)), len(y)); e[:a] = np.linspace(0, 1, a) ** 2; e[-r:] *= np.linspace(1, 0, r) ** 1.5; return y * e
def tok(g=1, f=620): return (np.sin(2 * np.pi * f * tt(.09)) * ex(.09, 60) + nz(.09, 1500, 6000) * ex(.09, 120) * .8) * g      # figurine plastique
def thud(f=75, d=.45, k=9): return np.tanh((sw(f * 2.4, f, d, .35) * ex(d, k) * 1.3 + nz(d, 60, 900) * ex(d, 22) * .7) * 1.3)
def metal(fs, d, k): return sum(np.sin(2 * np.pi * f * tt(d) + i) * np.exp(-tt(d) * k * (1 + i * .35)) for i, f in enumerate(fs)) / len(fs) * 2
def boom():
    d = 3.2; return np.tanh((sw(110, 26, d, .3) * ex(d, 1.5) * 1.5 + nz(d, 25, 700) * ex(d, 1.8) * 1.4 + nz(d, 800, 9000) * ex(d, 7) * .9) * 1.8)
def play(n, t, g):
    P = lambda y, v, pan=0, wet=.12: put(fx, t, y, v * g, pan, wet); r = lambda a, b: rs.uniform(a, b)
    if n == "click": P(nz(.04, 1500, 9000) * ex(.04, 110), .5, 0, .5)
    elif n == "hum": P(fade(sum(np.sin(2 * np.pi * 100 * k * tt(5.5)) / k for k in (1, 2, 3)), .2, 2), .035)
    elif n in ("step", "lamp"):
        if n == "step": P(tok(1, r(480, 700)), .3, r(-.3, .3), .3)
        else: P(thud(60, .5) + np.pad(nz(.05, 1200, 7000) * ex(.05, 70), (0, int(.5 * SR) - int(.05 * SR))), .75, 0, .6)
    elif n == "clank": P(metal([310, 742, 1190, 1833], .9, 7) + np.pad(thud(90, .3), (0, int(.9 * SR) - int(.3 * SR))), .55, 0, .3)
    elif n == "alarm": y = np.sign(np.sin(2 * np.pi * np.where((tt(1.15) * 5) % 1 < .5, 880, 660) * tt(1.15))) * .25; P(np.convolve(fade(y, .01, .15), np.ones(14) / 14, "same"), .3, .1)
    elif n == "rocket": d = 2.75; P(nz(d, 90, 3000) * np.linspace(.08, 1, int(d * SR)) ** 1.8 + sw(170, 420, d) * .14, .85)
    elif n == "slow": P(fade(sw(180, 38, .62, .5), .01, .1), .5); [put(fx, t + .1 + i * .2, thud(46, .18), .7) for i in range(2)]
    elif n == "boom": P(boom(), 1.0, 0, .35); [put(fx, t + .15 + r(0, 1.2), metal([r(2500, 6500), r(3000, 8000)], .35, 16), .1, r(-.8, .8), .4) for _ in range(38)]
    elif n == "ring": P(fade(np.sin(2 * np.pi * 3900 * tt(3.4)) * ex(3.4, .9), .01, 1), .05); P(fade(nz(4, 40, 260), .2, 2.5), .16)
    elif n == "bip": P(fade(np.sin(2 * np.pi * 1000 * tt(.95)), .004, .01), .17)
    elif n == "sea": d = max(1, g); y = fade(nz(d, 60, 700) * (.6 + .4 * np.sin(2 * np.pi * tt(d) / 1.7)) + nz(d, 1800, 7000) * .25, .1, .5); put(fx, t, y, .3)
    elif n == "drum": P(thud(58, .6, 7), .85, 0, .3); put(fx, t + .28, fade(nz(.4, 500, 3000), .15, .2), .12)
    elif n == "thunder": P(fade(nz(2.6, 25, 420), .03, 2) * (1 + .5 * np.sin(tt(2.6) * 23)), .75, 0, .4)
    elif n == "neon": P(np.concatenate([nz(.05, 2000, 9000), np.zeros(1800), nz(.07, 2000, 9000)]), .3); put(fx, t + .15, fade(np.sign(np.sin(2 * np.pi * 120 * tt(1.0))), .02, .7), .035)
    elif n == "door": P(fade(nz(1.0, 90, 700) * (1 + np.sin(tt(1.0) * 95)), .2, .3), .3, -.3, .4)
    elif n in ("crash", "trash"): P(metal([r(380, 700), r(900, 1500), r(1700, 2900), r(3100, 4800)], .7, 9) + nz(.7, 700, 9000) * ex(.7, 11) * .8 + np.pad(thud(80, .3), (0, int(.7 * SR) - int(.3 * SR))), .5, r(-.5, .5), .3)
    elif n == "whoosh": P(fade(nz(.45, 350, 3800), .24, .2), .3, r(-.3, .3))
    elif n in ("ping", "tap", "blip"): f = {"ping": 1568, "tap": 1175, "blip": 780 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][int(round((t * 7.7) % 8)) % 8] / 12)}[n]; P(metal([f, f * 2, f * 3.01], .6, 9), .24, 0, .4)
    elif n in ("slam", "stamp", "stampS", "punch"): P(thud({"stamp": 52, "stampS": 95}.get(n, 68), .5, 10) + np.pad(nz(.06, 900, 6000) * ex(.06, 50), (0, int(.5 * SR) - int(.06 * SR))), {"stamp": 1, "stampS": .5}.get(n, .75), 0, .25)
    elif n == "flash": P(nz(.12, 2500, 14000) * ex(.12, 35), .5); put(fx, t + .05, fade(sw(2500, 9000, .7), .02, .5), .025)
    elif n == "flutter": P(nz(1.1, 600, 3500) * (np.sin(2 * np.pi * 17 * tt(1.1)) > .2) * ex(1.1, 1.6), .16, .4)
    elif n in ("psst", "breath"): P(fade(nz(.42 if n == "psst" else .8, 3500 if n == "psst" else 500, 11000 if n == "psst" else 2600), .1, .25), .24, r(-.5, .5) if n == "psst" else 0)
    elif n in ("bill", "cardboard"): P(nz(.24, 1100, 8000) * (.5 + .5 * np.sin(tt(.24) * 190)) * ex(.24, 9), .34, r(-.3, .3))
    elif n in ("zip", "unlock"): P(fade(sw(300, 2600, .16) * .4 + nz(.16, 1500, 8000) * .4, .02, .05), .3)
    elif n == "wind": d = 2.9; P(fade(nz(d, 250, 900) * (.6 + .4 * np.sin(2 * np.pi * tt(d) * .8)), .4, .9), .38)
    elif n == "snap": P(nz(.09, 1800, 9000) * ex(.09, 60) + sw(2300, 1500, .09) * ex(.09, 50) * .6, .7, 0, .8)
    elif n == "march": [put(fx, t + i * .1, thud(62, .16, 20), .35 + .02 * i, r(-.5, .5)) for i in range(22)]
    elif n == "heli": d = 4.4; P(fade(nz(d, 50, 900) * np.maximum(0, np.sin(2 * np.pi * 11 * tt(d))) ** 2, 1.0, 1.3), .42)
    elif n == "slamBig": P(boom()[: int(2.2 * SR)], .9, 0, .4); P(metal([155, 233, 310, 466], 2.4, 1.6), .35, 0, .5)
    elif n == "belt": d = 5.9; P(fade(nz(d, 90, 420) * (.7 + .3 * np.sign(np.sin(2 * np.pi * 4.5 * tt(d)))), .1, .3), .13)
    elif n == "fall": P(fade(sw(1500, 420, .5), .05, .1), .09); P(fade(nz(.5, 500, 3000), .3, .1), .16)
    elif n == "fallTone": P(fade(np.sign(sw(700, 90, .62)) * .3, .01, .05), .22)
    elif n == "thud": P(thud(66, .5), .8, 0, .3)
    elif n == "cash": P(metal([2093, 2637, 4186], 1.0, 5), .3, 0, .5); put(fx, t + .09, metal([2637, 3520, 5274], 1.0, 5), .25)
    elif n == "pop": P(sw(300, 950, .08) * ex(.08, 25) + nz(.08, 900, 7000) * ex(.08, 55), .6, 0, .3)
    elif n == "horn": y = np.sign(np.sin(2 * np.pi * (430 + 9 * np.sin(tt(.75) * 42)) * tt(.75))); P(np.convolve(fade(y, .03, .2), np.ones(12) / 12, "same"), .065)
    elif n == "riser": P(fade(nz(1.9, 300, 5000), 1.6, .15) + fade(sw(110, 440, 1.9), 1.5, .2) * .3, .3)
    elif n.startswith("star"): f = 1046.5 * 2 ** ([0, 4, 7, 12, 16][int(n[4])] / 12); P(metal([f, f * 2.0, f * 3.0], 1.2, 4), .3, (int(n[4]) - 2) * .25, .6)
    elif n == "crowd": d = 8.3; P(fade(nz(d, 350, 1700) * (.8 + .2 * np.sin(tt(d) * 5)), .2, .5), .16)
    elif n == "skate": [put(fx, t + i * .33, fade(nz(.26, 2200, 9000), .05, .16), .2, (-1) ** i * .3) for i in range(9)]
    elif n == "shot": P(tok(1, 340) * 2 + nz(.09, 700, 6000) * ex(.09, 60), .9, 0, .5); put(fx, t, fade(nz(.6, 500, 3500), .4, .1), .3)
    elif n == "goal": P(fade(sum(np.sign(np.sin(2 * np.pi * f * tt(1.3))) for f in (233, 294, 349)) * .12, .03, .4), .3, 0, .3); P(fade(nz(2.4, 500, 2600), .12, 1.7), .4)
    elif n == "jungle":
        d = max(1, g); put(fx, t, fade(nz(d, 4200, 7500) * (.6 + .4 * np.sin(2 * np.pi * 13 * tt(d))), .5, .6), .035)
        for i in range(int(d * 1.6)): f = r(1700, 3400); put(fx, t + r(0, d - .5), fade(sw(f, f * r(.7, 1.4), r(.08, .2)), .02, .05), .05, r(-.9, .9), .8)
    elif n == "shine": P(sum(np.pad(metal([f, f * 2], 1.3, 3), (int(i * .06 * SR), int((5 - i) * .06 * SR))) for i, f in enumerate([784, 988, 1175, 1568, 1976])), .1, 0, .7)
    else: print("son inconnu", n)
ST = {}
for s in info["shots"]:
    ST[s["key"]] = (s["from"], s["to"])
    for e in s.get("sfx", []):
        n, t = e[0], e[1]; play(n, t, e[2] if len(e) > 2 else 1)
# le gain des nappes longues (mer, jungle) est leur durée : on ne multiplie pas
# ---------- musique : 96 à la noire, marche discrète en ré mineur, majeure à partir de l'Amazonie
hz = lambda m: 440 * 2 ** ((m - 69) / 12); BT = 60 / 96; BAR = BT * 4
def pluck(m, d=.5, k=7): t = tt(d); return (np.sin(2 * np.pi * hz(m) * t) + .35 * np.sin(4 * np.pi * hz(m) * t) + .15 * np.sin(6 * np.pi * hz(m) * t)) * np.exp(-t * k)
def pad(ms, d): t = tt(d); return fade(sum(np.sin(2 * np.pi * hz(m) * t * (1 + q)) + .3 * np.sin(4 * np.pi * hz(m) * t * (1 - q)) for m in ms for q in (-.0015, .0015)) / len(ms) / 2, .35, .5)
def rim(): return nz(.05, 1800, 8000) * ex(.05, 90)
def section(a, b, ch, mode):
    t = a; i = 0
    while t < b - .05:
        r0 = ch[i % len(ch)]; d = min(BAR, b - t)
        if mode != "tension" or i % 1 == 0: put(mu, t, pad(r0, d + (.3 if t + d < b - .4 else 0)), .10 if mode != "ample" else .15, 0, .3)
        if mode in ("marche", "ample"):
            for k, st in enumerate([0, 1.5, 2, 3, 3.5]):
                if t + st * BT < b: put(mu, t + st * BT, pluck(r0[0] - 12, .45, 6), .30)
            for k in range(8):
                if t + k * BT / 2 < b and (k in (0, 3, 6) or mode == "ample"): put(mu, t + k * BT / 2, pluck(r0[(k * 2) % len(r0)] + 12, .4, 9), .075, (-1) ** k * .4, .4)
            for k in range(4):
                if t + k * BT < b: put(mu, t + k * BT, thud(52, .25, 16) if k % 2 == 0 else rim() * 2, .30 if k % 2 == 0 else .12)
                if t + (k + .5) * BT < b: put(mu, t + (k + .5) * BT, rim(), .10, .3)
        elif mode == "tension":
            for k in range(4):
                if t + k * BT < b: put(mu, t + k * BT, pluck(r0[0] - 12, .3, 10), .16)
        t += BAR; i += 1
Dm, Bb, Gm, A7, F, C, Dsus = [50, 57, 62, 65], [46, 53, 58, 62], [43, 55, 58, 62], [45, 52, 57, 61], [53, 57, 60, 65], [48, 55, 60, 64], [50, 57, 62, 64]
D, G, Bm, A = [50, 57, 62, 66], [43, 55, 59, 62], [47, 54, 59, 62], [45, 57, 61, 64]
section(.2, 6.95, [Dm, Dsus], "tension")                                                   # musée ; silence avant l'explosion
section(ST["suite"][0] + .4, ST["algo"][0], [Dm, Bb, Gm, A7], "marche"); section(ST["algo"][0], ST["ancienne"][0], [Dm, A7], "tension")
section(ST["ancienne"][0], ST["armee"][0] - .3, [Dm, Gm], "marche"); section(ST["armee"][0] + 3.62, ST["banquiere"][0], [Dm, F, C, Bb], "ample")
section(ST["banquiere"][0], ST["foule"][0] - 1.3, [A7, Dm], "tension"); section(ST["foule"][0] + 1.7, ST["sac"][0], [F, C, Bb, C], "ample"); section(ST["patinoire"][0], ST["amazonie"][0], [Dm, F, C, Bb], "marche")
section(ST["amazonie"][0], ST["appli"][0], [D, Bm, G, A], "doux"); section(ST["appli"][0], ST["fin"][1] - .2, [D, A, G, D], "ample")
# réverbération courte par convolution, puis la musique s'efface un peu sous les gros effets
ir = nz(1.3, 200, 5500) * ex(1.3, 4.2); L = 1 << int(np.ceil(np.log2(N + len(ir)))); R = np.fft.rfft(rev, L); wet = np.stack([np.fft.irfft(R * np.fft.rfft(np.roll(ir, k), L), L)[:N] for k in (0, 370)], 1) * .02
e = np.abs(fx).max(1); h = 2205; en = np.array([e[i:i + h].max() for i in range(0, N, h)]); en = np.interp(np.arange(N), np.arange(len(en)) * h, np.convolve(en, np.ones(5) / 5, "same")); duck = 1 / (1 + 1.6 * en)
mx = fx * .8 + mu * .95 * duck[:, None] + wet; mx[-int(.7 * SR):] *= np.linspace(1, 0, int(.7 * SR))[:, None]
mx = np.tanh(mx / (np.percentile(np.abs(mx), 99.7) + 1e-9) * .75) * .92; w = wave.open(sys.argv[2], "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype("<i2").tobytes()); w.close(); print("ok", T, "crête", np.abs(mx).max())
