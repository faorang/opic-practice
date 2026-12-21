// 유형별 답변 기준 (점검 체크리스트) — CLAUDE.md 3장. 기준을 고치려면 이 파일만 바꾸면 됩니다.
// id 는 기록에 저장되는 값이라 한번 쓰기 시작하면 바꾸지 않습니다. 문구(ko)는 자유롭게 고쳐도 됩니다.

const PAST_EXP = [
  { id: 'exp_past_tense', ko: '과거 시제를 일관되게 쓴다 (현재 시제로 새지 않는다)' },
  { id: 'exp_structure', ko: 'MP(무슨 일이었는지) → 배경 → 클라이맥스 → 느낀 점 구조' },
  { id: 'exp_scene', ko: '직접 화법이나 구체적 장면 묘사가 있다' },
];

const COMPARE = [
  { id: 'cmp_ratio', ko: '과거(또는 A)는 짧게, 현재(또는 B)는 길게 말한다. 5:5로 나누지 않는다' },
  { id: 'cmp_tense', ko: '과거 부분은 과거 시제, 현재 부분은 현재 시제로 정확히 구분한다' },
  { id: 'cmp_opinion', ko: '내 의견이나 느낌으로 마무리한다' },
];

const RP_ASK = [
  { id: 'ask_three', ko: '상황에 맞는 질문을 3개 이상 한다' },
  { id: 'ask_open_close', ko: '인사와 마무리가 있다' },
];

/** 모든 유형 공통 */
export const COMMON_CRITERIA = [
  { id: 'mp_first', ko: '첫 1~2문장 안에 MP(Main Point, 핵심 답)가 나온다' },
  { id: 'on_topic', ko: '질문에 실제로 답한다 (주제 이탈 없음)' },
  { id: 'feeling', ko: '감정·느낌 표현이 최소 1회 들어간다' },
  { id: 'depth', ko: '나열식이 아니라 한두 가지를 깊게 말한다' },
  { id: 'not_memorized', ko: '외운 스크립트처럼 들리지 않는다 (지나치게 정형화된 문장, 부자연스러운 고급 어휘 남발 없음)' },
  { id: 'closing', ko: '마무리 문장이 있다' },
];

/** 유형별 추가 기준 — 키는 questions.js 의 TYPE_LABELS 와 같습니다 */
export const TYPE_CRITERIA = {
  intro: [], // 공통 기준만
  desc: [
    { id: 'desc_present', ko: '현재 시제를 일관되게 쓴다' },
    { id: 'desc_structure', ko: 'MP → 이유/느낌 → 구체적 디테일 1~2개 구조' },
    { id: 'desc_specific', ko: '대상의 특징을 구체적으로 말한다 (목록 나열 금지)' },
  ],
  routine: [
    { id: 'rt_present', ko: '현재 시제를 일관되게 쓴다' },
    { id: 'rt_frequency', ko: '빈도 표현이 있다 (usually, every weekend 등)' },
    { id: 'rt_focus', ko: '시간순 일과 나열이 아니라 특징적인 행동 한두 가지에 집중한다' },
  ],
  exp: PAST_EXP,
  compare: COMPARE,
  rp_ask: RP_ASK,
  rp_solve: [
    { id: 'solve_explain', ko: '문제 상황을 설명한다' },
    { id: 'solve_options', ko: '대안을 2~3개 제시한다' },
    { id: 'solve_call', ko: '실제 통화하듯 말한다' },
  ],
  rp_exp: PAST_EXP,      // 관련 경험형 = 과거 경험 기준
  rp_eva: RP_ASK,        // 에바에게 질문하기 = 질문하기형 기준
  adv_compare: COMPARE,  // 14번 = 비교 기준
  adv_issue: [], // 공통 기준만
};

/** 이 유형에 적용할 기준 전체 (공통 + 유형별) */
export function criteriaFor(type) {
  return [...COMMON_CRITERIA, ...(TYPE_CRITERIA[type] || [])];
}
