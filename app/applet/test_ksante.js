async function main() {
  const versionRes = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
  const [version] = await versionRes.json();
  const res = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/ko_KR/champion/KSante.json`);
  const data = await res.json();
  console.log(data.data.KSante.enemytips);
}
main();
