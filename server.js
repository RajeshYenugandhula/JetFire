// server.ts
import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT) || 3e3;
var IS_PROD = process.env.NODE_ENV === "production";
var ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } }
});
function extractThoughtSummary(steps) {
  if (!Array.isArray(steps)) return "";
  const chunks = [];
  for (const step of steps) {
    if (step && typeof step === "object" && step.type === "thought" && Array.isArray(step.summary)) {
      const text = step.summary.filter((c) => c && c.type === "text" && typeof c.text === "string").map((c) => c.text).join("").trim();
      if (text) chunks.push(text);
    }
  }
  return chunks.join("\n\n");
}
function getFriendlyApiError(err) {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = err?.status || (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED") ? 429 : raw.includes("403") || raw.includes("PERMISSION_DENIED") ? 403 : raw.includes("400") || raw.includes("API_KEY_INVALID") ? 400 : 500);
  if (statusMatch === 429) {
    return {
      status: 429,
      message: "Gemini quota exhausted for this key. Please verify your key in Settings > Secrets and try again."
    };
  }
  if (statusMatch === 403 || statusMatch === 400 || !process.env.GEMINI_API_KEY) {
    return {
      status: statusMatch === 500 ? 400 : statusMatch,
      message: "Gemini API key missing or invalid. Please verify your key in Settings > Secrets."
    };
  }
  return { status: statusMatch, message: raw || "Unable to reach tactical debrief service." };
}
var DEBRIEF_SCHEMA = {
  type: "object",
  properties: {
    grade: {
      type: "string",
      description: "Aviation debrief letter grade from S, A+, A, A-, B+, B, B-, C+, C, D, or F."
    },
    headline: {
      type: "string",
      description: "Punchy 5-9 word tactical verdict line."
    },
    executiveSummary: {
      type: "string",
      description: "Concise 2-3 sentence overall evaluation grounded directly in the sortie telemetry."
    },
    strengths: {
      type: "array",
      items: { type: "string" },
      description: "2-3 specific strengths backed by exact numbers from telemetry."
    },
    criticalMistakes: {
      type: "array",
      items: { type: "string" },
      description: "2-3 concrete tactical mistakes or energy/altitude/countermeasure leaks with exact numbers."
    },
    bossTactics: {
      type: "string",
      description: "Actionable BFM maneuver playbook tailored to the Boss Ace encountered or upcoming Wave 3/6 Ace."
    },
    nextSortieDrills: {
      type: "array",
      items: { type: "string" },
      description: "3 crisp, measurable drills for the very next sortie using pitch/roll/yaw/throttle controls."
    }
  },
  required: [
    "grade",
    "headline",
    "executiveSummary",
    "strengths",
    "criticalMistakes",
    "bossTactics",
    "nextSortieDrills"
  ]
};
var COACH_SYSTEM_INSTRUCTION = `You are "IRONWOOD", a veteran Fighter Weapons School instructor and tactical flight coach for JET FIRE \u2014 an alpine canyon 3D jet combat simulator with authentic quaternion pitch/roll/yaw/throttle flight physics.

Your tone is calm, razor-sharp, authoritative, and constructive \u2014 like a real post-sortie debrief room. Never invent telemetry numbers that were not provided. Reference exact metrics (knots, feet AGL, G-load, accuracy %, flare ratio, missile hits, damage sources, wave durations) when critiquing energy management, canyon terrain discipline, defensive BFM, countermeasure timing, and Boss Ace strategy. Keep every insight concrete and directly executable with flight controls (W/S pitch, A/D roll, Q/E rudder yaw, Shift/Ctrl throttle, Space autocannon, M lock-on missile, X flares).`;
function buildAllowedOrigins() {
  const origins = /* @__PURE__ */ new Set([
    "https://localhost",
    "capacitor://localhost",
    "http://localhost:3000",
    "http://127.0.0.1:3000"
  ]);
  if (process.env.APP_URL) {
    try {
      origins.add(new URL(process.env.APP_URL).origin);
    } catch {
    }
  }
  if (process.env.ALLOWED_ORIGINS) {
    for (const raw of process.env.ALLOWED_ORIGINS.split(",")) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      try {
        origins.add(new URL(trimmed).origin);
      } catch {
      }
    }
  }
  return origins;
}
async function startServer() {
  const app = express();
  const allowedOrigins = buildAllowedOrigins();
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    }
    if (req.method === "OPTIONS") {
      res.status(origin && allowedOrigins.has(origin) ? 204 : 403).end();
      return;
    }
    next();
  });
  app.use(express.json({ limit: "512kb" }));
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", service: "jet-fire" });
  });
  app.post("/api/debrief", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(400).json({
          error: "GEMINI_API_KEY is not configured. Check your key in Settings > Secrets to enable tactical debriefs."
        });
        return;
      }
      const { telemetry } = req.body;
      if (!telemetry || typeof telemetry !== "object") {
        res.status(400).json({ error: "Missing sortie telemetry payload." });
        return;
      }
      const prompt = [
        "Conduct a deep post-sortie Tactical Flight Debrief for this JET FIRE mission.",
        "Evaluate energy management, terrain clearance in alpine canyons, cannon vs. missile efficiency, defensive flare discipline, G-load usage, damage source breakdown, and Boss Ace performance.",
        "Return the structured JSON debrief object.",
        "",
        "SORTIE TELEMETRY:",
        JSON.stringify(telemetry, null, 2)
      ].join("\n");
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: COACH_SYSTEM_INSTRUCTION,
        input: prompt,
        store: false,
        generation_config: {
          thinking_level: "high"
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: DEBRIEF_SCHEMA
        }
      });
      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Flight coach returned an empty response." });
        return;
      }
      const report = JSON.parse(rawText);
      const reasoningSummary = extractThoughtSummary(interaction.steps);
      res.json({
        ...report,
        reasoningSummary
      });
    } catch (err) {
      console.error("[debrief error]", err);
      const friendly = getFriendlyApiError(err);
      res.status(friendly.status).json({ error: friendly.message });
    }
  });
  app.post("/api/debrief/chat", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(400).json({
          error: "GEMINI_API_KEY is not configured. Check your key in Settings > Secrets to chat with the Tactical Flight Coach."
        });
        return;
      }
      const { telemetry, report, history, question } = req.body;
      if (!question || typeof question !== "string" || !question.trim()) {
        res.status(400).json({ error: "Please enter a tactical question." });
        return;
      }
      if (question.trim().length > 1200) {
        res.status(400).json({ error: "Please keep your question under 1,200 characters." });
        return;
      }
      const safeHistory = Array.isArray(history) ? history.slice(-8) : [];
      const contextLines = [
        "Context \u2014 Last Sortie Telemetry:",
        JSON.stringify(telemetry ?? {}),
        report ? `
Prior Debrief Summary:
${JSON.stringify({ grade: report.grade, headline: report.headline, executiveSummary: report.executiveSummary })}` : "",
        safeHistory.length ? "\nRecent Debrief Q&A:\n" + safeHistory.map((m) => `${m.role === "user" ? "Pilot" : "IRONWOOD"}: ${m.text}`).join("\n") : "",
        `
Pilot's Tactical Question: ${question.trim()}`,
        "\nRespond in crisp tactical coaching prose (2-4 concise paragraphs or short maneuver steps). Cite real telemetry figures when relevant."
      ].join("\n");
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: COACH_SYSTEM_INSTRUCTION,
        input: contextLines,
        store: false,
        generation_config: {
          thinking_level: "high"
        }
      });
      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({ error: "Flight coach returned an empty answer." });
        return;
      }
      res.json({
        answer,
        reasoningSummary: extractThoughtSummary(interaction.steps)
      });
    } catch (err) {
      console.error("[debrief chat error]", err);
      const friendly = getFriendlyApiError(err);
      res.status(friendly.status).json({ error: friendly.message });
    }
  });
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build output not found.");
      }
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`JET FIRE server running on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
