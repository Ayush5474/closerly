// Closerly: Cloudflare Worker that relays the app's Supabase calls.
//
// Why: some Indian internet providers (for example Jio and Airtel) block *.supabase.co, so the
// app can't log in on those networks. The app talks to this Worker instead (on workers.dev),
// and the Worker passes each request to Supabase and the answer back, unchanged.
//
// Setup (once, free plan): Cloudflare dashboard -> Workers & Pages -> Create -> Worker ->
// name it "closerly-api" -> Deploy -> Edit code -> replace everything with this file -> Deploy.
// No secrets are stored here: the app still sends its own publishable key and login token.

const UPSTREAM = "https://qvqhitmmhlvoghknqlou.supabase.co";

// Only the Supabase APIs the app uses are relayed.
const ALLOWED = ["/auth/v1/", "/rest/v1/", "/storage/v1/"];

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (!ALLOWED.some((p) => url.pathname.startsWith(p))) {
      return new Response("Not found", { status: 404 });
    }
    // Same method, headers and body; only the address changes.
    const upstream = new Request(UPSTREAM + url.pathname + url.search, request);
    const res = await fetch(upstream, { redirect: "manual" });

    // Keep redirects (e.g. from email links) on this Worker's address.
    const out = new Response(res.body, res);
    const location = out.headers.get("location");
    if (location && location.startsWith(UPSTREAM)) {
      out.headers.set("location", url.origin + location.slice(UPSTREAM.length));
    }
    return out;
  },
};
