/* "Now you try": which of the learner's own sentences to practise the next step on.
 *
 * Shared by the app (to show the sentence) and the server (to check the rewrite against the same sentence), so the two can
 * never disagree. Takes the English feedback: a translated copy may quote differently.
 */
(function (root) {
  "use strict";
  var MAX = 240;
  var WHOLE_PIECE = /\bnew (paragraph|line)\b|\bparagraph (break|order)|\blink(ing)? (your |the |two )?paragraphs\b|\breorder\b/i;
  function plain(s) { return String(s || "").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, " ").trim(); }
  function fold(s) { return plain(s).toLowerCase(); }

  function sentences(text) {
    return (String(text || "").match(/[^.!?\n]+[.!?]*["'\u201d\u2019)]*/g) || []).map(plain).filter(Boolean);
  }

  // The words the next step points at, in quotation marks: After "he runs fast", ...
  function quoted(step) {
    var out = [], m;
    var re = /"([^"]{3,160})"|(?:^|[\s(:\u2014-])'((?:[^']|'(?=\w)){3,160})'(?![\w])/g;
    var s = plain(step);
    while ((m = re.exec(s))) out.push((m[1] || m[2]).replace(/[.,;:!?]+$/, ""));
    return out;
  }

  function sentenceWith(all, text, fragment) {
    var f = fold(fragment);
    if (!f) return "";
    var hit = all.filter(function (x) { return fold(x).indexOf(f) !== -1; })[0];
    if (hit && hit.length <= MAX) return hit;
    // A long run-on, or a quote that crosses two sentences: practise just the quoted words.
    return fold(text).indexOf(f) !== -1 && f.length <= MAX ? plain(fragment) : "";
  }

  // { sentence } or null when there is nothing sensible to practise on.
  function target(text, feedback) {
    if (!plain(text) || !feedback || !plain(feedback.grow)) return null;
    if (WHOLE_PIECE.test(feedback.grow)) return null; // a step about paragraphs or order can't be practised in one sentence
    var all = sentences(text);
    var grows = (Array.isArray(feedback.highlights) ? feedback.highlights : [])
      .filter(function (h) { return h && h.type === "grow" && typeof h.quote === "string"; });
    // Longest first, so a sentence that needs work beats a one-word spelling slip.
    grows.sort(function (a, b) { return b.quote.length - a.quote.length; });
    var candidates = quoted(feedback.grow).concat(grows.map(function (h) { return h.quote; }));
    for (var i = 0; i < candidates.length; i++) {
      var found = sentenceWith(all, text, candidates[i]);
      if (found && found.split(" ").length >= 2) return { sentence: found };
    }
    return null;
  }

  var core = { target: target, sentences: sentences, quoted: quoted, fold: fold };
  if (typeof module !== "undefined" && module.exports) { module.exports = core; return; }
  root.NowYouTryRules = core;
})(typeof window !== "undefined" ? window : this);
