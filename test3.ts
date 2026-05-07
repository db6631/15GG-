import { GoogleGenAI } from '@google/genai';

async function test() {
  try {
    console.log("Key length:", process.env.GEMINI_API_KEY?.length);
    console.log("Key starts with:", process.env.GEMINI_API_KEY?.substring(0, 4));
    
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: 'Hello',
    });
    console.log("Response:", response.text);
  } catch (e) {
    console.error("Error with 2.5-flash:", e);
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: 'Hello',
    });
    console.log("Response 2.0:", response.text);
  } catch (e) {
    console.error("Error with 2.0-flash:", e);
  }
}

test();
