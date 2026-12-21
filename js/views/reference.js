// 참고 스크립트 패널 — 답변하면서 보는 용도 (연습·모의고사 공용)
//  🎯 맞춤 예시 : 이 질문의 교재 기반 답변(IM3~IH) 또는 참고 스크립트(공용 뼈대 + 주제 요소)
//  🧩 공용 뼈대 : 이 질문 유형에 쓸 수 있는 공용 스크립트 (추천 1개는 펼침)
//  📝 내 예시   : 내가 만든 예시 답변
// 위쪽에 '말할 순서'(약술)와 '주제 요소'를 크게 보여주고, 전체 스크립트는 아래에 둠
import { getQuestion } from '../questions.js';
import { scriptsFor, commonFor, commonNoOf, scriptsMeta } from '../scripts.js';
import { getNote } from '../notes.js';
import { speak, stopSpeak } from '../tts.js';
import { esc, enText } from '../ui.js';
import { saveTextToNote } from './notes.js';
import { mountExamples } from './examples.js';

const PREF_KEY = 'opic.refTextMode'; // 'full' | 'outline'
function textMode() { try { return localStorage.getItem(PREF_KEY) || 'full'; } catch { return 'full'; } }
function setTextMode(v) { try { localStorage.setItem(PREF_KEY, v); } catch { /* 저장 불가 환경 */ } }

const noMemo = (t) => String(t).replace(/\s*\(\+?[^)]*[가-힣][^)]*\)/g, '');

function lines(text) {
  return String(text || '').split('\n').filter((l) => l.trim()).map((l) => {
    const m = l.match(/^(.*?)(\s*\(\+?[^)]*[가-힣][^)]*\))\s*$/);
    return `<p>${m ? `${enText(m[1])}<span class="memo">${esc(m[2])}</span>` : enText(l)}</p>`;
  }).join('');
}

/**
 * 약술 → { common: '공용4 배터리 소진', elements: ['…','…'], steps: '…' }
 * 형식: '🧩 공용N 이름 사용 (바꾼 부분: k=v, k=v | 주제 요소: a · b) … → 순서'
 */
export function parseOutline(outline) {
  const s = String(outline || '');
  if (!s.startsWith('🧩')) return { common: '', elements: [], steps: s };
  const cut = s.indexOf(' → ');
  const head = cut >= 0 ? s.slice(0, cut) : s;
  const steps = cut >= 0 ? s.slice(cut + 3) : '';
  const common = (head.match(/^🧩\s*(.+?)\s*사용/) || [])[1] || '';
  let elements = [];
  const m = head.match(/\((바꾼 부분|주제 요소):\s*(.*)\)/);
  if (m) {
    elements = m[1] === '바꾼 부분'
      ? m[2].split(/,\s(?=\w+=)/).map((x) => x.replace(/^\w+=/, '').trim())
      : m[2].split(/\s·\s/).map((x) => x.trim());
    elements = elements.filter(Boolean);
  }
  return { common, elements, steps };
}

function stepsHtml(steps) {
  const parts = String(steps || '').split(/\s*→\s*/).filter(Boolean);
  if (parts.length < 2) return `<p class="pre">${esc(steps)}</p>`;
  return `<ol class="ref-steps">${parts.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>`;
}

function scriptCard(s, { badge = '', open = true } = {}) {
  const o = parseOutline(s.outline);
  const mode = textMode();
  return `
    <div class="ref-script">
      <div class="small">${badge}${o.common ? ` <span class="tag level-tag">🧩 ${esc(o.common)}</span>` : ''}</div>
      ${o.elements.length ? `<div class="ref-elems"><b class="small">🎯 주제 요소</b>${o.elements.map((e) => `<span class="chip">${esc(e)}</span>`).join('')}</div>` : ''}
      ${o.steps ? `<details class="ref-outline" ${open ? 'open' : ''}><summary class="small"><b>📝 말할 순서</b></summary>${stepsHtml(o.steps)}</details>` : ''}
      <div class="ref-text answer ${mode === 'outline' ? 'hidden' : ''}">${lines(s.text)}</div>
      <div class="row gap wrap">
        <button class="btn tiny" data-rf="say" data-text="${esc(noMemo(s.text))}">🔊 듣기</button>
        <button class="btn tiny" data-rf="stop">■</button>
        <button class="btn tiny" data-rf="toNote" data-text="${esc(s.text)}">✏️ 내 예시로</button>
      </div>
    </div>`;
}

