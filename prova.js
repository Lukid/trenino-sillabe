// Controllo dei contenuti: node prova.js
const assert = require("node:assert");
const d = require("./dati.js");
const chiavi = d.DA_REGISTRARE.flatMap(g => g[1]);
assert.equal(new Set(chiavi).size, chiavi.length, "chiavi doppie");
for (const p of d.PAROLE) {
  assert(p.img && chiavi.includes(p.testo), p.testo);
  assert.equal(new Set(p.sill).size, p.sill.length, "sillaba ripetuta in " + p.testo);
  for (const s of p.sill) assert(chiavi.includes(s), p.testo + ": " + s);
}
console.log("ok: " + chiavi.length + " suoni, " + d.PAROLE.length + " parole");
