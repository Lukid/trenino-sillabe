// Contenuti, voce e archivio locale: usato dal gioco e dalla pagina di registrazione.
// Sintassi ferma al 2019: il gioco deve partire anche su iOS 12 (niente ?. e ??).
const VOCALI = ["a", "e", "i", "o", "u"];
const CONSONANTI = ["m", "l", "s", "n", "r"];
const SILLABE = CONSONANTI.flatMap(c => VOCALI.map(v => c + v));
const PAROLE = [
  ["🌙", "lu", "na"], ["✋", "ma", "no"], ["👃", "na", "so"], ["🍎", "me", "la"],
  ["🐸", "ra", "na"], ["☀️", "so", "le"], ["🌹", "ro", "sa"], ["🍚", "ri", "so"],
  ["🧶", "la", "na"], ["🦁", "le", "o", "ne"], ["🍋", "li", "mo", "ne"], ["🏝️", "i", "so", "la"],
  ["💡", "lu", "ce"], ["🐺", "lu", "po"], ["🍞", "pa", "ne"], ["🍐", "pe", "ra"], ["🐭", "to", "po"],
  ["🎲", "da", "do"], ["☝️", "di", "to"], ["🧚", "fa", "ta"], ["🚢", "na", "ve"], ["⛵", "ve", "la"],
  ["🏍️", "mo", "to"], ["🚲", "bi", "ci"], ["🐶", "ca", "ne"], ["🏠", "ca", "sa"], ["🍇", "u", "va"],
  ["🐝", "a", "pe"], ["🐋", "ba", "le", "na"], ["🎁", "re", "ga", "lo"], ["🍦", "ge", "la", "to"],
  ["🥕", "ca", "ro", "ta"], ["🐑", "pe", "co", "ra"],
  // con sillabe di tre lettere
  ["🐯", "ti", "gre"], ["🌌", "spa", "zio"], ["🪐", "pia", "ne", "ta"], ["🚂", "tre", "no"], ["🚀", "raz", "zo"],
  ["🌸", "fio", "re"], ["📖", "li", "bro"], ["🎂", "tor", "ta"], ["❤️", "cuo", "re"],
  // tre sillabe
  ["✏️", "ma", "ti", "ta"], ["🐌", "lu", "ma", "ca"], ["👑", "co", "ro", "na"], ["🍓", "fra", "go", "la"],
  ["🐬", "del", "fi", "no"], ["🐧", "pin", "gui", "no"], ["🦋", "far", "fal", "la"], ["🏰", "ca", "stel", "lo"],
  // quattro
  ["🍅", "po", "mo", "do", "ro"], ["☎️", "te", "le", "fo", "no"], ["🐢", "tar", "ta", "ru", "ga"],
  ["🐘", "e", "le", "fan", "te"], ["🚦", "se", "ma", "fo", "ro"], ["🦄", "u", "ni", "cor", "no"],
  ["⛈️", "tem", "po", "ra", "le"], ["🦕", "di", "no", "sau", "ro"], ["🐊", "coc", "co", "dril", "lo"],
  // cinque
  ["🌈", "ar", "co", "ba", "le", "no"], ["🦏", "ri", "no", "ce", "ron", "te"], ["🚗", "au", "to", "mo", "bi", "le"],
  ["🚁", "e", "li", "cot", "te", "ro"], ["✈️", "a", "e", "ro", "pla", "no"],
].map(([img, ...sill]) => ({ img, sill, testo: sill.join("") }));
const FRASI = { bravissimo: "Bravissimo!" };
// Le sillabe che servono alle parole e non stanno nella tabella di base.
const ALTRE_SILLABE = [...new Set(PAROLE.flatMap(p => p.sill))].filter(s => !SILLABE.includes(s) && !VOCALI.includes(s));
const suono = l => CONSONANTI.includes(l) ? l.repeat(3) : l; // m → "mmm"
const DA_REGISTRARE = [
  ["Vocali", VOCALI], ["Consonanti", CONSONANTI.map(suono)], ["Sillabe", SILLABE], ["Altre sillabe", ALTRE_SILLABE],
  ["Parole", PAROLE.map(p => p.testo)], ["Frasi", Object.keys(FRASI)],
];

