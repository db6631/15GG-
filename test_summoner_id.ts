import 'dotenv/config';

async function test() {
  const RIOT_API_KEY = process.env.RIOT_API_KEY;
  const accRes = await fetch(`https://asia.api.riotgames.com/riot/account/v1/accounts/by-riot-id/Hide%20on%20bush/KR1`, {
    headers: { 'X-Riot-Token': RIOT_API_KEY! }
  });
  const account = await accRes.json();
  console.log("Account:", account);

  const summRes = await fetch(`https://kr.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/${account.puuid}`, {
    headers: { 'X-Riot-Token': RIOT_API_KEY! }
  });
  console.log("Status for summoner:", summRes.status);
  const json = await summRes.json();
  console.log("Summoner Response:", json);
  
  if (json.id) {
    const leagueRes = await fetch(`https://kr.api.riotgames.com/lol/league/v4/entries/by-summoner/${encodeURIComponent(json.id)}`, {
      headers: { 'X-Riot-Token': RIOT_API_KEY! }
    });
    console.log("League by summoner status:", leagueRes.status);
    console.log("League body:", await leagueRes.text());
  }
}
test();
