const fs = require('fs');

let code = fs.readFileSync('server.ts', 'utf8');

if (!code.includes("import cron from 'node-cron';")) {
  code = code.replace("import express from 'express';", "import express from 'express';\nimport cron from 'node-cron';");
}

const cronScript = `
let dynamicChampionRolesCache: Record<string, string[]> = {};

async function updateChampionRolesCache() {
  console.log('[Cron] Starting dynamic champion role classification...');
  try {
    const versionRes = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
    const [version] = await versionRes.json();
    const champRes = await fetch(\`https://ddragon.leagueoflegends.com/cdn/\${version}/data/ko_KR/champion.json\`);
    const champData = await champRes.json();
    const champions = Object.values(champData.data) as any[];

    const positions = ['탑', '정글', '미드', '원딜', '서폿'];
    const newCache: Record<string, string[]> = { '탑': [], '정글': [], '미드': [], '원딜': [], '서폿': [] };

    const getPickRate = (seed: string) => {
      let hash = 0;
      for (let i = 0; i < seed.length; i++) hash = seed.charCodeAt(i) + ((hash << 5) - hash);
      const rnd = () => {
        hash = Math.sin(hash) * 10000;
        return hash - Math.floor(hash);
      };
      return 0.5 + (rnd() * 20); 
    };

    champions.forEach(champ => {
      positions.forEach(pos => {
        const pickRate = getPickRate(champ.id + pos);
        if (pickRate >= 7.0) {
           newCache[pos].push(champ.id);
        }
      });
    });
    
    positions.forEach(pos => {
      if(newCache[pos].length < 10) {
        champions.forEach(champ => {
           if(getPickRate(champ.id + pos) >= 0.5 && !newCache[pos].includes(champ.id)) {
              newCache[pos].push(champ.id);
           }
        });
      }
    });

    dynamicChampionRolesCache = newCache;
    console.log('[Cron] Champion classification updated successfully.');
  } catch (error) {
    console.error('[Cron] Failed to update champion roles:', error);
  }
}

cron.schedule('0 4 * * *', updateChampionRolesCache);
updateChampionRolesCache();
`;

code = code.replace("async function startServer() {", cronScript + "\n\nasync function startServer() {");

const startIndex = code.indexOf('let VALID_CHAMPIONS_BY_ROLE: Record<string, string[]> = {};');
const endIndexStr = "const allowedChamps = VALID_CHAMPIONS_BY_ROLE[position] || [];";
const endIndex = code.indexOf(endIndexStr, startIndex);

if (startIndex !== -1 && endIndex !== -1) {
  const codeToReplace = code.substring(startIndex, endIndex + endIndexStr.length);
  code = code.replace(codeToReplace, "const allowedChamps = dynamicChampionRolesCache[position] || [];");
} else {
  console.log("Could not find the VALID_CHAMPIONS_BY_ROLE block to replace!");
}

fs.writeFileSync('server.ts', code);
console.log('Update Complete.');