/**
 * container 에 참고 패널을 그림.
 * opts.exam: 모의고사 중 (편집 화면으로 가는 링크 숨김)
 * opts.onView: 패널 내용을 처음 본 순간 호출 (참고 여부 기록용)
 */
export async function mountReference(container, qid, opts = {}) {
  const q = getQuestion(qid);
  if (!q) { container.innerHTML = '<div class="small muted">질문을 찾을 수 없습니다.</div>'; return; }
  container.innerHTML = '<div class="spinner"></div>';
  const [res, note0, meta] = await Promise.all([scriptsFor(q), getNote(qid), scriptsMeta()]);
  let note = note0;
  const all = res.items.flatMap((r) => r.scripts.map((s) => ({ ...s, doc: r.doc, header: r.header, isRef: !!r.isRef })));
  const prefer = all.map(commonNoOf).find((n) => n) || null;
  const common = await commonFor(q, prefer);
  const hasNoteNow = () => !!note?.text?.trim();
  let tab = hasNoteNow() ? 'mine' : 'fit';
  let pick = 0;

  function fitHtml() {
    if (!meta) {
      return `<div class="small muted">교재·참고 스크립트 파일을 아직 불러오지 않았어요.${opts.exam ? ' 시험이 끝난 뒤' : ''} <b>설정 → 스크립트 불러오기</b>에서 opic_scripts_IM3-IH.json 을 넣으면 모든 질문의 참고 스크립트를 볼 수 있어요. 아래 ‘AI 예시’는 지금도 볼 수 있어요.</div>`;
    }
    if (!all.length) {
      return `<div class="small muted">이 질문의 맞춤 예시가 없어요. ${meta.fileVersion >= 3 ? '' : '최신 스크립트 파일(v3)을 불러오면 모든 질문에 참고 스크립트가 생겨요. '}‘🧩 공용 뼈대’ 탭이나 아래 AI 예시를 참고하세요.</div>`;
    }
    const s = all[Math.min(pick, all.length - 1)];
    const chips = all.length > 1 ? `<div class="row gap wrap ref-pick">${all.map((x, i) => `<button class="btn tiny ${i === pick ? 'primary' : ''}" data-rf="pick" data-i="${i}">${esc(x.label || `답변 ${i + 1}`)}</button>`).join('')}</div>` : '';
    const badge = s.isRef ? '<span class="tag src-a">참고 스크립트 · 공용+주제</span>' : '<span class="tag src-s">교재 기반 · IM3~IH</span>';
    return chips + scriptCard(s, { badge });
  }

  function commonHtml() {
    if (!common.length) {
      return `<div class="small muted">${meta ? '이 유형에 맞는 공용 스크립트가 파일에 없어요. 최신 스크립트 파일(v3)을 불러오세요.' : '스크립트 파일을 불러오면 공용 스크립트를 볼 수 있어요.'}</div>`;
    }
    return `<div class="small muted">파란 슬롯(장소·사람·물건)만 이 질문에 맞게 바꿔 말하면 돼요.</div>` + common.map((r, i) => {
      const title = esc(r.header.replace(/^\[공용[^\]]*\]\s*/, ''));
      const s = r.scripts[0];
      return i === 0
        ? `<div class="ref-common"><div class="small"><span class="tag primary-tag">추천</span> <b>${title}</b></div>${scriptCard(s)}</div>`
        : `<details class="ref-common"><summary class="small"><b>${title}</b></summary>${scriptCard(s, { open: false })}</details>`;
    }).join('');
  }

  function mineHtml() {
    if (!hasNoteNow()) {
      return `<div class="small muted">아직 이 질문의 내 예시 답변이 없어요. 맞춤 예시나 공용 뼈대에서 ‘✏️ 내 예시로’를 누르면 저장돼요.</div>`;
    }
    return `
      <div class="ref-script">
        <div class="ref-text answer">${lines(note.text)}</div>
        ${note.memo?.trim() ? `<details><summary class="small">한국어 메모</summary><p class="small pre">${esc(note.memo)}</p></details>` : ''}
        <div class="row gap wrap">
          <button class="btn tiny" data-rf="say" data-text="${esc(note.text)}">🔊 듣기</button>
          <button class="btn tiny" data-rf="stop">■</button>
          ${opts.exam ? '<span class="small muted">고치기는 시험이 끝난 뒤 ‘내 예시’ 탭에서</span>' : `<a class="btn tiny primary" href="#/note/${esc(qid)}">✏️ 고치기</a>`}
        </div>
      </div>`;
  }

  function paint() {
    const mode = textMode();
    container.innerHTML = `
      <div class="seg ref-tabs">
        <button class="${tab === 'fit' ? 'on' : ''}" data-rf="tab" data-t="fit">🎯 맞춤 예시</button>
        <button class="${tab === 'common' ? 'on' : ''}" data-rf="tab" data-t="common">🧩 공용 뼈대</button>
        <button class="${tab === 'mine' ? 'on' : ''}" data-rf="tab" data-t="mine">📝 내 예시</button>
      </div>
      <div class="row between small ref-tools">
        <label class="opt"><input type="checkbox" data-rf="mode" ${mode === 'outline' ? 'checked' : ''}> 말할 순서만 보기 (스크립트 숨김)</label>
      </div>
      <div class="ref-body">${tab === 'fit' ? fitHtml() : tab === 'common' ? commonHtml() : mineHtml()}</div>
      <details class="ref-more"><summary class="small">🤖 AI 예시·전체 예시 답변 더 보기</summary><div class="ref-more-box"></div></details>`;
  }

  paint();
  opts.onView?.();

  container.onclick = async (e) => {
    const b = e.target.closest('[data-rf]');
    if (!b || !container.contains(b)) return;
    const act = b.dataset.rf;
    if (act === 'tab') { tab = b.dataset.t; paint(); }
    else if (act === 'pick') { pick = Number(b.dataset.i) || 0; paint(); }
    else if (act === 'say') speak(b.dataset.text);
    else if (act === 'stop') stopSpeak();
    else if (act === 'toNote') {
      if (await saveTextToNote(qid, b.dataset.text, { source: 'script' })) {
        note = await getNote(qid); // 내 예시 탭 갱신
        tab = 'mine';
        paint();
      }
    }
  };
  container.onchange = (e) => {
    const c = e.target.closest('[data-rf="mode"]');
    if (!c) return;
    setTextMode(c.checked ? 'outline' : 'full');
    container.querySelectorAll('.ref-body .ref-text').forEach((el) => {
      if (tab !== 'mine') el.classList.toggle('hidden', c.checked);
    });
    if (c.checked) container.querySelectorAll('.ref-body .ref-outline').forEach((d) => { d.open = true; });
  };
  if (container._refToggle) container.removeEventListener('toggle', container._refToggle, true);
  container._refToggle = (e) => {
    const d = e.target;
    if (d.classList?.contains('ref-more') && d.open) {
      const box = d.querySelector('.ref-more-box');
      if (box && !box.dataset.loaded) { box.dataset.loaded = '1'; mountExamples(box, qid); }
    }
  };
  container.addEventListener('toggle', container._refToggle, true);
}
