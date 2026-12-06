const { getSupabaseAdmin } = require("./supabaseAdmin");
const { captureIfUnexpected } = require("./sentry");

// Verifies the bearer token from the Authorization header against Supabase Auth
// and returns the authenticated user. Every data-touching endpoint must call
// this first — the service-role client bypasses RLS, so this check is the
// only thing standing between a request and someone else's data.
async function requireUser(req, options) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) {
    const err = new Error("Missing Authorization bearer token.");
    err.statusCode = 401;
    throw err;
  }
  const supabase = getSupabaseAdmin();
  // { local: true }: for endpoints that only need who the user is (id, email). The signature of the token is checked on
  // this server against the project's published public key (cached), which avoids a network round trip to Supabase Auth
  // (0.25 to 0.7 s measured). Expiry is checked too. The one thing it cannot see is a session revoked before it expires
  // (up to an hour), so anything that changes an account or money keeps the full check. Any problem falls back to the full check.
  if (options && options.local) {
    try {
      const { data: claimsData, error: claimsErr } = await supabase.auth.getClaims(token);
      const c = claimsData && claimsData.claims;
      if (!claimsErr && c && typeof c.sub === "string" && c.sub && c.role === "authenticated") {
        return { id: c.sub, email: c.email, user_metadata: c.user_metadata || {}, app_metadata: c.app_metadata || {} };
      }
    } catch (e) { /* fall through to the full check */ }
  }
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    const err = new Error("Invalid or expired session.");
    err.statusCode = 401;
    throw err;
  }
  return data.user;
}

// Every endpoint's catch block funnels through here, so this is the one
// place that needs to know about error monitoring — no need to touch each
// of the dozen api/*.js files individually.
// Async because the Sentry report has to finish sending before the response
// goes out - see captureIfUnexpected. Every caller awaits it.
async function sendError(res, err) {
  const status = err.statusCode || 500;
  console.error(err);
  await captureIfUnexpected(err);
  // A machine-readable code (e.g. "learner_locked") lets the app offer the
  // right fix. Only for deliberate 4xx errors: a 500's `code` would be a
  // database/library internal, not something the app should act on.
  const body = { error: err.message || "Internal server error." };
  if (status < 500 && err.code) body.code = err.code;
  res.status(status).json(body);
}

module.exports = { requireUser, sendError };
