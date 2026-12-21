// 내 예시 답변: 목록 · 편집기(메모장처럼) · 다른 화면에서 저장하기
import { getQuestion, TYPE_LABELS, SRC_LABELS, topicLabel } from '../questions.js';
import { get, byIndex } from '../db.js';
import { getNote, allNotes, saveNote, snapshotNote, restoreVersion, deleteNote, improveNote, noteStats, SOURCE_LABELS } from '../notes.js';
import { getSample } from '../analysis.js';
import { scriptsFor } from '../scripts.js';
import { friendlyError } from '../gemini.js';
import { settings } from '../settings.js';
import { speak, stopSpeak } from '../tts.js';
import { playQuestion } from '../aivoice.js';
import { esc, enText, setTitle, toast, confirmBox, fmtDate, fmtTime } from '../ui.js';
import { startSession } from './runner.js';

export const segTabs = (active) => `
  <div class="seg">
    <a href="#/notes" class="${active === 'notes' ? 'on' : ''}">📝 내 예시 답변</a>
    <a href="#/vocab" class="${active === 'vocab' ? 'on' : ''}">📖 단어장</a>
  </div>`;

/**
 * 다른 화면(피드백·예시 답변)에서 텍스트를 내 예시 답변으로 저장.
 * 이미 내 예시가 있으면 바꿀지 물어보고, 기존 내용은 '이전 버전'에 보관. 반환: 저장했는지
 */
export async function saveTextToNote(qid, text, { source = 'manual', memo } = {}) {
  if (!String(text || '').trim()) { toast('저장할 내용이 없습니다'); return false; }
  const cur = await getNote(qid);
  if (cur && cur.text.trim() && cur.text.trim() !== text.trim()) {
    const ok = await confirmBox('이 질문에 이미 내 예시 답변이 있어요. 새 내용으로 바꿀까요? (기존 내용은 ‘이전 버전’에 보관돼요)', '바꾸기');
    if (!ok) return false;
  }
  // 한국어 메모는 비어 있을 때만 채움 (직접 쓴 메모는 덮어쓰지 않음)
  await saveNote(qid, { text: text.trim(), memo: cur?.memo?.trim() ? undefined : memo, source, snapshot: true });
  toast('내 예시 답변으로 저장했어요');
  return true;
}

/** 예시 답변 패널 맨 위에 붙는 '내 예시 답변' 칸 */
export function myExampleHtml(note, qid) {
  if (note?.text?.trim()) {
    return `
      <div class="my-ex">
        <div class="row between"><b>📝 내 예시 답변</b><span class="small muted">${noteStats(note.text).words}단어 · ${esc(SOURCE_LABELS[note.source] || '')}</span></div>
        <div class="answer">${enText(note.text)}</div>
        ${note.memo?.trim() ? `<details><summary class="small">한국어 메모</summary><p class="small pre">${esc(note.memo)}</p></details>` : ''}
        <div class="row gap wrap"><button class="btn tiny" data-my="say">🔊 듣기</button><button class="btn tiny" data-my="stop">■</button><a class="btn tiny primary" href="#/note/${esc(qid)}">✏️ 고치기</a></div>
      </div>`;
  }
  return `
    <div class="my-ex empty">
      <b>📝 내 예시 답변</b>
      <div class="small muted">내 이야기로 된 예시 답변을 메모장처럼 만들어 두세요. 아래 예시에서 ‘✏️ 내 예시로’를 누르거나, 직접 쓰고 AI로 다듬을 수 있어요.</div>
      <a class="btn tiny primary mt" href="#/note/${esc(qid)}">＋ 내 예시 답변 만들기</a>
    </div>`;
}

/* ───── 목록 ───── */

