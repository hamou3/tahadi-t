import { takeFresh } from "@/lib/local-seen";
import {
  COURT_CASES,
  DRAW_WORDS,
  SIDE_QUESTIONS,
  SILENT_ARAB,
  SILENT_EGYPTIAN,
  TABOO_WORDS,
  WAVE_QUESTIONS,
  silentCategory,
  tabooBanned,
} from "@/lib/party-content";

export const TEAM_LABELS = { A: "الفريق البنفسجي", B: "الفريق الأزرق" };

export function teamMembers(players, team) {
  return players.filter((player) => player.team === team);
}

export function difficultyForRound(round) {
  if (round <= 1) return "easy";
  if (round <= 3) return "medium";
  return "hard";
}

/** أدوار اللعب على جهاز واحد: أنماط الفريقين دور لكل فريق، والجماعية دور للكل. */
export function buildLocalTurns(mode, rounds) {
  if (mode === "draw" || mode === "taboo" || mode === "silent") {
    const turns = [];
    for (let round = 1; round <= rounds; round += 1) {
      for (const team of ["A", "B"]) turns.push({ id: `${mode}-${round}-${team}`, mode, round, team });
    }
    return turns;
  }
  return Array.from({ length: rounds }, (_, index) => ({
    id: `${mode}-${index + 1}`,
    mode,
    round: index + 1,
    team: "all",
  }));
}

const DRAW_LEVELS = { easy: ["easy"], medium: ["easy", "medium"], hard: ["medium", "hard"] };

/** محتوى الدور: كلمة أو سؤال أو قضية، يُختار مرة واحدة عند بدء الدور. */
export function buildTurnPayload(mode, round, contentSet = "egyptian") {
  if (mode === "draw") {
    const level = difficultyForRound(round);
    const pool = DRAW_WORDS.filter((item) => DRAW_LEVELS[level].includes(item.level));
    return { options: takeFresh(`draw-${level}`, pool, 3, (item) => item.word, (item) => item.word) };
  }
  if (mode === "silent") {
    const pool = contentSet === "arab" ? SILENT_ARAB : SILENT_EGYPTIAN;
    const word = takeFresh(`silent-${contentSet}`, pool, 1, (item) => item.label, (item) => item.label)[0];
    return { word, category: silentCategory(word) };
  }
  if (mode === "taboo") {
    const word = takeFresh("taboo", TABOO_WORDS, 1, (item) => item.word, (item) => item.word)[0];
    return { word, banned: tabooBanned(word) };
  }
  if (mode === "wave") {
    return takeFresh("wave", WAVE_QUESTIONS, 1, (item) => item.id, (item) => item)[0] || WAVE_QUESTIONS[0];
  }
  if (mode === "side") {
    return takeFresh("side", SIDE_QUESTIONS, 1, (item) => item.id, (item) => item)[0] || SIDE_QUESTIONS[0];
  }
  return takeFresh("court", COURT_CASES, 1, (item) => item.id, (item) => item)[0] || COURT_CASES[0];
}

function tally(values) {
  const counts = new Map();
  values.forEach((value) => counts.set(value, (counts.get(value) || 0) + 1));
  return counts;
}

/** إجابة الأغلبية داخل فريق واحد (على نفس الموجة). */
export function majorityOf(values) {
  const counts = tally(values);
  let option = "";
  let count = 0;
  for (const [value, hits] of counts) {
    if (hits > count) {
      option = value;
      count = hits;
    }
  }
  return { option, count, counts };
}

/** جهة الأقلية داخل فريق واحد (بدّل مكانك)، وبتفضل فاضية لو الكل متساوي. */
export function minorityOf(values) {
  const counts = tally(values);
  if (!counts.size) return { option: "", count: 0, counts };
  const hits = [...counts.values()];
  const min = Math.min(...hits);
  const max = Math.max(...hits);
  const option = [...counts.entries()].find(([, value]) => value === min)?.[0] || "";
  if (min === max || min === 0) return { option: "", count: 0, counts };
  return { option, count: min, counts };
}