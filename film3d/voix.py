# La voix commande le film.  1) python3 voix.py mesure prise.mp3 mots.json info.json   -> src/voix.js + voix/repliques.json
#                            2) python3 voix.py pose prise.mp3 info.json sortie.wav    -> la piste voix, calée sur les répliques
import json, re, subprocess, sys, unicodedata, difflib, wave
import numpy as np
SR = 44100
def dec(f): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-af", "loudnorm=I=-16:TP=-1.5", "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).copy()
nrm = lambda s: re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFD", s.lower().replace("€", "euros")).encode("ascii", "ignore").decode())
X = dec(sys.argv[2]); env = np.sqrt(np.convolve(X ** 2, np.ones(882) / 882, "same"))
# retouches de cette prise, relevées sur la forme d'onde : début d'une réplique, bornes du mot masqué
DEBUT = {("modo", 0): 58.0}; MOT = [15.15, 15.47]
def mesure(mots, info):
    C, TM = [], []
    for w, a, b in json.load(open(mots)):
        q = nrm(w)
        for i, ch in enumerate(q): C.append(ch); TM.append((a + (b - a) * i / len(q), a + (b - a) * (i + 1) / len(q)))
    cues = [(s["key"], i, c.get("dit") or c["text"]) for s in json.load(open(info))["shots"] for i, c in enumerate(s["cues"])]; R, own, pos = [], [], []
    for j, (_, _, txt) in enumerate(cues):
        for k, ch in enumerate(nrm(txt)): R.append(ch); own.append(j); pos.append(k)
    bl = difflib.SequenceMatcher(None, "".join(R), "".join(C), autojunk=False).get_matching_blocks(); print("aligné %.0f %%" % (100 * sum(b.size for b in bl) / len(R)))
    sp, at = {}, {}
    for b in bl:
        for k in range(b.size):
            j, (a, e) = own[b.a + k], TM[b.b + k]; p = sp.get(j); sp[j] = (min(p[0], a), max(p[1], e)) if p else (a, e); at[(j, pos[b.a + k])] = (a, e)
    bd = [0.0]
    for j in range(len(cues) - 1):      # coupe au creux le plus long entre deux répliques
        a, b = min(sp[j][1], sp[j + 1][0]) - .15, max(sp[j][1], sp[j + 1][0]) + .15; i0 = int(a * SR); z = env[i0:int(b * SR)]; m = np.flatnonzero(z <= z.min() + .002); r = max(np.split(m, np.flatnonzero(np.diff(m) > 1) + 1), key=len); bd.append((i0 + r[len(r) // 2]) / SR)
        if cues[j + 1][:2] in DEBUT: bd[-1] = DEBUT[cues[j + 1][:2]]
        elif z.min() > .02: print("  coupe serrée avant :", cues[j + 1][2][:30], round(float(z.min()), 3))
    bd.append(len(X) / SR); out, js = [], {}
    for j, (k, i, txt) in enumerate(cues):
        a, b = bd[j], bd[j + 1]; on = np.flatnonzero(env[int(a * SR):int(b * SR)] > .009); a, b = max(a, a + on[0] / SR - .03), min(b, a + on[-1] / SR + .07); q = {"key": k, "i": i, "a": round(a, 3), "b": round(b, 3), "txt": txt}
        if "niquer" in txt: q["mot"] = MOT
        out.append(q); js.setdefault(k, {"d": []})["d"].append(round(b - a + .03, 3)); print("%-10s %6.2f %5.2f  %s" % (k, a, b - a, txt.replace("|", " ")[:70]))
    return out, js
if __name__ == "__main__" and sys.argv[1] == "mesure":
    out, js = mesure(sys.argv[3], sys.argv[4]); json.dump(out, open("voix/repliques.json", "w"), ensure_ascii=False, indent=0)
    for q in out:
        if "mot" in q: js[q["key"]]["bip"] = round(q["mot"][0] - q["a"], 3); print("mot", q["mot"])
    open("src/voix.js", "w").write("// Écrit par voix.py : durée de chaque réplique dans la prise de voix, et place du bip.\nexport const VOIX = " + json.dumps(js) + ";\n")
elif __name__ == "__main__":
    info = json.load(open(sys.argv[3])); Y = np.zeros(int(info["T"] * SR), np.float32); cu = {(s["key"], i): c for s in info["shots"] for i, c in enumerate(s["cues"])}; fin = 0
    for q in json.load(open("voix/repliques.json")):
        y = X[int(q["a"] * SR):int(q["b"] * SR)].copy(); n = int(.008 * SR); y[:n] *= np.linspace(0, 1, n); y[-2 * n:] *= np.linspace(1, 0, 2 * n)
        if "mot" in q: i, j = (int((m - q["a"]) * SR) for m in q["mot"]); k = np.arange(j - i); y[i:j] = .16 * np.sin(2 * np.pi * 1000 * k / SR) * np.minimum(1, np.minimum(k, k[::-1]) / 200)
        t = cu[(q["key"], q["i"])]["at"]
        if t < fin - .005: print("  chevauche %.2f s : %s" % (fin - t, q["txt"][:40])); t = fin
        p = int(t * SR); k = min(len(y), len(Y) - p); Y[p:p + k] += y[:k]; fin = t + len(y) / SR
    with wave.open(sys.argv[4], "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(Y, -1, 1) * 32767).astype("<i2").tobytes())
    print("voix posée,", round(fin, 1), "/", round(info["T"], 1))
