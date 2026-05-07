import { GoogleGenAI } from '@google/genai';
fetch('https://ddragon.leagueoflegends.com/api/versions.json').then(r => r.text()).then(console.log);
fetch('http://localhost:3000/api/riot/home-dashboard').then(r => r.text()).then(console.log);
