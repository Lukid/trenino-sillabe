const app = document.getElementById("app");
const stato = document.getElementById("stato");
const TURNI = 5;
const attendi = ms => new Promise(r => setTimeout(r, ms));
const mescola = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const colora = t => [...t].map(l => `<span class="${VOCALI.includes(l) ? "voc" : "cons"}">${l.toUpperCase()}</span>`).join("");
const $ = s => app.querySelector(s);
let partita = 0; // cambia a ogni schermata: ferma le animazioni rimaste indietro

const LOCO = `<svg viewBox="0 0 200 170" aria-hidden="true" focusable="false">
  <path fill="#33264a" d="M30 22h34l-6 34H36z"/><path fill="#ffc928" d="M24 12h46v14H24z"/>
  <path fill="#1f8a70" d="M14 70a18 18 0 0 1 18-18h80v80H14z"/>
  <path fill="#176b57" d="M100 24h86v108h-86z"/><path fill="#ffc928" d="M92 12h102v16H92z"/>
  <path fill="#fff" d="M110 38h66v66h-66z"/>
  <path fill="#33264a" d="M4 128h188v14H4zM14 142 0 160h24z"/>
  <g fill="#33264a"><circle cx="50" cy="146" r="22"/><circle cx="106" cy="146" r="22"/><circle cx="162" cy="146" r="22"/></g>
  <g fill="#ffc928"><circle cx="50" cy="146" r="8"/><circle cx="106" cy="146" r="8"/><circle cx="162" cy="146" r="8"/></g>
</svg>`;

function schermata(classe, dentro, turno) {
  voce.zitta();
  partita++;
  stato.textContent = "";
  const tappe = turno === undefined ? "" :
    `<ol class="tappe" aria-label="Turno ${turno + 1} di ${TURNI}">${Array.from({ length: TURNI }, (_, i) =>
      `<li class="${i < turno ? "fatta" : i === turno ? "ora" : ""}"></li>`).join("")}</ol>`;
  app.className = classe;
  app.innerHTML = (classe === "casa" ? "" :
    `<header><button class="tondo" id="casa" aria-label="Torna all'inizio">🏠</button>${tappe}</header>`) + dentro;
  if ($("#casa")) $("#casa").addEventListener("click", casa);
  return partita;
}

