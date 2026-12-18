// 15GG 앱 전용 API 서버 (베타)
// - 라이엇 키와 제미나이 키는 이 서버의 환경 변수에만 둔다. 앱에는 절대 넣지 않는다.
// - 의존성 없음: Node 18 이상 내장 http + fetch 만 사용.
// 실행: RIOT_API_KEY=... GEMINI_API_KEY=... node server.mjs

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = Number(process.env.PORT || 8787);
const RIOT_API_KEY = (process.env.RIOT_API_KEY || '').trim();
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const DAILY_AI_LIMIT = Number(process.env.DAILY_AI_LIMIT || 3);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const CONTACT = process.env.CONTACT_EMAIL || '';

const KR = 'https://kr.api.riotgames.com';
const ASIA = 'https://asia.api.riotgames.com';

for (const d of ['matches', 'timelines', 'reports']) fs.mkdirSync(path.join(DATA_DIR, d), { recursive: true });

// ---------- 공용 ----------
class HttpError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const writeJson = (file, data) => { const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(data)); fs.renameSync(tmp, file); };

// 한국 시간 날짜 (AI 횟수는 한국 시간 0시에 초기화)
const kstDate = (t = Date.now()) => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
const nextKstMidnight = () => { const d = kstDate(); return new Date(Date.parse(d + 'T00:00:00+09:00') + 86400e3).toISOString(); };

// ---------- 라이엇 호출 한도 (개인 키: 1초 20번, 2분 100번 → 여유 두고 18/95) ----------
const windows = [{ ms: 1000, max: 18, hits: [] }, { ms: 120000, max: 95, hits: [] }];
let chain = Promise.resolve();
function takeSlot() {
  const run = async () => {
    for (;;) {
      const now = Date.now();
      let wait = 0;
      for (const w of windows) {
        w.hits = w.hits.filter((t) => now - t < w.ms);
        if (w.hits.length >= w.max) wait = Math.max(wait, w.ms - (now - w.hits[0]) + 5);
      }
      if (wait === 0) { for (const w of windows) w.hits.push(now); return; }
      if (wait > 20000) throw new HttpError(503, '지금 사용하는 사람이 많아요. 1~2분 뒤에 다시 시도해 주세요.', 'BUSY');
      await sleep(wait);
    }
  };
  const p = chain.then(run, run);
  chain = p.catch(() => {});
  return p;
}

async function riot(url) {
  if (!RIOT_API_KEY) throw new HttpError(500, '서버에 라이엇 키가 설정되지 않았어요.', 'NO_KEY');
  for (let attempt = 0; attempt < 3; attempt++) {
    await takeSlot();
    const r = await fetch(url, { headers: { 'X-Riot-Token': RIOT_API_KEY } });
    if (r.ok) return r.json();
    if (r.status === 404) return null;
    if (r.status === 429) { await sleep(Number(r.headers.get('retry-after') || 2) * 1000); continue; }
    if (r.status === 401 || r.status === 403) throw new HttpError(502, '라이엇 키를 확인해야 해요.', 'KEY_INVALID');
    if (r.status >= 500) { await sleep(800); continue; }
    throw new HttpError(502, `라이엇 서버 오류 (${r.status})`, 'RIOT');
  }
  throw new HttpError(503, '라이엇 서버가 바빠요. 잠시 뒤에 다시 시도해 주세요.', 'BUSY');
}

// 짧은 메모리 캐시
const memo = new Map();
async function cached(key, ttlMs, fn) {
  const hit = memo.get(key);
  if (hit && hit.exp > Date.now()) return hit.val;
  const val = await fn();
  memo.set(key, { val, exp: Date.now() + ttlMs });
  if (memo.size > 5000) memo.delete(memo.keys().next().value);
  return val;
}

// ---------- 챔피언 정보 (데이터 드래곤) ----------
let lastChamps = { ver: '', byId: {} };
let champsExp = 0;
async function champData() {
  if (Date.now() < champsExp) return lastChamps;
  try { lastChamps = await loadChamps(); champsExp = Date.now() + 6 * 3600e3; }
  catch (e) { console.error('ddragon', e.message); champsExp = Date.now() + 60e3; }
  return lastChamps;
}
async function loadChamps() {
  {
    const [ver] = await (await fetch('https://ddragon.leagueoflegends.com/api/versions.json')).json();
    const data = await (await fetch(`https://ddragon.leagueoflegends.com/cdn/${ver}/data/ko_KR/champion.json`)).json();
    const byId = {};
    for (const c of Object.values(data.data)) byId[c.key] = { key: c.id, name: c.name };
    return { ver, byId };
  }
}

