// Test process only. Run via node --import, never imported by the app.
import assert from "node:assert/strict";
import { env } from "node:process";
const { Request, Response } = globalThis;

env.AI_API_KEY = "synthetic-test-only";
env.AI_MODEL = "gemini-3.5-flash-lite";
const original = globalThis.fetch;
env.OPENAI_API_KEY = "synthetic-backup-only";
let primarySchema;
globalThis.fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  const backup = url.startsWith("https://api.openai.com/");
  if (!backup && !url.startsWith("https://generativelanguage.googleapis.com/")) return original(input, init);

  const request = new Request(input, init);
  const body = await request.json();
  if (backup) {
    assert.equal(url, "https://api.openai.com/v1/chat/completions");
    assert.equal(request.headers.get("authorization"), "Bearer synthetic-backup-only");
    assert.equal(body.model, "gpt-5.4-nano");
    assert.equal(body.store, false);
    assert.equal(body.response_format.json_schema.strict, true);
    assert.deepEqual(body.response_format.json_schema.schema, primarySchema);
  } else {
    assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
    assert.equal(request.headers.get("x-goog-api-key"), "synthetic-test-only");
    assert.equal(body.generationConfig.responseMimeType, "application/json");
    primarySchema = body.generationConfig.responseJsonSchema;
    assert.ok(primarySchema.required.includes("windows"));
  }
  const query = backup ? body.messages[1].content : body.contents[0].parts[0].text;
  if (!backup && query === "primary 400") return new Response(null, { status: 400 });
  if ((!backup && query.startsWith("failover")) || query === "both unavailable") {
    return new Response(null, { status: 503 });
  }
  if (query === "timeout" || (!backup && query === "slow primary")) {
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
  if (query === "Any padel in Gulberg at 7 PM tomorrow?") {
    fields.windows = [{ start: "19:00", end: null }];
    fields.durationMinutes = fields.maxTotalPkr = null;
  }
  if (backup) {
    if (query === "failover duration") fields.durationMinutes = null;
    const content = query === "failover malformed" ? "{}" : JSON.stringify(fields);
    return Response.json({ choices: [{ finish_reason: "stop", message: { content } }] });
  }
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
