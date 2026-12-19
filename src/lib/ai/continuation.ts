import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { catalogue } from "../availability/browse";
import { today, searchDay } from "../availability/time";
import { valid, type Extraction } from "./provider";
import { interpret } from "./search";

type Field = Exclude<Extraction["ambiguous"], "none">;

// Bind transient, structured context to this account without saving a conversation.
// Domain separation keeps the signing operation specific to these continuations.
function sign(payload: string, user: string, key: string) {
  return createHmac("sha256", key).update("playslot:followup:v1:" + user + ":" + payload).digest();
}

export function pack(input: Extraction, user: string, key: string, model: string) {
  const value = {
    model,
    expires: Date.now() + 15 * 60000,
    input: { ...input, date: searchDay(input.date) },
  };
  const payload = Buffer.from(JSON.stringify(value)).toString("base64url");
  return payload + "." + sign(payload, user, key).toString("base64url");
}

export function unpack(token: string, user: string, key: string) {
  if (!/^[\w-]+\.[\w-]{43}$/.test(token)) return null;
  const [payload, signature] = token.split(".");
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(sign(payload, user, key).toString("base64url")))) return null;
  let parsed: { expires?: unknown; input?: unknown; model?: unknown };
  try {
    parsed = JSON.parse(Buffer.from(payload, "base64url").toString());
  } catch {
    return null;
  }
  const { expires, input, model } = parsed;
  if (typeof model !== "string" || typeof expires !== "number" || expires <= Date.now() || !valid(input)) return null;
  const current = interpret(input);
  return current.kind === "clarify" ? { input, field: current.field, model } : null;
}

export function durationAnswer(text: string) {
  text = text.trim().replace(/[۰-۹]/g, n => String(n.charCodeAt(0)-1776)).replace(/ منٹ$/, " minutes");
  if (/^(ایک|1) گھنٹہ$/.test(text)) return 60;
  if (text === "آدھا گھنٹہ") return 30;
  if (text === "ڈیڑھ گھنٹہ") return 90;
  if (/^(?:aik|ek|aek) ghanta$|^(?:one|1) (?:hour|hr)$/i.test(text)) return 60;
  if (/^(?:half an hour|aadha ghanta|adha ghanta)$/i.test(text)) return 30;
  if (/^(?:one and a half hours|derh ghanta|1\.5 hours)$/i.test(text)) return 90;
  const match = /^(30|60|90)\s*(?:min(?:ute)?s?)?$/i.exec(text);
  return match ? Number(match[1]) : null;
}

// A short reply can replace only the field we actually asked about.
export function mergeAnswer(input: Extraction, field: Field, answer: Extraction): Extraction {
  const next = { ...input, ambiguous: "none" as Extraction["ambiguous"] };
  if (answer.ambiguous !== "none") return { ...next, ambiguous: field };
  switch (field) {
    case "duration": next.durationMinutes = answer.durationMinutes; break;
    case "time": next.windows = answer.windows; break;
    case "sport": next.sport = answer.sport; break;
    case "area": next.area = answer.area; break;
    case "date": next.date = answer.date; break;
    case "budget":
      if (answer.maxTotalPkr === null) return { ...next, ambiguous: field };
      next.maxTotalPkr = answer.maxTotalPkr;
  }
  return next;
}

// Only exact, unambiguous short answers avoid another provider call.
export async function directAnswer(input: Extraction, field: Field, text: string): Promise<Extraction | null> {
  const next: Extraction = { ...input, ambiguous: "none" };
  if (field === "duration") {
    const minutes = durationAnswer(text);
    if (minutes) return { ...next, durationMinutes: minutes };
  }
  if (field === "date") {
    const day = searchDay(text.toLowerCase());
    if (day) return { ...next, date: day };
  }
  if (field === "budget" && /^(?:pkr\s*)?(?:\d{1,9}|\d{1,3}(?:,\d{3}){1,2})$/i.test(text)) {
    return { ...next, maxTotalPkr: Number(text.replace(/\D/g, "")) };
  }
  if (field === "time") {
    const range = /^(\d\d:\d\d)\s*(?:-|to)\s*(\d\d:\d\d)$/i.exec(text);
    if (range) return { ...next, windows: [{ start: range[1], end: range[2] }] };
  }
  if (field === "sport" || field === "area") {
    const rows = await catalogue(searchDay(input.date) ?? today());
    const value = rows?.find(row => row[field].toLowerCase() === text.toLowerCase())?.[field];
    if (value) return { ...next, [field]: value };
  }
  return null;
}
