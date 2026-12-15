import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseConfig } from "./config";

export async function serverClient({ writable = false } = {}) {
  const store = await cookies();
  const config = supabaseConfig();
  if (!config) return null;

  return createServerClient(config.url, config.key, {
    cookieOptions: config.cookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll(updates) {
        // The proxy writes refreshed cookies for read-only Server Components.
        if (!writable) return;
        for (const { name, value, options } of updates) {
          store.set(name, value, options);
        }
      },
    },
  });
}
