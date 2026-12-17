// Test process only. Run via node --import, never imported by the app.
import assert from "node:assert/strict";
import { env } from "node:process";
const { Request, Response } = globalThis;

env.AI_API_KEY = "synthetic-test-only";
env.AI_MODEL = "gemini-3.5-flash-lite";
const original = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (!url.startsWith("https://generativelanguage.googleapis.com/")) return original(input, init);

  const request = new Request(input, init);
  const body = await request.json();
  assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
  assert.equal(request.headers.get("x-goog-api-key"), "synthetic-test-only");
  assert.equal(body.generationConfig.responseMimeType, "application/json");
  assert.ok(body.generationConfig.responseJsonSchema.required.includes("windows"));
  const query = body.contents[0].parts[0].text;

  if (query === "timeout") {
    const signal = init?.signal ?? request.signal;
    if (signal.aborted) return Promise.reject(signal.reason);
    return new Promise((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
  }
  const fields = {
    sport: "padel", area: "Gulberg", date: query.startsWith("Kal ") ? "kal" : "tomorrow",
    windows: [{ start: "18:00", end: "20:00" }, { start: "19:00", end: "21:00" }],
    durationMinutes: 60, maxTotalPkr: 3000, ambiguous: "none",
  };
  if (query.includes("Ali") && !query.includes("60")) fields.durationMinutes = null;
  switch (query) {
    case "missing both": fields.durationMinutes = null; fields.area = null; break;
    case "Gulberg": fields.sport = "Tennis"; fields.maxTotalPkr = 12; fields.durationMinutes = 90; break;
    case "no duration": fields.durationMinutes = null; break;
    case "disjoint": fields.windows[1].start = "20:00"; break;
    case "short": fields.windows[1].start = "19:15"; break;
    case "budget": fields.maxTotalPkr = 2999; break;
    case "area": fields.area = null; break;
    case "other area": fields.area = "Elsewhere"; break;
    case "sport": fields.sport = "Tennis"; break;
    case "invalid": fields.durationMinutes = "60"; break;
    case "ambiguous": fields.ambiguous = "time"; break;
    case "injected": fields.href = "/bookings"; break;
    case "30": fields.durationMinutes = 30; break;
    case "90": fields.durationMinutes = 90; fields.windows.pop(); fields.maxTotalPkr = null; break;
  }
  const text = query === "malformed" ? "{" : JSON.stringify(fields);
  return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }] });
};
