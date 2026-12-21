// 내 예시 답변 — 질문마다 하나씩, 메모장처럼 고쳐 쓰는 나만의 예시 답변 (IndexedDB 'notes')
// 내 녹음 답변의 AI 추천 답변·교재 예시·AI 예시를 가져와 저장하고, 직접 고치고, AI로 다시 다듬을 수 있음 (이전 버전은 기록에 보관)
import { get, put, del, getAll } from './db.js';
import { settings } from './settings.js';
import { generateJSON } from './gemini.js';
import { getQuestion, TYPE_LABELS, topicLabel } from './questions.js';
import { STRUCTURE_GUIDE, SYSTEM, STYLE_TIPS } from './analysis.js';
import { wordsOf } from './ui.js';

const MAX_HISTORY = 20;
export const SOURCE_LABELS = {
  manual: '직접 작성', feedback: '내 녹음 답변 기반 AI 답변', sample: 'AI 예시 답변', script: '교재 예시 답변', fromdraft: '내 초안 기반 AI 답변', polish: 'AI 다듬기', expand: 'AI 늘리기', simplify: 'AI 쉽게', restore: '이전 버전 복원',
};

const str = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const arr = (v) => (Array.isArray(v) ? v : []);

export function noteStats(text) {
  const words = wordsOf(text).length;
  return { words, seconds: Math.round((words / 120) * 60) }; // 말하기 속도 약 120 wpm 기준
}

export async function getNote(qid) {
  return (await get('notes', qid)) || null;
}

export async function allNotes() {
  const list = await getAll('notes');
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

function qinfo(qid) {
  const q = getQuestion(qid);
  return q ? { qtext: q.text, qtype: q.type, topic: q.topic } : {};
}

/**
 * 노트 저장.
 * snapshot=true 이면 바뀌기 전 내용을 기록에 남김 (AI 결과 적용·가져오기·버전 저장 시)
 */
export async function saveNote(qid, { text, memo, source = 'manual', snapshot = false }) {
  const now = Date.now();
  const cur = await getNote(qid);
  const note = cur ? { ...cur } : { qid, text: '', memo: '', source, history: [], createdAt: now, ...qinfo(qid) };
  if (snapshot && cur && cur.text.trim() && cur.text !== text) {
    note.history = [{ text: cur.text, memo: cur.memo || '', source: cur.source, savedAt: cur.updatedAt || now }, ...(cur.history || [])].slice(0, MAX_HISTORY);
  }
  if (text !== undefined) note.text = text;
  if (memo !== undefined) note.memo = memo;
  if (text !== undefined && snapshot) note.source = source;
  else if (!cur) note.source = source;
  note.updatedAt = now;
  Object.assign(note, qinfo(qid));
  await put('notes', note);
  return note;
}

/** 현재 내용을 버전 기록에 남김 (내용은 그대로) */
export async function snapshotNote(qid) {
  const cur = await getNote(qid);
  if (!cur || !cur.text.trim()) return cur;
  if (cur.history?.[0]?.text === cur.text) return cur;
  cur.history = [{ text: cur.text, memo: cur.memo || '', source: cur.source, savedAt: Date.now() }, ...(cur.history || [])].slice(0, MAX_HISTORY);
  await put('notes', cur);
  return cur;
}

export async function restoreVersion(qid, index) {
  const cur = await getNote(qid);
  const v = cur?.history?.[index];
  if (!v) return cur;
  return saveNote(qid, { text: v.text, memo: v.memo, source: 'restore', snapshot: true });
}

export async function deleteNote(qid) { await del('notes', qid); }

/* ───── AI 다듬기 ───── */

const MODE_RULES = {
  fromdraft: 'The draft may be just keywords, a rough Korean outline or broken English. Turn it into a complete, well-structured answer of about 150-190 words (about 1.5 minutes when spoken) that tells exactly the learner\'s story.',
  polish: 'Keep the learner\'s content, order and length roughly the same (about 130-180 words). Fix grammar, make sentences natural and connected.',
  expand: 'Keep everything the learner wrote and naturally add details, reasons, examples and feelings so the answer becomes about 160-200 words (about 1.5-2 minutes when spoken).',
  simplify: 'Keep the learner\'s content but make it easier to say and remember: shorter sentences, common words, clear connectors. About 120-160 words.',
};

/**
 * 노트 초안(영어·한국어 섞여 있어도 됨)을 IM2~IH 수준 답변으로 다듬음.
 * mode: 'fromdraft' | 'polish' | 'expand' | 'simplify'
 */
export async function improveNote(qid, draft, mode = 'polish', { memo = '', onStatus } = {}) {
  const q = getQuestion(qid);
  if (!q) throw new Error('질문을 찾을 수 없습니다');
  if (!String(draft || '').trim() && !String(memo || '').trim()) throw new Error('내용이 없습니다. 먼저 내 답변을 써 주세요 (한국어·키워드만 써도 됩니다).');
  const s = settings();
  const raw = await generateJSON({
    kind: 'feedback',
    system: SYSTEM,
    temperature: 0.4,
    onStatus,
    parts: [{ text: `The learner is preparing their own example answer for this OPIc question and wants you to improve it.
Question type: ${q.type} (${TYPE_LABELS[q.type] || q.type}); Topic: ${topicLabel(q.topic)}
Question: "${q.text}"
Expected structure (Korean): ${STRUCTURE_GUIDE[q.type] || ''}
${s.profileNote ? `Learner background: ${s.profileNote}` : ''}

Learner's draft (it may be rough English, Korean, or a mix — Korean parts are content to express in English):
"""
${String(draft || '').slice(0, 4000)}
"""
${memo ? `Learner's Korean memo / keywords (use as extra content if helpful):\n"""\n${String(memo).slice(0, 1500)}\n"""` : ''}

Rules:
- This is the learner's OWN answer: keep their facts, experiences, opinions and personal details. Do not invent a different story. Only add simple, plausible connecting details when needed.
- Level: between IM2 and IH. Natural spoken English, mostly common words, a few natural fillers/connectors (well, you know, actually, I mean). NOT AL/native-essay level.
- ${MODE_RULES[mode] || MODE_RULES.polish}
- Follow the expected structure for the question type.
${STYLE_TIPS}
Return ONLY JSON:
{"answer": "(the improved English answer)", "answer_ko": "(natural Korean translation)", "changes_ko": ["(what you changed and why, in Korean, short; up to 5)"]}` }],
  });
  const out = { answer: str(raw.answer).trim(), answer_ko: str(raw.answer_ko), changes_ko: arr(raw.changes_ko).map(str).filter(Boolean) };
  if (!out.answer) throw new Error('AI가 답변을 만들지 못했습니다. 다시 시도해 주세요.');
  return out;
}
