import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes
  app.post("/api/forecast", async (req, res) => {
    try {
      const { farmer, weather } = req.body;
      const apiKey = process.env.GEMINI_API_KEY || "AIzaSyCjsTwBidKzwxf7jBzgkoqZ2P9Ta0c--TE";
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY is not set");
      }
      
      const ai = new GoogleGenAI({ apiKey });
      const model = ai.getGenerativeModel({ model: "gemini-1.5-pro" });

      const systemPrompt = `
        You are an expert agricultural advisor for West African smallholder farmers.
        Given the following farmer data and weather forecast, provide a harvest yield forecast.
        
        Farmer: ${farmer.name}, ${farmer.country}, ${farmer.region}, ${farmer.crop}, ${farmer.farmSize} ha, ${farmer.season}, ${farmer.soil}.
        Weather: ${weather.temp}°C, ${weather.humidity}%, ${weather.desc}.
        
        Return a JSON object with exactly this structure:
        {
            "yield": {
                "totalKg": number,
                "perHectare": number,
                "qualityScore": number (0-100),
                "revenue": string (formatted with currency symbol)
            },
            "risks": [
                { "type": "Weather", "level": "low|medium|high", "desc": "string", "icon": "🌦️" },
                { "type": "Pest", "level": "low|medium|high", "desc": "string", "icon": "🐛" },
                { "type": "Disease", "level": "low|medium|high", "desc": "string", "icon": "🦠" },
                { "type": "Market", "level": "low|medium|high", "desc": "string", "icon": "💰" }
            ],
            "calendar": {
                "planting": [month_indices],
                "growing": [month_indices],
                "harvest": [month_indices]
            },
            "chartData": {
                "optimistic": [12 numbers],
                "realistic": [12 numbers],
                "pessimistic": [12 numbers]
            },
            "recommendations": [
                { "title": "string", "text": "string", "icon": "emoji" }
            ],
            "priceForecast": {
                "months": ["Month1", ...],
                "prices": [6 numbers],
                "bestMonth": "string"
            }
        }
        
        IMPORTANT: 
        1. All text (titles, descriptions, recommendations) MUST be in ${farmer.language}.
        2. Yield numbers must be realistic for ${farmer.crop} in ${farmer.country}.
        3. Currency for revenue: NGN for Nigeria, GHS for Ghana, XOF for others.
        4. Return ONLY valid JSON.
      `;

      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: systemPrompt }] }],
        generationConfig: { responseMimeType: "application/json" }
      });
      
      const text = result.response.text();
      res.json(JSON.parse(text));
    } catch (error) {
      console.error("Gemini API error:", error);
      res.status(500).json({ error: "Failed to generate forecast" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
