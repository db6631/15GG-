import 'dotenv/config';

async function test() {
  const RIOT_API_KEY = process.env.RIOT_API_KEY;

  const gameName = "Hide on bush";
  const tag = "KR1";

  const accRes = await fetch(`https://asia.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tag)}`, {
    headers: { 'X-Riot-Token': RIOT_API_KEY! }
  });
  const account = await accRes.json();
  
  const summRes = await fetch(`https://kr.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/${account.puuid}`, {
    headers: { 'X-Riot-Token': RIOT_API_KEY! }
  });
  const summoner = await summRes.json();
  const summonerId = summoner.id;

  const leagueRes = await fetch(`https://kr.api.riotgames.com/lol/league/v4/entries/by-summoner/${encodeURIComponent(summonerId)}`, {
    headers: { 'X-Riot-Token': RIOT_API_KEY! }
  });
  console.log("League by summonerId:", leagueRes.status);
  console.log("League body:", await leagueRes.text());
}
test();
