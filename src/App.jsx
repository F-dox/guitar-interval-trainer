import { useState, useEffect, useCallback, useRef } from "react";

// ─── TEORIA MUSICALE ────────────────────────────────────────────────────────
//
// Regola fondamentale: la lettera della nota di arrivo è determinata
// dal grado diatonico dell'intervallo a partire dalla radice.
// Una terza parte sempre da un grado di terza, una quinta da un grado di quinta.
// L'alterazione (# / b / ##  / bb) si calcola per far corrispondere i semitoni esatti.
//
// Esempi:
//   C  + terza minore  → E  (grado 3) ma 3 st → Eb  ✓
//   F# + quinta dim    → C  (grado 5 da F# = C#) meno 1 st → C  ✓  (C# dim = C natural)
//   C  + quinta dim    → G  (grado 5) ma 6 st → Gb  ✓  (non F#!)
//   B  + seconda min   → C  (grado 2) ma 1 st → C   ✓  (non C#!)
//   E  + quarta aum    → A# (grado 4 = A) +1 st → A# ✓  (non Bb!)

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];

// Semitoni di ogni nota naturale da C
const NATURAL_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// Parsa una nota nelle sue componenti: lettera + alterazione in semitoni
// "C"  → { letter: "C", alter: 0 }
// "F#" → { letter: "F", alter: +1 }
// "Bb" → { letter: "B", alter: -1 }
// "E#" → { letter: "E", alter: +1 }
// "Fb" → { letter: "F", alter: -1 }
function parseNote(note) {
  const letter = note[0];
  const rest = note.slice(1);
  let alter = 0;
  for (const ch of rest) {
    if (ch === "#") alter += 1;
    else if (ch === "b") alter -= 1;
  }
  return { letter, alter };
}

// Ricostruisce una nota da lettera + alterazione
function buildNote(letter, alter) {
  if (alter === 0) return letter;
  if (alter > 0) return letter + "#".repeat(alter);
  return letter + "b".repeat(-alter);
}

// Semitoni assoluti di una nota (rispetto a C, mod 12)
function noteToSemitones(note) {
  const { letter, alter } = parseNote(note);
  return ((NATURAL_SEMITONES[letter] + alter) % 12 + 12) % 12;
}

// ── CUORE DEL MOTORE TEORICO ─────────────────────────────────────────────────
//
// Dato root (es. "F#") e interval (es. { semitones: 6, degree: 5 })
// restituisce la nota teoricamente corretta (es. "C").
//
// Algoritmo:
//  1. Trova la lettera di destinazione: LETTERS[(rootLetterIdx + degree - 1) % 7]
//  2. Calcola i semitoni naturali di quella lettera
//  3. Calcola l'alterazione necessaria per far tornare i semitoni totali
//
function applyInterval(rootNote, interval) {
  const { letter: rootLetter, alter: rootAlter } = parseNote(rootNote);
  const rootLetterIdx = LETTERS.indexOf(rootLetter);

  // Grado diatonico (1-based): 1=unisono, 2=seconda, 3=terza, ...
  const degree = interval.degree;

  // Lettera di arrivo
  const targetLetterIdx = (rootLetterIdx + degree - 1) % 7;
  const targetLetter = LETTERS[targetLetterIdx];

  // Semitoni naturali della radice (con la sua alterazione)
  const rootSt = ((NATURAL_SEMITONES[rootLetter] + rootAlter) % 12 + 12) % 12;

  // Semitoni attesi dell'intervallo
  const targetSt = (rootSt + interval.semitones) % 12;

  // Semitoni naturali della lettera di destinazione
  const targetNaturalSt = NATURAL_SEMITONES[targetLetter];

  // Alterazione necessaria
  let alter = targetSt - targetNaturalSt;

  // Normalizza: scegli tra -1,0,+1 evitando salti di ottava inutili
  // (es. alter=11 → -1,  alter=-11 → +1)
  if (alter > 6)  alter -= 12;
  if (alter < -6) alter += 12;

  return buildNote(targetLetter, alter);
}

const INTERVALS = [
  { name: "unisono",          semitones: 0,  degree: 1, short: "P1", quality: "giusto"    },
  { name: "seconda minore",   semitones: 1,  degree: 2, short: "m2", quality: "minore"    },
  { name: "seconda maggiore", semitones: 2,  degree: 2, short: "M2", quality: "maggiore"  },
  { name: "terza minore",     semitones: 3,  degree: 3, short: "m3", quality: "minore"    },
  { name: "terza maggiore",   semitones: 4,  degree: 3, short: "M3", quality: "maggiore"  },
  { name: "quarta giusta",    semitones: 5,  degree: 4, short: "P4", quality: "giusto"    },
  { name: "quarta aumentata", semitones: 6,  degree: 4, short: "A4", quality: "aumentato" },
  { name: "quinta diminuita", semitones: 6,  degree: 5, short: "d5", quality: "diminuito" },
  { name: "quinta giusta",    semitones: 7,  degree: 5, short: "P5", quality: "giusto"    },
  { name: "sesta minore",     semitones: 8,  degree: 6, short: "m6", quality: "minore"    },
  { name: "sesta maggiore",   semitones: 9,  degree: 6, short: "M6", quality: "maggiore"  },
  { name: "settima minore",   semitones: 10, degree: 7, short: "m7", quality: "minore"    },
  { name: "settima maggiore", semitones: 11, degree: 7, short: "M7", quality: "maggiore"  },
  { name: "ottava",           semitones: 12, degree: 1, short: "P8", quality: "giusto"    },
];

// ─────────────────────────────────────────────────────────────────────────────

const NATURAL_NOTES = ["C", "D", "E", "F", "G", "A", "B"];
const ALL_NOTES = [
  "C", "C#", "Db", "D", "D#", "Eb", "E",
  "F", "F#", "Gb", "G", "G#", "Ab",
  "A", "A#", "Bb", "B",
];
const ADVANCED_NOTES = [...ALL_NOTES, "E#", "B#", "Fb", "Cb"];

