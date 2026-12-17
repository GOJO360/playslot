import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { searchDay } from "../availability/time";
import { valid, type Extraction } from "./provider";
import { interpret } from "./search";

type Field = Exclude<Extraction["ambiguous"], "none">;

// Bind transient, structured context to this account without saving a conversation.
// Domain separation keeps the signing operation specific to these continuations.
function sign(payload: string, user: string, key: string) {
  return createHmac("sha256", key).update("playslot:followup:v1:" + user + ":" + payload).digest();
}

export function pack(input: Extraction, user: string, key: string) {
  const value = {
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
  const { expires, input } = JSON.parse(Buffer.from(payload, "base64url").toString());
  if (expires <= Date.now() || !valid(input)) return null;
  const current = interpret(input);
  return current.kind === "clarify" ? { input, field: current.field } : null;
}

export function durationAnswer(text: string) {
  if (/^(?:aik|ek|aek) ghanta$|^(?:one|1) (?:hour|hr)$/i.test(text)) return 60;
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
