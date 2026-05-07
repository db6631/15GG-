import 'dotenv/config';

async function test() {
  const RIOT_API_KEY = process.env.RIOT_API_KEY;

  const puuid = "QTftL1DYw5tpqa5yFnkmrlqDljJ4usTZ-f-sumHMq2W-LayrSz3sYbhSuGN_-zv94z70AdKrJpcjnw";
  
  const res = await fetch(`https://kr.api.riotgames.com/lol/league/v4/entries/by-puuid/${puuid}`, {
    headers: { 'X-Riot-Token': RIOT_API_KEY! }
  });
  console.log("Status PUUID:", res.status);
  console.log(await res.text());
}
test();