// Semitoni cromatici (per il manico)
const CHROMATIC = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

function getCorrectNote(root, interval) {
  if (interval.semitones === 0 || interval.semitones === 12) return root;
  return applyInterval(root, interval);
}

// ── GENERA DISTRATTORI TEORICAMENTE COERENTI ─────────────────────────────────
//
// I distrattori devono essere note teoricamente plausibili, non cromàtiche casuali.
// Strategia: stessa lettera con alterazione diversa (enarmonia errata),
// lettera adiacente con alterazione plausibile, qualità diversa dello stesso grado.
//
function generateDistractors(correct, root, interval, count = 3) {
  const { letter: cLetter, alter: cAlter } = parseNote(correct);
  const distractors = new Set();

  // 1. Stessa lettera, alterazione ±1 (errore di qualità)
  distractors.add(buildNote(cLetter, cAlter + 1));
  distractors.add(buildNote(cLetter, cAlter - 1));

  // 2. Lettera adiacente (errore di grado), stessa alterazione grezza
  const cIdx = LETTERS.indexOf(cLetter);
  const adjUp   = LETTERS[(cIdx + 1) % 7];
  const adjDown  = LETTERS[(cIdx + 6) % 7];
  // alterazione calcolata per avere gli stessi semitoni cromatici ma lettera sbagliata
  const correctSt = noteToSemitones(correct);
  for (const adj of [adjUp, adjDown]) {
    const adjNatural = NATURAL_SEMITONES[adj];
    let a = ((correctSt - adjNatural) % 12 + 12) % 12;
    if (a > 6) a -= 12;
    distractors.add(buildNote(adj, a));
  }

  // 3. Enarmonica della nota corretta (inganno classico)
  const enharmonicAlter = cAlter === 0
    ? (noteToSemitones(correct) === 0 ? 1 : -1)  // es. C → B# o Dbb
    : -cAlter;
  // calcola la lettera enarmonica
  const enSt = noteToSemitones(correct);
  for (const l of LETTERS) {
    if (l === cLetter) continue;
    const nat = NATURAL_SEMITONES[l];
    let a = ((enSt - nat) % 12 + 12) % 12;
    if (a > 6) a -= 12;
    const enh = buildNote(l, a);
    if (enh !== correct) { distractors.add(enh); break; }
  }

  // Rimuovi la risposta corretta dai distrattori
  distractors.delete(correct);

  // Filtra note assurde (alterazioni > ±2)
  const filtered = [...distractors].filter(n => {
    const { alter } = parseNote(n);
    return Math.abs(alter) <= 2;
  });

  // Integra con note dello stesso grado ma qualità diversa se ancora pochi
  if (filtered.length < count) {
    for (const iv of INTERVALS) {
      if (iv.degree === interval.degree && iv.name !== interval.name) {
        const alt = applyInterval(root, iv);
        if (alt !== correct) filtered.push(alt);
      }
    }
  }

  return filtered.filter(n => n !== correct).slice(0, count);
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function randomFrom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ─── FRETBOARD ───────────────────────────────────────────────────────────────

const OPEN_STRINGS_MIDI = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4
const OPEN_STRINGS_NOTES = ["E", "A", "D", "G", "B", "E"];

// Equivalenza cromatica: converte note con alterazioni avanzate nel nome CHROMATIC
// Necessaria per il highlight del manico (che usa solo CHROMATIC)
function chromaticEquiv(note) {
  const map = {
    "Db":"C#","Eb":"D#","Fb":"E","Gb":"F#","Ab":"G#","Bb":"A#","Cb":"B",
    "E#":"F","B#":"C","Dbb":"C","Ebb":"D","Gbb":"F","Abb":"G","Bbb":"A",
    "C##":"D","D##":"E","F##":"G","G##":"A","A##":"B",
  };
  return map[note] || note;
}

function fretNote(stringIdx, fret) {
  // stringIdx: 0=low E, 5=high E
  const openMidi = OPEN_STRINGS_MIDI[stringIdx];
  const midi = openMidi + fret;
  return CHROMATIC[midi % 12];
}

// ─── CAGED ───────────────────────────────────────────────────────────────────

const CAGED_SHAPES = {
  C: { root: "C", frets: [[0,3,2,0,1,0], [null,3,2,0,1,0]], baseFret: 0 },
  A: { root: "A", frets: [[null,0,2,2,2,0]], baseFret: 0 },
  G: { root: "G", frets: [[3,2,0,0,0,3], [3,2,0,0,3,3]], baseFret: 0 },
  E: { root: "E", frets: [[0,2,2,1,0,0]], baseFret: 0 },
  D: { root: "D", frets: [[null,null,0,2,3,2]], baseFret: 0 },
};

// ─── PALETTE & STILI ─────────────────────────────────────────────────────────

const C = {
  bg: "#0D0D0F",
  panel: "#14141A",
  card: "#1A1A24",
  border: "#2A2A38",
  gold: "#E8C87A",
  goldDim: "#A8883A",
  teal: "#4ECDC4",
  red: "#FF6B6B",
  smoke: "#8B8B9E",
  text: "#E8E8F0",
  textDim: "#6B6B80",
  fret: "#3A3A4A",
  wood: "#2C1810",
  woodLight: "#4A2E1A",
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&family=Inter:wght@400;500&display=swap');
  
  * { box-sizing: border-box; margin: 0; padding: 0; }
  
  body {
    background: ${C.bg};
    color: ${C.text};
    font-family: 'Inter', sans-serif;
    min-height: 100vh;
  }

  .app {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 24px;
    border-bottom: 1px solid ${C.border};
    background: ${C.panel};
  }

  .logo {
    font-family: 'Space Grotesk', sans-serif;
    font-size: 18px;
    font-weight: 700;
    color: ${C.gold};
    letter-spacing: -0.5px;
  }

  .logo span { color: ${C.smoke}; font-weight: 400; }

  .nav-tabs {
    display: flex;
    gap: 4px;
    background: ${C.bg};
    padding: 4px;
    border-radius: 10px;
  }

  .nav-tab {
    padding: 6px 14px;
    border-radius: 7px;
    border: none;
    background: transparent;
    color: ${C.smoke};
    font-family: 'Inter', sans-serif;
    font-size: 13px;
    cursor: pointer;
    transition: all 0.15s;
  }

  .nav-tab:hover { color: ${C.text}; }
  .nav-tab.active {
    background: ${C.card};
    color: ${C.gold};
    font-weight: 500;
  }

  .main {
    flex: 1;
    padding: 24px;
    max-width: 900px;
    margin: 0 auto;
    width: 100%;
  }

  /* MODE SELECTOR */
  .mode-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
    margin-bottom: 24px;
  }

  .mode-card {
    background: ${C.card};
    border: 1px solid ${C.border};
    border-radius: 12px;
    padding: 20px 16px;
    cursor: pointer;
    transition: all 0.2s;
    text-align: left;
  }

  .mode-card:hover {
    border-color: ${C.goldDim};
    background: #1E1E2A;
  }

  .mode-card.active {
    border-color: ${C.gold};
    background: #1C1C28;
  }

  .mode-number {
    font-family: 'JetBrains Mono', monospace;
    font-size: 11px;
    color: ${C.gold};
    margin-bottom: 8px;
    opacity: 0.7;
  }

  .mode-title {
    font-family: 'Space Grotesk', sans-serif;
    font-size: 15px;
    font-weight: 600;
    color: ${C.text};
    margin-bottom: 4px;
  }

  .mode-desc {
    font-size: 12px;
    color: ${C.smoke};
    line-height: 1.4;
  }

  /* QUIZ AREA */
  .quiz-container {
    background: ${C.card};
    border: 1px solid ${C.border};
    border-radius: 16px;
    padding: 28px;
  }

  .quiz-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 24px;
  }

  .quiz-progress {
    font-family: 'JetBrains Mono', monospace;
    font-size: 13px;
    color: ${C.smoke};
  }

  .streak-badge {
    display: flex;
    align-items: center;
    gap: 6px;
    background: ${C.bg};
    border: 1px solid ${C.border};
    border-radius: 20px;
    padding: 4px 12px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 13px;
    color: ${C.gold};
  }

  .progress-bar {
    height: 2px;
    background: ${C.border};
    border-radius: 2px;
    margin-bottom: 28px;
    overflow: hidden;
  }

  .progress-fill {
    height: 100%;
    background: linear-gradient(90deg, ${C.goldDim}, ${C.gold});
    border-radius: 2px;
    transition: width 0.3s;
  }

  .question-label {
    font-size: 12px;
    color: ${C.smoke};
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 12px;
  }

  .question-text {
    font-family: 'Space Grotesk', sans-serif;
    font-size: 24px;
    font-weight: 600;
    color: ${C.text};
    margin-bottom: 8px;
    line-height: 1.3;
  }

  .question-note {
    font-family: 'JetBrains Mono', monospace;
    color: ${C.gold};
  }

  .question-interval {
    font-family: 'JetBrains Mono', monospace;
    color: ${C.teal};
  }

  .answers-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-top: 24px;
  }

  .answer-btn {
    background: ${C.panel};
    border: 1px solid ${C.border};
    border-radius: 10px;
    padding: 16px 20px;
    cursor: pointer;
    text-align: left;
    transition: all 0.15s;
    font-family: 'JetBrains Mono', monospace;
    font-size: 16px;
    color: ${C.text};
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .answer-btn:hover:not(:disabled) {
    border-color: ${C.goldDim};
    background: #1C1C26;
  }

  .answer-btn.correct {
    border-color: ${C.teal};
    background: rgba(78,205,196,0.08);
    color: ${C.teal};
  }

  .answer-btn.wrong {
    border-color: ${C.red};
    background: rgba(255,107,107,0.08);
    color: ${C.red};
  }

  .answer-btn:disabled { cursor: default; }

  .answer-letter {
    width: 24px;
    height: 24px;
    border-radius: 6px;
    background: ${C.border};
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 600;
    color: ${C.smoke};
    flex-shrink: 0;
  }

  .answer-btn.correct .answer-letter {
    background: rgba(78,205,196,0.2);
    color: ${C.teal};
  }

  .answer-btn.wrong .answer-letter {
    background: rgba(255,107,107,0.2);
    color: ${C.red};
  }

  .feedback-row {
    margin-top: 20px;
    padding: 14px 18px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .feedback-correct {
    background: rgba(78,205,196,0.08);
    border: 1px solid rgba(78,205,196,0.25);
  }

  .feedback-wrong {
    background: rgba(255,107,107,0.08);
    border: 1px solid rgba(255,107,107,0.25);
  }

  .feedback-text {
    font-size: 14px;
    color: ${C.text};
  }

  .feedback-text strong { font-family: 'JetBrains Mono', monospace; }

  .next-btn {
    background: ${C.gold};
    color: ${C.bg};
    border: none;
    border-radius: 8px;
    padding: 8px 20px;
    font-family: 'Space Grotesk', sans-serif;
    font-weight: 600;
    font-size: 14px;
    cursor: pointer;
    transition: opacity 0.15s;
  }

  .next-btn:hover { opacity: 0.85; }

  /* FRETBOARD */
  .fretboard-wrap {
    background: ${C.wood};
    border-radius: 8px;
    padding: 16px 8px;
    overflow-x: auto;
    margin: 20px 0;
    border: 1px solid #5C3A22;
    box-shadow: 0 4px 24px rgba(0,0,0,0.5);
  }

  .fret-dot-container {
    position: absolute;
    bottom: -14px;
    left: 0;
    right: 0;
    display: flex;
    justify-content: center;
  }

  .fret-position-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: ${C.smoke};
    opacity: 0.4;
  }

  /* STATS */
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 12px;
    margin-bottom: 24px;
  }

  .stat-card {
    background: ${C.card};
    border: 1px solid ${C.border};
    border-radius: 12px;
    padding: 16px;
    text-align: center;
  }

  .stat-value {
    font-family: 'JetBrains Mono', monospace;
    font-size: 28px;
    font-weight: 600;
    color: ${C.gold};
    line-height: 1;
    margin-bottom: 6px;
  }

  .stat-label {
    font-size: 11px;
    color: ${C.smoke};
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .error-table {
    background: ${C.card};
    border: 1px solid ${C.border};
    border-radius: 12px;
    overflow: hidden;
    margin-top: 20px;
  }

  .error-table-header {
    display: grid;
    grid-template-columns: 1fr 120px;
    padding: 12px 20px;
    border-bottom: 1px solid ${C.border};
    font-size: 11px;
    color: ${C.smoke};
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .error-row {
    display: grid;
    grid-template-columns: 1fr 120px;
    padding: 14px 20px;
    border-bottom: 1px solid ${C.border};
    align-items: center;
  }

  .error-row:last-child { border-bottom: none; }

  .error-name {
    font-size: 14px;
    color: ${C.text};
    font-family: 'Space Grotesk', sans-serif;
  }

  .accuracy-bar-wrap {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .accuracy-bar {
    flex: 1;
    height: 4px;
    background: ${C.border};
    border-radius: 2px;
    overflow: hidden;
  }

  .accuracy-fill {
    height: 100%;
    border-radius: 2px;
    transition: width 0.5s;
  }

  .accuracy-pct {
    font-family: 'JetBrains Mono', monospace;
    font-size: 13px;
    width: 38px;
    text-align: right;
  }

  /* DIFFICULTY */
  .diff-row {
    display: flex;
    gap: 8px;
    margin-bottom: 20px;
  }

  .diff-btn {
    padding: 6px 16px;
    border-radius: 20px;
    border: 1px solid ${C.border};
    background: transparent;
    color: ${C.smoke};
    font-size: 13px;
    cursor: pointer;
    transition: all 0.15s;
    font-family: 'Inter', sans-serif;
  }

  .diff-btn:hover { border-color: ${C.goldDim}; color: ${C.text}; }
  .diff-btn.active {
    background: ${C.gold};
    border-color: ${C.gold};
    color: ${C.bg};
    font-weight: 600;
  }

  .session-row {
    display: flex;
    gap: 8px;
    margin-bottom: 24px;
  }

  .session-btn {
    padding: 6px 14px;
    border-radius: 20px;
    border: 1px solid ${C.border};
    background: transparent;
    color: ${C.smoke};
    font-size: 13px;
    cursor: pointer;
    transition: all 0.15s;
    font-family: 'JetBrains Mono', monospace;
  }

  .session-btn:hover { border-color: ${C.teal}; color: ${C.text}; }
  .session-btn.active {
    background: rgba(78,205,196,0.1);
    border-color: ${C.teal};
    color: ${C.teal};
  }

  .start-btn {
    background: linear-gradient(135deg, ${C.gold}, #D4A840);
    color: ${C.bg};
    border: none;
    border-radius: 10px;
    padding: 14px 32px;
    font-family: 'Space Grotesk', sans-serif;
    font-weight: 700;
    font-size: 16px;
    cursor: pointer;
    transition: opacity 0.15s;
    width: 100%;
  }

  .start-btn:hover { opacity: 0.9; }

  .section-title {
    font-family: 'Space Grotesk', sans-serif;
    font-size: 13px;
    font-weight: 600;
    color: ${C.smoke};
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 10px;
  }

  .result-screen {
    text-align: center;
    padding: 40px 20px;
  }

  .result-score {
    font-family: 'JetBrains Mono', monospace;
    font-size: 72px;
    font-weight: 600;
    color: ${C.gold};
    line-height: 1;
    margin-bottom: 8px;
  }

  .result-label {
    font-size: 16px;
    color: ${C.smoke};
    margin-bottom: 32px;
  }

  .review-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 16px;
    border-radius: 8px;
    margin-bottom: 6px;
    text-align: left;
  }

  .review-correct { background: rgba(78,205,196,0.06); }
  .review-wrong { background: rgba(255,107,107,0.06); }

  .review-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .repeat-btn {
    background: ${C.card};
    border: 1px solid ${C.border};
    border-radius: 10px;
    padding: 12px 28px;
    font-family: 'Space Grotesk', sans-serif;
    font-weight: 600;
    font-size: 15px;
    color: ${C.text};
    cursor: pointer;
    margin-top: 24px;
    margin-right: 12px;
    transition: border-color 0.15s;
  }

  .repeat-btn:hover { border-color: ${C.goldDim}; }

  @media (max-width: 640px) {
    .mode-grid { grid-template-columns: 1fr 1fr; }
    .stats-grid { grid-template-columns: repeat(3, 1fr); }
    .answers-grid { grid-template-columns: 1fr; }
    .question-text { font-size: 19px; }
  }
`;

// ─── FRETBOARD SVG ───────────────────────────────────────────────────────────

function FretboardSVG({ frets = 13, highlightedCells = [], onCellClick, interactive = false }) {
  const STRING_COUNT = 6;
  const FRET_W = 52;
  const STRING_H = 36;
  const NUT_W = 8;
  const PADDING = 32;
  const DOT_FRETS = [3, 5, 7, 9, 12];

  const totalW = PADDING * 2 + NUT_W + frets * FRET_W;
  const totalH = PADDING * 2 + (STRING_COUNT - 1) * STRING_H;

  const x0 = PADDING + NUT_W;

  function cellX(fret) {
    if (fret === 0) return PADDING + NUT_W / 2;
    return x0 + (fret - 0.5) * FRET_W;
  }

  function cellY(str) {
    return PADDING + str * STRING_H;
  }

  function getHighlight(str, fret) {
    return highlightedCells.find(h => h.string === str && h.fret === fret);
  }

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      width="100%"
      style={{ display: "block", maxWidth: "100%", touchAction: "none" }}
    >
      {/* Corpo manico */}
      <rect x={PADDING} y={PADDING - 10} width={totalW - PADDING * 2} height={(STRING_COUNT - 1) * STRING_H + 20}
        rx={4} fill={C.woodLight} opacity={0.4} />

      {/* Capotasto */}
      <rect x={PADDING} y={PADDING - 10} width={NUT_W} height={(STRING_COUNT - 1) * STRING_H + 20}
        rx={3} fill="#C8A870" />

      {/* Tasti */}
      {Array.from({ length: frets }, (_, i) => (
        <rect key={i}
          x={x0 + i * FRET_W - 1}
          y={PADDING - 8}
          width={3}
          height={(STRING_COUNT - 1) * STRING_H + 16}
          rx={1}
          fill={C.fret}
        />
      ))}

      {/* Corde */}
      {Array.from({ length: STRING_COUNT }, (_, s) => (
        <line key={s}
          x1={PADDING} y1={cellY(s)}
          x2={totalW - PADDING} y2={cellY(s)}
          stroke={C.smoke}
          strokeWidth={s === 0 ? 2.5 : s === 1 ? 2.2 : s === 2 ? 1.8 : s === 3 ? 1.4 : s === 4 ? 1.1 : 0.8}
          opacity={0.5}
        />
      ))}

      {/* Dots posizione */}
      {DOT_FRETS.filter(f => f < frets).map(f => (
        <circle key={f}
          cx={x0 + (f - 0.5) * FRET_W}
          cy={PADDING + (STRING_COUNT - 1) * STRING_H + 14}
          r={3}
          fill={C.smoke}
          opacity={0.3}
        />
      ))}

      {/* Numero tasto */}
      {Array.from({ length: Math.min(frets, 13) }, (_, i) => i + 1).filter(f => f % 1 === 0).map(f => (
        <text key={f}
          x={x0 + (f - 0.5) * FRET_W}
          y={PADDING - 16}
          textAnchor="middle"
          fill={C.smoke}
          fontSize={10}
          fontFamily="JetBrains Mono"
          opacity={0.45}
        >{f}</text>
      ))}

      {/* Open string labels */}
      {Array.from({ length: STRING_COUNT }, (_, s) => (
        <text key={s}
          x={PADDING - 6}
          y={cellY(s) + 4}
          textAnchor="end"
          fill={C.smoke}
          fontSize={10}
          fontFamily="JetBrains Mono"
          opacity={0.5}
        >{OPEN_STRINGS_NOTES[s]}</text>
      ))}

      {/* Celle interattive + highlights */}
      {Array.from({ length: STRING_COUNT }, (_, s) =>
        Array.from({ length: frets + 1 }, (_, f) => {
          const h = getHighlight(s, f);
          const cx = cellX(f);
          const cy = cellY(s);
          return (
            <g key={`${s}-${f}`}>
              {interactive && (
                <circle
                  cx={cx} cy={cy} r={14}
                  fill="transparent"
                  style={{ cursor: "pointer" }}
                  onClick={() => onCellClick && onCellClick(s, f)}
                />
              )}
              {h && (
                <g>
                  <circle cx={cx} cy={cy} r={11}
                    fill={h.type === "root" ? C.gold : h.type === "correct" ? C.teal : h.type === "wrong" ? C.red : C.goldDim}
                    opacity={h.type === "hint" ? 0.3 : 1}
                  />
                  {h.note && (
                    <text x={cx} y={cy + 4}
                      textAnchor="middle"
                      fill={C.bg}
                      fontSize={h.note.length > 2 ? 8 : 10}
                      fontFamily="JetBrains Mono"
                      fontWeight="600"
                    >{h.note}</text>
                  )}
                  {h.type === "root" && (
                    <circle cx={cx} cy={cy} r={14}
                      fill="none"
                      stroke={C.gold}
                      strokeWidth={1.5}
                      opacity={0.4}
                    />
                  )}
                </g>
              )}
            </g>
          );
        })
      )}
    </svg>
  );
}

// ─── GENERAZIONE DOMANDE ─────────────────────────────────────────────────────

function getNotePool(difficulty) {
  if (difficulty === "base") return NATURAL_NOTES;
  if (difficulty === "intermedia") return ALL_NOTES;
  return ADVANCED_NOTES;
}

function getIntervalPool(difficulty) {
  if (difficulty === "base") {
    return INTERVALS.filter(i =>
      ["giusto", "minore", "maggiore"].includes(i.quality) &&
      i.semitones > 0 && i.semitones <= 12 &&
      i.name !== "ottava"
    );
  }
  if (difficulty === "intermedia") {
    return INTERVALS.filter(i => i.semitones > 0 && i.semitones <= 12 && i.name !== "ottava");
  }
  return INTERVALS.filter(i => i.semitones > 0 && i.semitones <= 12 && i.name !== "ottava");
}

// ── MODALITÀ 2: riconoscimento diatonico ─────────────────────────────────────
//
// Data radice e nota target (entrambe con la lettera corretta),
// determina quale intervallo le collega guardando:
//  1. distanza di lettere (grado)
//  2. distanza di semitoni (qualità)
//
function intervalBetweenNotes(root, target) {
  const { letter: rL, alter: rA } = parseNote(root);
  const { letter: tL, alter: tA } = parseNote(target);

  const rIdx = LETTERS.indexOf(rL);
  const tIdx = LETTERS.indexOf(tL);

  const degree = ((tIdx - rIdx + 7) % 7) + 1;

  const rSt = ((NATURAL_SEMITONES[rL] + rA) % 12 + 12) % 12;
  const tSt = ((NATURAL_SEMITONES[tL] + tA) % 12 + 12) % 12;
  const semitones = (tSt - rSt + 12) % 12;

  return INTERVALS.find(iv => iv.degree === degree && iv.semitones === semitones) || null;
}

// Genera distrattori per Modalità 2
function generateIntervalDistractors(correctInterval, root, allIntervals, count = 3) {
  const candidates = new Set();

  allIntervals
    .filter(iv => iv.semitones === correctInterval.semitones && iv.name !== correctInterval.name)
    .forEach(iv => candidates.add(iv.name));

  allIntervals
    .filter(iv => iv.degree === correctInterval.degree && iv.name !== correctInterval.name)
    .forEach(iv => candidates.add(iv.name));

  const adjDegrees = [(correctInterval.degree % 7) + 1, ((correctInterval.degree - 2 + 7) % 7) + 1];
  adjDegrees.forEach(deg => {
    allIntervals
      .filter(iv => iv.degree === deg && iv.name !== correctInterval.name)
      .forEach(iv => candidates.add(iv.name));
  });

  return shuffle([...candidates]).slice(0, count);
}

function generateQuestion(mode, difficulty) {
  const notes = getNotePool(difficulty);
  const intervals = getIntervalPool(difficulty);

  if (mode === 1) {
    const root = randomFrom(notes);
    const interval = randomFrom(intervals);
    const correct = getCorrectNote(root, interval);
    const distractors = generateDistractors(correct, root, interval);
    const unique = [...new Set([...distractors])].filter(n => n !== correct).slice(0, 3);
    const choices = shuffle([correct, ...unique]);
    return { type: 1, root, interval, correct, choices };
  }

  if (mode === 2) {
    const root = randomFrom(notes);
    const interval = randomFrom(intervals);
    const target = getCorrectNote(root, interval);

    const distNames = generateIntervalDistractors(interval, root, intervals);
    const allNames = [interval.name, ...distNames.filter(n => n !== interval.name)].slice(0, 4);
    const choiceIntervals = allNames.map(name => INTERVALS.find(iv => iv.name === name)).filter(Boolean);
    const choices = shuffle(choiceIntervals);

    return { type: 2, root, target, correct: interval.name, interval, choices };
  }

  return null;
}

// ─── MAIN APP ────────────────────────────────────────────────────────────────

const MODES = [
  { id: 1, label: "Trova la Nota", desc: "Da una nota e un intervallo, trova la nota target" },
  { id: 2, label: "Trova l'Intervallo", desc: "Identifica l'intervallo tra due note" },
  { id: 3, label: "Fretboard Trainer", desc: "Trova la nota sul manico" },
  { id: 4, label: "Tutte le posizioni", desc: "Evidenzia tutte le occorrenze sul manico" },
  { id: 5, label: "CAGED Trainer", desc: "Vedi gli intervalli dentro gli accordi" },
  { id: 6, label: "Blues Trainer", desc: "Trova le funzioni armoniche su un accordo" },
];

const DIFFICULTIES = ["base", "intermedia", "avanzata"];
const SESSIONS = [10, 20, 50, 999];
const SESSION_LABELS = ["10", "20", "50", "∞"];

export default function App() {
  const [tab, setTab] = useState("allenamento"); // allenamento | statistiche
  const [mode, setMode] = useState(null);
  const [difficulty, setDifficulty] = useState("base");
  const [sessionSize, setSessionSize] = useState(10);
  const [quizState, setQuizState] = useState(null); // null | "playing" | "result"

  // Stats
  const [allStats, setAllStats] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("git_stats") || "null") || {
        total: 0, correct: 0, streak: 0, bestStreak: 0,
        byInterval: {}, history: []
      };
    } catch { return { total: 0, correct: 0, streak: 0, bestStreak: 0, byInterval: {}, history: [] }; }
  });

  const [questions, setQuestions] = useState([]);
  const [qIdx, setQIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [sessionResults, setSessionResults] = useState([]);
  const [streak, setStreak] = useState(0);

  const saveStats = useCallback((s) => {
    setAllStats(s);
    try { localStorage.setItem("git_stats", JSON.stringify(s)); } catch {}
  }, []);

  function startSession() {
    if (!mode) return;
    const qs = Array.from({ length: sessionSize === 999 ? 20 : sessionSize }, () =>
      generateQuestion(mode, difficulty)
    ).filter(Boolean);
    setQuestions(qs);
    setQIdx(0);
    setSelected(null);
    setSessionResults([]);
    setStreak(0);
    setQuizState("playing");
  }

  function handleAnswer(choice) {
    if (selected !== null) return;
    const q = questions[qIdx];
    const isCorrect = (q.type === 1 && choice === q.correct) ||
                      (q.type === 2 && choice === q.correct);

    setSelected(choice);

    const intervalName = q.interval?.name || q.interval?.name;
    const newStreak = isCorrect ? streak + 1 : 0;
    setStreak(newStreak);

    const newStats = { ...allStats };
    newStats.total++;
    if (isCorrect) newStats.correct++;
    if (newStreak > newStats.bestStreak) newStats.bestStreak = newStreak;
    newStats.streak = newStreak;

    const key = q.interval?.name || "";
    if (key) {
      if (!newStats.byInterval[key]) newStats.byInterval[key] = { total: 0, correct: 0 };
      newStats.byInterval[key].total++;
      if (isCorrect) newStats.byInterval[key].correct++;
    }

    saveStats(newStats);
    setSessionResults(prev => [...prev, { q, choice, isCorrect }]);
  }

  function nextQuestion() {
    if (qIdx + 1 >= questions.length) {
      setQuizState("result");
    } else {
      setQIdx(qIdx + 1);
      setSelected(null);
    }
  }

  function resetSession() {
    setQuizState(null);
    setMode(null);
  }

  const q = questions[qIdx];
  const LETTERS = ["A", "B", "C", "D"];

  return (
    <>
      <style>{css}</style>
      <div className="app">
        <header className="header">
          <div className="logo">GIT <span>— Guitar Interval Trainer</span></div>
          <nav className="nav-tabs">
            <button className={`nav-tab ${tab === "allenamento" ? "active" : ""}`} onClick={() => setTab("allenamento")}>Allenamento</button>
            <button className={`nav-tab ${tab === "statistiche" ? "active" : ""}`} onClick={() => setTab("statistiche")}>Statistiche</button>
          </nav>
        </header>

        <main className="main">
          {tab === "allenamento" && (
            <>
              {quizState === null && (
                <>
                  {/* Modalità */}
                  <div className="section-title">Modalità</div>
                  <div className="mode-grid">
                    {MODES.map(m => (
                      <div key={m.id}
                        className={`mode-card ${mode === m.id ? "active" : ""} ${m.id > 2 ? "coming-soon" : ""}`}
                        onClick={() => m.id <= 2 && setMode(m.id)}
                        style={m.id > 2 ? { opacity: 0.45, cursor: "not-allowed" } : {}}
                      >
                        <div className="mode-number">0{m.id}</div>
                        <div className="mode-title">{m.label}</div>
                        <div className="mode-desc">{m.id > 2 ? "Prossimamente" : m.desc}</div>
                      </div>
                    ))}
                  </div>

                  {/* Difficoltà */}
                  <div className="section-title" style={{ marginTop: 20 }}>Difficoltà</div>
                  <div className="diff-row">
                    {DIFFICULTIES.map(d => (
                      <button key={d} className={`diff-btn ${difficulty === d ? "active" : ""}`}
                        onClick={() => setDifficulty(d)}>
                        {d.charAt(0).toUpperCase() + d.slice(1)}
                      </button>
                    ))}
                  </div>

                  {/* Sessione */}
                  <div className="section-title">Domande</div>
                  <div className="session-row">
                    {SESSIONS.map((s, i) => (
                      <button key={s} className={`session-btn ${sessionSize === s ? "active" : ""}`}
                        onClick={() => setSessionSize(s)}>
                        {SESSION_LABELS[i]}
                      </button>
                    ))}
                  </div>

                  {/* Manico decorativo */}
                  <div className="fretboard-wrap" style={{ marginBottom: 24 }}>
                    <FretboardSVG frets={12} highlightedCells={[
                      { string: 0, fret: 0, type: "root", note: "E" },
                      { string: 0, fret: 7, type: "correct", note: "B" },
                      { string: 1, fret: 5, type: "correct", note: "E" },
                      { string: 2, fret: 5, type: "hint", note: "G#" },
                      { string: 3, fret: 4, type: "hint", note: "B" },
                      { string: 5, fret: 0, type: "root", note: "E" },
                    ]} />
                  </div>

                  <button className="start-btn" onClick={startSession} disabled={!mode}
                    style={!mode ? { opacity: 0.4, cursor: "not-allowed" } : {}}>
                    {mode ? `Inizia — ${MODE_LABELS[mode]}` : "Seleziona una modalità"}
                  </button>
                </>
              )}

              {quizState === "playing" && q && (
                <div className="quiz-container">
                  <div className="quiz-meta">
                    <span className="quiz-progress">
                      {qIdx + 1} / {questions.length}
                    </span>
                    <div className="streak-badge">
                      🔥 {streak}
                    </div>
                  </div>

                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${((qIdx) / questions.length) * 100}%` }} />
                  </div>

                  {/* Domanda */}
                  {q.type === 1 && (
                    <>
                      <div className="question-label">Trova la nota</div>
                      <div className="question-text">
                        Qual è la <span className="question-interval">{q.interval.name}</span> di{" "}
                        <span className="question-note">{q.root}</span>?
                      </div>
                      <div className="answers-grid">
                        {q.choices.map((c, i) => {
                          let cls = "";
                          if (selected !== null) {
                            if (c === q.correct) cls = "correct";
                            else if (c === selected) cls = "wrong";
                          }
                          return (
                            <button key={c} className={`answer-btn ${cls}`}
                              onClick={() => handleAnswer(c)} disabled={selected !== null}>
                              <span className="answer-letter">{LETTERS[i]}</span>
                              <span>{c}</span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {q.type === 2 && (
                    <>
                      <div className="question-label">Trova l'intervallo</div>
                      <div className="question-text">
                        Che intervallo c'è tra{" "}
                        <span className="question-note">{q.root}</span> e{" "}
                        <span className="question-note">{q.target}</span>?
                      </div>
                      <div className="answers-grid">
                        {q.choices.map((c, i) => {
                          let cls = "";
                          if (selected !== null) {
                            if (c.name === q.correct) cls = "correct";
                            else if (c.name === selected) cls = "wrong";
                          }
                          return (
                            <button key={c.name} className={`answer-btn ${cls}`}
                              onClick={() => handleAnswer(c.name)} disabled={selected !== null}>
                              <span className="answer-letter">{LETTERS[i]}</span>
                              <span style={{ textTransform: "capitalize" }}>{c.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {selected !== null && (
                    <div className={`feedback-row ${sessionResults[sessionResults.length - 1]?.isCorrect ? "feedback-correct" : "feedback-wrong"}`}>
                      <div className="feedback-text">
                        {sessionResults[sessionResults.length - 1]?.isCorrect
                          ? <span style={{ color: C.teal }}>✓ Corretto!</span>
                          : <span style={{ color: C.red }}>✗ La risposta era <strong>{q.correct}</strong></span>
                        }
                      </div>
                      <button className="next-btn" onClick={nextQuestion}>
                        {qIdx + 1 >= questions.length ? "Risultati" : "Avanti →"}
                      </button>
                    </div>
                  )}

                  {/* Mini fretboard contestuale */}
                  {selected !== null && (
                    <div className="fretboard-wrap" style={{ marginTop: 20 }}>
                      <FretboardSVG frets={12} highlightedCells={
                        (() => {
                          const cells = [];
                          const rootNote = q.root;
                          const targetNote = q.type === 1 ? q.correct : q.target;
                          const rootChrom = chromaticEquiv(rootNote);
                          const targetChrom = chromaticEquiv(targetNote);
                          for (let s = 0; s < 6; s++) {
                            for (let f = 0; f <= 12; f++) {
                              const n = fretNote(s, f);
                              if (n === rootChrom) cells.push({ string: s, fret: f, type: "root", note: rootNote });
                              else if (n === targetChrom) cells.push({ string: s, fret: f, type: "correct", note: targetNote });
                            }
                          }
                          return cells;
                        })()
                      } />
                    </div>
                  )}
                </div>
              )}

              {quizState === "result" && (
                <div className="quiz-container">
                  <div className="result-screen">
                    <div className="result-score">
                      {Math.round((sessionResults.filter(r => r.isCorrect).length / sessionResults.length) * 100)}%
                    </div>
                    <div className="result-label">
                      {sessionResults.filter(r => r.isCorrect).length} su {sessionResults.length} corrette
                    </div>

                    <div style={{ maxHeight: 280, overflowY: "auto", marginBottom: 8 }}>
                      {sessionResults.map((r, i) => (
                        <div key={i} className={`review-item ${r.isCorrect ? "review-correct" : "review-wrong"}`}>
                          <div className="review-dot" style={{ background: r.isCorrect ? C.teal : C.red }} />
                          <div style={{ fontSize: 13, color: C.smoke, flex: 1 }}>
                            {r.q.type === 1
                              ? <><span style={{ color: C.gold, fontFamily: "JetBrains Mono" }}>{r.q.root}</span> + {r.q.interval.name}</>
                              : <><span style={{ color: C.gold, fontFamily: "JetBrains Mono" }}>{r.q.root}</span> → <span style={{ color: C.gold, fontFamily: "JetBrains Mono" }}>{r.q.target}</span></>
                            }
                          </div>
                          <div style={{ fontSize: 13, fontFamily: "JetBrains Mono", color: r.isCorrect ? C.teal : C.red }}>
                            {r.isCorrect ? "✓" : `✗ ${r.q.correct}`}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div>
                      <button className="repeat-btn" onClick={() => { setQuizState(null); }}>
                        ← Menu
                      </button>
                      <button className="start-btn" style={{ width: "auto", padding: "12px 28px" }}
                        onClick={startSession}>
                        Ripeti sessione
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {tab === "statistiche" && (
            <StatsTab stats={allStats} onReset={() => {
              const empty = { total: 0, correct: 0, streak: 0, bestStreak: 0, byInterval: {}, history: [] };
              saveStats(empty);
            }} />
          )}
        </main>
      </div>
    </>
  );
}

const MODE_LABELS = {
  1: "Trova la Nota",
  2: "Trova l'Intervallo",
};

function StatsTab({ stats, onReset }) {
  const pct = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;

  const intervalRows = Object.entries(stats.byInterval)
    .map(([name, s]) => ({ name, pct: Math.round((s.correct / s.total) * 100), total: s.total }))
    .sort((a, b) => a.pct - b.pct);

  function accColor(p) {
    if (p >= 80) return C.teal;
    if (p >= 60) return C.gold;
    return C.red;
  }

  const weakIntervals = intervalRows.filter(r => r.pct < 70 && r.total >= 3);

  return (
    <>
      <div className="stats-grid">
        {[
          { v: stats.total, l: "Quiz totali" },
          { v: stats.correct, l: "Corrette" },
          { v: `${pct}%`, l: "Precisione" },
          { v: stats.bestStreak, l: "Serie migliore" },
          { v: stats.streak, l: "Serie attuale" },
        ].map(s => (
          <div key={s.l} className="stat-card">
            <div className="stat-value">{s.v}</div>
            <div className="stat-label">{s.l}</div>
          </div>
        ))}
      </div>

      {weakIntervals.length > 0 && (
        <div style={{
          background: "rgba(255,107,107,0.06)",
          border: `1px solid rgba(255,107,107,0.2)`,
          borderRadius: 12,
          padding: "16px 20px",
          marginBottom: 20,
        }}>
          <div className="section-title" style={{ color: C.red, marginBottom: 8 }}>⚡ Punti deboli rilevati</div>
          <div style={{ fontSize: 13, color: C.smoke, marginBottom: 10 }}>
            Hai difficoltà con: {weakIntervals.map(r => <strong key={r.name} style={{ color: C.text, marginRight: 8 }}>{r.name}</strong>)}
          </div>
          <div style={{ fontSize: 12, color: C.textDim }}>
            Torna in allenamento per esercitarti su questi intervalli specifici.
          </div>
        </div>
      )}

      {intervalRows.length > 0 ? (
        <div className="error-table">
          <div className="error-table-header">
            <span>Intervallo</span>
            <span>Precisione</span>
          </div>
          {intervalRows.map(r => (
            <div key={r.name} className="error-row">
              <div className="error-name">{r.name}</div>
              <div className="accuracy-bar-wrap">
                <div className="accuracy-bar">
                  <div className="accuracy-fill" style={{ width: `${r.pct}%`, background: accColor(r.pct) }} />
                </div>
                <span className="accuracy-pct" style={{ color: accColor(r.pct) }}>{r.pct}%</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{
          background: C.card, border: `1px solid ${C.border}`,
          borderRadius: 12, padding: "40px 20px", textAlign: "center",
          color: C.smoke, fontSize: 14,
        }}>
          Nessuna statistica ancora. Inizia il tuo primo allenamento!
        </div>
      )}

      {stats.total > 0 && (
        <div style={{ marginTop: 20, textAlign: "right" }}>
          <button onClick={onReset} style={{
            background: "transparent", border: `1px solid ${C.border}`,
            borderRadius: 8, padding: "8px 16px", color: C.smoke,
            fontSize: 13, cursor: "pointer",
          }}>
            Azzera statistiche
          </button>
        </div>
      )}
    </>
  );
}