import { get, put } from './db.js';
import { MY_SURVEY, setCustomQuestions } from './questions.js';

export const DEFAULTS = {
  apiKey: '',
  feedbackModel: 'gemini-3.8-flash',   // 설정 화면의 '모델 목록 불러오기'로 바꿀 수 있음
  lookupModel: 'gemini-3.5-flash-lite',
  difficulty: 6,
  autoRecord: true,
  mockHints: true,                     // 모의고사 중 참고 스크립트 버튼 (연습용)
  mockInstantScore: true,              // 모의고사 문항마다 바로 채점 (연습용)
  retryLevel: 'IM3',                   // 복습: 이 등급 이하면 '점수 낮은 문항'
  retryStrict: true,                   // 복습: 참고 보고 받은 점수는 통과로 치지 않음
  ttsRate: 0.95,
  ttsVoice: '',
  voiceMode: 'ai',                     // 'ai' = Gemini AI 음성으로 질문 읽기, 'device' = 폰 내장 음성
  aiVoice: 'Erinome',
  ttsModel: 'gemini-3.8-flash-tts',
  profileNote: '',
  customQuestions: [],                 // 내가 직접 추가한 질문 [{ id, type, text }]
  survey: { ...MY_SURVEY, activities: [...MY_SURVEY.activities] }, // Background Survey 답 (기본값 = 내 실제 선택)
};

let cache = { ...DEFAULTS };

export async function loadSettings() {
  const saved = await get('kv', 'settings');
  cache = { ...DEFAULTS, ...(saved || {}) };
  setCustomQuestions(cache.customQuestions);
  if (!cache.survey) cache.survey = DEFAULTS.survey; // 예전 버전에서 저장된 '서베이 없음'은 내 기본 선택으로
  return cache;
}

export function settings() {
  return cache;
}

export async function saveSettings(patch) {
  cache = { ...cache, ...patch };
  setCustomQuestions(cache.customQuestions);
  await put('kv', cache, 'settings');
  return cache;
}