// ---------- 경기 데이터 ----------
const QUEUES = { 420: '솔로랭크', 440: '자유랭크', 430: '일반', 400: '일반', 490: '일반', 450: '칼바람', 1700: '아레나', 1900: 'URF' };
const POS = { TOP: '탑', JUNGLE: '정글', MIDDLE: '미드', BOTTOM: '원딜', UTILITY: '서폿' };
const okPuuid = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{40,100}$/.test(s);
const okMatch = (s) => typeof s === 'string' && /^[A-Z0-9]{2,5}_\d{5,15}$/.test(s);
const okDevice = (s) => typeof s === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(s);

async function getMatch(id) {
  const file = path.join(DATA_DIR, 'matches', id + '.json');
  const saved = readJson(file);
  if (saved) return saved;
  const m = await riot(`${ASIA}/lol/match/v5/matches/${id}`);
  if (!m) throw new HttpError(404, '경기를 찾을 수 없어요.', 'NOT_FOUND');
  writeJson(file, m);
  return m;
}

async function getTimeline(id) {
  const file = path.join(DATA_DIR, 'timelines', id + '.json');
  const saved = readJson(file);
  if (saved) return saved;
  const t = await riot(`${ASIA}/lol/match/v5/matches/${id}/timeline`);
  if (!t) return null;
  // 필요한 것만 저장: 분당 팀 골드
  const frames = (t.info?.frames || []).map((f) => {
    let blue = 0, red = 0;
    for (const [pid, pf] of Object.entries(f.participantFrames || {})) (Number(pid) <= 5 ? (blue += pf.totalGold) : (red += pf.totalGold));
    return { blue, red };
  });
  const slim = { frames };
  writeJson(file, slim);
  return slim;
}

const reportFile = (puuid, matchId) => path.join(DATA_DIR, 'reports', `${puuid.slice(0, 24)}_${matchId}.json`);

function summarize(m, puuid, champs) {
  const info = m.info;
  const me = info.participants.find((p) => p.puuid === puuid);
  if (!me) return null;
  const team = info.participants.filter((p) => p.teamId === me.teamId);
  const teamKills = team.reduce((a, p) => a + p.kills, 0);
  const c = champs.byId[String(me.championId)] || { key: '', name: '알 수 없음' };
  const mins = Math.max(1, info.gameDuration / 60);
  const cs = (me.totalMinionsKilled || 0) + (me.neutralMinionsKilled || 0);
  return {
    id: m.metadata.matchId,
    queueId: info.queueId,
    queueName: QUEUES[info.queueId] || '기타',
    remake: info.gameDuration < 300 || !!me.gameEndedInEarlySurrender,
    win: !!me.win,
    championKey: c.key,
    championName: c.name,
    kills: me.kills, deaths: me.deaths, assists: me.assists,
    cs, csPerMin: +(cs / mins).toFixed(1),
    kp: teamKills ? Math.round(((me.kills + me.assists) / teamKills) * 100) : 0,
    damage: me.totalDamageDealtToChampions || 0,
    damagePerMin: Math.round((me.totalDamageDealtToChampions || 0) / mins),
    gold: me.goldEarned || 0,
    vision: me.visionScore || 0,
    position: POS[me.teamPosition] || '',
    durationSec: info.gameDuration,
    endTs: info.gameEndTimestamp || info.gameStartTimestamp,
    analyzed: fs.existsSync(reportFile(puuid, m.metadata.matchId)),
  };
}

