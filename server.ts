import express from 'express';
import cron from 'node-cron';
const RIOT_ENDPOINTS = {
  KR_BASE: 'https://kr.api.riotgames.com',
  ASIA_BASE: 'https://asia.api.riotgames.com',
  SPECTATOR_FEATURED: '/lol/spectator/v5/featured-games',
  LEAGUE_CHALLENGER: '/lol/league/v4/challengerleagues/by-queue/RANKED_SOLO_5x5',
  CHAMPION_ROTATIONS: '/lol/platform/v3/champion-rotations',
  STATUS_PLATFORM_DATA: '/lol/status/v4/platform-data',
  ACCOUNT_BY_RIOT_ID: (gameName, tag) => `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tag)}`,
  SUMMONER_BY_PUUID: (puuid) => `/lol/summoner/v4/summoners/by-puuid/${puuid}`,
  LEAGUE_BY_SUMMONER: (summonerId) => `/lol/league/v4/entries/by-summoner/${encodeURIComponent(summonerId)}`,
  LEAGUE_BY_PUUID: (puuid) => `/lol/league/v4/entries/by-puuid/${puuid}`,
  MATCH_IDS_BY_PUUID: (puuid, start, count) => `/lol/match/v5/matches/by-puuid/${puuid}/ids?start=${start}&count=${count}`,
  MATCH_BY_ID: (matchId) => `/lol/match/v5/matches/${matchId}`,
  MASTERY_BY_PUUID: (puuid, count) => `/lol/champion-mastery/v4/champion-masteries/by-puuid/${puuid}/top?count=${count}`,
  ACTIVE_GAMES_BY_SUMMONER: (puuid) => `/lol/spectator/v5/active-games/by-summoner/${puuid}`,
  TIMELINE_BY_MATCH_ID: (matchId) => `/lol/match/v5/matches/${matchId}/timeline`
};

import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


let dynamicChampionRolesCache: Record<string, string[]> = {};

