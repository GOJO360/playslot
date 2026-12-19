import { serverClient } from "../../../../lib/supabase/server";
import { openSlots } from "../../../../lib/availability/browse";
import { extract, geminiConfig, promptVersion, type Extraction } from "../../../../lib/ai/provider";
import { uuid } from "../../../../lib/bookings/links";
import { directAnswer, mergeAnswer, pack, unpack } from "../../../../lib/ai/continuation";
import { getSearch, restoreCriteria, saveSearch } from "../../../../lib/ai/history";
import { interpret, matches, otherAreas, type Criteria, type SearchResponse } from "../../../../lib/ai/search";

const maxBytes = 4096;

function reply(body: SearchResponse, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

function failure(message: string, status: number) {
  return reply({ kind: "error", message }, status);
}

type Command = { query: string; continuation?: string } | { searchId: string; area?: string };

function command(body: Record<string, unknown>): Command | null {
  if (!body || typeof body !== "object") return null;
  const keys = Object.keys(body);
  if (uuid(body.searchId) && keys.every(k => k === "searchId" || k === "area")) {
    if (body.area === undefined) return { searchId: body.searchId };
    if (typeof body.area === "string" && body.area.trim() && body.area.length <= 120) {
      return { searchId: body.searchId, area: body.area };
    }
  }
  if (typeof body.query !== "string" || !body.query.trim() || body.query.length > 1000 ||
      !keys.every(k => k === "query" || k === "continuation")) return null;
  if (body.continuation === undefined) return { query: body.query.trim() };
  return typeof body.continuation === "string" && body.continuation
    ? { query: body.query.trim(), continuation: body.continuation } : null;
}

async function readQuery(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  let expired = false;
  const timeout = setTimeout(() => {
    expired = true;
    void reader.cancel();
  }, 5000);
  try {
    const bytes = new Uint8Array(maxBytes);
    let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (expired) return "timeout";
      if (done) break;
      if (length + value.length > maxBytes) {
        void reader.cancel();
        return "oversized";
      }
      bytes.set(value, length);
      length += value.length;
    }
    const body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, length)));
    return command(body);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const db = await serverClient();
  if (!db) return failure("Sign-in is temporarily unavailable.", 503);
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) return reply({ kind: "login", message: "Sign in to use Ask PlaySlot." }, 401);
  if (request.headers.get("sec-fetch-site") === "cross-site") return failure("Open PlaySlot to search.", 403);
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const requestHost = new URL(request.url).host;
      if (new URL(origin).host !== requestHost) return failure("Open PlaySlot to search.", 403);
    } catch {
      return failure("Open PlaySlot to search.", 403);
    }
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure("Send your request as JSON.", 415);
  }
  const body = Number(request.headers.get("content-length")) > maxBytes ? "oversized" : await readQuery(request);
  if (body === "timeout") return failure("The request took too long. Please try again.", 408);
  if (body === "oversized") return failure("Your request is too large. Shorten it and try again.", 413);
  if (!body) return failure("Enter a valid request of up to 1,000 characters.", 400);

  let criteria: Criteria;
  let model: string;
  let version: number;
  let previousArea: string | null = null;
  if ("searchId" in body) {
    // RLS limits this lookup to the current user. Never trust client-supplied filters.
    const { data: saved, error } = await getSearch(db, body.searchId);
    if (error) return failure("Couldn’t load recent searches.", 503);
    if (!saved) return failure("This search isn’t available.", 404);
    if (body.area && (saved.outcome !== "no_match" || saved.previous_area)) {
      return failure("Choose an area from a search with no exact matches.", 400);
    }
    const restored = restoreCriteria(saved);
    if (restored.kind !== "ready") return failure("This search is out of date. Edit it to choose a new date.", 409);
    criteria = restored;
    model = saved.model;
    version = saved.prompt_version;
    previousArea = saved.previous_area;
  } else {
    const config = geminiConfig();
    if (!config) return failure("Ask PlaySlot isn’t configured yet. You can still browse open slots.", 503);
    const context = body.continuation ? unpack(body.continuation, user.id, config.key) : null;
    if (body.continuation && !context) return failure("This question has expired. Edit your request or start again.", 400);

    let input: Extraction;
    const direct = context && await directAnswer(context.input, context.field, body.query);
    if (context && direct) {
      input = direct;
      model = context.model;
    } else {
      const quota = await db.rpc("consume_ai_search").abortSignal(AbortSignal.timeout(5000));
      if (quota.error || typeof quota.data !== "boolean") return failure("Couldn’t check your search limit.", 503);
      if (!quota.data) return reply({
        kind: "limit", message: "You’ve used today’s 20 searches. Your limit resets at midnight in Karachi.",
      }, 429);

      const timeout = AbortSignal.timeout(12000);
      try {
        const result = await extract(body.query, config, timeout, context?.field);
        model = result.model;
        input = context ? mergeAnswer(context.input, context.field, result.fields) : result.fields;
      } catch {
        // refund_ai_search is intentionally revoked from authenticated JWTs to prevent
        // PostgREST quota manipulation; refunds require a server-only service_role caller.
        if (timeout.aborted) return failure("The search timed out. Try again or browse manually.", 504);
        return failure("We couldn’t read your request. Try again or browse manually.", 502);
      }
    }
    const parsed = interpret(input);
    if (parsed.kind === "clarify") return reply({ ...parsed, continuation: pack(input, user.id, config.key, model) });
    if (parsed.kind === "window") return reply(parsed);
    criteria = parsed;
    version = promptVersion;
  }

  const rows = await openSlots(criteria.day, AbortSignal.timeout(5000));
  if (!rows) return failure("Couldn’t load court availability. Please try again.", 503);
  let cards = matches(criteria, rows);
  const areas = cards.length || previousArea ? [] : otherAreas(criteria, rows);
  if ("area" in body && body.area) {
    if (!areas.includes(body.area)) return failure("Availability changed. Reopen the original search to check again.", 409);
    previousArea = criteria.area;
    criteria = { ...criteria, area: body.area };
    cards = matches(criteria, rows);
  }
  const saved = await saveSearch(db, {
    sport: criteria.sport, area: criteria.area, previous_area: previousArea,
    play_date: criteria.day, start_minute: criteria.start, end_minute: criteria.end,
    duration_minutes: criteria.minutes, max_total_pkr: criteria.budget,
    outcome: cards.length ? "matches" : "no_match", result_count: cards.length,
    model, prompt_version: version,
  });
  if (!saved) return failure("Couldn’t save this search. Please try again.", 503);
  return reply({ kind: "results", day: criteria.day, cards, saved, areas: previousArea ? [] : areas });
}