export async function renderList(view) {
  setTitle('내 예시 답변');
  const list = await allNotes();
  view.innerHTML = `${segTabs('notes')}
    <div class="card accent small">질문마다 <b>나만의 예시 답변</b>을 메모장처럼 써 두는 곳이에요.
      <ul>
        <li>질문에 녹음으로 답하면 AI가 내 답변을 바탕으로 고친 답변을 만들어 줘요 → 피드백 화면의 ‘📝 내 예시로 저장’</li>
        <li>예시 답변 화면의 교재·AI 예시도 ‘✏️ 내 예시로’ 저장할 수 있어요</li>
        <li>직접 쓰고(한국어·키워드도 OK) ‘🤖 AI 답변 만들기’를 누르면 내 내용으로 IM2~IH 답변을 만들어 줘요</li>
      </ul>
      저장한 예시는 연습 중 ‘💡 예시 답변’ 맨 위에 나와요.</div>
    <input id="nsearch" placeholder="검색 (질문·답변 내용·주제)" class="full-input">
    <div id="nlist"></div>`;
  const paint = () => {
    const q = view.querySelector('#nsearch').value.trim().toLowerCase();
    const shown = list.filter((n) => n.text?.trim() || n.memo?.trim())
      .filter((n) => !q || (n.text || '').toLowerCase().includes(q) || (n.qtext || '').toLowerCase().includes(q) || topicLabel(n.topic).toLowerCase().includes(q));
    view.querySelector('#nlist').innerHTML = shown.length ? shown.map((n) => `
      <a class="card block" href="#/note/${esc(n.qid)}">
        <div class="small muted">${esc(topicLabel(n.topic))} · ${esc(TYPE_LABELS[n.qtype] || '')} · ${fmtDate(n.updatedAt)}</div>
        <div class="small q-preview"><b>Q.</b> ${esc(n.qtext || '')}</div>
        <div class="note-preview">${esc((n.text || n.memo || '').slice(0, 220))}${(n.text || n.memo || '').length > 220 ? '…' : ''}</div>
        <div class="small muted">${noteStats(n.text).words}단어 · 말하면 약 ${fmtTime(noteStats(n.text).seconds)} · ${esc(SOURCE_LABELS[n.source] || '')}</div>
      </a>`).join('') : `<div class="card muted">${list.length && q ? '검색 결과가 없습니다.' : '아직 내 예시 답변이 없어요. 연습 → 질문 카드의 ‘📝 내 예시’ 또는 피드백 화면에서 만들 수 있어요.'}</div>`;
  };
  view.querySelector('#nsearch').addEventListener('input', paint);
  paint();
}

/* ───── 편집기 ───── */