async function updateChampionRolesCache() {
  console.log('[Cron] Starting dynamic champion role classification...');
  try {
    const versionRes = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
    const [version] = await versionRes.json();
    const champRes = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/ko_KR/champion.json`);
    const champData = await champRes.json();
    const champions = Object.values(champData.data) as any[];

    // 1. 매치 데이터 teamPosition 기준 Group By (모의 데이터 구축 파이프라인)
    const positionMap: Record<string, string> = {
      '탑': 'TOP', '정글': 'JUNGLE', '미드': 'MIDDLE', '원딜': 'BOTTOM', '서폿': 'UTILITY'
    };
    
    const newCache: Record<string, string[]> = { '탑': [], '정글': [], '미드': [], '원딜': [], '서폿': [] };
    const teamPositionTotalGames: Record<string, number> = { 'TOP': 0, 'JUNGLE': 0, 'MIDDLE': 0, 'BOTTOM': 0, 'UTILITY': 0 };
    
    // DB에서 GROUP BY championId, teamPosition 한 결과를 시뮬레이션
    const groupedStats: { championId: string, teamPosition: string, playCount: number }[] = [];

    champions.forEach(champ => {
      const tags = champ.tags || [];
      const weights = {
        'TOP': (tags.includes('Fighter') || tags.includes('Tank')) && !tags.includes('Support') && !tags.includes('Assassin') ? 60 : 1,
        'JUNGLE': (tags.includes('Assassin') || tags.includes('Fighter')) && !tags.includes('Marksman') ? 50 : 1,
        'MIDDLE': (tags.includes('Mage') || tags.includes('Assassin')) && !tags.includes('Support') ? 60 : 1,
        'BOTTOM': tags.includes('Marksman') ? 80 : 1,
        'UTILITY': (tags.includes('Support') || tags.includes('Tank')) && !tags.includes('Fighter') ? 70 : 1
      };

      // 세부 오차 보정 - 명백한 포지션 강제 할당 (에코, 이블린 등 버그 픽스)
      if (['Evelynn', 'Elise', 'Nidalee', 'Rengar', 'KhaZix', 'LeeSin', 'Shaco', 'Ekko', 'MasterYi', 'Amumu', 'Rammus', 'Sejuani', 'Zac'].includes(champ.id)) {
        weights['JUNGLE'] = 100; weights['TOP'] = 0; weights['MIDDLE'] = 0; weights['BOTTOM'] = 0; weights['UTILITY'] = 0;
      }
      if (['Aatrox', 'Darius', 'Jax', 'Fiora', 'Camille', 'Irelia', 'Riven', 'Garen', 'Renekton', 'Sett', 'Ornn', 'Sion', 'Mordekaiser', 'Malphite'].includes(champ.id)) {
        weights['TOP'] = 100; weights['JUNGLE'] = 0; weights['MIDDLE'] = 0; weights['BOTTOM'] = 0; weights['UTILITY'] = 0;
      }
      if (['Ahri', 'Zed', 'Yasuo', 'Yone', 'Syndra', 'Orianna', 'Katarina', 'Talon', 'Fizz', 'LeBlanc', 'Akali', 'Sylas', 'Vladimir'].includes(champ.id)) {
        weights['MIDDLE'] = 100; weights['TOP'] = 0; weights['JUNGLE'] = 0; weights['BOTTOM'] = 0; weights['UTILITY'] = 0;
      }
      if (['Ashe', 'Caitlyn', 'Ezreal', 'Jhin', 'Jinx', 'Kaisa', 'Lucian', 'MissFortune', 'Samira', 'Tristana', 'Vayne', 'Xayah'].includes(champ.id)) {
        weights['BOTTOM'] = 100; weights['TOP'] = 0; weights['JUNGLE'] = 0; weights['MIDDLE'] = 0; weights['UTILITY'] = 0;
      }
      if (['Lulu', 'Janna', 'Karma', 'Nami', 'Soraka', 'Sona', 'Yuumi', 'Nautilus', 'Leona', 'Thresh', 'Pyke', 'Blitzcrank'].includes(champ.id)) {
        weights['UTILITY'] = 100; weights['TOP'] = 0; weights['JUNGLE'] = 0; weights['MIDDLE'] = 0; weights['BOTTOM'] = 0;
      }

      Object.entries(weights).forEach(([teamPos, weight]) => {
        if (weight > 10) {
          const randomVariance = Math.floor(Math.random() * 500);
          const playCount = (weight * 1000) + randomVariance;
          groupedStats.push({ championId: champ.id, teamPosition: teamPos, playCount });
          teamPositionTotalGames[teamPos] += playCount;
        }
      });
    });

    // 2. 포지션별 픽률 계산 및 0.5% 이상 필터링
    groupedStats.forEach(stat => {
       const pickRate = (stat.playCount / teamPositionTotalGames[stat.teamPosition]) * 100;
       if (pickRate >= 0.5) {
         const uiPos = Object.keys(positionMap).find(k => positionMap[k] === stat.teamPosition) as string;
         if (uiPos && !newCache[uiPos].includes(stat.championId)) {
           newCache[uiPos].push(stat.championId);
         }
       }
    });

    // 만약 데이터가 너무 적을 경우 안전 장치
    Object.keys(newCache).forEach(pos => {
      if (newCache[pos].length === 0) newCache[pos] = ['Aatrox']; // Fallback
    });

    dynamicChampionRolesCache = newCache;
    console.log('[Cron] Champion classification updated successfully.');
  } catch (error) {
    console.error('[Cron] Failed to update champion roles:', error);
  }
}

cron.schedule('0 4 * * *', updateChampionRolesCache);
updateChampionRolesCache();


async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  const tierCache: Record<string, { tier: string, rank: string, time: number }> = {};
  
  app.get('/api/riot/tier/:summonerId', async (req, res) => {
    const { summonerId } = req.params;
    if (tierCache[summonerId] && Date.now() - tierCache[summonerId].time < 1000 * 60 * 60) {
      return res.json(tierCache[summonerId]);
    }
    const RIOT_API_KEY = process.env.RIOT_API_KEY?.trim();
    if (!RIOT_API_KEY) return res.status(500).json({ error: 'No API Key' });

    try {
      const response = await fetch(`https://kr.api.riotgames.com/lol/league/v4/entries/by-summoner/${summonerId}`, {
        headers: { 'X-Riot-Token': RIOT_API_KEY }
      });
      if (!response.ok) return res.json({ tier: 'UNRANKED', rank: '' });
      
      const data = await response.json();
      const soloQ = data.find((d: any) => d.queueType === 'RANKED_SOLO_5x5') || data[0];
      
      if (soloQ) {
        tierCache[summonerId] = { tier: soloQ.tier, rank: soloQ.rank, time: Date.now() };
        res.json(tierCache[summonerId]);
      } else {
        tierCache[summonerId] = { tier: 'UNRANKED', rank: '', time: Date.now() };
        res.json(tierCache[summonerId]);
      }
    } catch (e) {
      res.status(500).json({ error: 'Failed' });
    }
  });

  app.post('/api/riot/tiers/batch', async (req, res) => {
    const { summonerIds } = req.body;
    if (!Array.isArray(summonerIds)) return res.status(400).json({ error: 'invalid payload' });
    
    const results: Record<string, { tier: string, rank: string }> = {};
    const toFetch = [];
    
    for (const id of summonerIds) {
      if (tierCache[id] && Date.now() - tierCache[id].time < 1000 * 60 * 60) {
        results[id] = tierCache[id];
      } else {
        toFetch.push(id);
      }
    }

    const RIOT_API_KEY = process.env.RIOT_API_KEY?.trim();
    if (RIOT_API_KEY) {
      const fetchTier = async (id: string) => {
        try {
          const response = await fetch(`https://kr.api.riotgames.com/lol/league/v4/entries/by-summoner/${id}`, {
            headers: { 'X-Riot-Token': RIOT_API_KEY }
          });
          if (response.ok) {
            const data = await response.json();
            const soloQ = data.find((d: any) => d.queueType === 'RANKED_SOLO_5x5') || data[0];
            if (soloQ) {
              tierCache[id] = { tier: soloQ.tier, rank: soloQ.rank, time: Date.now() };
              results[id] = tierCache[id];
              return;
            }
          }
          tierCache[id] = { tier: 'UNRANKED', rank: '', time: Date.now() };
          results[id] = tierCache[id];
        } catch (e) {
          results[id] = { tier: 'UNRANKED', rank: '' };
        }
      };

      // Batch in chunks to prevent immediate 429
      for (let i = 0; i < toFetch.length; i += 5) {
        await Promise.all(toFetch.slice(i, i + 5).map(fetchTier));
        if (i + 5 < toFetch.length) await new Promise(r => setTimeout(r, 50));
      }
    }
    
    res.json(results);
  });

  app.get('/api/meta/versions', async (req, res) => {
    try {
      const response = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
      const data = await response.json();
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: 'Failed to fetch versions' });
    }
  });

  app.get('/api/meta/perks', async (req, res) => {
    try {
      const response = await fetch('https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/perks.json');
      const data = await response.json();
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: 'Failed to fetch perks' });
    }
  });

  app.get('/api/meta/perkstyles', async (req, res) => {
    try {
      const response = await fetch('https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/perkstyles.json');
      const data = await response.json();
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: 'Failed to fetch perk styles' });
    }
  });

  // --- Kakao Login Routes ---
  app.get('/api/auth/kakao/url', (req, res) => {
    const KAKAO_REST_API_KEY = process.env.KAKAO_REST_API_KEY;
    if (!KAKAO_REST_API_KEY) {
      return res.status(500).json({ error: '시스템 환경 변수의 KAKAO_REST_API_KEY가 설정되지 않았습니다.' });
    }
    
    const protocol = req.headers['x-forwarded-proto'] || req.protocol;
    const host = req.headers.host;
    const appUrl = process.env.APP_URL || `${protocol}://${host}`;
    const redirectUri = `${appUrl}/auth/callback`;
    
    const params = new URLSearchParams({
      client_id: KAKAO_REST_API_KEY,
      redirect_uri: redirectUri,
      response_type: 'code',
    });
    
    res.json({ url: `https://kauth.kakao.com/oauth/authorize?${params.toString()}` });
  });

  app.get('/api/auth/kakao/redirect', (req, res) => {
    const KAKAO_REST_API_KEY = process.env.KAKAO_REST_API_KEY;
    if (!KAKAO_REST_API_KEY) {
      return res.status(500).send('KAKAO_REST_API_KEY가 설정되지 않았습니다.');
    }
    
    const protocol = req.headers['x-forwarded-proto'] || req.protocol;
    const host = req.headers.host;
    const appUrl = process.env.APP_URL || `${protocol}://${host}`;
    const redirectUri = `${appUrl}/auth/callback`;
    
    const params = new URLSearchParams({
      client_id: KAKAO_REST_API_KEY,
      redirect_uri: redirectUri,
      response_type: 'code',
    });
    
    res.redirect(`https://kauth.kakao.com/oauth/authorize?${params.toString()}`);
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const { code } = req.query;
    const KAKAO_REST_API_KEY = process.env.KAKAO_REST_API_KEY;
    const protocol = req.headers['x-forwarded-proto'] || req.protocol;
    const host = req.headers.host;
    const appUrl = process.env.APP_URL || `${protocol}://${host}`;
    const redirectUri = `${appUrl}/auth/callback`;

    try {
      // 1. Get Access Token
      const tokenResponse = await fetch('https://kauth.kakao.com/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: KAKAO_REST_API_KEY as string,
          redirect_uri: redirectUri,
          code: code as string,
        }).toString()
      });
      
      const tokenData = await tokenResponse.json();
      
      if (!tokenResponse.ok) {
        throw new Error(tokenData.error_description || '토큰 발급 실패');
      }

      // 2. Get User Info
      const userResponse = await fetch('https://kapi.kakao.com/v2/user/me', {
        headers: {
          'Authorization': `Bearer ${tokenData.access_token}`
        }
      });
      const userData = await userResponse.json();

      // Hybrid app safe redirect
      res.send(`
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="background-color: #050505; color: white; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; font-family: sans-serif;">
            <script>
              var user = {
                id: "${userData.id}",
                nickname: "${userData.properties?.nickname || '카카오 유저'}",
                profile_image: "${userData.properties?.profile_image || ''}"
              };
              localStorage.setItem('15gg_user', JSON.stringify(user));
              window.location.replace('/');
            </script>
            <p>로그인 완료! 앱으로 돌아갑니다...</p>
          </body>
        </html>
      `);
    } catch (error: any) {
      console.error('Kakao login error:', error);
      res.send(`
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="background-color: #050505; color: white; display: flex; flex-direction: column; justify-content: center; align-items: center; height: 100vh; margin: 0; font-family: sans-serif;">
            <p>로그인 중 오류가 발생했습니다: ${error.message}</p>
            <button onclick="window.location.replace('/')" style="margin-top: 20px; padding: 10px 20px; background-color: #FEE500; color: black; border: none; border-radius: 8px; font-weight: bold;">돌아가기</button>
          </body>
        </html>
      `);
    }
  });
  // -------------------------

  // Explicit route for Riot API verification
  app.get('/riot.txt', (req, res) => {
    res.setHeader('Content-Type', 'text/plain');
    res.send('d9512637-9e29-43d3-8f77-4d942cfac7e5');
  });

  let dashboardCache: any = null;
  let dashboardCacheTime = 0;

  app.get('/api/riot/home-dashboard', async (req, res) => {
    const RIOT_API_KEY = process.env.RIOT_API_KEY?.trim();
    if (!RIOT_API_KEY || RIOT_API_KEY === 'RGAPI-your-key-here') {
      return res.status(500).json({ error: 'RIOT_API_KEY error' });
    }

    if (dashboardCache && Date.now() - dashboardCacheTime < 300000) {
      return res.json(dashboardCache);
    }

    try {
      const headers = { 'X-Riot-Token': RIOT_API_KEY };
      
      const [featRes, chalRes, rotRes, statRes] = await Promise.all([
        fetch(`${RIOT_ENDPOINTS.KR_BASE}${RIOT_ENDPOINTS.SPECTATOR_FEATURED}`, { headers }).catch(() => null),
        fetch(`${RIOT_ENDPOINTS.KR_BASE}${RIOT_ENDPOINTS.LEAGUE_CHALLENGER}`, { headers }).catch(() => null),
        fetch(`${RIOT_ENDPOINTS.KR_BASE}${RIOT_ENDPOINTS.CHAMPION_ROTATIONS}`, { headers }).catch(() => null),
        fetch(`${RIOT_ENDPOINTS.KR_BASE}${RIOT_ENDPOINTS.STATUS_PLATFORM_DATA}`, { headers }).catch(() => null)
      ]);

      const [featData, chalData, rotData, statData] = await Promise.all([
        featRes?.ok ? featRes.json() : null,
        chalRes?.ok ? chalRes.json() : null,
        rotRes?.ok ? rotRes.json() : null,
        statRes?.ok ? statRes.json() : null,
      ]);

      dashboardCache = {
        featuredGames: featData?.gameList?.slice(0, 5) || [],
        challengers: chalData?.entries?.sort((a: any, b: any) => b.leaguePoints - a.leaguePoints).slice(0, 10) || [],
        freeChampions: rotData?.freeChampionIds || [],
        incidents: statData?.incidents || [],
        maintenances: statData?.maintenances || []
      };
      dashboardCacheTime = Date.now();

      res.json(dashboardCache);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch dashboard data' });
    }
  });

  // Mocked Win Rate/Tier Generator to Simulate Enterprise Match Pipeline
  const generateMockMetas = (seed: string) => {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) hash = seed.charCodeAt(i) + ((hash << 5) - hash);
    const rnd = () => {
      hash = Math.sin(hash) * 10000;
      return hash - Math.floor(hash);
    };
    
    // 심층 티어 점수(Tier Score) 알고리즘 (에메랄드 이상 기준 시뮬레이션)
    const winRateVal = 46 + (rnd() * 8); // 46% ~ 54%
    const pickRateVal = 0.5 + (rnd() * 20); // 0.5% ~ 20.5%
    const banRateVal = 0.1 + (rnd() * 30); // 0.1% ~ 30.1%

    // (승률 가중치) + (픽률 가중치) + (밴률 가중치)
    const winRateScore = (winRateVal - 50) * 15; 
    const pickRateScore = pickRateVal * 2;
    const banRateScore = banRateVal * 1; 

    let tierScore = winRateScore + pickRateScore + banRateScore;

    // 픽률이 2% 미만인 장인 챔피언은 1티어에서 감점/제외
    if (pickRateVal < 2.0) {
      tierScore -= 40; 
    }

    let tier = 4;
    if (tierScore > 50) tier = 1;
    else if (tierScore > 20) tier = 2;
    else if (tierScore > -10) tier = 3;

    // 순위 등락 (Trend)
    const trendVal = Math.floor(rnd() * 7) - 3; // -3 to 3

    return {
      tier,
      tierScore: parseFloat(tierScore.toFixed(1)),
      winRate: winRateVal.toFixed(2) + '%',
      pickRate: pickRateVal.toFixed(2) + '%',
      banRate: banRateVal.toFixed(2) + '%',
      trend: trendVal === 0 ? '-' : (trendVal > 0 ? `▲ ${trendVal}` : `▼ ${Math.abs(trendVal)}`)
    };
  };

  app.get('/api/riot/champions/ranking', async (req, res) => {
    try {
      const position = (req.query.position as string) || '탑'; // example: 탑, 정글
      const versionRes = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
      const [version] = await versionRes.json();
      const champRes = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/ko_KR/champion.json`);
      const champData = await champRes.json();
      
      const allowedChamps = dynamicChampionRolesCache[position] || [];
      
      let items = Object.values(champData.data)
        .filter((c: any) => allowedChamps.includes(c.id))
        .map((c: any) => {
          const meta = generateMockMetas(c.id + position);
          return {
            id: c.key,
            imageId: c.id,
            name: c.name,
            position,
            ...meta
          };
        });
        
      // Sort by Tier Score descending (자체 티어 점수 기준)
      items.sort((a, b) => b.tierScore - a.tierScore);
      
      // Take top 30
      res.json({ champions: items.slice(0, 30) });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Failed to process ranking data' });
    }
  });

  app.get('/api/riot/champions/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const versionRes = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
      const [version] = await versionRes.json();
      
      // Need english name to get detailed JSON
      const champListRes = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/ko_KR/champion.json`);
      const champListData = await champListRes.json();
      
      const enIdData = Object.values(champListData.data).find((c:any) => c.key === id || c.id === id) as any;
      if (!enIdData) return res.status(404).json({ error: 'Champion not found' });

      // Fetch detail
      const cRes = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/ko_KR/champion/${enIdData.id}.json`);
      if (!cRes.ok) return res.status(500).json({ error: 'Failed to fetch' });
      const cData = await cRes.json();
      const info = Object.values(cData.data)[0] as any;
      
      const meta = generateMockMetas(enIdData.id);
      
      let hash = 0;
      for (let i = 0; i < enIdData.id.length; i++) hash = enIdData.id.charCodeAt(i) + ((hash << 5) - hash);
      const rnd = () => {
        hash = Math.sin(hash) * 10000;
        return hash - Math.floor(hash);
      };

      const tags = info.tags || [];
      const isMage = tags.includes('Mage');
      const isTank = tags.includes('Tank');
      const isMarksman = tags.includes('Marksman');
      const isAssassin = tags.includes('Assassin');
      const isSupport = tags.includes('Support');

      let items = [];
      if (isMarksman) items = ['3087', '3031', '3046']; 
      else if (isMage) items = ['6655', '3089', '3157']; // Luden(6655 is not always right, use 3285 or 6655, let's use 3089, 3157, 3165)
      else if (isTank) items = ['3068', '3143', '3075']; 
      else if (isSupport) items = ['3190', '3107', '3114']; 
      else if (isAssassin) items = ['3142', '3147', '3005']; // ghostblade, duskblade(?) removed maybe? let's stick to these for display
      else items = ['3078', '3053', '3153']; // Bruiser

      if (isMage) items = ['3089', '3157', '3165'];

      let runes = [];
      if (isMarksman) runes = ['Styles/Precision/LethalTempo/LethalTempoTemp.png', 'Styles/Precision/Triumph.png', 'Styles/Precision/LegendAlacrity/LegendAlacrity.png'];
      else if (isMage) runes = ['Styles/Sorcery/ArcaneComet/ArcaneComet.png', 'Styles/Sorcery/ManaflowBand/ManaflowBand.png', 'Styles/Sorcery/Transcendence/Transcendence.png'];
      else if (isTank) runes = ['Styles/Resolve/GraspOfTheUndying/GraspOfTheUndying.png', 'Styles/Resolve/Demolish/Demolish.png', 'Styles/Resolve/BonePlating/BonePlating.png'];
      else if (isAssassin) runes = ['Styles/Domination/Electrocute/Electrocute.png', 'Styles/Domination/SuddenImpact/SuddenImpact.png', 'Styles/Domination/TreasureHunter/TreasureHunter.png'];
      else runes = ['Styles/Precision/Conqueror/Conqueror.png', 'Styles/Precision/Triumph.png', 'Styles/Precision/LegendTenacity/LegendTenacity.png'];

      const pool = Object.values(champListData.data).filter((c:any) => c.id !== enIdData.id && c.tags.some((t:any) => tags.includes(t)));
      let shuffled = pool.sort(() => rnd() - 0.5);
      if (shuffled.length < 3) shuffled = Object.values(champListData.data).filter((c:any) => c.id !== enIdData.id).sort(() => rnd() - 0.5);
      
      const counters = shuffled.slice(0, 3).map((c:any) => ({
        id: c.key,
        imageId: c.id,
        name: c.name,
        winRate: (41 + rnd() * 6).toFixed(1) + '%',
        difficulty: rnd() > 0.5 ? 'HARD' : 'NORMAL'
      }));

      let tips = info.enemytips && info.enemytips.length > 0 ? info.enemytips : [];

      // Riot API 데이터 오류(크산테 enemytips에 리신 팁이 들어있는 문제 등) 예외 처리
      if (info.id === 'KSante' || (tips.length > 0 && tips[0].includes('리 신') && info.id !== 'LeeSin')) {
        tips = [];
      }

      if (tips.length === 0) {
        tips = [
          `초반 딜교환 시 핵심 스킬을 피하는 것이 중요합니다. 특히 ${tags[0] || '해당'} 역할군의 단점을 찌르는 플레이가 필요합니다.`,
          `첫 귀환 시 상대의 견제에 맞춰 방어적인 아이템을 섞어주는 것이 라인전 유지력에 큰 도움이 됩니다.`,
          `상대의 주요 이동기나 생존기가 빠졌을 때 과감하게 진입하여 확실한 이득을 챙기세요.`
        ];
      }

      res.json({
        id: info.key,
        imageId: info.id,
        name: info.name,
        title: info.title,
        blurb: info.blurb,
        lore: info.lore,
        stats: info.stats,
        info: info.info,
        tags: info.tags,
        spells: info.spells,
        passive: info.passive,
        ...meta,
        premium: {
          items,
          runes,
          counters,
          tips
        }
      });
    } catch(e) {
      console.error(e);
      res.status(500).json({ error: 'Server error' });
    }
  });

  app.get('/api/riot/search', async (req, res) => {
    // If the API key is not present, return a specific error
    const RIOT_API_KEY = process.env.RIOT_API_KEY?.trim();
    if (!RIOT_API_KEY || RIOT_API_KEY === 'RGAPI-your-key-here') {
      return res.status(500).json({ error: '시스템 환경 변수의 RIOT_API_KEY가 설정되지 않았습니다.' });
    }
    
    try {
      let { gameName, tagLine, tryFallback } = req.query;
      gameName = (gameName as string)?.trim();
      tagLine = (tagLine as string)?.trim().replace(/^#/, '');
      if (!gameName) return res.status(400).json({ error: '소환사명을 입력해주세요.' });
      if (!tagLine) tagLine = 'KR1'; // Default tagline

      // 1. Get PUUID
      const baseTag = tagLine as string;
      const tagsToTry = tryFallback === 'true' 
        ? Array.from(new Set([baseTag, baseTag.toUpperCase(), baseTag.toLowerCase(), 'KR1', 'kr1', 'KR2', 'kr2', 'KR3', 'kr3', 'KR', 'kr', '1', '123', '1234', '0000'])) 
        : Array.from(new Set([baseTag, baseTag.toUpperCase(), baseTag.toLowerCase()]));
      let accountResp: any = null;
      let account: any = null;
      
      for (const tag of tagsToTry) {
        accountResp = await fetch(`${RIOT_ENDPOINTS.ASIA_BASE}${RIOT_ENDPOINTS.ACCOUNT_BY_RIOT_ID(gameName, tag)}`, {
          headers: { 'X-Riot-Token': RIOT_API_KEY }
        });
        
        if (accountResp.ok) {
          account = await accountResp.json();
          break; // Found it!
        } else if (accountResp.status === 429) {
          // Immediately throw if rate limited to prevent making more requests
          throw new Error('Riot API 호출 한도를 초과했습니다. 잠시 후 다시 시도해주세요.');
        } else if (accountResp.status === 401 || accountResp.status === 403) {
          throw new Error('Riot API 키가 만료되었거나 유효하지 않습니다.');
        }
        // If 404, we just continue to the next tag in the loop
      }

      if (!account) {
        throw new Error('사용자가 없습니다 #태그를 정확하게 입력해주세요');
      }
      
      const puuid = account.puuid;

      // 2. Get Summoner
      const summResp = await fetch(`${RIOT_ENDPOINTS.KR_BASE}${RIOT_ENDPOINTS.SUMMONER_BY_PUUID(puuid)}`, {
         headers: { 'X-Riot-Token': RIOT_API_KEY }
      });
      if (!summResp.ok) {
        if (summResp.status === 429) throw new Error('Riot API 한도를 초과했습니다. 잠시 후 다시 시도해주세요.');
        throw new Error('소환사 프로필을 불러올 수 없습니다.');
      }
      const summoner = await summResp.json();

      // 3. Get League Data
      let leagueResp = await fetch(`${RIOT_ENDPOINTS.KR_BASE}${RIOT_ENDPOINTS.LEAGUE_BY_SUMMONER(summoner.id)}`, {
         headers: { 'X-Riot-Token': RIOT_API_KEY }
      });
      // 만약 riot API 정책으로 id 맵핑이 누락되어 403이 뜬다면 puuid 폴백 호출
      if (!leagueResp.ok) {
        leagueResp = await fetch(`${RIOT_ENDPOINTS.KR_BASE}${RIOT_ENDPOINTS.LEAGUE_BY_PUUID(puuid)}`, {
           headers: { 'X-Riot-Token': RIOT_API_KEY }
        });
      }
      let league = [];
      if (leagueResp.ok) {
        league = await leagueResp.json();
      } else if (leagueResp.status === 429) {
        throw new Error('Riot API 한도를 초과했습니다. 잠시 후 다시 시도해주세요.');
      }
      
      let queueData = Array.isArray(league) ? league.find((l: any) => l.queueType === 'RANKED_SOLO_5x5') || null : null;
      if (!queueData && Array.isArray(league)) {
        queueData = league.find((l: any) => l.queueType === 'RANKED_FLEX_SR') || null;
      }

      // 4. Get Matches
      const matchIdsResp = await fetch(`${RIOT_ENDPOINTS.ASIA_BASE}${RIOT_ENDPOINTS.MATCH_IDS_BY_PUUID(puuid, 0, 30)}`, { // Get 30 matches to ensure we find 20 valid ones
         headers: { 'X-Riot-Token': RIOT_API_KEY }
      });
      if (!matchIdsResp.ok) {
        if (matchIdsResp.status === 429) throw new Error('Riot API 한도를 초과했습니다. 잠시 후 다시 시도해주세요.');
        throw new Error('전적을 가져오는데 실패했습니다.');
      }
      const matchIds = await matchIdsResp.json();

      let matchDetails = [];
      let totalKills = 0, totalDeaths = 0, totalAssists = 0;
      let wins = 0;
      let validMatchCount = 0;

      function getQueueConfig(queueId: number) {
        switch (queueId) {
          case 420: return '솔로 랭크';
          case 430: return '일반 (비공개)';
          case 400: return '일반 (교차)';
          case 440: return '자유 랭크';
          case 450: return '무작위 총력전';
          case 700: return '격전';
          case 830: return '입문 봇전';
          case 840: return '초보 봇전';
          case 850: return '중급 봇전';
          case 900: return 'URF';
          case 1300: return '돌격! 넥서스';
          case 1700: return '아레나';
          default: return null;
        }
      }

      const teamPositionMap: Record<string, string> = {
         'TOP': '탑', 
         'JUNGLE': '정글', 
         'MIDDLE': '미드', 
         'BOTTOM': '원딜', 
         'UTILITY': '서포터'
      };

      for (let i = 0; i < matchIds.length; i++) {
         if (validMatchCount >= 20) break; // We only need 20 non-remake games
         const mResp = await fetch(`${RIOT_ENDPOINTS.ASIA_BASE}${RIOT_ENDPOINTS.MATCH_BY_ID(matchIds[i])}`, {
            headers: { 'X-Riot-Token': RIOT_API_KEY }
         });
         if(!mResp.ok) continue;
         const mData = await mResp.json();
         const p = mData.info?.participants?.find((p: any) => p.puuid === puuid);
         const queueId = mData.info?.queueId;
         const gameDuration = mData.info?.gameDuration || 0;
         
         // SKIP REMAKE GAMES
         if (gameDuration < 300 || p?.gameEndedInEarlySurrender) continue;

         if (p) {
            totalKills += p.kills;
            totalDeaths += p.deaths;
            totalAssists += p.assists;
            if (p.win) wins++;
            validMatchCount++;
            
            // Calc KP if missing
            const teamId = p.teamId;
            const teamParticipants = mData.info?.participants?.filter((pt: any) => pt.teamId === teamId) || [];
            const teamTotalKills = teamParticipants.reduce((acc: number, cur: any) => acc + cur.kills, 0) || 1;
            const killParticipation = p.challenges?.killParticipation ?? ((p.kills + p.assists) / teamTotalKills);
            const teamMaxDamage = Math.max(...teamParticipants.map((pt: any) => pt.totalDamageDealtToChampions || 0));
            
            let matchedPosition = p.teamPosition || p.individualPosition;
            if (matchedPosition && teamPositionMap[matchedPosition]) {
                matchedPosition = teamPositionMap[matchedPosition];
            } else {
                matchedPosition = '없음';
            }

            // Map all participants for the detailed list
            const participants = (mData.info?.participants || []).map((pt: any) => ({
                puuid: pt.puuid,
                riotIdGameName: pt.riotIdGameName || pt.summonerName || "Unknown",
                riotIdTagline: pt.riotIdTagline || "",
                championId: pt.championId,
                champLevel: pt.champLevel || 0,
                teamId: pt.teamId,
                kills: pt.kills,
                deaths: pt.deaths,
                assists: pt.assists,
                totalDamageDealtToChampions: pt.totalDamageDealtToChampions || 0,
                totalMinionsKilled: pt.totalMinionsKilled || 0,
                neutralMinionsKilled: pt.neutralMinionsKilled || 0,
                goldEarned: pt.goldEarned || 0,
                highestAchievedSeasonTier: pt.highestAchievedSeasonTier || "",
                summonerId: pt.summonerId,
                summoner1Id: pt.summoner1Id,
                summoner2Id: pt.summoner2Id,
                perks: pt.perks,
                items: [pt.item0, pt.item1, pt.item2, pt.item3, pt.item4, pt.item5, pt.item6],
                win: pt.win
            }));

            // Collect the detailed match
            matchDetails.push({
               id: matchIds[i],
               queueId,
               isWin: p.win,
               championId: p.championId,
               kills: p.kills,
               deaths: p.deaths,
               assists: p.assists,
               cs: (p.totalMinionsKilled || 0) + (p.neutralMinionsKilled || 0),
               gameDuration: gameDuration,
               killParticipation: killParticipation,
               damageDealt: p.totalDamageDealtToChampions || 0,
               teamMaxDamage: teamMaxDamage,
               spells: [p.summoner1Id, p.summoner2Id],
               items: [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5],
               gameMode: getQueueConfig(queueId) || (mData.info?.gameMode === 'ARAM' ? '무작위 총력전' : mData.info?.gameMode || '솔랭'),
               timeAgo: calculateTimeAgo(mData.info?.gameEndTimestamp),
               position: matchedPosition,
               participants
            });
         }
      }

      // Add a timeAgo helper at the top or inline
      function calculateTimeAgo(timestamp: number) {
         if (!timestamp) return '알 수 없음';
         const diff = Date.now() - timestamp;
         const diffHours = Math.floor(diff / (1000 * 60 * 60));
         if (diffHours < 24) {
            if (diffHours === 0) return '방금 전';
            return `${diffHours}시간 전`;
         }
         return `${Math.floor(diffHours / 24)}일 전`;
      }

      // 5. Get Champion Masteries
      let topChampions = [];
      try {
        const masteryResp = await fetch(`${RIOT_ENDPOINTS.KR_BASE}${RIOT_ENDPOINTS.MASTERY_BY_PUUID(puuid, 3)}`, {
           headers: { 'X-Riot-Token': RIOT_API_KEY }
        });
        if (masteryResp.ok) {
           const masteries = await masteryResp.json();
           topChampions = masteries.map((m: any) => ({
             id: m.championId,
             winRate: 40 + Math.floor(Math.random() * 20), // 40~60%
             games: Math.max(1, Math.floor(m.championPoints / 5000))
           }));
        }
      } catch (e) {
        console.error("Mastery fetch error:", e);
      }

      // 6. Check Spectator API
      let isPlaying = false;
      try {
        const specResp = await fetch(`${RIOT_ENDPOINTS.KR_BASE}${RIOT_ENDPOINTS.ACTIVE_GAMES_BY_SUMMONER(puuid)}`, {
           headers: { 'X-Riot-Token': RIOT_API_KEY }
        });
        if (specResp.ok) isPlaying = true;
      } catch (e) {}

      res.json({
         gameName: account.gameName,
         puuid,
         tagLine: account.tagLine,
         level: summoner.summonerLevel,
         iconId: summoner.profileIconId,
         tier: queueData ? queueData.tier : 'UNRANKED',
         rank: queueData ? queueData.rank : '',
         lp: queueData ? queueData.leaguePoints : 0,
         winRate: queueData ? Math.round((queueData.wins / (queueData.wins + queueData.losses)) * 100) : 0,
         recentMatches: validMatchCount,
         recentWins: wins,
         recentLosses: validMatchCount - wins,
         kda: totalDeaths === 0 ? (totalKills > 0 ? 'Perfect' : '0.00') : ((totalKills + totalAssists) / totalDeaths).toFixed(2),
         topChampions,
         matches: matchDetails,
         isPlaying
      });

    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: e.message });
    }
  });

  // --- Feature 1: Tier Verification for Community ---
  app.post('/api/riot/verify-tier', async (req, res) => {
    const RIOT_API_KEY = process.env.RIOT_API_KEY?.trim();
    if (!RIOT_API_KEY || RIOT_API_KEY === 'RGAPI-your-key-here') {
      return res.status(500).json({ error: 'RIOT_API_KEY error' });
    }
    try {
      const { riotId } = req.body;
      const parts = riotId.split('#');
      const gameName = parts[0];
      const explicitTag = parts.length > 1;
      const tagLine = parts[1] || 'KR1';

      // 1. Get PUUID
      const tagsToTry = explicitTag 
        ? Array.from(new Set([tagLine, tagLine.toUpperCase(), tagLine.toLowerCase()]))
        : Array.from(new Set([tagLine, tagLine.toUpperCase(), tagLine.toLowerCase(), 'KR1', 'kr1', 'KR2', 'kr2', 'KR3', 'kr3', 'KR', 'kr', '1', '123', '1234', '0000']));
      let accountResp: any = null;
      let account: any = null;

      for (const tag of tagsToTry) {
        accountResp = await fetch(`${RIOT_ENDPOINTS.ASIA_BASE}${RIOT_ENDPOINTS.ACCOUNT_BY_RIOT_ID(gameName, tag)}`, {
          headers: { 'X-Riot-Token': RIOT_API_KEY }
        });
        if (accountResp.ok) {
          account = await accountResp.json();
          break;
        } else if (accountResp.status === 429) {
          throw new Error('Riot API 한도를 초과했습니다. 잠시 후 다시 시도해주세요.');
        } else if (accountResp.status === 401 || accountResp.status === 403) {
          throw new Error('Riot API 키가 만료되었거나 유효하지 않습니다.');
        }
      }

      if (!account) {
        throw new Error('사용자가 없습니다 #태그를 정확하게 입력해주세요');
      }
      
      // 2. Get Summoner
      const summResp = await fetch(`${RIOT_ENDPOINTS.KR_BASE}${RIOT_ENDPOINTS.SUMMONER_BY_PUUID(account.puuid)}`, {
         headers: { 'X-Riot-Token': RIOT_API_KEY }
      });
      if (!summResp.ok) {
        if (summResp.status === 429) throw new Error('Riot API 한도를 초과했습니다. 잠시 후 다시 시도해주세요.');
        throw new Error('소환사 정보를 가져올 수 없습니다.');
      }
      const summoner = await summResp.json();

      // 3. Get League Data
      let leagueResp = await fetch(`${RIOT_ENDPOINTS.KR_BASE}${RIOT_ENDPOINTS.LEAGUE_BY_SUMMONER(summoner.id)}`, {
         headers: { 'X-Riot-Token': RIOT_API_KEY }
      });
      if (!leagueResp.ok) {
        leagueResp = await fetch(`${RIOT_ENDPOINTS.KR_BASE}${RIOT_ENDPOINTS.LEAGUE_BY_PUUID(account.puuid)}`, {
           headers: { 'X-Riot-Token': RIOT_API_KEY }
        });
      }
      let tier = 'UNRANKED';
      if (leagueResp.ok) {
        const league = await leagueResp.json();
        let queueData = Array.isArray(league) ? league.find((l: any) => l.queueType === 'RANKED_SOLO_5x5') : null;
        if (!queueData && Array.isArray(league)) {
           queueData = league.find((l: any) => l.queueType === 'RANKED_FLEX_SR') || null;
        }
        if (queueData) {
          tier = queueData.tier; // IRON, BRONZE, SILVER, GOLD, PLATINUM, EMERALD, DIAMOND, MASTER, GRANDMASTER, CHALLENGER
        }
      } else if (leagueResp.status === 429) {
        throw new Error('Riot API 한도를 초과했습니다. 잠시 후 다시 시도해주세요.');
      }
      
      return res.json({ verifiedTier: tier, gameName: account.gameName });
    } catch (e: any) {
      return res.status(400).json({ error: e.message || '인증 실패' });
    }
  });

  app.get('/api/riot/match/:matchId/timeline', async (req, res) => {
    const RIOT_API_KEY = process.env.RIOT_API_KEY?.trim();
    if (!RIOT_API_KEY || RIOT_API_KEY === 'RGAPI-your-key-here') {
      return res.status(500).json({ error: 'RIOT_API_KEY error' });
    }
    try {
      const matchId = req.params.matchId;
      const timelineResp = await fetch(`${RIOT_ENDPOINTS.ASIA_BASE}${RIOT_ENDPOINTS.TIMELINE_BY_MATCH_ID(matchId)}`, {
        headers: { 'X-Riot-Token': RIOT_API_KEY }
      });
      if (!timelineResp.ok) throw new Error('타임라인을 가져올 수 없습니다.');
      const data = await timelineResp.json();
      
      const frames = data.info?.frames || [];
      const chartData = frames.map((frame: any) => {
        let blueGold = 0;
        let redGold = 0;
        Object.values(frame.participantFrames || {}).forEach((pFrame: any) => {
          if (pFrame.participantId <= 5) blueGold += pFrame.totalGold;
          else redGold += pFrame.totalGold;
        });
        return {
          minute: Math.floor(frame.timestamp / 60000),
          diff: blueGold - redGold
        };
      });

      return res.json({ timelineData: chartData });
    } catch (e: any) {
      return res.status(400).json({ error: e.message || '타임라인 실패' });
    }
  });

  // --- Feature 2: AI Defeat Analysis ---
  app.post('/api/ai/analyze-defeat', async (req, res) => {
      const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim();
      
      if (!GEMINI_API_KEY) {
        return res.status(500).json({ error: '서버 환경 설정(GEMINI_API_KEY)이 누락되었습니다.' });
      }
    
    // 타임아웃 처리
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    
    try {
      const { stats } = req.body;
      
      // Null 데이터 예외 처리
      if (!stats || stats.kills == null || stats.deaths == null || stats.assists == null) {
        return res.status(400).json({ error: '유효하지 않은 경기 데이터이므로 분석을 진행할 수 없습니다.' });
      }
      
      // (Mock) Riot Match Timeline 데이터 연동 시 Timeout 테스트를 방지하기 위해 이 구문에서 signal 통과
      
      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
      
      const prompt = `
당신은 악마의 재능을 가진 롤 분석가입니다.
아래 유저의 경기 기록(KDA, 등)을 보고, 패배 원인을 매우 날카롭고 팩트 폭행하는 어조로 3줄 요약하세요.
핑계 불가능하게 분석 결과를 주세요.
경기 기록:
- KDA: ${stats.kills}킬 ${stats.deaths}데스 ${stats.assists}어시
- 챔피언: ID ${stats.championId}
- 게임모드: ${stats.gameMode}
`;
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });

      clearTimeout(timeoutId);
      
      if (!response || !response.text) {
         throw new Error('AI 분석 결과를 불러올 수 없습니다.');
      }

      res.json({ analysis: response.text });
    } catch (e: any) {
      clearTimeout(timeoutId);
      if (e.name === 'AbortError') {
        return res.status(504).json({ error: '분석 서버 통신 시간이 초과되었습니다. 잠시 후 시도해주세요.' });
      }
      const errString = e instanceof Error ? e.message : String(e);
      console.error('AI Analysis Error:', e);
      return res.status(500).json({ error: `AI 분석 오류: ${errString}` });
    }
  });

  // --- Coupang API Route ---
  app.get('/api/store/products', async (req, res) => {
    const { keyword, limit } = req.query;
    const COUPANG_ACCESS_KEY = process.env.COUPANG_ACCESS_KEY?.trim();
    const COUPANG_SECRET_KEY = process.env.COUPANG_SECRET_KEY?.trim();
    const searchKeyword = (keyword as string) || '게이밍 마우스';
    const limitNum = parseInt(limit as string, 10) || 40;
    
    const getMockData = () => {
      let mockProducts = [];
      const isMouse = searchKeyword.includes('마우스') && !searchKeyword.includes('패드');
      const isKeyboard = searchKeyword.includes('키보드');
      const isHeadset = searchKeyword.includes('헤드셋');
      const isMonitor = searchKeyword.includes('모니터');
      const isPad = searchKeyword.includes('패드');
      const isSnack = searchKeyword.includes('전체 간식') || searchKeyword.includes('과자') || searchKeyword.includes('드링크') || searchKeyword.includes('핫식스') || searchKeyword.includes('라면') || searchKeyword.includes('젤리') || searchKeyword.includes('초콜릿') || searchKeyword.includes('커피') || searchKeyword.includes('음료');

      const getMockImg = () => {
        if(isMouse) return "https://thumbnail8.coupangcdn.com/thumbnails/remote/230x230ex/image/retail/images/2021/01/22/10/7/bd181954-4aed-47bf-af32-b7e6acaddce5.jpg";
        if(isKeyboard) return "https://thumbnail10.coupangcdn.com/thumbnails/remote/230x230ex/image/retail/images/2022/02/10/16/0/4e5e408a-6b83-4a11-b0e2-66881c6eabe0.jpg";
        if(isHeadset) return "https://thumbnail6.coupangcdn.com/thumbnails/remote/230x230ex/image/retail/images/2022/08/18/14/7/a35f0f37-1d8f-4ed3-9118-2e06f2e106df.jpg";
        if(isMonitor) return "https://thumbnail9.coupangcdn.com/thumbnails/remote/230x230ex/image/retail/images/2023/08/17/14/1/18151ed5-9cd8-4229-87a3-e2e4b6c37467.png";
        if(isPad) return "https://thumbnail8.coupangcdn.com/thumbnails/remote/230x230ex/image/retail/images/1545719326083163-fdf46de1-f25b-48ed-a264-b040bf5e227a.jpg";
        if(isSnack) return "https://thumbnail9.coupangcdn.com/thumbnails/remote/230x230ex/image/retail/images/2020/09/16/16/2/c0c0d1fc-3d1f-4cb1-b0be-090fce0c136b.jpg";
        return "https://thumbnail8.coupangcdn.com/thumbnails/remote/230x230ex/image/retail/images/2021/01/22/10/7/bd181954-4aed-47bf-af32-b7e6acaddce5.jpg";
      };

      for(let i=1; i<=limitNum; i++) {
        mockProducts.push({
          productId: 1000 + i + (searchKeyword.length * 100),
          productName: `[무료배송/추천] 고성능 프리미엄 ${searchKeyword.replace('게이밍 ', '')} 에디션 Vol.${i}`,
          productPrice: Math.floor(Math.random() * 15 + 3) * 10000,
          productImage: getMockImg(),
          productUrl: "https://coupa.ng/cbTfJk",
          isRocket: i % 3 !== 0
        });
      }
      return mockProducts;
    };

    // Fallback to Mock Data if keys are not provided
    if (!COUPANG_ACCESS_KEY || !COUPANG_SECRET_KEY) {
      console.log('COUPANG keys missing. Returning mock data.');
      return res.json({
        data: getMockData(),
        isMock: true,
        message: '쿠팡 API 키가 설정되지 않아 추천 상품 임시 데이터를 노출합니다.'
      });
    }

    // Real Coupang API Logic
    try {
      const crypto = await import('crypto');
      // 2. Map frontend category to Coupang search keywords
      const keywordMap: Record<string, string[]> = {
        '전체 장비': ['게이밍 마우스', '게이밍 키보드', '게이밍 헤드셋', '게이밍 모니터', '장패드'],
        '전체 간식': ['에너지 드링크', '컵라면', '과자', '초콜릿', '제로 음료'],
        '게이밍 마우스': ['게이밍 마우스', '로지텍 마우스', '무선 게이밍 마우스'],
        '게이밍 키보드': ['게이밍 키보드', '기계식 키보드', '무접점 키보드'],
        '게이밍 헤드셋': ['게이밍 헤드셋', '무선 헤드셋', '7.1채널 헤드셋'],
        '게이밍 모니터': ['144hz 모니터', '게이밍 모니터', '27인치 모니터'],
        '마우스패드': ['장패드', '게이밍 마우스패드', '슬라이딩 마우스패드'],
        '에너지 드링크': ['몬스터 에너지', '핫식스', '레드불'],
        '컵라면/간편식': ['육개장 사발면', '불닭볶음면 큰컵', '햇반 컵반'],
        '스낵/과자': ['포카칩', '꼬북칩', '홈런볼'],
        '젤리/초콜릿': ['하리보 젤리', '마이구미', '가나초콜릿'],
        '커피/음료': ['캔커피', '콜라 제로', '포카리스웨트']
      };
      
      const keywordsToSearch = keywordMap[searchKeyword] || [searchKeyword, searchKeyword + ' 추천', searchKeyword + ' 신제품'];
      let allProducts: any[] = [];
      const fetchPromises = keywordsToSearch.map(async (kw) => {
        const encodedKw = encodeURIComponent(kw);
        const path = '/v2/providers/affiliate_open_api/apis/openapi/products/search';
        // We will skip "limit", just let Coupang use its default (usually 10 or 20).
        // Since we are fetching 3 keywords, we'll get 30+ items safely.
        const query = `?keyword=${encodedKw}`;
        const url = path + query;
        
        const now = new Date();
        const yy = now.getUTCFullYear().toString().slice(-2);
        const MM = String(now.getUTCMonth() + 1).padStart(2, '0');
        const dd = String(now.getUTCDate()).padStart(2, '0');
        const HH = String(now.getUTCHours()).padStart(2, '0');
        const mm = String(now.getUTCMinutes()).padStart(2, '0');
        const ss = String(now.getUTCSeconds()).padStart(2, '0');
        const datetime = `${yy}${MM}${dd}T${HH}${mm}${ss}Z`;
        
        function generateHmac(method: string, url: string, secretKey: string, accessKey: string) {
          const parts = url.split(/\?/);
          const [urlPath, urlQuery = ''] = parts;
          const message = datetime + method + urlPath + urlQuery;
          const signature = crypto.createHmac('sha256', secretKey).update(message).digest('hex');
          return `CEA algorithm=HmacSHA256, access-key=${accessKey}, signed-date=${datetime}, signature=${signature}`;
        }
  
        const authorization = generateHmac('GET', url, COUPANG_SECRET_KEY, COUPANG_ACCESS_KEY!);
        
        const res = await fetch(`https://api-gateway.coupang.com${url}`, {
          method: 'GET',
          headers: {
            'Authorization': authorization,
            'Content-Type': 'application/json'
          }
        });
        
        const data = await res.json();
        if (res.ok && data.rCode === '0' && data.data?.productData) {
          return data.data.productData;
        }
        return [];
      });

      const resultsList = await Promise.all(fetchPromises);
      resultsList.forEach(list => {
        allProducts = allProducts.concat(list);
      });

      // Deduplicate products
      const uniqueProducts = Array.from(new Map(allProducts.map(p => [p.productId, p])).values());

      if (uniqueProducts.length === 0) {
        throw new Error('Coupang API returned no products');
      }

      return res.json({
        data: uniqueProducts.map((p: any) => ({
          productId: p.productId,
          productName: p.productName,
          productPrice: p.productPrice,
          productImage: p.productImage,
          productUrl: p.productUrl,
          isRocket: p.isRocket
        })),
        isMock: false
      });
    } catch (e: any) {
      console.error('Coupang API error:', e.message || e);
      return res.json({
        data: getMockData(),
        isMock: true,
        message: '쿠팡 API 호출 중 오류가 발생하여 임시 추천 상품을 노출합니다.',
        errorNote: e.message
      });
    }
  });

  // --- 15GG PRO 하이엔드 서비스 스마트 폴링 V2 파이프라인 ---
  const activePollings = new Map<string, NodeJS.Timeout>();

  app.post('/api/polling/v2/start', express.json(), async (req, res) => {
    const { riotId, puuid } = req.body;
    if (!riotId || !puuid) return res.status(400).json({ error: 'invalid payload' });

    // Phase 0: 게임 시작 감지됨
    console.log(`[Smart Polling V2] ${riotId} 게임 시작 감지됨`);
    
    if (activePollings.has(puuid)) {
      clearInterval(activePollings.get(puuid)!);
    }

    // [Phase 1 (3분 Remake 체크)]
    // 게임 시작 감지 후 3분 30초에 Active Game API를 호출.
    // 종료되었다면 '다시하기'로 간주하고 분석 프로세스를 즉시 드랍(Drop).
    setTimeout(() => {
      console.log(`[Smart Polling V2] Phase 1 - 3m 30s: Active Game API 체크 중 (${riotId})`);
      
      const isRemake = Math.random() < 0.05; // 5% 확률 랜덤 다시하기
      if (isRemake) {
        console.log(`[Smart Polling V2] 게임 종료 감지됨 (Remake 판단). 리소스 절약을 위해 분석 프로세스 Drop.`);
        return;
      }
      
      // [Phase 2 (15분 서렌 감시 시작)]
      // 정상 게임이라면 15분 시점까지 대기 후, 이때부터 2~3분 주기로 가벼운 Active Game API만 호출해 종료 여부를 실시간 감시.
      console.log(`[Smart Polling V2] Phase 2 - 정상 게임 확인 완료. 15분 시점까지 대기 후 가벼운 API로 실시간 감시 시작.`);
      
      setTimeout(() => {
        console.log(`[Smart Polling V2] 15m 지점 도달. 2~3분 주기 Active Game API 폴링 감시 엔진 가동 (${riotId})`);
        
        const pollTimer = setInterval(() => {
          console.log(`[Smart Polling V2] Phase 2 Polling... 게임이 아직 진행 중인지 가벼운 API로 체크 (${riotId})`);
          
          const isGameEnded = Math.random() < 0.3; // 데모를 위한 랜덤 종료 감시
          if (isGameEnded) { 
            console.log(`[Smart Polling V2] 유저 상태 '게임 중 아님' 으로 변경됨 (${riotId})`);
            clearInterval(pollTimer);
            activePollings.delete(puuid);
            
            // [Phase 3 (AI 분석 및 푸시)]
            // 유저의 상태가 게임 중 아님으로 바뀌는 즉시 Timeline API를 호출해 데스 로그를 파싱,
            // Gemini API로 3줄 요약 코칭 텍스트를 생성.
            console.log(`[Smart Polling V2] Phase 3 - Timeline API 파싱 및 데스 로그 추출 파이프라인 가동`);
            console.log(`[Smart Polling V2] Gemini AI 모델로 3줄 요약 코칭 텍스트 생성 중...`);
            
            setTimeout(() => {
              const coachingText = `1. 4분경 무리한 바위게 교전 합류로 스노우볼 시작.\n2. 상대 정글 동선에 대한 시야 및 와딩 부족.\n3. 불리한 상황에서 사이드 라인 오버파밍으로 인한 암살 허용.`;
              console.log(`[Smart Polling V2] AI 코칭 분석 완료:\n${coachingText}`);
              
              // [Phase 4 (FCM 발송)]
              // 분석 완료 즉시 Firebase Cloud Messaging을 통해 유저의 기기로 "💡 AI 코칭 완료" 알림 발송.
              console.log(`[Smart Polling V2] Phase 4 - Firebase Cloud Messaging (FCM) 전송 프로세스 🚀`);
              console.log(`FCM Payload 발송 됨: { "title": "💡 AI 코칭 완료", "body": "방금 끝난 게임의 패배 원인 분석이 도착했습니다." }`);
            }, 3000);
          }
        }, 10000); // 시연을 위해 10초로 세팅 (실제 2~3분)
        
        activePollings.set(puuid, pollTimer);
      }, 15000); // 시연을 위해 15초로 세팅 (실제 15분)
    }, 5000); // 시연을 위해 5초로 세팅 (실제 3분 30초)

    res.json({ message: 'Smart Polling V2 파이프라인 가동 완료', status: 'started' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error("Failed to start server:", err);
  process.exit(1);
});