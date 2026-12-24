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
    elif n == "sea": d = max(1, g); y = fade(nz(d, 60, 700) * (.6 + .4 * np.sin(2 * np.pi * tt(d) / 1.7)) + nz(d, 1800, 7000) * .25, .1, .5); put(fx, t, y, .19)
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
    elif n == "crowd": d = 7.0; P(fade(nz(d, 350, 1700) * (.8 + .2 * np.sin(tt(d) * 5)), .2, .5), .16)
    elif n == "skate": [put(fx, t + i * .33, fade(nz(.26, 2200, 9000), .05, .16), .2, (-1) ** i * .3) for i in range(9)]
    elif n == "shot": P(tok(1, 340) * 2 + nz(.09, 700, 6000) * ex(.09, 60), .9, 0, .5); put(fx, t, fade(nz(.6, 500, 3500), .4, .1), .3)
    elif n == "goal": P(fade(sum(np.sign(np.sin(2 * np.pi * f * tt(1.3))) for f in (233, 294, 349)) * .12, .03, .4), .3, 0, .3); P(fade(nz(2.4, 500, 2600), .12, 1.7), .4)
    elif n == "jungle":
        d = max(1, g); put(fx, t, fade(nz(d, 4200, 7500) * (.6 + .4 * np.sin(2 * np.pi * 13 * tt(d))), .5, .6), .035)
        for i in range(int(d * 1.6)): f = r(1700, 3400); put(fx, t + r(0, d - .5), fade(sw(f, f * r(.7, 1.4), r(.08, .2)), .02, .05), .05, r(-.9, .9), .8)
    elif n == "shine": P(sum(np.pad(metal([f, f * 2], 1.3, 3), (int(i * .06 * SR), int((5 - i) * .06 * SR))) for i, f in enumerate([784, 988, 1175, 1568, 1976])), .1, 0, .7)
    elif n == "key": P(nz(.03, 1800, 7000) * ex(.03, 140) + sw(r(900, 1200), 700, .03) * ex(.03, 120) * .4, .3, r(-.2, .2), .15)
    elif n == "scroll": [put(fx, t + 1.9 * (i / 34) ** 1.15, nz(.025, 2200, 9000) * ex(.025, 170), .2 * g, r(-.2, .2)) for i in range(34)]
    elif n == "gasp": P(fade(nz(.55, 900, 5200), .42, .08), .34)
    elif n == "msg": P(sw(520, 980, .09) * ex(.09, 18), .3, .1, .2)
    elif n == "msgin": P(np.concatenate([sw(880, 870, .08) * ex(.08, 22), sw(660, 650, .14) * ex(.14, 18)]), .3, -.1, .2)
    elif n == "roll": d = 1.4 * g; put(fx, t, fade(nz(d, 120, 900) * (.7 + .3 * np.sin(2 * np.pi * 23 * tt(d))), .1, .4), .3); put(fx, t + .1, fade(sw(1500, 1900, d * .5) * np.sin(2 * np.pi * 9 * tt(d * .5)), .1, .2), .02)
    elif n == "fly": d = 1.0; P(fade(np.sign(np.sin(2 * np.pi * np.cumsum(205 + 28 * np.sin(2 * np.pi * 3.1 * tt(d))) / SR)), .1, .5), .05, .3)
    else: print("son inconnu", n)
ST = {}
for s in info["shots"]:
    ST[s["key"]] = (s["from"], s["to"])
    for e in s.get("sfx", []):
        n, t = e[0], e[1]; play(n, t, e[2] if len(e) > 2 else 1)
# le gain des nappes longues (mer, jungle) est leur durée : on ne multiplie pas
# ---------- musique : une fanfare de soldats de plomb qui joue sans conviction. Un seul thème, des silences secs sur les chutes.
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def har(m, d, amps, vib=0.0):
    t = tt(d); f = hz(m); ph = 2 * np.pi * f * t + vib * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t * 4); return sum(a * np.sin(k * ph) for k, a in amps if k * f < 15000)
