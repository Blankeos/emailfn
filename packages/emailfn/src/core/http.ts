export function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers,
    },
  })
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function methodNotAllowed(method: string, allowed: string[]) {
  return jsonResponse({ error: `Method ${method} not allowed` }, 405, {
    Allow: allowed.join(", "),
  })
}

export type JsonObjectResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; response: Response }

/** Parse a request body as a JSON object, returning a clean 400 response otherwise. */
export async function readJsonObject(req: Request): Promise<JsonObjectResult> {
  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    return { ok: false, response: jsonResponse({ error: "Invalid JSON body" }, 400) }
  }

  if (!isRecord(raw)) {
    return {
      ok: false,
      response: jsonResponse({ error: "Request body must be a JSON object" }, 400),
    }
  }

  return { ok: true, body: raw }
}

/**
 * Any website can send requests to localhost. Browsers attach the page's origin to writes and
 * WebSocket upgrades, so reject the ones that did not come from the viewer itself.
 */
export function isCrossOrigin(req: Request) {
  const origin = req.headers.get("origin")
  if (!origin) return false
  try {
    return new URL(origin).host !== req.headers.get("host")
  } catch {
    // Sandboxed and file:// pages send `Origin: null`.
    return true
  }
}