// ---------- AI 사용 횟수 ----------
const usageFile = path.join(DATA_DIR, 'usage.json');
let usage = readJson(usageFile) || { date: kstDate(), byDevice: {} };
function usageOf(device) {
  if (usage.date !== kstDate()) usage = { date: kstDate(), byDevice: {} };
  const used = usage.byDevice[device] || 0;
  return { used, limit: DAILY_AI_LIMIT, remaining: Math.max(0, DAILY_AI_LIMIT - used), resetAt: nextKstMidnight() };
}
function useOne(device) { usageOf(device); usage.byDevice[device] = (usage.byDevice[device] || 0) + 1; writeJson(usageFile, usage); }
const inFlight = new Set();

// ---------- 제미나이 ----------
async function gemini(prompt) {
  if (!GEMINI_API_KEY) throw new HttpError(500, '서버에 AI 키가 설정되지 않았어요.', 'NO_AI_KEY');
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 40000);
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
      method: 'POST',
      signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.6, maxOutputTokens: 1500 },
      }),
    });
    if (!r.ok) throw new HttpError(502, 'AI 분석에 실패했어요. 횟수는 차감되지 않았어요.', 'AI_FAIL');
    const j = await r.json();
    const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
    return JSON.parse(text);
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(502, 'AI 분석에 실패했어요. 횟수는 차감되지 않았어요.', 'AI_FAIL');
  } finally { clearTimeout(t); }
}

function buildPrompt(s, avg, goldDiff, tone) {
  const style = tone === 'direct'
    ? '말투: 친한 코치처럼 짧고 직설적으로. 단, 비꼬거나 모욕하지 말 것.'
    : '말투: 부드럽고 격려하는 코치처럼.';
  return `너는 리그 오브 레전드 개인 코치다. 아래는 한 플레이어가 "진" 경기에서 본인의 기록이다.
규칙:
- 이 플레이어 본인의 플레이만 분석한다. 팀원이나 상대를 탓하거나 평가하지 않는다.
- 수치로 확인되는 것만 말하고, 모르는 것은 추측하지 않는다.
- 한국어로 쓴다. ${style}
- 아래 JSON 형식으로만 답한다.
{"headline": "한 줄 요약 (25자 이내)", "summary": "왜 졌는지 본인 기준 2~3문장", "tips": [{"title": "다음 판에 바꿀 것 (15자 이내)", "detail": "구체적인 방법 2문장"}], "good": ["잘한 점 한 문장"]}
tips 는 정확히 3개, good 은 1~2개.

이번 경기: ${s.championName} / ${s.position || '포지션 정보 없음'} / ${s.queueName} / ${Math.round(s.durationSec / 60)}분
KDA ${s.kills}/${s.deaths}/${s.assists}, 킬 관여 ${s.kp}%, 분당 CS ${s.csPerMin}, 분당 딜 ${s.damagePerMin}, 시야 점수 ${s.vision}
최근 평균(같은 플레이어): 분당 CS ${avg.csPerMin}, 킬 관여 ${avg.kp}%, 데스 ${avg.deaths}, 분당 딜 ${avg.damagePerMin}
팀 골드 차이(우리 팀 기준, 분 단위 일부): ${goldDiff}`;
}

function cleanReport(r) {
  const str = (v, n) => String(v ?? '').slice(0, n);
  const tips = Array.isArray(r?.tips) ? r.tips.slice(0, 3).map((t) => ({ title: str(t.title, 40), detail: str(t.detail, 300) })) : [];
  const good = Array.isArray(r?.good) ? r.good.slice(0, 2).map((g) => str(g, 200)) : [];
  if (!r?.summary || tips.length === 0) throw new HttpError(502, 'AI 분석에 실패했어요. 횟수는 차감되지 않았어요.', 'AI_FAIL');
  return { headline: str(r.headline, 60), summary: str(r.summary, 600), tips, good };
}