export async function renderEditor(view, qid) {
  const q = getQuestion(qid);
  if (!q) { view.innerHTML = '<div class="card">질문을 찾을 수 없습니다.</div>'; return; }
  setTitle('내 예시 답변');
  let note = await getNote(qid);
  let snapped = false;    // 이번 편집에서 원래 내용을 '이전 버전'에 남겼는지
  let saveTimer = null;
  let aiResult = null;
  let alive = true;

  view.innerHTML = `
    <div class="card">
      <div class="small muted">${esc(topicLabel(q.topic))} · ${esc(TYPE_LABELS[q.type] || '')} <span class="tag src-${q.src}">${esc(SRC_LABELS[q.src] || '')}</span></div>
      <div class="q-text">${enText(q.text)}</div>
      <div class="row gap wrap">
        <button class="btn small" data-a="speakQ">🔊 질문 듣기</button>
        <button class="btn small primary" data-a="practice">● 녹음으로 답하기</button>
      </div>
      <div class="small muted mt">녹음으로 답하면 AI가 내 답변을 바탕으로 고친 답변을 만들어 주고, 그걸 바로 여기에 저장할 수 있어요.</div>
    </div>

    <div class="card">
      <div class="row between"><b>내 예시 답변</b><span id="nStat" class="small muted"></span></div>
      <div class="note-tabs">
        <button class="on" data-mode="edit">✏️ 쓰기</button>
        <button data-mode="read">👀 읽기·단어 조회</button>
      </div>
      <textarea id="nText" class="note-area" spellcheck="true" autocapitalize="sentences" placeholder="여기에 내 답변을 자유롭게 써 보세요.&#10;영어로 써도 되고, 한국어나 키워드만 써도 돼요.&#10;‘🤖 AI 답변 만들기’를 누르면 내 내용 그대로 IM2~IH 영어 답변으로 만들어 줘요."></textarea>
      <div id="nRead" class="answer hidden"></div>
      <div id="nSaved" class="small muted">쓰는 대로 자동 저장돼요</div>
      <div class="row gap wrap mt">
        <button class="btn small" data-a="play">🔊 듣기</button>
        <button class="btn small" data-a="stop">■ 멈춤</button>
        <button class="btn small" data-a="clear">비우기</button>
      </div>
      <details class="mt" id="memoBox"><summary>한국어 메모 (해석·키워드·말할 순서)</summary>
        <textarea id="nMemo" class="note-area small-area" placeholder="예: 집 근처 한강공원, 주말 아침 조깅, 작년에 비 와서 미끄러졌던 일…"></textarea>
      </details>
    </div>

    <div class="card">
      <b>AI로 만들기·다듬기 (IM2~IH)</b>
      <p class="small muted">위에 쓴 내 내용(영어·한국어·키워드)과 메모를 바탕으로 만들어요. 내 경험·사실은 바꾸지 않아요. 결과를 보고 ‘적용’해야 바뀌고, 바뀌기 전 내용은 ‘이전 버전’에 남아요.</p>
      <button class="btn primary full" data-ai="fromdraft">🤖 내 내용으로 AI 답변 만들기</button>
      <div class="grid3 mt">
        <button class="btn" data-ai="polish">✨ 문법·표현 다듬기</button>
        <button class="btn" data-ai="expand">➕ 길게 늘리기</button>
        <button class="btn" data-ai="simplify">🔤 쉽게 바꾸기</button>
      </div>
      <div id="aiBox"></div>
    </div>

    <div class="card">
      <b>가져오기</b>
      <p class="small muted">가져와서 내 이야기에 맞게 고쳐 쓰세요. 지금 내용은 ‘이전 버전’에 보관돼요.</p>
      <div id="importBox" class="small muted">불러오는 중…</div>
    </div>

    <div class="card">
      <div class="row between"><b>이전 버전</b><button class="btn tiny" data-a="snapshot">지금 내용 버전 저장</button></div>
      <div id="histBox"></div>
    </div>

    <button class="btn ghost danger full" data-a="delete">이 예시 답변 삭제</button>`;

  const $v = (id) => view.querySelector('#' + id);
  const ta = $v('nText');
  const memo = $v('nMemo');
  ta.value = note?.text || '';
  memo.value = note?.memo || '';
  if (note?.memo) $v('memoBox').open = true;

  const updateStat = () => {
    const st = noteStats(ta.value);
    $v('nStat').textContent = `${st.words}단어 · 말하면 약 ${fmtTime(st.seconds)}`;
  };
  updateStat();

  async function persist() {
    clearTimeout(saveTimer); saveTimer = null;
    if (!note && !ta.value.trim() && !memo.value.trim()) return;
    note = await saveNote(qid, { text: ta.value, memo: memo.value });
    if (alive) { $v('nSaved').textContent = `저장됨 · ${fmtDate(note.updatedAt)}`; paintHistory(); }
  }
  const onInput = async () => {
    updateStat();
    $v('nSaved').textContent = '저장 중…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 700);
    // 이번 편집을 시작할 때 원래 내용을 한 번 '이전 버전'에 남김 (되돌리기용)
    if (!snapped && note?.text?.trim()) { snapped = true; note = await snapshotNote(qid); }
  };
  ta.addEventListener('input', onInput);
  memo.addEventListener('input', onInput);

  function setMode(mode) {
    view.querySelectorAll('.note-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
    ta.classList.toggle('hidden', mode === 'read');
    $v('nRead').classList.toggle('hidden', mode !== 'read');
    if (mode === 'read') $v('nRead').innerHTML = ta.value.trim() ? enText(ta.value) : '<span class="muted">내용이 없어요</span>';
  }

  async function applyText(text, source, newMemo) {
    await persist();
    note = await saveNote(qid, { text, memo: newMemo, source, snapshot: true });
    snapped = false;
    ta.value = note.text; memo.value = note.memo || '';
    if (note.memo) $v('memoBox').open = true;
    updateStat(); setMode('edit');
    $v('nSaved').textContent = `저장됨 · ${fmtDate(note.updatedAt)}`;
    paintHistory();
  }

  function paintHistory() {
    const h = note?.history || [];
    $v('histBox').innerHTML = h.length ? h.map((v, i) => `
      <div class="fix">
        <div class="small muted">${fmtDate(v.savedAt)} · ${esc(SOURCE_LABELS[v.source] || '')} · ${noteStats(v.text).words}단어</div>
        <div class="note-preview">${esc(v.text.slice(0, 160))}${v.text.length > 160 ? '…' : ''}</div>
        <button class="btn tiny" data-restore="${i}">이 버전으로 되돌리기</button>
      </div>`).join('') : '<div class="small muted">아직 이전 버전이 없어요.</div>';
  }
  paintHistory();

  let imports = { attempt: null, scripts: [] };
  async function paintImports() {
    const attempts = (await byIndex('attempts', 'qid', qid)).filter((a) => a.feedback?.improved_answer).sort((a, b) => b.createdAt - a.createdAt);
    const res = await scriptsFor(q);
    const sample = await get('samples', qid);
    const scripts = res.items.flatMap((r) => r.scripts.map((s, i) => ({ text: s.text, label: `${r.doc} — ${s.label || `답변 ${i + 1}`}` })));
    imports = { attempt: attempts[0] || null, scripts };
    const box = $v('importBox');
    if (!box || !alive) return;
    box.innerHTML = `
      ${imports.attempt ? `<button class="btn small full" data-imp="fb">🎙 내 녹음 답변을 AI가 고친 답변 (${fmtDate(imports.attempt.createdAt)})</button>`
        : '<div class="small muted">이 질문으로 녹음·분석한 기록이 아직 없어요. 위의 ‘● 녹음으로 답하기’로 답해 보세요.</div>'}
      ${scripts.map((s, i) => `<button class="btn small full mt" data-imp="script" data-i="${i}">📗 교재: ${esc(s.label)}</button>`).join('')}
      ${!scripts.length && res.linked && !res.loaded ? '<div class="small muted mt">이 질문은 교재 예시가 있어요. 설정 → 스크립트 불러오기 후 가져올 수 있어요.</div>' : ''}
      <button class="btn small full mt" data-imp="sample">🤖 AI 예시 답변${sample ? '' : ' (새로 만들기)'}</button>`;
  }
  paintImports();

  function showAi(html) { $v('aiBox').innerHTML = html; }

  view.addEventListener('click', async (e) => {
    const t = e.target;
    const mode = t.closest('[data-mode]')?.dataset.mode;
    if (mode) { setMode(mode); return; }
    const a = t.closest('[data-a]')?.dataset.a;
    if (a === 'speakQ') playQuestion(q.text, { onFallback: (m) => toast(m, 3000) });
    if (a === 'practice') { await persist(); startSession({ mode: 'practice', title: '내 예시 답변 연습', qids: [qid] }); }
    if (a === 'play') { if (ta.value.trim()) speak(ta.value); }
    if (a === 'stop') stopSpeak();
    if (a === 'clear') {
      if (ta.value.trim() && await confirmBox('내 예시 답변을 비울까요? (지금 내용은 ‘이전 버전’에 보관돼요)', '비우기')) await applyText('', 'manual');
    }
    if (a === 'snapshot') {
      await persist();
      note = await snapshotNote(qid);
      paintHistory();
      toast(note?.text?.trim() ? '지금 내용을 버전으로 저장했어요' : '저장할 내용이 없어요');
    }
    if (a === 'delete') {
      if (await confirmBox('이 질문의 내 예시 답변과 이전 버전을 모두 삭제할까요?', '삭제')) {
        clearTimeout(saveTimer); saveTimer = null; await deleteNote(qid); note = null;
        ta.value = ''; memo.value = '';
        toast('삭제했어요'); location.hash = '#/notes';
      }
    }
    const r = t.closest('[data-restore]')?.dataset.restore;
    if (r !== undefined) {
      await persist();
      note = await restoreVersion(qid, Number(r));
      snapped = false;
      ta.value = note.text; memo.value = note.memo || ''; updateStat(); setMode('edit'); paintHistory();
      toast('이전 버전으로 되돌렸어요');
    }
    const ai = t.closest('[data-ai]')?.dataset.ai;
    if (ai) {
      if (!settings().apiKey) { toast('AI 기능은 설정에서 Gemini API 키를 넣어야 쓸 수 있어요', 3500); return; }
      await persist();
      showAi('<div class="spinner"></div><div id="aiStatus" class="small center">AI가 답변을 만드는 중…</div>');
      try {
        aiResult = await improveNote(qid, ta.value, ai, { memo: memo.value, onStatus: (m) => { const s = $v('aiStatus'); if (s) s.textContent = m; } });
        aiResult.mode = ai;
        if (!alive) return;
        showAi(`
          <div class="ai-result">
            <div class="answer">${enText(aiResult.answer)}</div>
            <div class="small muted">${noteStats(aiResult.answer).words}단어 · 말하면 약 ${fmtTime(noteStats(aiResult.answer).seconds)}</div>
            ${aiResult.changes_ko.length ? `<div class="small"><b>바뀐 점</b><ul>${aiResult.changes_ko.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>` : ''}
            ${aiResult.answer_ko ? `<details><summary class="small">한국어 해석</summary><p class="small">${esc(aiResult.answer_ko)}</p></details>` : ''}
            <div class="row gap mt"><button class="btn" data-air="cancel">취소</button><button class="btn" data-air="play">🔊</button><button class="btn primary grow" data-air="apply">내 예시로 적용</button></div>
          </div>`);
      } catch (err) {
        if (alive) showAi(`<div class="card error small">${esc(friendlyError(err))}</div>`);
      }
    }
    const air = t.closest('[data-air]')?.dataset.air;
    if (air === 'cancel') { aiResult = null; showAi(''); }
    if (air === 'play' && aiResult) speak(aiResult.answer);
    if (air === 'apply' && aiResult) {
      // 한국어 메모가 비어 있으면 해석을 메모로 채움
      await applyText(aiResult.answer, aiResult.mode, memo.value.trim() ? undefined : aiResult.answer_ko);
      aiResult = null; showAi('');
      toast('적용했어요. 이전 내용은 ‘이전 버전’에 있어요');
    }
    const impBtn = t.closest('[data-imp]');
    const imp = impBtn?.dataset.imp;
    if (imp === 'fb' && imports.attempt?.feedback?.improved_answer) {
      await applyText(imports.attempt.feedback.improved_answer, 'feedback', memo.value.trim() ? undefined : imports.attempt.feedback.improved_answer_ko);
      toast('AI가 고친 내 답변을 가져왔어요. 이제 자유롭게 고치세요');
    }
    if (imp === 'script') {
      const s = imports.scripts[Number(impBtn.dataset.i)];
      if (s) { await applyText(s.text, 'script'); toast('교재 예시를 가져왔어요. 내 이야기로 고쳐 보세요'); }
    }
    if (imp === 'sample') {
      if (!settings().apiKey) { toast('AI 예시는 설정에서 Gemini API 키를 넣어야 만들 수 있어요', 3500); return; }
      impBtn.disabled = true; impBtn.textContent = 'AI 예시 답변 준비 중…';
      try {
        const s = await getSample(qid);
        if (!alive) return;
        await applyText(s.answer, 'sample', memo.value.trim() ? undefined : s.answer_ko);
        toast('AI 예시 답변을 가져왔어요. 내 이야기로 고쳐 보세요');
      } catch (err) {
        toast(friendlyError(err), 4000);
      }
      paintImports();
    }
  });

  return () => {
    alive = false;
    stopSpeak();
    if (saveTimer) {
      clearTimeout(saveTimer);
      if (note || ta.value.trim() || memo.value.trim()) saveNote(qid, { text: ta.value, memo: memo.value }).catch(() => {});
    }
  };
}
