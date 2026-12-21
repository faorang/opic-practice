// 복습 — 문항별 최근 점수를 보고 점수 낮은 문항만 모아 다시 연습
import { settings, saveSettings } from '../settings.js';
import { TYPE_LABELS, topicLabel } from '../questions.js';
import { questionBoard, RETRY_LEVELS } from '../retry.js';
import { esc, setTitle, fmtDate, openSheet, toast } from '../ui.js';
import { stopSpeak } from '../tts.js';
import { startSession } from './runner.js';
import { mountReference } from './reference.js';

const scoreTxt = (s) => `${esc(s?.level || '-')}${s?.score != null ? ` · ${s.score.toFixed(1)}점` : ''}`;

function row(x) {
  return `
    <div class="card retry-item">
      <div class="row between"><span class="small">${esc(topicLabel(x.q.topic))} · ${esc(TYPE_LABELS[x.q.type] || '')}</span>
        <span class="level">${scoreTxt(x.latest)}</span></div>
      <div class="small q-preview">${esc(x.q.text || '')}</div>
      <div class="small muted">최근 ${fmtDate(x.latest.createdAt)} · 시도 ${x.n}회${x.n > 1 ? ` · 최고 ${scoreTxt(x.best)}` : ''}
        ${x.latest.usedRef ? ' · <span class="tag ref-tag">참고함</span>' : ''}${x.reason === 'ref' ? ' <span class="small">(점수는 통과지만 참고하고 답해서 다시 연습)</span>' : ''}</div>
      <div class="row gap wrap mt">
        <button class="btn tiny primary" data-one="${esc(x.qid)}">● 다시 연습</button>
        <button class="btn tiny" data-ref="${esc(x.qid)}">📋 참고</button>
        <a class="btn tiny" href="#/attempt/${esc(x.latest.id)}">최근 피드백</a>
      </div>
    </div>`;
}

export async function render(view) {
  setTitle('복습 · 점수 낮은 문항');
  const s = settings();
  const cut = s.retryLevel || 'IM3';
  const strict = s.retryStrict !== false;
  const board = await questionBoard({ cut, strict });
  const weak = board.filter((x) => x.weak);
  const pass = board.filter((x) => !x.weak);

  view.innerHTML = `
    <div class="card">
      <b>문항별 점수 복습</b>
      <div class="small muted">질문마다 가장 최근에 채점된 답변을 기준으로 해요. 다시 연습해서 점수가 오르면 자동으로 목록에서 빠져요.</div>
      <label class="field">점수 낮은 문항 기준
        <select id="cut">${RETRY_LEVELS.map(([v, l]) => `<option value="${v}" ${v === cut ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <label class="opt"><input type="checkbox" id="strict" ${strict ? 'checked' : ''}> 참고 스크립트를 보고 받은 점수는 통과로 치지 않기</label>
      <div class="stats3 mt">
        <div><b>${board.length}</b><span>채점된 문항</span></div>
        <div><b class="bad">${weak.length}</b><span>다시 연습할 문항</span></div>
        <div><b class="ok-text">${pass.length}</b><span>통과</span></div>
      </div>
      ${weak.length ? `
        <button class="btn primary big full mt" data-act="few">낮은 순 ${Math.min(5, weak.length)}문항 연습</button>
        ${weak.length > 5 ? `<button class="btn full" data-act="all">모두 연습 (${weak.length}문항)</button>` : ''}` : ''}
    </div>

    ${!board.length ? '<div class="card muted">아직 채점된 답변이 없어요. 연습하거나 모의고사를 보고 AI 분석을 받으면 문항별 점수가 여기에 모여요.</div>' : ''}
    ${board.length && !weak.length ? '<div class="card accent center"><b>기준 이하 문항이 없어요 👏</b><div class="small muted">기준을 올리거나 새 문항을 연습해 보세요.</div></div>' : ''}
    ${weak.map(row).join('')}
    ${pass.length ? `<details class="card"><summary><b>통과한 문항 (${pass.length})</b></summary>${pass.map(row).join('')}</details>` : ''}`;

  const go = (qids, title) => {
    if (!qids.length) { toast('연습할 문항이 없어요'); return; }
    startSession({ mode: 'practice', title, qids });
  };
  view.addEventListener('change', async (e) => {
    if (e.target.id === 'cut' || e.target.id === 'strict') {
      await saveSettings({ retryLevel: view.querySelector('#cut').value, retryStrict: view.querySelector('#strict').checked });
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
  });
  view.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.act === 'few') go(weak.slice(0, 5).map((x) => x.qid), '복습: 점수 낮은 문항');
    if (b.dataset.act === 'all') go(weak.map((x) => x.qid), '복습: 점수 낮은 문항 전체');
    if (b.dataset.one) go([b.dataset.one], '복습');
    if (b.dataset.ref) openReference(b.dataset.ref);
  });
}

/** 참고 스크립트를 시트로 열기 (복습·결과 화면) */
export function openReference(qid) {
  const body = openSheet(`<div class="sheet-head"><b>📋 참고 스크립트</b><button class="icon-btn" data-close-sheet>✕</button></div><div id="refSheet"></div>`, () => stopSpeak());
  mountReference(body.querySelector('#refSheet'), qid);
}