def formant(m, n, peaks): f = hz(m); return [(k, sum(g / (1 + ((k * f - c) / w) ** 2) for c, w, g in peaks) + .5 / k ** 1.6) for k in range(1, n)]
def env(y, a=.012, r=.06): return fade(y, a, r)
def basson(m, d): return env(har(m, d, formant(m, 16, [(480, 160, .9), (1150, 250, .3)]), .12) * (0.75 + .25 * np.exp(-tt(d) * 9)), .018, .05) * .34
def tuba(m, d): return env(np.tanh(har(m, d, [(1, 1), (2, .6), (3, .35), (4, .18), (5, .09)]) * .8), .02, .07) * (1 - .35 * tt(d) / d)
def pizz(m, d=.42): return har(m, d, [(1, 1), (2, .55), (3, .3), (4, .16), (6, .07)]) * np.exp(-tt(d) * 11) + nz(d, 900, 4000) * ex(d, 160) * .25
def fifre(m, d): return env(har(m, d, [(1, 1), (2, .16), (3, .05)], .2) + nz(d, 1800, 6000) * .05, .02, .05) * .5
def cloche(m, d=1.6): return har(m, d, [(1, 1), (2.76, .28), (5.4, .1)]) * np.exp(-tt(d) * 3) * .6
def orgue(m, d): return env(har(m, d, [(1, .8), (2, .7), (3, .45), (4, .4), (6, .2), (8, .15)], .1), .008, .03) * .32
def guitare(m, d=1.5): return har(m, d, [(1, 1), (2, .5), (3, .28), (4, .13), (5, .08)]) * np.exp(-tt(d) * 3.2) * .8
def nappe(ms, d): t = tt(d); return fade(sum(np.sin(2 * np.pi * hz(m) * t * (1 + q)) + .25 * np.sin(4 * np.pi * hz(m) * t * (1 - q)) for m in ms for q in (-.0015, .0015)) / len(ms) / 2, .5, .7)
def caisse(g=1): return (nz(.13, 1400, 8000) * ex(.13, 32) + np.sin(2 * np.pi * 190 * tt(.13)) * ex(.13, 45) * .5) * g
def triangle(): return har(100, .7, [(1, 1), (2.7, .5)]) * np.exp(-tt(.7) * 6) * .25
# thème, 4 mesures à 4 temps : (temps, note, durée). La réponse arrive toujours un peu trop tard.
TH = [(0, 62, .4), (1, 65, .3), (1.5, 62, .3), (2, 57, .7), (4, 57, .3), (4.5, 58, .3), (5, 57, .3), (5.5, 56, .3), (6, 57, .7), (8, 62, .4), (9, 65, .3), (9.5, 62, .3), (10, 67, .5), (11, 65, .5), (12, 64, .4), (13, 61, .4), (14.5, 62, .35)]
CH = [([38, 45], [62, 65, 69]), ([33, 40], [61, 64, 67]), ([38, 43], [62, 65, 70]), ([33, 38], [61, 64, 69])]; MAJ = {65: 66, 58: 59, 70: 71}
mj = lambda m, on: MAJ.get(m, m) if on else m
def theme(a, b, bpm=96, lead="basson", maj=False, full=False, comp=True, up=0, g=1.0, lent=1.0):
    B = 60 / bpm; L = {"basson": basson, "fifre": fifre, "orgue": orgue, "tuba": tuba}.get(lead); t0 = a; q = 0; rd = lambda: rs.uniform(-.006, .009)
    while t0 < b - .1:
        for bt, m, d in TH:
            t = t0 + bt * B
            if L and t < b - .12: put(mu, t + rd(), L(mj(m, maj) + up, min(d * B * lent * 1.25, b - t)), .5 * g * (.36 if lead == "tuba" else 1), .08, .3)
            if full and t < b - .12 and (q or bt >= 8 or maj): put(mu, t + .008, fifre(mj(m, maj) + 24, d * B), .13 * g, -.35, .5)
        for i, (bs, ch) in enumerate(CH):
            for k in range(4):
                t = t0 + (i * 4 + k) * B
                if t > b - .12: break
                if k % 2 == 0:
                    if comp: put(mu, t, tuba(bs[k // 2], .42 * B), .46 * g, -.1, .15)
                    if full: put(mu, t, thud(50, .2, 18), .30 * g)
                else:
                    if comp: [put(mu, t + j * .006, pizz(mj(m, maj)), .11 * g, .25, .3) for j, m in enumerate(CH[0][1] if (i, k) == (3, 3) else ch)]
                    if full: put(mu, t, caisse(), .34 * g, .1, .25); put(mu, t + B * .5, caisse(.5), .24 * g, .1, .2); put(mu, t + B * .75, caisse(.4), .22 * g, .1, .2)
        if comp and t0 + 15 * B < b: put(mu, t0 + 15 * B, triangle(), .35 * g, .4, .5)
        t0 += 16 * B; q += 1
def roulement(a, b, g=.3):
    n = int((b - a) * 21)
    for i in range(n): put(mu, a + (b - a) * i / n, caisse(.35 + .65 * i / n), g * (.3 + .7 * i / n), rs.uniform(-.1, .1), .2)
def spa(a, b): # musique d'ascenseur bienveillante : le thème en clochettes, en majeur
    put(mu, a, nappe([62, 66, 69, 73], b - a), .13, 0, .4)
    for bt, m, d in TH:
        if a + bt * .5 < b - .1: put(mu, a + bt * .5, cloche(mj(m, True) + 24, 1.3), .085, .3 * (-1) ** int(bt), .7)
def poum(t, m=38, g=.55): put(mu, t, tuba(m, .3), g, 0, .3)
W = lambda k, o: next(ST[k][0] + float(np.interp(o, np.arange(len(s["map"])) / 10, s["map"])) for s in info["shots"] if s["key"] == k)  # seconde de scène -> seconde de film
q_ = lambda k, i, e="at": next(s for s in info["shots"] if s["key"] == k)["cues"][i][e]
f_ = lambda k: ST[k][0]
theme(.3, q_("hook", 3) + .2, 96, g=.85)                                    # musée ; silence dès que le missile part
poum(q_("apres", 2, "end") + .15, 38, .4)                                       # « Je l'ai jamais reçu. » … poum
theme(W("suite", 1.4), ST["suite"][1], 88, "tuba", comp=False, up=-24, g=.9)
theme(f_("galere") + .2, q_("galere", 2) - .1, 60 / .85 * 2 * 1.05, "basson", up=-12, comp=False, g=.75, lent=1.3)  # calé sur le tambour des rameurs
theme(f_("depot") + .1, q_("depot", 2, "end") - .05, 104, g=.75)  # s'arrête net sur le bon porte-plaques
c0 = q_("algo", 0); tL = c0 + (q_("algo", 0, "end") - c0) * .5; spa(f_("algo"), tL)
put(mu, tL + .1, nappe([38, 39, 45], q_("algo", 1, "end") + .1 - tL), .24, 0, .3); poum(q_("algo", 2, "end") + .2, 38, .45)
theme(f_("ancienne") + .15, q_("ancienne", 5, "end") + .3, 100, up=-12, g=.95); poum(q_("ancienne", 6, "end") + .25, 33, .4)
tA = f_("armee"); tl = q_("armee", 1); tl += (q_("armee", 1, "end") - tl) * .36; poum(tA + .05, 38, .4); roulement(q_("armee", 0, "end") + .1, tl - .12, .34); theme(tl + .55, ST["armee"][1], 112, "basson", True, True, g=1.15)
spa(f_("modo"), W("modo", .78)); theme(W("modo", 1.6), f_("cout") - .05, 108, "basson", True, True, g=.85); theme(f_("cout") + .1, q_("cout", 0, "end"), 96, g=.8)
theme(f_("banquiere") + .1, q_("banquiere", 1) - .1, 176, "basson", full=True, up=12, g=.7); theme(q_("banquiere", 1) + .1, ST["banquiere"][1] - 1.35, 88, "tuba", comp=False, up=-24, g=.7)
theme(f_("foule") + .1, q_("foule", 1) - .05, 96, comp=False, g=.8); roulement(q_("foule", 1), q_("foule", 1) + 1.7, .28); theme(q_("foule", 1) + 1.8, ST["foule"][1] - .1, 112, "basson", True, True, g=1.0)
[poum(W("sac", .46 + i * .92), 38 if i % 2 == 0 else 33, .4) for i in range(3)]
theme(f_("patinoire") + .1, q_("patinoire", 1) + .7, 120, "orgue", True, comp=False, g=1.0, lent=.9)   # l'orgue de la patinoire
AM = [[50, 57, 62, 66, 69], [47, 54, 62, 66, 71], [43, 55, 62, 67, 71], [45, 52, 61, 64, 69]]; t = f_("amazonie") + .1; i = 0   # Micka : pas de blague, une guitare
while t < ST["amazonie"][1] - .2:
    ch = AM[i % 4]; put(mu, t, nappe(ch[1:], min(3.0, ST["amazonie"][1] - t + .2)), .12, 0, .3)
    for k, j in enumerate([0, 2, 3, 4, 3, 2]):
        if t + k * .43 < ST["amazonie"][1] - .1: put(mu, t + k * .43, guitare(ch[j]), .23, .15, .4)
    t += 2.58; i += 1
theme(f_("appli") + .05, f_("recu") - .05, 112, "basson", True, True, g=.95); theme(W("recu", 1.4), ST["recu"][1], 88, "basson", True, g=.75); theme(f_("belote") + .1, q_("belote", 1) + .35, 100, "basson", g=.8); poum(q_("belote", 1, "end") + .4, 38, .5); tf = ST["fin"][1]; theme(f_("fin") + .15, tf - 1.5, 112, "basson", True, True, g=1.0)
[put(mu, tf - 1.35, tuba(m, .3), .34, 0, .4) for m in (38, 45)]; [put(mu, tf - 1.35, pizz(m), .16, .2, .5) for m in (62, 66, 69, 74)]; put(mu, tf - 1.35, thud(50, .25), .4); put(mu, tf - .85, triangle(), .5, .3, .8)
# réverbération courte par convolution, puis la musique s'efface un peu sous les gros effets
ir = nz(1.3, 200, 5500) * ex(1.3, 4.2); L = 1 << int(np.ceil(np.log2(N + len(ir)))); R = np.fft.rfft(rev, L); wet = np.stack([np.fft.irfft(R * np.fft.rfft(np.roll(ir, k), L), L)[:N] for k in (0, 370)], 1) * .02
e = np.abs(fx).max(1); h = 2205; en = np.array([e[i:i + h].max() for i in range(0, N, h)]); en = np.interp(np.arange(N), np.arange(len(en)) * h, np.convolve(en, np.ones(5) / 5, "same")); duck = 1 / (1 + 1.6 * en)
mx = fx * .8 + nz(T, 60, 1200)[:N, None] * .004 + mu * .95 * duck[:, None] + wet; mx[-int(.7 * SR):] *= np.linspace(1, 0, int(.7 * SR))[:, None]
mx = np.tanh(mx / (np.percentile(np.abs(mx), 99.7) + 1e-9) * .75) * .92; w = wave.open(sys.argv[2], "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype("<i2").tobytes()); w.close(); print("ok", T, "crête", np.abs(mx).max())

if "--bilan" in sys.argv:
    db = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-6)
    for k, (a, b) in ST.items(): i, j = int(a * SR), int(b * SR); print(f"{k:10s} musique {db(mu[i:j] * .95 * duck[i:j, None]):6.1f}  bruitages {db(fx[i:j] * .8):6.1f}  total {db(mx[i:j]):6.1f}")
