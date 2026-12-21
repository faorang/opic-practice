// 약점 분석 화면
import { settings } from '../settings.js';
import { computeStats } from '../stats.js';
import { buildTypePractice } from '../exam.js';
import { getQuestion } from '../questions.js';
import { esc, enText, setTitle } from '../ui.js';
import { startSession } from './runner.js';

const bar = (label, v, max = 5) => `<div class="score-row"><span>${esc(label)}</span><div class="bar"><div style="width:${v ? (v / max) * 100 : 0}%"></div></div><b>${v ? v.toFixed(1) : '-'}</b></div>`;

export async function render(view) {
  setTitle('약점 분석');
  const st = await computeStats();
  if (!st.count) {
    view.innerHTML = '<div class="card muted">분석된 답변이 아직 없습니다. 연습하고 AI 분석을 받으면 약점이 여기에 정리됩니다.</div>';
    return;
  }
  // 미흡 기준 다시 연습: 지금도 있는 질문만, 한 번에 10개까지
  const retryQids = (c) => c.retry.filter((qid) => getQuestion(qid)).slice(0, 10);
  const weakScores = [...st.scores].filter((x) => x.avg != null).sort((a, b) => a.avg - b.avg);
  view.innerHTML = `
    <a class="btn big full" href="#/retry">🔁 문항별 점수 · 점수 낮은 문항 복습</a>
    <div class="card">
      <div class="row between"><b>최근 10개 평균 예상 등급</b><span class="level big">${esc(st.recentLevel || '-')}</span></div>
      <div class="small muted">분석한 답변 ${st.count}개 기준 · 평균 말하기 속도 ${st.avgWpm ?? '-'} wpm (보통 100~140 wpm이면 자연스러움)</div>
      <div class="small">1분 미만 답변 비율: <b>${Math.round(st.shortRatio * 100)}%</b>${st.shortRatio > 0.3 ? ' — 답변 길이를 늘리는 연습이 필요해요' : ''}</div>
      <div class="small">외운 티 판정: 낮음 ${st.memorized.low} · 보통 ${st.memorized.medium} · 높음 ${st.memorized.high}</div>
    </div>

    <div class="card"><b>항목별 평균 (5점 만점)</b>
      ${st.scores.map((x) => bar(x.label, x.avg)).join('')}
      ${weakScores.length ? `<div class="small mt">가장 약한 항목: <b>${esc(weakScores[0].label)}</b></div>` : ''}
    </div>

    <div class="card"><b>유형별 평균 (약한 순)</b>
      ${st.groups.map((g) => `<div class="row between gap">
        <div class="grow">${bar(`${g.label} (${g.n})`, g.avg)}</div>
        <button class="btn tiny" data-gid="${g.id}" data-label="${esc(g.label)}">연습</button></div>`).join('')}
    </div>

    <div class="card"><b>기준 통과율 (약한 순)</b>
      ${st.criteria.length ? st.criteria.map((c) => `
        <div class="fix">
          <div class="small">${esc(c.ko)}</div>
          <div class="row gap"><div class="bar grow"><div style="width:${c.rate * 100}%"></div></div><b class="small">${Math.round(c.rate * 100)}% (${c.pass}/${c.n})</b>
            ${retryQids(c).length ? `<button class="btn tiny" data-cid="${esc(c.id)}">다시 연습 (${retryQids(c).length})</button>` : ''}</div>
        </div>`).join('') : '<div class="small muted">기준 점검을 받은 답변이 아직 없습니다. 새로 분석한 답변부터 쌓입니다.</div>'}
      ${st.criteria.length ? '<div class="small muted mt">‘다시 연습’은 가장 최근 답변에서 그 기준이 미흡이었던 질문만 다시 냅니다. 다시 답해서 통과하면 목록에서 빠져요.</div>' : ''}
    </div>

    <div class="card"><b>자주 틀리는 문법</b>
      ${st.grammarTop.length ? st.grammarTop.slice(0, 6).map((g) => `
        <details><summary>${esc(g.cat)} <span class="tag">${g.n}회</span></summary>
          ${g.examples.map((e) => `<div class="fix"><div class="before">${enText(e.original)}</div><div class="after">→ ${enText(e.corrected)}</div><div class="small">${esc(e.explanation_ko)}</div></div>`).join('')}
        </details>`).join('') : '<div class="small muted">기록된 문법 오류가 없습니다.</div>'}
    </div>`;

  view.addEventListener('click', (e) => {
    const cb = e.target.closest('[data-cid]');
    if (cb) {
      const c = st.criteria.find((x) => x.id === cb.dataset.cid);
      if (c) startSession({ mode: 'practice', title: `미흡 기준: ${c.ko.replace(/\s*\(.*$/, '')}`, qids: retryQids(c) });
      return;
    }
    const b = e.target.closest('[data-gid]');
    if (!b) return;
    const qids = buildTypePractice(b.dataset.gid, settings().survey, 5);
    startSession({ mode: 'practice', title: `약점 집중: ${b.dataset.label}`, qids });
  });
}
