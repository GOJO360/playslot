import { serverClient } from "../../../../lib/supabase/server";
import { openSlots } from "../../../../lib/availability/browse";
import { extract, geminiConfig } from "../../../../lib/ai/provider";
import { interpret, matches, type SearchResponse } from "../../../../lib/ai/search";

const maxBytes = 4096;

function reply(body: SearchResponse, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

function failure(message: string, status: number) {
  return reply({ kind: "error", message }, status);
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
    if (typeof body?.query !== "string" || Object.keys(body).length !== 1) return null;
    const query: string = body.query;
    return { query: query.trim() };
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
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure("Send your request as JSON.", 415);
  }
  const body = Number(request.headers.get("content-length")) > maxBytes ? "oversized" : await readQuery(request);
  if (body === "timeout") return failure("The request took too long. Please try again.", 408);
  if (body === "oversized") return failure("Your request is too large. Shorten it and try again.", 413);
  if (!body?.query || body.query.length > 1000) return failure("Enter a request of up to 1,000 characters.", 400);

  const config = geminiConfig();
  if (!config) return failure("Ask PlaySlot isn’t configured yet. You can still browse open slots.", 503);
  const quota = await db.rpc("consume_ai_search").abortSignal(AbortSignal.timeout(5000));
  if (quota.error || typeof quota.data !== "boolean") return failure("Couldn’t check your search limit.", 503);
  if (!quota.data) return reply({
    kind: "limit", message: "You’ve used today’s 20 searches. Your limit resets at midnight in Karachi.",
  }, 429);

  const timeout = AbortSignal.timeout(12000);
  let criteria;
  try {
    criteria = interpret(await extract(body.query, config, timeout));
  } catch {
    if (timeout.aborted) return failure("The search timed out. Try again or browse manually.", 504);
    return failure("We couldn’t read your request. Try again or browse manually.", 502);
  }
  if (criteria.kind !== "ready") return reply(criteria);
  const rows = await openSlots(criteria.day, AbortSignal.timeout(5000));
  if (!rows) return failure("Couldn’t load court availability. Please try again.", 503);
  return reply({ kind: "results", day: criteria.day, cards: matches(criteria, rows) });
}