// ---------- 라우트 ----------
const routes = {
  'GET /health': async () => ({ ok: true }),

  'GET /api/profile': async (q) => {
    const name = String(q.get('name') || '').trim();
    const tag = String(q.get('tag') || '').trim().replace(/^#/, '');
    if (!name || name.length > 32 || !tag || tag.length > 8) throw new HttpError(400, '닉네임과 #태그를 확인해 주세요.', 'BAD_INPUT');
    return cached(`p:${name.toLowerCase()}#${tag.toLowerCase()}`, 120e3, async () => {
      const acc = await riot(`${ASIA}/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(name)}/${encodeURIComponent(tag)}`);
      if (!acc) throw new HttpError(404, '소환사를 찾지 못했어요. 닉네임과 #태그를 확인해 주세요.', 'NOT_FOUND');
      const [summ, leagues, champs] = await Promise.all([
        riot(`${KR}/lol/summoner/v4/summoners/by-puuid/${acc.puuid}`),
        riot(`${KR}/lol/league/v4/entries/by-puuid/${acc.puuid}`),
        champData(),
      ]);
      const pick = (type) => {
        const l = (leagues || []).find((x) => x.queueType === type);
        return l ? { tier: l.tier, rank: l.rank, lp: l.leaguePoints, wins: l.wins, losses: l.losses } : null;
      };
      return {
        puuid: acc.puuid, gameName: acc.gameName, tagLine: acc.tagLine,
        level: summ?.summonerLevel || 0, iconId: summ?.profileIconId || 0,
        solo: pick('RANKED_SOLO_5x5'), flex: pick('RANKED_FLEX_SR'),
        ddragon: champs.ver,
      };
    });
  },

  'GET /api/matches': async (q) => {
    const puuid = q.get('puuid');
    if (!okPuuid(puuid)) throw new HttpError(400, '잘못된 요청이에요.', 'BAD_INPUT');
    const start = Math.max(0, Math.min(90, Number(q.get('start') || 0)));
    const count = Math.max(1, Math.min(10, Number(q.get('count') || 10)));
    const queue = q.get('queue'); // 420, 440 또는 없음
    const qs = `start=${start}&count=${count}` + (queue === '420' || queue === '440' ? `&queue=${queue}` : '');
    const ids = await cached(`ids:${puuid}:${qs}`, 60e3, () => riot(`${ASIA}/lol/match/v5/matches/by-puuid/${puuid}/ids?${qs}`));
    const champs = await champData();
    const out = [];
    for (const id of ids || []) {
      const s = summarize(await getMatch(id), puuid, champs);
      if (s) out.push(s);
    }
    return { matches: out, ddragon: champs.ver };
  },

  'GET /api/match': async (q) => {
    const id = q.get('id'), puuid = q.get('puuid');
    if (!okMatch(id) || !okPuuid(puuid)) throw new HttpError(400, '잘못된 요청이에요.', 'BAD_INPUT');
    const m = await getMatch(id);
    const champs = await champData();
    const s = summarize(m, puuid, champs);
    if (!s) throw new HttpError(404, '이 경기에서 소환사를 찾지 못했어요.', 'NOT_FOUND');
    const me = m.info.participants.find((p) => p.puuid === puuid);
    const teamTotals = (teamId) => {
      const t = m.info.participants.filter((p) => p.teamId === teamId);
      return { kills: t.reduce((a, p) => a + p.kills, 0), gold: t.reduce((a, p) => a + p.goldEarned, 0) };
    };
    const tl = await getTimeline(id).catch(() => null);
    const sign = me.teamId === 100 ? 1 : -1;
    const goldDiff = (tl?.frames || []).map((f) => sign * (f.blue - f.red));
    return { ...s, ours: teamTotals(me.teamId), theirs: teamTotals(me.teamId === 100 ? 200 : 100), goldDiff, ddragon: champs.ver };
  },

  'GET /api/usage': async (q) => {
    const device = q.get('device');
    if (!okDevice(device)) throw new HttpError(400, '잘못된 요청이에요.', 'BAD_INPUT');
    return usageOf(device);
  },

  'GET /api/report': async (q) => {
    const id = q.get('id'), puuid = q.get('puuid');
    if (!okMatch(id) || !okPuuid(puuid)) throw new HttpError(400, '잘못된 요청이에요.', 'BAD_INPUT');
    const r = readJson(reportFile(puuid, id));
    if (!r) throw new HttpError(404, '아직 분석하지 않은 경기예요.', 'NOT_FOUND');
    return r;
  },

  'POST /api/analyze': async (_q, body) => {
    const { matchId, puuid, device, tone } = body || {};
    if (!okMatch(matchId) || !okPuuid(puuid) || !okDevice(device)) throw new HttpError(400, '잘못된 요청이에요.', 'BAD_INPUT');
    const file = reportFile(puuid, matchId);
    const saved = readJson(file);
    if (saved) return { ...saved, cached: true, usage: usageOf(device) }; // 저장된 리포트는 횟수 안 씀
    if (usageOf(device).remaining <= 0) throw new HttpError(429, `오늘 AI 분석 ${DAILY_AI_LIMIT}회를 다 썼어요. 내일 0시에 다시 채워져요.`, 'LIMIT');
    const lock = device + matchId;
    if (inFlight.has(lock)) throw new HttpError(409, '분석 중이에요. 잠시만 기다려 주세요.', 'BUSY');
    inFlight.add(lock);
    try {
      const champs = await champData();
      const s = summarize(await getMatch(matchId), puuid, champs);
      if (!s) throw new HttpError(404, '이 경기에서 소환사를 찾지 못했어요.', 'NOT_FOUND');
      if (s.win || s.remake) throw new HttpError(400, 'AI 분석은 진 경기만 할 수 있어요.', 'NOT_LOSS');
      // 최근 평균: 서버에 저장된 이 플레이어의 경기들로 계산 (추가 호출 없음)
      const ids = (await cached(`ids:${puuid}:start=0&count=10`, 60e3, () => riot(`${ASIA}/lol/match/v5/matches/by-puuid/${puuid}/ids?start=0&count=10`)).catch(() => [])) || [];
      const recent = [];
      for (const id of ids) { const m = readJson(path.join(DATA_DIR, 'matches', id + '.json')); const r = m && summarize(m, puuid, champs); if (r && !r.remake) recent.push(r); }
      const mean = (k) => (recent.length ? recent.reduce((a, r) => a + r[k], 0) / recent.length : s[k]);
      const avg = { csPerMin: mean('csPerMin').toFixed(1), kp: Math.round(mean('kp')), deaths: mean('deaths').toFixed(1), damagePerMin: Math.round(mean('damagePerMin')) };
      const tl = await getTimeline(matchId).catch(() => null);
      const me = (await getMatch(matchId)).info.participants.find((p) => p.puuid === puuid);
      const sign = me.teamId === 100 ? 1 : -1;
      const gd = (tl?.frames || []).map((f, i) => [i, sign * (f.blue - f.red)]).filter(([i]) => i % 5 === 0).map(([i, v]) => `${i}분 ${v > 0 ? '+' : ''}${v}`).join(', ') || '정보 없음';
      const report = cleanReport(await gemini(buildPrompt(s, avg, gd, tone)));
      const out = { matchId, createdAt: new Date().toISOString(), match: s, avg, ...report };
      writeJson(file, out);
      useOne(device); // 성공했을 때만 차감
      return { ...out, cached: false, usage: usageOf(device) };
    } finally { inFlight.delete(lock); }
  },

  'POST /api/delete': async (_q, body) => {
    const { puuid, device } = body || {};
    if (!okPuuid(puuid)) throw new HttpError(400, '잘못된 요청이에요.', 'BAD_INPUT');
    const prefix = puuid.slice(0, 24) + '_';
    for (const f of fs.readdirSync(path.join(DATA_DIR, 'reports'))) if (f.startsWith(prefix)) fs.unlinkSync(path.join(DATA_DIR, 'reports', f));
    if (okDevice(device) && usage.byDevice[device] != null) { delete usage.byDevice[device]; writeJson(usageFile, usage); }
    return { ok: true };
  },
};

// ---------- 약관·개인정보 페이지 ----------
const page = (title, body) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:720px;margin:0 auto;padding:32px 20px;line-height:1.7;color:#222}h1{font-size:22px}h2{font-size:17px;margin-top:28px}small{color:#777}</style></head><body>${body}</body></html>`;
const contactLine = CONTACT ? `<p>문의 / Contact: ${CONTACT}</p>` : '';
const pages = {
  '/privacy': page('15GG 개인정보처리방침', `<h1>15GG 개인정보처리방침</h1><small>시행일: 2026-12-18 (베타)</small>
<h2>1. 수집하는 정보</h2><p>15GG는 회원가입이 없습니다. 이용자가 입력한 라이엇 ID(닉네임#태그)와, AI 분석 횟수를 세기 위한 기기별 무작위 식별값만 사용합니다. 이름, 전화번호, 이메일, 위치는 수집하지 않습니다.</p>
<h2>2. 이용 목적</h2><p>라이엇 게임즈 API로 이용자 본인의 공개 전적을 불러와 보여 주고, 이용자가 요청한 경기에 한해 AI 플레이 리포트를 만들기 위해 사용합니다.</p>
<h2>3. 보관과 삭제</h2><p>AI 리포트는 같은 경기를 다시 볼 때 쓰기 위해 서버에 보관합니다. 앱 설정의 "내 데이터 삭제"를 누르면 리포트와 사용 기록이 지워집니다. 경기 원본 데이터는 라이엇 게임즈의 공개 데이터입니다.</p>
<h2>4. 제3자 제공</h2><p>AI 리포트를 만들 때 해당 경기의 수치(KDA, CS 등)를 Google Gemini API로 보냅니다. 라이엇 ID와 기기 식별값은 보내지 않습니다.</p>
${contactLine}
<h2>English summary</h2><p>15GG has no accounts. It uses the Riot ID you enter and a random per-device identifier to count daily AI analyses. Match statistics (not your Riot ID) are sent to Google Gemini to generate a report you requested. You can delete your reports and usage records in Settings.</p>`),
  '/terms': page('15GG 이용약관', `<h1>15GG 이용약관</h1><small>시행일: 2026-12-18 (베타)</small>
<h2>1. 서비스</h2><p>15GG는 리그 오브 레전드 전적 조회와, 이용자 본인의 진 경기를 돌아보는 AI 코칭 리포트를 제공하는 무료 베타 앱입니다.</p>
<h2>2. AI 리포트</h2><p>AI 리포트는 이용자 본인의 플레이만 다루며, 다른 플레이어를 평가하지 않습니다. AI가 만든 내용은 참고용이며 틀릴 수 있습니다. 하루 이용 횟수는 제한될 수 있습니다.</p>
<h2>3. 금지 행위</h2><p>서비스를 자동으로 대량 호출하거나, 다른 사람을 괴롭히는 데 쓰는 행위를 금지합니다.</p>
<h2>4. 라이엇 게임즈 고지</h2><p>15GG isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</p>
${contactLine}`),
};

// ---------- 서버 ----------
const ipHits = new Map();
function tooMany(ip) {
  const now = Date.now();
  const arr = (ipHits.get(ip) || []).filter((t) => now - t < 60000);
  arr.push(now);
  ipHits.set(ip, arr);
  return arr.length > 40;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const send = (status, obj, type = 'application/json; charset=utf-8') => {
    res.writeHead(status, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store' });
    res.end(typeof obj === 'string' ? obj : JSON.stringify(obj));
  };
  if (req.method === 'OPTIONS') return send(204, '');
  if (req.method === 'GET' && pages[url.pathname]) return send(200, pages[url.pathname], 'text/html; charset=utf-8');
  const handler = routes[`${req.method} ${url.pathname}`];
  if (!handler) return send(404, { error: '없는 주소예요.', code: 'NOT_FOUND' });
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  if (url.pathname.startsWith('/api/') && tooMany(ip)) return send(429, { error: '요청이 너무 많아요. 잠시 뒤에 다시 시도해 주세요.', code: 'RATE' });
  try {
    let body = null;
    if (req.method === 'POST') {
      let raw = '';
      for await (const chunk of req) { raw += chunk; if (raw.length > 10000) throw new HttpError(413, '요청이 너무 커요.', 'BAD_INPUT'); }
      try { body = JSON.parse(raw || '{}'); } catch { throw new HttpError(400, '잘못된 요청이에요.', 'BAD_INPUT'); }
    }
    send(200, await handler(url.searchParams, body));
  } catch (e) {
    if (e instanceof HttpError) return send(e.status, { error: e.message, code: e.code });
    console.error(e);
    send(500, { error: '서버 오류가 났어요. 잠시 뒤에 다시 시도해 주세요.', code: 'SERVER' });
  }
});

server.listen(PORT, () => console.log(`15GG API on :${PORT} (riot key ${RIOT_API_KEY ? 'set' : 'MISSING'}, gemini ${GEMINI_API_KEY ? 'set' : 'MISSING'})`));
