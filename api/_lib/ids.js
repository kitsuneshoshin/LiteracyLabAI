// A browser that has no active learner yet builds its request as "?childId=null" (or "undefined"), which is
// text, not an empty value. It used to pass the "is it present" check and then reach the database, which rejects
// "null" as a uuid and turned a harmless early request into a server error (Sentry NODE-D).
function missingId(value) {
  const v = String(value == null ? "" : value).trim().toLowerCase();
  return !v || v === "null" || v === "undefined";
}

module.exports = { missingId };
