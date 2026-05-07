const fs = require('fs');

let code = fs.readFileSync('server.ts', 'utf8');

const regex = /async function updateChampionRolesCache\(\) \{[\s\S]*?console\.log\('\[Cron\] Champion classification updated successfully\.'\);\n  \} catch \(error\) \{[\s\S]*?\n  \}\n\}/;

const newCode = `async function updateChampionRolesCache() {
  console.log('[Cron] Starting dynamic champion role classification...');
  try {
    const versionRes = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
    const [version] = await versionRes.json();
    const champRes = await fetch(\`https://ddragon.leagueoflegends.com/cdn/\${version}/data/ko_KR/champion.json\`);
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
}`;

code = code.replace(regex, newCode);

fs.writeFileSync('server.ts', code);
console.log('Fixed');
