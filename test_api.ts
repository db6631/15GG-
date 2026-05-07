async function test() {
  const req = await fetch('http://127.0.0.1:3000/api/ai/analyze-defeat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stats: { kills: 0, deaths: 10, assists: 0, championId: 1, gameMode: 'CLASSIC' } })
  });
  console.log(req.status, await req.text());
}
test();
