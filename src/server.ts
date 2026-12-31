import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

/**
 * ceritastudio.nl is the CeritaStudio platform: it opens on the platform page, and the pages about the
 * CeritaProject app for young people and parents stay on ceritaproject.nl.
 */
const PROJECT_ONLY = ["/", "/voor-jongeren", "/voor-ouders", "/ouders", "/wachtlijst", "/over-ons", "/in-de-media", "/schoolpakket"];
function studioHome(request: Request): Response | null {
  const url = new URL(request.url);
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host).toLowerCase();
  if (!/^(www\.)?ceritastudio\.nl(:\d+)?$/.test(host)) return null;
  const path = url.pathname.replace(/\/+$/, "") || "/";
  // CeritaStudio has its own sign-up and login page.
  if (path === "/auth") {
    const q = new URLSearchParams(url.search);
    const kant = q.get("kant");
    const to = new URLSearchParams();
    if (kant === "org" || kant === "talent") to.set("kant", kant);
    else to.set("inloggen", "1");
    const terug = q.get("terug");
    if (terug) to.set("terug", terug);
    return Response.redirect(`https://${host.replace(/:\d+$/, "")}/studio-aanmelden?${to}`, 302);
  }
  if (!PROJECT_ONLY.includes(path)) return null;
  return Response.redirect(new URL(`/ceritastudio${url.search}`, `https://${host.replace(/:\d+$/, "")}`).toString(), 302);
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const home = studioHome(request);
    if (home) return home;
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