// Registrazioni salvate in questo browser (chiave → WAV in base64).
const archivio = {
  apri: () => new Promise((ok, ko) => {
    const r = indexedDB.open("trenino-voce", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("clip");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  }),
  async salva(chiave, b64) {
    const db = await this.apri();
    return new Promise((ok, ko) => {
      const t = db.transaction("clip", "readwrite");
      t.objectStore("clip").put(b64, chiave);
      t.oncomplete = () => { db.close(); ok(); };
      t.onerror = t.onabort = () => { db.close(); ko(t.error); };
    });
  },
  async tutte() {
    const db = await this.apri();
    return new Promise((ok, ko) => {
      const clip = {}, r = db.transaction("clip").objectStore("clip").openCursor();
      r.onsuccess = () => {
        const c = r.result;
        if (c) { clip[c.key] = c.value; c.continue(); } else { db.close(); ok(clip); }
      };
      r.onerror = () => { db.close(); ko(r.error); };
    });
  },
};

// Voce: prima le registrazioni, poi la voce del browser come segnaposto.
const voce = {
  clip: {}, turno: 0, ferma: null, player: null,
  async carica() {
    this.clip = { ...window.VOCE };
    try { Object.assign(this.clip, await archivio.tutte()); } catch { /* archivio non disponibile: restano i file */ }
  },
  // Pronuncia le chiavi in fila. Una nuova chiamata interrompe la precedente e restituisce false a quella vecchia.
  async di(...chiavi) {
    const mio = ++this.turno;
    if (this.ferma) this.ferma();
    for (const k of chiavi) {
      await this.una(k);
      if (mio !== this.turno) return false;
    }
    return true;
  },
  zitta() { this.turno++; if (this.ferma) this.ferma(); },
  una(k) {
    return new Promise(ok => {
      let timer, url;
      const fine = () => {
        clearTimeout(timer);
        if (this.ferma === fine) this.ferma = null;
        if (this.player) this.player.pause();
        if (url) URL.revokeObjectURL(url);
        if (window.speechSynthesis) speechSynthesis.cancel();
        ok();
      };
      this.ferma = fine;
      timer = setTimeout(fine, 6000); // se il browser non segnala la fine, il gioco va avanti
      if (this.clip[k]) {
        // Un solo player: iOS lo sblocca al primo tocco e poi resta sbloccato.
        const p = this.player = this.player || new Audio();
        url = URL.createObjectURL(new Blob([Uint8Array.from(atob(this.clip[k]), c => c.charCodeAt(0))], { type: "audio/wav" }));
        p.onended = p.onerror = () => this.ferma === fine && fine();
        p.src = url;
        p.play().catch(() => this.ferma === fine && fine());
      } else if (/^([mlsnr])\1\1$/.test(k) || !window.speechSynthesis) {
        // La voce del browser direbbe "emme": meglio una pausa.
        clearTimeout(timer); timer = setTimeout(fine, 350);
      } else {
        clearTimeout(timer); timer = setTimeout(fine, 2500);
        const u = new SpeechSynthesisUtterance(FRASI[k] || k);
        u.lang = "it-IT"; u.rate = 0.8;
        u.voice = speechSynthesis.getVoices().find(v => v.lang.replace("_", "-") === "it-IT") || null;
        u.onend = u.onerror = () => this.ferma === fine && fine();
        speechSynthesis.speak(u);
      }
    });
  },
};

if (typeof module !== "undefined") module.exports = { VOCALI, CONSONANTI, SILLABE, ALTRE_SILLABE, PAROLE, DA_REGISTRARE };