// Trascinamento con dito o mouse; il tocco semplice e la tastiera passano da "click".
// Eventi touch e mouse invece dei pointer events, che iOS 12 non ha.
function trascinabile(el, { tocco, inizio, limita = (x, y) => [x, y], lascia }) {
  let x0, y0, dx = 0, dy = 0, attivo = false, mosso = false;
  const prendi = q => {
    if (attivo || el.disabled) return;
    [x0, y0, dx, dy, attivo, mosso] = [q.clientX, q.clientY, 0, 0, true, false];
  };
  const muovi = q => {
    if (!attivo) return;
    const x = q.clientX - x0, y = q.clientY - y0;
    if (!mosso && Math.hypot(x, y) < 8) return;
    if (!mosso) { mosso = true; el.classList.add("in-mano"); if (inizio) inizio(); }
    [dx, dy] = limita(x, y);
    el.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  const fine = annullato => {
    if (!attivo) return;
    attivo = false;
    el.classList.remove("in-mano");
    if (!mosso) return;
    setTimeout(() => mosso = false, 50); // ignora il click che chiude il trascinamento
    if (annullato || !lascia(dx, dy)) el.style.transform = "";
  };
  el.addEventListener("touchstart", e => prendi(e.targetTouches[0]), { passive: true });
  el.addEventListener("touchmove", e => { e.preventDefault(); muovi(e.targetTouches[0]); }, { passive: false });
  el.addEventListener("touchend", () => fine(false));
  el.addEventListener("touchcancel", () => fine(true));
  el.addEventListener("mousedown", e => {
    if (e.button) return;
    prendi(e);
    addEventListener("mousemove", muovi);
    addEventListener("mouseup", () => { removeEventListener("mousemove", muovi); fine(false); }, { once: true });
  });
  el.addEventListener("click", () => { if (!mosso) tocco(); });
}

function casa() {
  schermata("casa", `<main>
    <div class="loco" aria-hidden="true">${LOCO}<span class="segno">${colora("a")}</span></div>
    <h1>IL TRENINO DELLE SILLABE</h1>
    <nav aria-label="Giochi">
      <button class="gioco" id="g1"><span class="mini" aria-hidden="true">${colora("m")}<i>+</i>${colora("a")}</span>UNISCI</button>
      <button class="gioco" id="g2"><span class="mini" aria-hidden="true">🌙<b>LU</b><b>NA</b></span>COMPONI</button>
      <button class="gioco" id="g3"><span class="mini" aria-hidden="true">👂</span>ASCOLTA</button>
    </nav>
    <a href="registra.html">Per i grandi: registra la voce</a>
  </main>`);
  $("#g1").onclick = iniziaUnisci;
  $("#g2").onclick = iniziaComponi;
  $("#g3").onclick = ascolta;
}

async function avanti(prossimo) {
  const p = partita;
  voce.zitta();
  $("#avanti").disabled = true;
  $(".treno").classList.add("parte");
  await attendi(800);
  if (p === partita) prossimo();
}

function mostraAvanti(prossimo) {
  const b = $("#avanti");
  b.hidden = false;
  b.onclick = () => avanti(prossimo);
}

// --- UNISCI: M + A = MA ---
function iniziaUnisci() {
  const conParola = SILLABE.filter(s => PAROLE.some(p => p.sill[0] === s));
  const scelte = mescola(conParola).slice(0, 3);
  const altre = mescola(SILLABE.filter(s => !conParola.includes(s))).slice(0, TURNI - 3);
  unisci(mescola([...scelte, ...altre]), 0);
}

function unisci(giro, n) {
  if (n === giro.length) return finale(giro.map(s => (PAROLE.find(p => p.sill[0] === s) || { img: colora(s) }).img), iniziaUnisci);
  const s = giro[n], [c, v] = s, parola = PAROLE.find(p => p.sill[0] === s);
  const p = schermata("unisci", `<main>
    <h1 class="nascosto">Unisci ${c.toUpperCase()} e ${v.toUpperCase()}</h1>
    <div class="premio" id="premio"></div>
    <div class="treno">
      <button class="loco" id="loco" aria-label="${c.toUpperCase()}: aggancia al vagone ${v.toUpperCase()}">${LOCO}<span class="segno">${colora(c)}</span></button>
      <button class="vagone" id="vagone" aria-label="Ascolta ${v.toUpperCase()}"><span class="segno">${colora(v)}</span></button>
    </div>
    <div class="prato"><button class="tondo avanti" id="avanti" aria-label="Avanti" hidden>▶︎</button></div>
  </main>`, n);
  const loco = $("#loco"), vagone = $("#vagone");
  let unito = false;
  const spazio = () => vagone.offsetLeft - loco.offsetLeft - loco.offsetWidth;

  async function aggancia() {
    if (unito) return;
    unito = true;
    loco.disabled = true;
    loco.style.transform = `translate(${spazio()}px, 0)`;
    await voce.di(suono(c), v);
    completa();
  }
  // Il vagone può essere toccato durante l'aggancio: la fusione deve arrivare lo stesso.
  async function completa() {
    if (p !== partita) return;
    $(".treno").classList.add("unito");
    vagone.innerHTML = `<span class="segno">${colora(s)}</span>`;
    vagone.setAttribute("aria-label", "Ascolta " + s.toUpperCase());
    stato.textContent = `${c} e ${v}: ${s}`.toUpperCase();
    mostraAvanti(() => unisci(giro, n + 1));
    if (!parola) return voce.di(s);
    const finito = await voce.di(s);
    if (p !== partita) return;
    $("#premio").innerHTML = `<button class="figura salta" aria-label="Ascolta ${parola.testo.toUpperCase()}"><span aria-hidden="true">${parola.img}</span><strong><mark>${s.toUpperCase()}</mark>${parola.testo.slice(2).toUpperCase()}</strong></button>`;
    $("#premio button").onclick = () => voce.di(parola.testo);
    if (finito) voce.di(parola.testo);
  }
  trascinabile(loco, {
    tocco: aggancia,
    inizio: () => voce.di(suono(c)),
    limita: x => [Math.max(0, Math.min(x, spazio())), 0],
    lascia: dx => { if (dx < spazio() * 0.6) return false; aggancia(); return true; },
  });
  vagone.onclick = () => voce.di($(".unito") ? s : v);
  // Se il telefono viene ruotato, il treno resta agganciato.
  window.onresize = () => { if (unito && p === partita) loco.style.transform = `translate(${spazio()}px, 0)`; };
  voce.di("ascolta", suono(c), v);
}

// --- COMPONI: LU + NA = luna ---
function iniziaComponi() {
  componi(mescola(PAROLE).slice(0, TURNI).sort((a, b) => a.sill.length - b.sill.length), 0);
}

function componi(giro, n) {
  if (n === giro.length) return finale(giro.map(x => x.img), iniziaComponi);
  const { img, sill, testo } = giro[n];
  const intruso = mescola(SILLABE.filter(s => !sill.includes(s)))[0];
  const p = schermata("componi", `<main>
    <h1 class="nascosto">Componi la parola</h1>
    <div class="premio"><button class="figura" id="figura" aria-label="Ascolta la parola ${testo.toUpperCase()}"><span aria-hidden="true">${img}</span><span class="orecchio" aria-hidden="true">🔊</span></button></div>
    <div class="treno"><div class="loco">${LOCO}<span class="segno" aria-hidden="true">${img}</span></div>${sill.map(() => `<div class="vagone vuoto"></div>`).join("")}</div>
    <div class="prato">${mescola([...sill, intruso]).map(s => `<button class="tessera" data-s="${s}">${colora(s)}</button>`).join("")}
      <button class="tondo avanti" id="avanti" aria-label="Avanti" hidden>▶︎</button></div>
  </main>`, n);
  const posti = [...app.querySelectorAll(".vagone")];
  $("#figura").onclick = () => voce.di(testo);

  function prova(tessera, posto) {
    const s = tessera.dataset.s;
    if (sill[posti.indexOf(posto)] !== s) {
      tessera.classList.remove("no");
      void tessera.offsetWidth; // fa ripartire l'animazione
      tessera.classList.add("no");
      stato.textContent = `${s.toUpperCase()}: riprova`;
      voce.di(s, "riprova");
      return false;
    }
    posto.classList.remove("vuoto");
    posto.innerHTML = `<span class="segno">${colora(s)}</span>`;
    tessera.disabled = true;
    tessera.classList.add("usata");
    if (posti.some(x => x.classList.contains("vuoto"))) {
      stato.textContent = `${s.toUpperCase()}: giusto`;
      voce.di(s);
    } else vinto(s);
    return true;
  }
  async function vinto(ultima) {
    stato.textContent = `Bravissimo! ${testo.toUpperCase()}`;
    app.querySelectorAll(".tessera").forEach(t => t.hidden = true);
    mostraAvanti(() => componi(giro, n + 1));
    $("#figura").classList.add("salta");
    $(".treno").classList.add("festa");
    if (await voce.di(ultima)) voce.di(testo, "bravissimo");
  }
  app.querySelectorAll(".tessera").forEach(t => trascinabile(t, {
    tocco: () => prova(t, posti.find(x => x.classList.contains("vuoto"))),
    inizio: () => voce.di(t.dataset.s),
    lascia: () => {
      const r = t.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const posto = posti.find(q => {
        const b = q.getBoundingClientRect(), m = b.height * 0.4;
        return q.classList.contains("vuoto") && x > b.left && x < b.right && y > b.top - m && y < b.bottom + m;
      });
      return posto ? prova(t, posto) : false;
    },
  }));
  if (p === partita) voce.di("ascolta", testo);
}

// --- ASCOLTA: tabella dei suoni ---
function ascolta() {
  const cella = (k, t = k) => `<button data-k="${k}">${colora(t)}</button>`;
  schermata("ascolta", `<main><h1 class="nascosto">Ascolta i suoni</h1><table>
    <caption class="nascosto">Vocali, consonanti e sillabe da ascoltare</caption>
    <thead><tr><td></td>${VOCALI.map(v => `<th scope="col">${cella(v)}</th>`).join("")}</tr></thead>
    <tbody>${CONSONANTI.map(c => `<tr><th scope="row">${cella(suono(c), c)}</th>${VOCALI.map(v => `<td>${cella(c + v)}</td>`).join("")}</tr>`).join("")}</tbody>
  </table></main>`);
  app.querySelectorAll("[data-k]").forEach(b => b.onclick = () => voce.di(b.dataset.k));
  voce.di("ascolta");
}

function finale(carico, ancora) {
  schermata("finale", `<main><h1>BRAVISSIMO!</h1>
    <div class="treno passa" aria-hidden="true"><div class="loco">${LOCO}<span class="segno">⭐</span></div>${carico.map(x => `<div class="vagone"><span class="segno">${x}</span></div>`).join("")}</div>
    <div class="prato"><button class="tondo avanti" id="ancora" aria-label="Gioca ancora">↻</button></div></main>`);
  $("#ancora").onclick = ancora;
  voce.di("bravissimo");
}

// iOS fa suonare il player solo dopo un tocco: lo sblocca il primo, con un attimo di silenzio.
document.addEventListener("click", () => {
  if (voce.player) return;
  voce.player = new Audio("data:audio/wav;base64,UklGRpYDAABXQVZFZm10IBAAAAABAAEAIlYAAESsAAACABAAZGF0YXIDAAAA" + "A".repeat(1176));
  voce.player.play().catch(() => {});
}, { once: true, capture: true });

casa();
voce.carica();
if (window.speechSynthesis) speechSynthesis.getVoices(); // avvia il caricamento delle voci
