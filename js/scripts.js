// 교재 예시 답변(스크립트) — 사용자가 설정에서 불러온 opic_scripts.json 을 폰 안(IndexedDB)에만 저장
// v2(IM3~IH 재구성판)부터 각 답변에 outline(약술)·original(교재 원문)이 함께 들어 있음
// 앱 코드에는 '질문 → 스크립트 항목' 연결표(scriptmap.js)만 들어 있고 스크립트 본문은 들어 있지 않음
import { get, put, getAll, clearStore } from './db.js';
import { SCRIPT_MAP, RP_TEMPLATE_KEY } from './scriptmap.js';
import { allQuestions } from './questions.js';

export const docKey = (title) => String(title || '').replace(/^﻿/, '').replace('OPIc 스크립트 정리 - ', '').replace(/\s*\(원문[^)]*\)\s*$/, '').trim();

/** 파일 내용(JSON 텍스트) → 저장. 반환: { items, scripts, docs } */
export async function importScripts(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('JSON 파일이 아닙니다'); }
  if (data?.app !== 'opic-practice-scripts' || !Array.isArray(data.docs)) throw new Error('오픽 스크립트 파일(opic_scripts.json)이 아닙니다');
  const records = [];
  for (const d of data.docs) {
    const doc = docKey(d.title);
    for (const it of d.items || []) {
      // v2 파일(IM3~IH 재구성판): text=재구성 답변, outline=약술(말할 순서), original=교재 원문(AL)
      const scripts = (it.scripts || []).filter((s) => s && typeof s.text === 'string' && s.text.trim())
        .map((s) => ({
          label: String(s.label || ''), text: s.text,
          ...(typeof s.outline === 'string' && s.outline.trim() ? { outline: s.outline } : {}),
          ...(typeof s.original === 'string' && s.original.trim() && s.original.trim() !== s.text.trim() ? { original: s.original } : {}),
          ...(Number.isInteger(s.common) && s.common > 0 ? { common: s.common } : {}),
        }));
      records.push({ id: `${doc}#${it.no}`, doc, kind: d.kind === 'rp' ? 'rp' : 'general', header: String(it.header || ''), questions: (it.questions || []).map(String), scripts });
    }
  }
  if (!records.length) throw new Error('스크립트 항목이 없습니다');
  await clearStore('scripts');
  for (const r of records) await put('scripts', r);
  const linked = new Set(Object.values(SCRIPT_MAP).flat());
  const ids = new Set(records.map((r) => r.id));
  const qs = allQuestions();
  const covered = qs.filter((q) => (SCRIPT_MAP[q.id] || []).some((k) => ids.has(k)) || ids.has(`${REF_DOC}#${q.id}`)).length;
  const meta = {
    importedAt: Date.now(), createdAt: data.createdAt || '', fileVersion: Number(data.version) || 1, level: String(data.level || ''),
    docs: data.docs.length, items: records.length, scripts: records.reduce((a, r) => a + r.scripts.length, 0),
    linkedFound: [...linked].filter((k) => ids.has(k)).length, linkedTotal: linked.size,
    refs: records.filter((r) => r.doc === REF_DOC).length, qCovered: covered, qTotal: qs.length,
  };
  await put('kv', meta, 'scriptsMeta');
  return meta;
}

export async function scriptsMeta() {
  return (await get('kv', 'scriptsMeta')) || null;
}

export async function clearScripts() {
  await clearStore('scripts');
  await put('kv', null, 'scriptsMeta');
}

export function hasScriptLink(qid) {
  return !!SCRIPT_MAP[qid];
}

/* 참고 스크립트 — 교재 답변이 없는 질문용 '공용 스크립트 뼈대 + 주제 요소' 예시 (스크립트 파일 v3). 항목 번호 = 질문 id */
export const REF_DOC = '참고 스크립트';

/**
 * 질문의 교재 예시 답변. 반환: { linked, loaded, items: [{ id, doc, header, scripts:[{label,text}] }], template }
 * linked: 연결표에 있음 / loaded: 스크립트 파일을 불러왔음
 */
export async function scriptsFor(q) {
  const keys = SCRIPT_MAP[q.id] || [];
  const meta = await scriptsMeta();
  const out = { linked: keys.length > 0, loaded: !!meta, items: [], template: null };
  if (!meta) return out;
  for (const k of keys) {
    const r = await get('scripts', k);
    if (r && r.scripts.length) out.items.push(r);
  }
  if (!out.items.length) {
    const r = await get('scripts', `${REF_DOC}#${q.id}`);
    if (r && r.scripts.length) { out.items.push({ ...r, isRef: true }); out.linked = true; }
  }
  if (q.type === 'rp_ask' || q.type === 'rp_solve') {
    const t = await get('scripts', RP_TEMPLATE_KEY);
    if (t && t.scripts.length) out.template = t;
  }
  return out;
}

/* 공용 스크립트 (만능 답변) — 스크립트 파일 v2의 '공용 스크립트' 문서. 질문 유형별로 쓸 수 있는 것만 */
export const COMMON_DOC = '공용 스크립트';
// 1~8: 오픽의 신 공용 스크립트 + PDF 팁 / 9~17: 유형별 공용 틀 (v3, PDF 팁 기반)
export const COMMON_BY_TYPE = {
  intro: [14], desc: [9], routine: [8, 16], compare: [10, 6],
  exp: [17, 1, 2, 3, 4, 5], rp_exp: [17, 1, 2, 3, 4, 5],
  adv_compare: [6, 10], adv_issue: [7, 15],
  rp_ask: [11], rp_solve: [12], rp_eva: [13],
};

/** 스크립트의 약술에서 사용한 공용 스크립트 번호 찾기 ('🧩 공용4 …' 형식) */
export function commonNoOf(script) {
  if (Number.isInteger(script?.common)) return script.common;
  const m = String(script?.outline || '').match(/^🧩\s*(?:\[)?공용\s*(?:틀\s*)?(\d+)/);
  return m ? Number(m[1]) : null;
}

/** 질문 유형에 맞는 공용 스크립트 기록 목록 (파일을 안 불러왔거나 v1이면 빈 배열). prefer 번호가 있으면 맨 앞으로 */
export async function commonFor(q, prefer = null) {
  let nos = [...(COMMON_BY_TYPE[q?.type] || [])];
  if (prefer && !nos.includes(prefer)) nos.unshift(prefer);
  if (prefer) nos = [prefer, ...nos.filter((n) => n !== prefer)];
  const out = [];
  for (const no of nos) {
    const r = await get('scripts', `${COMMON_DOC}#${no}`);
    if (r && r.scripts.length) out.push(r);
  }
  return out;
}

export async function allScriptRecords() {
  return getAll('scripts');
}
