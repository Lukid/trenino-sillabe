const $ = id => document.getElementById(id);
const tutti = DA_REGISTRARE.flatMap(([gruppo, chiavi]) => chiavi.map(k => ({ k, gruppo })));
const AIUTI = {
  Vocali: "Il suono della vocale, breve e chiaro.",
  Consonanti: "Il suono tenuto per un secondo, senza vocale in fondo.",
  Sillabe: "Tutta insieme, senza staccare le lettere.",
  Parole: "Detta normalmente.",
  Frasi: "Con entusiasmo!",
};
const esempio = k => PAROLE.find(p => p.sill.includes(k));
const HZ = 22050;
let i = 0, flusso, registratore, occupato = false;
const scritta = k => FRASI[k] ?? (/^(.)\1\1$/.test(k) ? k : k.toUpperCase());
const pausa = ms => new Promise(r => setTimeout(r, ms));

function mostra() {
  const { k, gruppo } = tutti[i];
  $("cosa").textContent = scritta(k);
  $("aiuto").textContent = gruppo === "Altre sillabe" ? `Come in ${esempio(k).testo.toUpperCase()}.` : AIUTI[gruppo];
  const attivo = registratore?.state === "recording";
  $("rec").textContent = attivo ? "Ferma" : voce.clip[k] ? "Registra di nuovo" : "Registra";
  $("rec").classList.toggle("attivo", attivo);
  $("rec").disabled = occupato;
  $("riascolta").disabled = attivo || occupato || !voce.clip[k];
  $("prossimo").disabled = attivo || occupato;
  const fatti = tutti.filter(t => voce.clip[t.k]).length;
  $("scarica").disabled = attivo || occupato || !fatti;
  $("scarica").textContent = `Scarica voce.js (${fatti} di ${tutti.length})`;
  document.querySelectorAll("#elenco button").forEach((b, n) => {
    const fatto = !!voce.clip[tutti[n].k];
    b.classList.toggle("fatto", fatto);
    b.textContent = (fatto ? "✓ " : "") + scritta(tutti[n].k);
    b.setAttribute("aria-label", `${scritta(tutti[n].k)}, ${fatto ? "registrato" : "da registrare"}`);
    b.disabled = attivo || occupato;
    n === i ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current");
  });
}

function vai(n) { voce.zitta(); i = n % tutti.length; $("esito").textContent = ""; mostra(); }

async function registra() {
  if (registratore?.state === "recording") { occupato = true; registratore.stop(); mostra(); return; }
  voce.zitta();
  occupato = true; mostra();
  try {
    if (!navigator.mediaDevices) throw new Error("sicurezza");
    // Senza filtri: la riduzione del rumore cancellerebbe "sss" e "mmm".
    if (!flusso?.active) flusso = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  } catch (e) {
    occupato = false;
    $("esito").textContent = e.message === "sicurezza" ? "Qui il microfono non è disponibile: apri la pagina da localhost o da un indirizzo https."
      : "Non riesco a usare il microfono. Controlla che sia collegato e che il permesso sia attivo per questa pagina.";
    return mostra();
  }
  const pezzi = [], chiave = tutti[i].k;
  registratore = new MediaRecorder(flusso);
  registratore.ondataavailable = e => pezzi.push(e.data);
  registratore.onstop = () => salva(chiave, new Blob(pezzi, { type: registratore.mimeType }));
  registratore.start();
  await pausa(300); // lascia passare il rumore del clic
  occupato = false;
  $("esito").textContent = "Parla ora. Quando hai finito, aspetta un attimo e premi Ferma.";
  mostra();
}

async function salva(chiave, blob) {
  try {
    const ctx = new AudioContext();
    const grezzo = await ctx.decodeAudioData(await blob.arrayBuffer());
    ctx.close();
    const off = new OfflineAudioContext(1, Math.ceil(grezzo.duration * HZ), HZ);
    const nodo = off.createBufferSource();
    nodo.buffer = grezzo; nodo.connect(off.destination); nodo.start();
    const pulito = ritaglia((await off.startRendering()).getChannelData(0));
    if (!pulito) $("esito").textContent = "Non ho sentito niente. Avvicinati al microfono e riprova.";
    else {
      const b64 = wav(pulito);
      await archivio.salva(chiave, b64);
      voce.clip[chiave] = b64;
      $("esito").textContent = "Salvato. Se ti piace, vai avanti.";
      voce.di(chiave);
    }
  } catch (e) {
    console.error(e);
    $("esito").textContent = "La registrazione non è stata salvata. Riprova.";
  }
  occupato = false;
  mostra();
}

// Toglie clic e silenzi ai bordi e porta tutti i suoni allo stesso volume.
// ponytail: soglia fissa sul picco; se in una stanza rumorosa taglia male, regolare 0.08.
function ritaglia(x) {
  x = x.subarray(Math.round(HZ * 0.2), Math.max(0, x.length - Math.round(HZ * 0.02)));
  let picco = 0;
  for (const v of x) picco = Math.max(picco, Math.abs(v));
  if (picco < 0.01) return null;
  let a = 0, b = x.length - 1;
  while (Math.abs(x[a]) < picco * 0.08) a++;
  while (Math.abs(x[b]) < picco * 0.08) b--;
  return x.slice(Math.max(0, a - HZ * 0.04), b + HZ * 0.12).map(v => v * 0.9 / picco);
}

function wav(x) {
  const v = new DataView(new ArrayBuffer(44 + x.length * 2));
  const testo = (p, s) => [...s].forEach((c, n) => v.setUint8(p + n, c.charCodeAt(0)));
  testo(0, "RIFF"); v.setUint32(4, 36 + x.length * 2, true); testo(8, "WAVEfmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, HZ, true); v.setUint32(28, HZ * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  testo(36, "data"); v.setUint32(40, x.length * 2, true);
  x.forEach((s, n) => v.setInt16(44 + n * 2, s * 32767, true));
  let bin = "";
  for (const b of new Uint8Array(v.buffer)) bin += String.fromCharCode(b);
  return btoa(bin);
}

$("elenco").innerHTML = DA_REGISTRARE.map(([g, chiavi]) => `<h2>${g}</h2><ul class="elenco">${chiavi.map(() => "<li><button></button></li>").join("")}</ul>`).join("");
document.querySelectorAll("#elenco button").forEach((b, n) => b.onclick = () => { vai(n); scrollTo({ top: 0 }); });
$("rec").onclick = registra;
$("riascolta").onclick = () => voce.di(tutti[i].k);
$("prossimo").onclick = () => { // salta i suoni già registrati, finché ne manca qualcuno
  const manca = n => !voce.clip[tutti[n % tutti.length].k];
  let n = i + 1;
  while (n < i + tutti.length && !manca(n)) n++;
  vai(manca(n) ? n : i + 1);
};
$("scarica").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([`window.VOCE = ${JSON.stringify(voce.clip)};\n`], { type: "text/javascript" }));
  a.download = "voce.js";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
};
voce.carica().then(() => {
  const primo = tutti.findIndex(t => !voce.clip[t.k]);
  vai(Math.max(0, primo));
});
