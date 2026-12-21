// 문항별 점수 모으기 · '점수 낮은 문항' 고르기 (복습용)
import { getAll } from './db.js';
import { getQuestion } from './questions.js';
import { overallScore } from './analysis.js';
import { LEVELS, levelIndex } from './ui.js';
import { settings } from './settings.js';

// 기준 등급: 이 등급 '이하'면 점수 낮은 문항
export const RETRY_LEVELS = [
  ['IM2', 'IM2 이하'],
  ['IM3', 'IM3 이하 (IH 미만 · 기본)'],
  ['IH', 'IH 이하 (AL 미만)'],
];

// 등급이 비어 있을 때 쓰는 점수 기준 (5점 만점 평균) — 등급별 대략 대응
const SCORE_CUT = { IM2: 3.0, IM3: 3.5, IH: 4.0 };

/** 한 기록의 점수 정보 */
export function attemptScore(a) {
  const fb = a?.feedback;
  if (!fb) return null;
  return { level: fb.estimated_level || '', score: overallScore(fb) };
}

/** 등급·점수가 기준 이하인지 */
export function belowCut(level, score, cut = settings().retryLevel || 'IM3') {
  const li = levelIndex(level);
  if (li >= 0) return li <= levelIndex(cut);
  return score != null && score < (SCORE_CUT[cut] ?? 3.5);
}

/**
 * 질문별 최근 채점 결과. 반환: [{ qid, q, latest, best, n, weak, reason }]
 *  latest/best: { id, level, score, usedRef, createdAt }
 *  reason: 'low'(점수 낮음) | 'ref'(참고하고 받은 점수라 통과로 안 침) | ''
 */
export async function questionBoard({ cut = settings().retryLevel || 'IM3', strict = settings().retryStrict !== false } = {}) {
  const list = (await getAll('attempts')).filter((a) => a.status === 'done' && a.feedback);
  const byQ = {};
  for (const a of list) (byQ[a.qid] ||= []).push(a);
  const out = [];
  for (const [qid, arr] of Object.entries(byQ)) {
    arr.sort((x, y) => y.createdAt - x.createdAt);
    const pack = (a) => ({ id: a.id, ...attemptScore(a), usedRef: !!a.usedRef, createdAt: a.createdAt });
    const latest = pack(arr[0]);
    const best = arr.map(pack).sort((x, y) => rank(y) - rank(x))[0];
    const low = belowCut(latest.level, latest.score, cut);
    const reason = low ? 'low' : (strict && latest.usedRef ? 'ref' : '');
    const q = getQuestion(qid) || { id: qid, type: arr[0].qtype, topic: arr[0].topic, text: arr[0].qtext };
    out.push({ qid, q, latest, best, n: arr.length, weak: !!reason, reason });
  }
  // 낮은 순 (등급 → 점수)
  out.sort((x, y) => rank(x.latest) - rank(y.latest));
  return out;
}

function rank(s) {
  let li = levelIndex(s?.level);
  if (li < 0) li = s?.score != null ? Math.max(0, Math.min(LEVELS.length - 1, Math.round(s.score * 2 - 1))) : LEVELS.length; // 등급 없으면 점수로 근사
  return li * 10 + (s?.score ?? 0);
}
