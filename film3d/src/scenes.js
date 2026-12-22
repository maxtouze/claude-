// Le film, plan par plan. Chaque plan : key, cues [[texte, pause]], build() -> {st, update(t, c, dur)}.
import { A } from "./actA.js"; import { B } from "./actB.js"; import { C } from "./actC.js";
export const scenes = [...A, ...B, ...C];
