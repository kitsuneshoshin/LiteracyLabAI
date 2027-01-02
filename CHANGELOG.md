# LiteracyLab AI — Change Log

- `fe825f8` Say "idea" instead of "prompt" in the app, home page and emails
- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `43e081b` Vocabulary Bank heading: capital B
- `4b3583d` Vocabulary bank heading: capital V
Internal engineering changelog, not linked from the site. One entry per shipped commit, newest first, grouped by day. Generated from git history — run `git log --format="%ad|%h|%s" --date=short` in the repo to regenerate or extend.

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `4b3583d` Vocabulary bank heading: capital V
## 2027-01-02

- `eb42dfa` Writing feedback: every section now shows straight away, open, and each can be closed ("See more feedback" button removed).

## 2027-01-01

- `11a1b22` Owner dashboard: removed the "Joined from" column from the people table.

## 2026-12-31

- Fixed (NODE-6): feedback no longer fails when a word example uses the word with an ordinary ending ("personified" for "personify").

## 2026-12-30

- `d9decb8` Writing tasks are now called a "topic" instead of an "idea" across the app, home page and emails
- Student dashboard: panel headings now capitalise the first letter of each word (English only).
- Feedback section headings now start each main word with a capital, such as "Question by Question".
- The workspace title now reads "Workspace" with a capital W.
- Student workspace header is shorter (two rows), and the level buttons are gone: the level follows the year group in Manage profile.
- Writing feedback: the score reason uses the full width, and the "Close all sections" link is gone.
- Homepage and plans: the second, harder next step is now described as a reading feature, in all languages.
- Writing feedback: the score card, with its reason, now sits at the top instead of a small score line.
- Writing feedback: "The idea" is now "Your task", and the "Then, once that's second nature" box is removed. Reading feedback keeps it.
- Writing feedback: the score is now at the top, "See more feedback" opens every section at once, and spelling fixes sit in up to four columns.
- The feedback window now fills the whole screen on any device, keeps Close in view while you scroll, and uses the full width for the model response.
- Writing feedback: the overall score now shows as a small line under the next step, and the Premium upgrade card is visible without opening "See more feedback".
- `899dca5` Reading gap-fills (age 8+) reword the passage, with near-miss choices, instead of copying a sentence
- Faster Premium writing feedback: a faulty hidden framework tip no longer causes a redo, and a next step about a missed task is no longer rejected.
- Fixed: the second check could delete a correct spelling fix. It now also uses the fuller of two corrections and cuts forced comparisons. The exam line is labelled as a longer-term aim.
- Reading: a slow passage is stopped before the 60s cut-off, so no error page or lost credit
- Writing feedback gets a second check before it is shown: doubtful corrections, vocabulary and word tricks are removed, and the strength or next step is reworded if it is wrong, speaks as the child or misses the task. "Now you try" is left out for paragraph steps.
- `241bb54` Reading passages reach their reading level: no extra rewrite for a long right answer, gentler request under 13
- `d9ef00f` Reading: passage shown at once while harder options finish; older passages written to a higher level
- The "Last time you were working on" tip is made after the new writing task and is left out when the skill does not fit it.

## 2026-12-29

- `0848d5f` Reading questions: answers shuffled, much harder options for ages 8 and up, fewer and longer chart and table texts for 14+
- Writing feedback now leads with one strength, one next step and "Now you try". The score, second step, annotated piece and other sections are behind "See more feedback".
- The next step is asked to be a single action, and the "explained through" label is gone.
- Homepage example in all languages updated to match, without the boss-fight comparison.
- `1043e7e` Premium welcome email: writing idea, your child's response
- `d605e51` Core and Free weekly emails: no repeated or contradicting skill lines
- `2cae55a` Household weekly email: one card per learner, no contradicting skill lines

## 2026-12-28

- `5257b9e` Games: the four panels share one look
- `fbae296` Games: ask before leaving the league

## 2026-12-27

- `0628f0d` Games: Year Group League heading capitalised
- `a988d55` Games: Word Pal buddy and skill pals, started skills shown, full-collection wording fixed
- `43e081b` Vocabulary Bank heading: capital B
- Boss Battle: a finished piece now shows Beaten in place of its Battle button, on the Games tab and on its feedback, so it cannot be replayed for more coins. Unbeaten pieces are listed first.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `4b3583d` Vocabulary bank heading: capital V
- AI use is now counted per account (calls, tokens, estimated cost) and shown on the owner's People tab; gpt-6-luna added to the price list so cost estimates are right. Privacy policy and data export updated to match.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- The app and admin pages load faster and are no longer blank while loading: code and styles are now built once at publish instead of in each browser, the main libraries are served from our own site, and both pages show a loading message.
- Reading passages for ages 14 and up are more demanding (mature vocabulary, subordinate clauses, literary or argued writing), and one more than two grades under the year aim is rewritten once.
- Writing feedback: "Your next step" and "What you did well" now share the width equally.
- Reading passages are about twice as long from age 8 (for example 200-280 words at 8, 500-640 at 14, 600-800 at 17). Ages 5-7, poems, chart and table texts and English-learner levels are unchanged.
- Fixed: the page could stop scrolling after a first-time guide appeared over the feedback pop-up, leaving the Submit button out of reach until a reload.
- Reading passages are held closer to the year's reading level: the prompt states a reading grade and sentence length, and a passage well under level is rewritten once.
- Writing feedback: suggested rewrites now keep the child's own voice and facts (a story told as "I" stays "I"; numbers and times are not changed). A curriculum skill is named only when the writing shows it, game-style comparisons and closing lines about examiners or teachers are gone, and a few-word or keyboard-mash entry is asked for more before marking, without using another go.
- Rewrites of short stories and personal writing no longer add made-up reasons, feelings or events; only short formal essays are developed.
- New "Now you try" on writing feedback: the learner rewrites one of their own sentences using the next step and is told straight away whether it worked. Free (uses no piece), up to 10 checks per piece, in all 10 languages, with a short first-time guide.
- "Last time you were working on": the next step from the learner's previous piece is turned into one short tip, shown while they write; the new feedback says whether they used it (nothing is shown if the piece gave no chance to). Free, in all 10 languages.

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-12-22

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- Three more first-time guides: one over the first writing feedback, one over the first reading results, and one when word practice unlocks (4 words). Escape closes only the guide, not the feedback behind it. The "View feedback" button is now translated too.
- Set-up wizards: a new learner is now walked through setup in five short steps (name, avatar and language; country and year; interests; confidence and goal; what is in the workspace). Each workspace tab (Writing, Reading, Vocabulary, Games) shows a short guide the first time it is opened, with a "How this works" link to see it again. Learners from before today are not interrupted. New features can be announced by adding one entry to FEATURE_GUIDES in app.html with a release date. Translated into all 10 languages. Tests: tests/guides.test.js.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
## 2026-12-19

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- Reading: feedback after submitting now opens in the same large ~90% pop-up as writing, with a "View feedback" button to reopen it.
- Writing: feedback now opens as a large pop-up (about 90% of the screen on phones, tablets and desktops) as soon as a piece is submitted, with a "View feedback" button to reopen it. The History pop-up uses the same wide size.
- Admin: new "Reconcile with Stripe" button on the People tab. It asks Stripe who is really subscribed and compares that with the plans in the database, listing anyone paying but not upgraded, anyone upgraded but not paying, unknown prices, and Stripe subscribers with no account. Read-only, owner only.
- Daily billing alert: the existing daily job now runs the same Stripe check and emails the owner (from support@, signed LiteracyLab AI Team) only when Stripe and the database disagree. A good day sends nothing.
- Admin: the Reconcile with Stripe result now names anyone who has cancelled but is still paid up, with the date it ends, and the People table shows "Ends <date> (Stripe)" in the Cancelled column for them after you click the button.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
## 2026-12-16

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- Admin: new "Homepage try box" section on the Overview tab. Tiles show tries and visitors today against the 50 a day cap, and how many accounts came from the box (28 days), how many of those finished a piece and how many are on a paid plan. A chart shows the box's steps from Google Analytics (sent writing, saw feedback, clicked to sign up, hit the limit), and tries served per day for the last three days. Owner only.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
## 2026-12-15

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- Homepage: the "I'm a parent" and "I'm a learner" buttons are now the same width as each other, and on screens 1536px and wider they line up exactly over the two buttons below (all four are the same width). Full width on phones.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- Homepage top, desktop layout: the Try it box is now as tall as the copy beside it (its writing area stretches), so there is no empty space under it. On screens 1536px and wider the line under the headline runs to the column edge and the two buttons sit side by side. Checked at 1280 and 1734px.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- First-time setup made easier: the learner name box now starts empty (it used to hold "My Learner", so typing gave "My LearnerMaya") and selects its text when clicked; the welcome banner at the top of setup has a Start Writing button, so nobody has to scroll past 50 avatars to find it; the free-allowance pop-up in the workspace now disappears by itself after 8 seconds instead of sitting on top of the Get my prompt button.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- Homepage headline on desktop screens: the English headline is now sized to its column, so its longest line fills the space instead of stopping short and leaving an empty strip before the "Try it" box (it also settles on two lines at most laptop and desktop widths). Also fixed two stray brackets in the page styles, and gave the translated pages the capitalised "How It Works" nav link that the English page already had (all 10 dictionaries).

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- Nav link "How it works" is now "How It Works" on the homepage and every guide, worksheet and legal page (also in `scripts/build-learn.js`).

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- Homepage on tablets held upright (641 to 920px wide): the headline now fills the width instead of leaving an empty strip on the right, the line under it runs the full width, and the two buttons sit side by side at equal width.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- Homepage polish: the two buttons under the headline now sit one above the other at the same width, lined up with the rows around them (full width on phones). The writing shown in the try box now uses the same font as the rest of the page, both while typing and in the result, instead of a handwriting font next to a different font for the explanation.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- Homepage "Try it" box moved into the top of the page. It is now the hero's right-hand side, on lined paper like the old sentence demo (which is removed): the visitor pastes their writing, their own words appear on the paper with the strength highlighted like a marker pen, the next step is named with a dashed underline and the how-to is blurred behind the free-account button. Responsive from phones to 1920px screens (checked at 375, 820, 1440 and 1920). The "Try it free" button under the headline scrolls to it and focuses the box. The old stand-alone section is gone. Translations for all 10 languages updated (old demo strings removed, 25 per language), right-to-left demo flipping removed from the page builder, 1,497 tests pass. Fixed a sideways-scrolling bug on the Arabic and Urdu pages, where the hidden spam-catcher field sat 9,999px off to the left and widened the page.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- Homepage "Try it" box (`api/_lib/tryIt.js`, served as `/api/email?action=try` because the site is at Vercel's 12-function limit). A visitor with no account pastes 12 to 90 words, picks an age band and gets one real strength with a quote from their own writing, plus the NAME of the next step. How to work on it stays behind a free account (blurred panel, then "Create a free account to see it"). The hero's second button now jumps to it. Limits: 2 tries a day per visitor (counted on a one-way scramble of the address that changes daily), a site-wide cap of 50 a day (`TRY_DAILY_CAP`), a hidden-field check, and a try that fails on our side is given back. The quote is checked to really be in the pasted text, with one corrective retry. Nothing pasted is stored (new table `try_uses` holds only day, scramble and time). Signups are counted: the page leaves a flag, the app logs a `from_try` event once after sign-in. Privacy page updated. Translated into all 10 homepages.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- Admin page: new **Traffic** tab showing where visitors and customers come from. Google Analytics tables (channel, source and medium, landing page by channel, country, device, sign-ups and purchases by source) with visits, share, visitors, new visitors, engaged rate and key events; Search Console tables (searches, pages, which page wins which search, country, device) with clicks, times shown, click rate and average position. Period switch (7, 28 or 90 days), click a heading to sort, and every table has a Download CSV button (opens in Excel, Google Sheets or Tableau). Served by `/api/email?action=traffic&days=` (gaReport.fetchTraffic, gscReport.fetchSearchTraffic); each half explains its own setup gap. Redesigned the same day with chart-first design: headline tiles with change against the previous period and a trend line, a search-to-customer path, daily trend charts with hover, ranked bars with hover detail, click a channel to focus the source and landing-page charts, a "Searches worth improving" list (shown often, rarely clicked), and the sortable tables and CSVs tucked behind each chart. Tests: tests/traffic-report.test.js.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
## 2026-12-13

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- Free: the limit email no longer says "three pieces done". It now reads "You've used all three of this month's free pieces", which is true for accounts whose pieces were counted but never finished. The free cap itself is unchanged.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- New "Quick piece" switch on the writing picker (every plan): a few sentences, about 5 minutes. The prompt is set so it can be answered well in 3 to 5 sentences, the word meter shows a shorter target (40% of the grade's, never under 15 words) and the marking judges it against that shorter length, so a short piece is not marked down for being short. The choice is stored on the piece when the prompt is made, so it is marked the same way even after a reload. Reading passages are unchanged.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- New Free email `free-unfinished` ("You were partway through a piece"): sent once to a parent whose learner was given a prompt or passage 1 to 7 days ago and never submitted it, ahead of the first-piece nudge. Skipped for anyone out of free pieces or who has finished a piece since. The wording does not promise the old prompt is waiting (unsubmitted prompts live only in the browser tab) and says a started piece counts towards the 3 a month. `emailJob.js` reads the last week's unanswered prompts. Known issue left for a decision: a delivered but unsubmitted prompt still counts towards the free cap (4 Free accounts reached it with fewer than 3 finished).

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- Core gets two things Free does not, and they differ from what Premium adds. (1) "Practise next": the one skill to work on, picked from the learner's own mastery (lowest skill not yet Mastered, preferring skills with 2+ pieces of evidence), shown as a dashboard card with the reason and a one-tap button that sets the matching reading skill or kind of writing and opens the workspace (nothing is generated, so no credit is spent). Served by `/api/progress` as `practiseNext`; Free gets a locked card. New capability `practiseNext` in plans.js (Free off, Core and Premium on); logic in `api/_lib/practiseNext.js`. (2) The Core weekly email (`core-weekly`) is now a real report built by `api/_lib/weeklyReport.js`: this week against last, change in average target mastery, what is going well, and the skill to practise next. The Premium digest gains the same per learner. The extras are optional: if they cannot be worked out the email still goes with the plain numbers. Homepage: Core card and comparison table gain a "Practise next" row and a "Weekly progress email for parents" row (Free: short summary), translated into all 10 languages; in-app plan list and llms.txt updated. Tests: tests/weekly-practise.test.js.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `a6e4378` Fix It question bank grown from 372 to 695 (early 120, elementary 204, middle 198, high 173) so a child plays 7 to 10 rounds before any repeat instead of 4 to 5. The picker now brings back the questions seen LONGEST ago when fresh ones run short (before, recently played ones could return straight away). Every new sentence was proofread by two independent reviewers: a reversed council/counsel question and several loose notes were fixed, and run-on distractors that a teacher could accept ("tired but") were replaced with real run-ons ("tired, however"), including in nine older middle questions.

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
## 2026-12-12

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- Admin page now shows the games. People table gains Word Dash, Fix It, Boss (rounds finished in the window) and Language columns, plus "Plays the games" and "Active but never played a game" filters. Overview gains a Games block (players, share of active people, rounds, per-game starts, finish rate, average stars, three-star rate, players by plan, rounds per day), a Weekly league block (learners with coins this week, year groups with a board showing or still building, learners who left, a table per country and year group) and a Home languages block (pieces translated per language). The learner view gains a Games panel: rounds per game from usage events (every plan), and for Core and Premium coins, Word Pals, streak, Fix It skill accuracy and league standing, read without writing anything (api/_lib/learnerGames.js). Overview also lists GA4 purchase, sign-up and cta_click counts with cta_position (`/api/email?action=ga&events=1`, gaReport.fetchEventCounts). The activity report now reads usage events a page at a time (up to 20,000, was one request) and warns when a window is cut off. Tests: tests/admin-games.test.js

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
## 2026-12-08

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `e7106b8` Eight new free UK reading worksheets, two per year (UK now eight per year, 32 UK and 48 in all): Mary Anning, Fossil Hunter and How Do Plants Make Food? (Year 3); Boudicca and the Iceni and Why Do We Have Teeth? (Year 4); Life in Tudor Times and Our Solar System (Year 5); Florence Nightingale and How Does Your Heart Work? (Year 6). Chosen as KS2 history and science topics families search for. Original passages, eight questions each, answer keys and PDFs (built with a one-off script so the existing 80 PDFs stayed untouched); new content file scripts/worksheets-content-uk4.js, `added: 2026-12-08`. worksheets.test.js updated to expect eight UK sheets per year. Facts checked against NHM, Britannica, NASA and other published sources (Mary Anning age and length, Boudicca's three towns and the governor in Wales, Nightingale's dates, planet figures). Pinterest pins for them not made yet (public posts need a fresh yes). Pin links in the existing pin builders already carried utm_source=pinterest, so no UTM change was needed; GA4 shows no Pinterest-attributed sessions, which points to the pins getting few clicks

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
## 2026-12-07

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `b50835a` Conversion and SEO work from the Search Console + GA4 review. Worksheet pages get a "Questions done? Writing is the hard part to mark" card straight after the questions and a dismissible mobile-only sticky bar (shown after 35% scroll, sits above the cookie banner); every CTA now carries data-cta and GA4 `cta_click` has a `cta_position` (worksheet-mid, worksheet-sticky, worksheet-bottom, or the campaign name on guide and article pages). New GA4 `purchase` event (plan, currency, value) fired when Stripe returns to `app.html?upgraded=1`; analytics test allow-list extended with currency and value. New titles and descriptions for the GCSE assessment objectives article, Story Mountain, "How much should a child write" and the worksheets hub. Finding left open: Search Console shows about 64 clicks since October against about 14 GA4 organic sessions, most likely visitors who never accept the cookie banner (analytics_storage stays denied), so GA4 undercounts; use Search Console for search traffic

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `b2d4ef6` `644ef50` `0d20c23` Feedback model switched from gpt-5.4-mini to gpt-6-luna (Vercel production OPENAI_MODEL, redeployed). Same 8-sample quality check: Luna 8/8 right first time and 8/8 delivered in two runs, avg 9 to 10 s, slowest 10.5 s (gpt-5.4-mini 5/8, 8/8, avg 12.8 s; gpt-6-sol 7/8 with one dropped; gpt-6.2-sol 7/8, avg 24.8 s); list price $0.10/$0.50 per 1M tokens against $0.75/$4.50, about 8 times cheaper. Side-by-side read of three samples found Luna as good or better on grammar catches. Bug fixed on the way: usesCompletionTokens only matched gpt-5 and o-series, so every gpt-6 model was sent max_tokens and failed instantly; it now matches gpt-5 and later (new test file openai-model-params.test.js). Admin-only `?action=qa&save=0&full=1&model=<id>` now also returns each sample's feedback text so two models can be read side by side. Roll back by setting OPENAI_MODEL to gpt-5.4-mini and redeploying

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
## 2026-12-06

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `7d5dfcb` League follow-ups: the league card shows "Last week you reached rank N of M" (the last standing read in a week is kept as state.league.snap and offered the week after); the pricing comparison table has a Weekly year-group league row (Free none, Core and Premium yes) in all 10 translated homepages; the exact-hit Boss Battle screen no longer repeats the fixed sentence (the Suggested fix panel is hidden when the child hit it exactly); read-only endpoints that only need the user id (history, child-profile, progress, usage, cohort-stats) now verify the sign-in token locally with Supabase getClaims against the cached public key instead of a network call to Supabase Auth (measured 0.25 to 0.7 s per request), falling back to the full check on any problem; account, billing, email and submit keep the full check. Tests: auth-local, league additions

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
## 2026-12-05

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `210cd67` `ac1aca8` Weekly year-group league on the Games tab: learners in the same country and school year are ranked by coins earned this week across Word Dash, Fix It and Boss Battle. Scored on the server (api/_lib/league.js): each save adds only how far the stored coin total rose, capped at 200 per save and 400 per day, and the first save adds nothing; the week record lives in the existing vocab_game row (no migration). Anonymous (rank and coins only), opens at 5 learners in the year, Core and Premium, a parent can leave or rejoin (POST league {out}); GET /api/history?league=1. Translated into 10 languages; tests/league.test.js

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `8c6117e` `9031193` Games tab endpoint tuned from live measurements: new getPlanCapabilities (one query) replaces the monthly tally on `?games=1`, the pieces query selects only text and highlights (`content->>text`, `feedback->highlights`), and the response carries a Server-Timing header (auth, plan, game, pieces, total). Live, signed in: server total about 1 to 1.8 s (full history was 4 to 6.5 s), opening a Boss Battle piece about 0.12 s with no extra request (it was a 2.6 to 3.5 s call). Findings for a separate look: every Supabase call costs about 0.25 to 0.7 s from the Sydney function even for one tiny row, and requireUser (auth.getUser) alone takes 0.25 to 0.7 s, so any endpoint is near 1 s before its own work; an occasional 4 to 9 s outlier looks like a cold start

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `680aa77` Games tab loads from one light request (`GET /api/history?childId=&games=1`: saved game plus up to 8 battleable pieces with text and flagged sentences, three reads in parallel, same plan window as the activity list) and every game screen is full width: shared RoundResults screen (two columns from lg) for Word Dash, Fix It and Boss Battle, Word Dash round full width with two-column answers, touch-manipulation and 44px targets, coin counters dir=ltr. New tests: games-endpoint, games-layout (full width, tap size, banned browser features)

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `f784d33` Whole-site check after the comparison card and the games: the homepage FAQ and Privacy Policy now explain the reading guide shown while a year group is small (all 10 translated homepages rebuilt); the Privacy Policy gained a Game progress row (coins, Word Pals, streak, Fix It skills, flashcard progress; Free stays on the device) and a new last-updated date; the account data export now includes game progress and vocabulary progress (api/account.js; both tables already deleted with the account); the reading-guide and early-data card text and the Emerging/Developing/Secure/Strong names are translated in all 10 app languages; the percentile ending (1st, 2nd, 3rd) only shows in English, other languages show the plain number (3 test files)
- `906fa8a` Homepage: the "How feedback is checked" block is unfolded and shown as a trust strip before pricing (centred heading, three check cards, four privacy badges). Same sentences, so no new translations; the folded-heading translation was removed from the 10 dictionaries (index.html, scripts/i18n/*.json, generated pages)
- `905cf9e` `440ec83` Homepage country buttons: flags added in CSS (globe for English learners) and laid out as an even grid, 6 per row (2 rows of 6), 4 per row under 1000px, 2 per row under 640px (home.css v=21, all 10 translated homepages rebuilt)
- `07887e3` Homepage restructured so a parent gets the proposition faster: shorter hero sub-line, the three steps moved directly under the hero, feature and dashboard copy trimmed (3 bullets each), duplicate country badge row removed, the verification explainer folded into a closed details block, section order now how it works, what your child gets, what you see, curriculum, workspaces, ChatGPT comparison, pricing, FAQ. 29 new sentences translated into all 10 homepages (index.html, scripts/i18n/*.json, generated pages)

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `d17ea9f` Percentile tile now reads 1st, 2nd, 3rd, 11th, 21st and so on instead of always ending in "th" ("72th", "1th"), on the parent page and the admin page. The admin page also now says 4 other students are needed for a comparison (it said 5). The reading guide band row is announced properly to screen readers (app.html, admin.html, 3 new tests)
- `594625f` Year-group comparison card: when fewer than 5 real students share a country and year, the parent now sees the child's own mastery score on a labelled Emerging / Developing / Secure / Strong reading guide (clearly marked as not a peer comparison) instead of a dead-end message. From 5 to 19 students the real comparison shows with an early-data note. No invented students, percentiles or ranks; the privacy floor is unchanged (api/_lib/cohortScoring.js guideForScore, EARLY_DATA_BELOW, app.html, admin.html, 5 new tests)

## 2026-11-26

- `4c43385` Homepage 'sentence, step by step' example now uses the Patrick Hand handwriting font instead of italic EB Garamond (briefly Kalam) (home.css, font link on the homepage and all 10 translated homepages, home.css cache bumped to v=19)

## 2026-11-25

- `fa7eec7` Boss Battle on the Games tab: a card under Fix It lists the learner's past writing pieces that have sentences to fix (up to eight, newest first) and opens one into a battle. The activity list now carries a `fixes` count per piece (api/_lib/bossFixes.js countFixes, same rules as the page's bossList) so only battleable pieces are offered; the piece itself is opened with the existing submissionId path. Works on every plan (Free sees its last 10 pieces); the account sync of the game stays Core and Premium. Hidden when the history cannot be loaded. Translated into all 10 languages; tests/boss-pieces.test.js

- `4625fcd` Fix It skill progress saved to the account: per-skill answers and right answers plus recently seen questions now travel inside the same vocab_game row as the coins and Word Pals (a "fixit" field in the existing jsonb, no schema change; api/_lib/vocabGame.js sanitizeFixit and mergeFixit, twin fixitMerge in app.html). Per skill the copy with more answers wins, so two devices never undo each other; Word Dash and Boss Battle saves keep the stored record. Core and Premium only, same gate as the game; Free stays on the device. tests/fixit-sync.test.js

- `ad5f77a` Boss Battle: the Grows with a rewrite in a child's own feedback become bosses (card on the writing feedback screen). Edit the sentence, strike, compare with the suggested fix; 15 coins for an exact hit, 8 for a fix the child says works, 3 for taking the suggestion, into the shared Word Dash and Fix It egg. No AI marking, open to every plan, translated into all 10 languages, new events boss_start and boss_round. The pricing page (Free and Core cards, comparison table with new Fix It and Boss Battle and Game progress rows, vocabulary row now names Word Dash), the in-app Core card, the How it works guide, llms-full.txt and all 10 translated homepages now describe the games; tests keep the table in step with plans.js

- `f963113` Four new free UK history worksheets with answer keys and PDFs: Living in the Stone Age (Year 3), Ancient Egypt and the River Nile (Year 4), Who Were the Anglo-Saxons? (Year 5) and Children in Victorian Britain (Year 6). UK sheets go from 20 to 24, six per year. The GCSE English Language article has a new title and description that answer the AO5 and AO6 search directly, as it had 742 impressions and only 5 clicks in four weeks.

- `c74d6c1` Fix It: the Games tab now uses the full width of the workspace like the other tabs (it had been a narrow centred column). Skills spread over up to four columns, the answer choices sit side by side when there is room, and the Word Pals page (shared with Word Dash) is full width with up to eight pals per row

- `eab8ed9` Fix It made responsive: the Games home, the round and the results grow with the screen (wider cards, bigger text, three-column skills list on large displays), buttons stack full width on phones, every tap target is 40 to 48px, and right-to-left languages keep counters, scores and the English reminder in the right order. Checked from 320px to 2560px wide, in dark mode and right to left

## 2026-11-24

- `a9ea82d` Fix It question bank grown from about 150 to 372 (early 74, elementary 114, middle 96, high 88). Nine plural-owner apostrophe questions had the singular marked as right (the two girls' coats): corrected, with a test that keeps plural owners taking the apostrophe after the s. Added a check for words that read differently outside the UK

- `ebee428` New Games tab with Fix It, a writing game: each sentence has one mistake, the learner taps it then picks the fix. About 150 questions across the four age bands, with each country's spelling and terms (period or full stop, mom or mum); skills the learner finds hardest come up more and harder questions unlock with steady accuracy. Shares coins, egg, Word Pals and streak with Word Dash; translated into all 10 languages. New analytics events fixit_start, fixit_round

## 2026-11-22

- `ef79e27` Word Dash and the flashcard/quiz screens translated into all 10 interface languages (78 lines each, independently reviewed); game lines built from pieces are now whole strings so the translator can match them; tests/vocab-game-i18n.test.js fails if a line is untranslated

- `8d44a45` Elementary writing: removed the "+50 XP on submit" chip and the Word Wizard / Great Opener / Mission Ready badges (on-screen only, never saved or counted), and their translations in all 10 languages

## 2026-11-21

- `13c8245` App: dropped connections ("Failed to fetch") no longer alert Sentry; reads retry once and users see a friendly connection message

## 2026-11-18

- `895fe37` Admin People tab: plan is now a colour-coded tag (free grey, core blue, premium gold) and the list can be filtered by email search, plan, and activity (has used it / never used it / cancelled)

- `6df007d` Admin page title now has the logo and reads "LiteracyLab AI Admin"

- `bb42b92` Admin footer styling restored (the site stylesheet had been removed along with the header)

- `3b178c4` Admin People table: Plan column shows the plan they cancelled from, an arrow, then cancelled (still on it until period end) or the plan they are on now

- `a2a4971` Admin feedback: Archive/Restore button and Active/Archived filter (new "archived" status, history kept); public site header removed from admin

- `363d644` Reading picker redesign: nine text types in a 3x3 grid (no orphan card), a tick on the selected card, a steps icon for instructions (was a tick), skill choice as buttons instead of a dropdown, and Get my passage on its own row. Writing cards get the same tick

- `0c75c25` Word Dash progress (coins, Word Pals, streak) now saved to the account in new table vocab_game, joined with the device copy without losing a pal (api/_lib/vocabGame.js, served by /api/history)

- `9564b27` Vocabulary bank: new game, Word Dash. Rounds of 10 questions from the learner's own words (meaning, word for a meaning, fill the gap, spell it), combo multiplier, coins that fill an egg and hatch one of 16 Word Pals, daily streak with streak freezes, second chance for missed words. Answers still move words up/down the flashcard ladder. Progress kept on the device. New analytics events vocab_dash_start, vocab_dash_round

- `b2335b0` Admin page now matches the rest of the site (header, footer, colours, full-width). Dashboard language check: the workspace footer links and four messages (marking fallback, nickname fields, flag-a-problem prompt) are now translated in all 10 languages

- `a043947` Consistency pass: privacy, terms, feedback, share and unsubscribe pages share the homepage header/footer (new site-chrome.css); one style for all back/previous/next links; small uppercase labels now use Lexend instead of the typewriter font everywhere; the progress chart fills its card; Account and Manage plan pages use the full width

- `71454f6` Workspace (app): same logo as the homepage (Fraunces wordmark, no tagline), same footer, tabs in the same Lexend style as the top links, and the page uses the same widescreen container that grows on big screens

- `e4e32d3` Guide breadcrumbs (Home › Guides › ...) now use the same Lexend style as the top navigation links instead of uppercase typewriter text

- `eddf613` Site-wide consistency: homepage top links now use the same style as the guides, body text is Lexend everywhere (guides, privacy, terms, translated homepages), and guide pages scale to the same wide container as the homepage

- `024d3da` All guide, article and worksheet-hub pages now share the homepage header (logo, links, theme toggle, Launch workspace, phone menu) and footer, and use the full page width with card grids that adapt from phone to desktop

- `ac378e4` Guides hub and country pages now use the full screen width: 4-column country grid on desktop, 2 columns on phones, intro links in columns, fluid text sizes and notch-safe edges

- `0943ee2` Homepage pricing comparison: on wide screens it is now a normal table (feature on the left, Free / Core / Premium in columns on one row) instead of stacked rows with big gaps

- `4460c42` Homepage hero on wide screens: tighter headline spacing and a smaller demo card, so the two columns balance

- `abe08c4` Homepage: ChatGPT comparison and verification merged into one section, curriculum chips tighter on phones (page about 250px shorter, SEO markup unchanged)

- `eaeaf45` Free and Core feedback now rates every skill 1-4 on each piece, so their progress bars show graded percentages too

- `a17299b` Premium progress bars use each piece's 1-4 band for every skill, so they show a wider range of percentages

- `39bbf8c` Progress bars and the weekly trend now move smoothly (recency-weighted, graded) instead of jumping in 50% steps

- `29e823a` Reading-level targets for ages 13 to 18 lowered to sit just above real exam passages (they were adult newspaper level); older passages now lean on vocabulary, ideas and inference, and at least half the questions need inference
- `4758d75` Stop the model repeating the same few topics (random subject per piece), reject older passages written far too easily, and keep exam-style reading to kinds of text that exam really sets; admin content spot-check added
- `5fa3818` Hong Kong and South Africa notes checked against the official curriculum guides and the November 2025 senior certificate papers
- `ea65e08` Irish Junior Cycle and Leaving Cert notes now match the real exam papers; CBSE Class 10 confirmed against the official syllabus
- `435e7a5` Singapore, Ontario, New Zealand and Ireland notes checked against the official exam-board and curriculum documents (PSLE and O-Level formats, EQAO test structure)
- `8a8efa9` Checked every country's curriculum notes and exam styles against official sources and fixed the errors found (exam years, task formats, age bands)
- `fdefdb9` Reading and writing now follow each country's own curriculum (static table with sources and review dates), and Premium can set reading passages like their exam
- `36042fa` Save the cancellation reason Stripe sends in its second update, and show who cancelled and why on the admin People table

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-11-10

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `78e78fc` Homepage: fluid layout for every screen, device and browser
- `5e1afd9` Homepage FAQ: two-column desktop layout, clearer states, better readability

## 2026-11-08

- `6b4cb3a` Drop expected 4xx errors in Sentry beforeSend (expired-session noise)
- `f655e1e` Add Pinterest pin builder for parent articles
- `42b2ef2` Expand Story Mountain article, add reading-worksheets guide, refresh translated pages
- `c319a24` Fix tier switcher layout on mobile (2x2 grid, tighter panel)

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-11-07

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `c6f2f41` Fix truncated Polish sentences, Polish tone, consistent Chinese plan wording
- `28d2a34` Translate app pop-ups, server messages and remaining UI messages in all app languages
- `e1099ee` Translate the remaining sign-in screen sentences in all app languages
- `cd61189` App translation: Arabic and Urdu, with right-to-left layout
- `455266f` Repair two small things the live quality check hit: text spelling total, third vocab word
- `48ab2ac` App translation: Punjabi and Bengali
- `24b1e49` Let the owner run the marking quality check from /admin
- `8750d73` App translation: Hindi and Chinese
- `f9f1ecb` Plainer feedback wording: no exam-speak at 8-10, interest comparisons optional, codes out of the glow
- `63b68a5` App translation: Portuguese and Romanian
- `3c41a75` App translation: Spanish
- `0af9b40` App translation: strings found in the real signed-in app, and an explicit prefix marker in the builder
- `e97efe1` Translate the app's own text: Polish first
- `9f29e92` Show each learner's parent Dashboard on the admin page
- `0b4b144` Redesign the admin pieces view to show what the learner saw
- `94590bf` Punjabi and Bengali homepages at /pa/ and /bn/
- `3ac5810` Make the activity report owner-only
- `c3259cb` Add usage-event logging and an owner activity page at /admin
- `7886ad8` Hindi and Chinese homepages at /hi/ and /zh/
- `96fe183` Arabic and Urdu homepages at /ar/ and /ur/, with right-to-left support
- `e38560b` Portuguese and Romanian homepages at /pt/ and /ro/
- `b898cbc` Spanish homepage at /es/
- `aa9fee9` Polish homepage at /pl/, built from the English page

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-11-06

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `9ce7380` Home language: families can read feedback in 10 languages besides English

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-11-04

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `ed082dc` Local currencies: NZ$, HK$, R and ₹ prices alongside the existing ones
- `9865a36` Tests: read pages with LF line endings so the mobile layout checks pass on Windows checkouts
- `5e5516c` Privacy policy: add India (DPDP Act), South Africa (POPIA) and Hong Kong (PDPO) sections
- `91913fa` Add India, South Africa and Hong Kong, and show every new region on the homepage
- `5478083` GCSE English Language article: sharpen title, description and lead around assessment objectives; add AO6 and per-paper FAQs
- `61f6769` Keep supabase schema and email templates out of the public deploy
- `6c155a3` Fix plan/learner claims in How it works, About, FAQ and llms.txt; expand How it works
- `1d94d7f` Test: privacy policy last-updated date is now 4 November 2026
- `2876107` Privacy policy: add New Zealand section (Privacy Act 2020)
- `e89a8bd` Add New Zealand and Ireland: curriculum targets, spelling, word limits, exam styles (NCEA, Junior Cycle, Leaving Cert), guide pages and homepage copy
- `a7f6a7e` Pricing: fill the page container and switch layout at the same width as the table
- `de2ad5f` Pricing: line the comparison table up under the plan cards
- `f3bc86f` Exam-style prompts for Canada (EQAO, OSSLT), Singapore (PSLE, O-Level), UAE and Gulf (Cambridge Checkpoint, IGCSE, AS/A Level) and English learners (CEFR tasks)
- `38de1ec` Pricing: equal-height cards, aligned buttons, centred badge, A$0 currency, table heading
- `8331be2` Responsive pass: wrap long words, scale guide headings on phones, stop CTA button overflowing at 320px

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-11-03

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `00555e3` Results: sections always start closed; stop remembering open/closed per device
- `58d6ef4` Writing results: remove the "AI-written example" note under the model response
- `28a4601` Make support replies flexible: plain text, steps, bullets, bold, links and ordered blocks
- `0896719` Move every email to a wine header band and add a support-reply template
- `d703b44` Reword the history row to say past work can be reopened
- `3751aa0` Open past writing and reading from the dashboard activity history
- `bcc5a97` Save the reason a customer gives when cancelling into the feedback backlog

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-11-02

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `362d8df` Tests: read app.html with plain line endings so they pass on Windows checkouts
- `7196c9c` Pick-a-prompt and pick-a-passage screens: choice cards
- `b189a37` Writing results: every section starts closed (spelling and model response too)
- `d35bf43` Test: reading result now starts with every section closed
- `67c95fc` Reading results: question review starts closed like every other section
- `b07ea38` Reading quiz: passage pinned under the header on laptops and desktops
- `0f189da` Reading results: passage across the page, feedback and question review underneath
- `baef194` Vocabulary cards: pin the I know this button to the bottom so each row lines up
- `6f660d9` Reading quiz: passage across the page with questions underneath; writing editor full width
- `01b3b9a` Vocabulary bank and every reading results state full width, in line with the header
- `3b2adbc` Pick-a-prompt/passage screens full width to line up with the header
- `76411e5` Add -webkit- prefix for the analysing overlay blur (older Safari)
- `ac29a99` Results and reading quiz: full width to line up with the page header
- `e0ee18a` Redesign results and reading quiz layouts for real content
- `9df92bf` Warn paying users that deleting the account cancels their subscription with no refund
- `d8b81cf` Refresh expired session on 401 and stop reporting it to Sentry (Fixes NODE-7, NODE-B)

## 2026-10-30

- `9977782` Results pages: use width on tablet/laptop, passage after review on phones

## 2026-10-29

- `0709d2c` Add 8 new UK reading worksheets (Years 3 to 6)
- `962e1c5` Compose screens to single column; plain reading headings

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-10-28

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `f731477` Writing results: single-column layout, next step first
- `16bfdd6` BCC every user email to support@ (skip admin test sends)
- `0717b46` Check spelling fixes against whole words; add Report a mistake button

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-10-27

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `fbc572a` New guides from Search Console searches: how to read NAPLAN results, kindergarten language arts at home

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-10-18

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `bbd08c9` SEO: 11 plus English guide gets 'at a glance' section, '11 plus' wording and two FAQs
- `cf82145` SEO: GCSE assessment objectives at-a-glance and FAQs; worksheets hub title and heading for 'reading worksheets'
- `59613ba` Daily cache of Analytics and Search Console numbers in site_metrics, for the dashboard
- `b2ae500` Search Console feed: gsc action (searches, pages, countries, devices) using the existing read-only account

## 2026-10-17

- `f5dffe5` SEO and AI-search: short-answer boxes, visible last-updated dates, About page, home FAQ definition, llms-full.txt, IndexNow key

## 2026-10-11

- `168d13c` Ages 5-7: goal notes without grader/examiner words, plus plain-words instruction
- `82645d5` Share card: show a skill that suits the kind of piece (writing skill for writing, reading for reading)
- `7e5052d` Account pages: notebook look for the header, profile form and data links; readable prices on the plan card
- `82eafb3` Add basic browser-protection headers (nosniff, referrer policy, frame, permissions)
- `751c5de` Sign-in and set-up screens in the notebook look; larger phone tap targets; darker dark-mode button text
- `575e53c` Vocabulary tab: notebook look for bank, word of the day, flashcards and quiz
- `fed4f11` Dashboard: notebook look for stat tiles, card titles, target table; fix plan card in dark mode
- `c9c6789` Feedback screens: notebook look for Glow, Grow, score and section cards

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-10-10

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `284ee29` Pin generator for the exam and parent guide pages
- `4ed00ed` SEO: six search pages (NAPLAN, KS2 SATs, 11+, IGCSE, Common Core, AI writing coach), new homepage title and description, llms.txt
- `b5217e8` Pricing table: full-strength text and stronger ticks (dark mode legibility)
- `8816a25` Dark mode: button text now follows the fill behind it (fixes unreadable pills and CTAs)
- `1a867a4` Progress chart: more values on the y axis
- `4906610` Spelling check also drives the spelling/grammar mastery target (Premium)
- `5555d4d` Two-text passages: stack Text A above Text B
- `c545ad4` Shorten the AI-written example note
- `a642fcf` Reject put-in-order questions whose key disagrees with the passage
- `552e5f3` Put-in-order questions: move items with arrows or tap to take one out

## 2026-10-09

- `c9fae8f` FAQ on guide, article and landing pages: open/close questions
- `786b840` Pricing table: sections open and close from their headings
- `27d455f` Hero demo: straight dashed underline for Grow
- `c88ef74` Schema tune-up: logo, sameAs, WebSite; fresh sitemap dates; llms.txt lists articles and worksheets
- `97318f5` Clearer blank-answer feedback; list missed points
- `61ffc0e` Align flag, dot and text on the workspace label line
- `de39ca5` Redesign plan comparison: show only differences, ticks, hairline rows
- `75c7926` Demo sentence: highlight the strength with a highlighter band instead of an outlined pill
- `4b918f3` Fix heading overlap at its cause (font-size-adjust), collapsible plan comparison, tighter highlight pill, no scroll control on the app tab row
- `33bb8a0` Higher contrast: darker ink and body text, deeper wine, lighter cards on a slightly darker page, stronger lines, brighter dark mode
- `e3e3074` App redesign, stage 1: top bar, underlined tabs, serif workspace title, flatter prompt and feedback cards
- `6bbef90` Headings: more room between lines so descenders never touch
- `9daf275` Fix heading overlap (looser lines, no negative letter-spacing) and draw the demo sentence's marks from the real word sizes
- `d952fb6` Site redesign, stage 1: the Notebook theme on every page (warm paper, serif headings, hairline rules, same logo) and a new home page with a parent/learner switch, a step-by-step feedback demo and a country chooser
- `e60f568` Privacy Policy and Terms: invites and shared result cards
- `1bd3db5` Share cards: never cache the public card so Stop sharing takes effect at once
- `a425ca3` Shareable result card: parent-made public card with a first name, year, skill and (reading) score; never any writing; can be switched off; carries the invite link
- `84b7d78` Design ideas: word of the day, written answers side by side with the model, weekly emails with progress bars

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-10-08

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `d7dfaa0` Free plan: stricter standard in feedback and reading questions; vocabulary: I know this clears a word, bars explained
- `4a80844` Redeploy: the parent articles commit did not trigger a deployment
- `69647c2` Nine more parent articles: NAPLAN reading, inference, AFOREST, RACE and CER, vocabulary, True/False/Not Given, tables and graphs, two texts, poetry
- `4f61957` Refer-a-friend: personal link, signed-up + confirmed + finished-first-piece gates, 3 extra pieces each (max 5 friends a month)
- `0e00846` Credit-back: a prompt or passage request that was cut off and never delivered stops counting as a used piece
- `6c54ab8` GA feed: add tracked actions and key events
- `ddaa673` Google Analytics feed: read-only service account report endpoint (api/email?action=ga)

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-10-07

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `c324ace` Email stats: read with a separate RESEND_READ_KEY, explain how to enable
- `875d711` Emails: subject-line A/B test, open/click stats endpoint, time budget for the daily run; hide framework spotlight when the at-work panel shows
- `d83f214` Alignment: spelling convention by country, last-8 mastery window with evidence, clearer year-anchoring note, full-width trend chart, pricing and package copy for new features
- `0dfed8f` Choose your focus: pick the kind of writing, or the kind of text and a reading skill; Premium exam-style prompts
- `44a514f` Marking: a score sent as clear text (6, 6/10) is read as the number instead of costing a retry
- `7f3b3fe` Phone layout: the Writing / Reading / Vocabulary tabs no longer push the page sideways
- `3e2c64c` Dashboard: 'Tell us what you think' feedback card, tied to the signed-in parent
- `34b03c9` Feedback: drop a highlight that is not the student's own words instead of failing; allow a length fact in the exam summary
- `4f781a6` Reading: data texts (table or bar chart), two-text comparison, and 'Show in passage' evidence highlighting
- `237a4ff` Results: open on what helps most, fold the rest with summaries, remember each learner's choice, add open-all button

## 2026-10-06

- `e4a9871` Tighten the framework-name test
- `73d3998` Fix 'built with undefined' on the marked written answer: name the framework from either form of the question
- `c2eb72b` Frameworks: AFOREST persuasive devices in writing, RACE and CER structure for written reading answers, Frayer word cards in vocabulary
- `92fc783` Premium writing: three parts at once (coaching, assessment, rewrites), each retried on its own; shapes built as valid JSON
- `c440513` Vocabulary progress saved to the account so it follows a learner between devices (newest change wins; works from the device copy if the account copy is unavailable)
- `0c3e749` Premium writing: ask for the marking and the long rewrites as two calls at once, retry only the part that failed; PREMIUM_SPLIT=0 switches it off

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-10-05

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `f3243c2` Written answer marking: model names which key ideas were made, server works out the marks; one key idea per mark
- `3bdfd05` Vocabulary redesign: word grid with search and sort, flashcards with a remembered Leitner ladder, one-question-at-a-time quiz with summary; score ring on writing; Practise words call to action after results
- `4e8ef5a` Reading generator: looser quote matching, repair gap-fill with extra choice sets, Premium keeps written answer on the plain fallback, 60s limit for reading-passage
- `49b16f8` Reading short answer: fix review count cut to auto-marked questions; no marking prompt on plans without it; end-to-end and page/server parity tests
- `5da94ea` Premium copy: response rewrite, model response, written reading answers; reading results redesigned as a hero plus passage beside feedback
- `bfc2e24` Reading: one AI-marked short written answer for Premium (Elementary and up)
- `1889486` Writing feedback: two-column layout on wide screens
- `8fae656` Reading comprehension: true/false/not given, evidence, order, match, gap-fill styles and varied text types incl. poems
- `20f3d9a` Sentence-length check no longer fails feedback on the last attempt; give the grading function 60 seconds
- `7b5c78e` Ask for a fuller model response, part by part
- `41c5585` Age-appropriate writing frameworks, a named reading strategy per age band, and a word-building trick for vocabulary
- `0872c4e` Drop a suggested rewrite that restates the student's own wording instead of failing the whole feedback
- `8ea3c65` Fix ambiguous column names in the usage-counting function
- `634de8d` Count OpenAI usage per day and email the owner when a day's spend passes a level

## 2026-10-04

- `e4eb4c8` Lengthen the five exam articles (NAPLAN, SATs, 11+, GCSE, Common Core) with checked detail
- `d4ca610` Articles: shorter meta descriptions
- `6b2e51d` Articles: exact NAPLAN and SATs details from the published sources, US spelling
- `a71e833` Add twelve articles for parents and an articles hub
- `5a0db43` Redeploy to pick up OPENAI_MODEL=gpt-5.4-mini
- `1d5f8d2` Model response length: allow for models writing short, ask in sentences
- `121f4b2` Let a signed-in admin run the quality check by hand
- `6d0bf90` Quality check can run on another model (?model=) and list available models, without changing production
- `5a7e343` Response revised, model response with framework labels, exam bands on writing objectives only
- `d6bcf94` Add three landing pages; remove internal utm tags from guide and worksheet links
- `3a54ad7` Calibrate writing feedback to the real length: score/band caps, honest reason, faithful corrected story
- `a053482` Add eight Australian worksheets (Years 3 to 6) as a third country
- `dd6c99d` Send failed passage checks to Sentry (NODE-8)
- `2214718` Worksheets: stop multiple-choice answers being guessable by length, and mirror order steps in answer keys
- `5390bfc` Add eight US worksheets (Grades 3 to 6) and make worksheets country-aware

## 2026-10-03

- `fd214e4` Add the Pinterest website-claim tag to the homepage
- `f819a07` Publish nine more reading worksheets after a full review and fact-check
- `50f7115` Free printable reading worksheets for UK Years 3 to 6

## 2026-10-02

- `c1fa761` Guides: use small flag images instead of flag emoji (which show as GB/US letters on Windows)
- `2daecbe` Relax two length rules a little: sentence length may overshoot the age cap by 2 words, and a very short piece's corrected story may grow more
- `d5e72ad` Fix the quality check: patterns damaged by hidden control characters never matched, so pieces that a customer would receive were reported as failed
- `d218f75` Weekly quality check: a time budget so a run always finishes and saves before the host's 60-second limit
- `ec7d6e7` Add Guides to the main menu
- `89cbf3f` Add the Google Search Console verification tag to the homepage
- `e22b67f` Mobile best practice: comparison table as compact cards, slim header, 44px touch targets, no sideways scrolling
- `0333060` Prompt generator: keep personal and imaginary topics out of facts, opinions and formal letters; smoother wording
- `aeb2a9f` Add the free writing-prompt generator at /learn/prompts/
- `0359df6` Add /learn/ parent guides: a plain-English page for every year group in every region, built from the app's own curriculum data
- `71e8e18` Weekly quality check now retries like a real customer's piece and reports both numbers

## 2026-10-01

- `b798345` Fixes found by the first weekly quality run: worked example for the second step, and no false alarm on inflected words
- `5ac8aad` Update the vercel.json test for the weekly quality-check schedule
- `c686c76` Weekly marking-quality check: sample pieces through the real prompt and validator, one summary row a week
- `bc8e191` Give every plan the corrected story on writing feedback, not just Premium
- `45c9f28` Friendlier curriculum labels: country first, official name second
- `b49d0d1` In-app feedback comments flow into the backlog; dashboard shows three cards in a row
- `da6e314` Premium: full corrected rewrite of the student's story, and more highlights for longer pieces
- `2ad0791` Premium second step: must be specific, quote the student's own words, and never use an analogy

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-09-30

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `35e263e` Add a full billing journey test: Free to Core to Premium, failed payment, recovery, cancel
- `eab0fc8` Add Forgot password, and a choose-a-new-password screen
- `53bce37` Redeploy so the email skip list change takes effect
- `3313528` Use the Tokyo PO box as the postal address in every email
- `f9fe3af` Add an email skip list, and switch customer emails on
- `8fe109e` Limit feedback to relevant emails, fix what broader testing found, and recover safely from failed payments
- `b9ae7e2` Set Premium to 15.99 a month
- `7f689f3` Build the Core, Premium and billing emails, and branded sign-in emails
- `7dab3c4` Name the week's focus skills in the Free weekly summary
- `c2152fe` Ask 'Was this email useful?' only on the welcome and weekly emails
- `8931621` Pace the daily email run and allow it 60 seconds
- `f7768d4` Add an owner-only action that sends test copies of every Free email
- `d4c6a69` Redeploy so the postal address setting takes effect
- `608f7da` Redeploy so the new email settings take effect
- `f06705e` Log each daily email run so a dry run can be checked from the deployment logs
- `c7b176c` Build the Free-plan emails, unsubscribe, and a feedback form that feeds the backlog
- `b1f6f9f` Add the branded email template every LiteracyLab AI email will use

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-09-29

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `6839045` Add analytics to the legal pages, key conversion events, and a privacy section
- `b15a765` Fix the progress chart being a flat 50% line for everyone
- `fe1dfca` Stop the admin plan page saying it is billed via Stripe
- `7dc56db` Make the Premium second step a real next level, not a gimmick
- `d7e2ad1` Give a fresh set of words on every new vocabulary quiz
- `72a08aa` Stop reading exam scoring saying not attempted or giving writing advice
- `c2cc4e7` Explain reading answers through the learner's interest, and speak to them as you
- `0e89284` Fix 0-correct reading feedback failures and split passages into paragraphs
- `74cd2c2` Move the vocabulary bank into its own workspace tab, for Core and Premium
- `c65e9e5` Make reading passages and writing prompts harder for every age group
- `70e4c94` Refresh CHANGELOG.md with the latest commits
- `d29e92c` Fix plan dead ends in the app and guard the pricing copy against drift
- `d0e387a` Stop plan leaks on the server and add a full plan-by-plan test matrix
- `48bb238` Refresh CHANGELOG.md with the latest commits
- `4a0652e` Make Premium worth the upgrade, rotate interests, add a per-question reading review
- `93b5df2` Make Manage profile and Manage plan their own pages; make the essay timer real
- `50e7147` Fix exam-technique failures at the root and stop one bad spelling entry sinking feedback
- `c068ddb` Replace flag emoji with real flag images so they render on Windows
- `6876538` Stop the model silently skipping exam-technique objectives

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-09-28

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `3267d7f` Fix reading-exercise white space, show the missing overall score, personalise titles, highlight what changed in "revised" text
- `dc692ba` Fix a production crash: stale grading result landing after the student switched exercises
- `79d60f7` Add an internal CHANGELOG.md, generated from git history
- `2b2c776` Widen Workspace layout, add an Account menu, grow reading passages to 5 questions, and fix stale marketing copy
- `39ebb61` Show more glow/grow highlights where the piece supports it; remove the "what will you try next time?" prompt
- `79c441d` Add Google Analytics (GA4) with a consent-gated cookie banner
- `b4573d5` Stop theming prompts on interest; ground framework tip in the student's own writing; fix look-alike-character validation gap
- `0c1c9fd` Homepage: fix broken mobile nav, reorder for orientation before persuasion, remove dead CSS
- `c9b92f9` Be honest when a piece has more than 8 spelling/grammar errors
- `1f913cd` Add a dedicated, always-shown spelling and grammar check to writing feedback
- `d8e22be` Workspace: single-column review after submission, no more duplicated text
- `16884ba` SEO/GEO fixes: remove stale copy, add social preview image, welcome AI crawlers
- `2e88fb7` Restructure the Parent and Student Dashboard into Snapshot / Learning activity / Account
- `baff577` Workspace UX fixes: keep state across navigation, remove dead cards, add a whole-piece score

## 2026-09-27

- `431d1ef` Pick the writing framework by the piece's actual genre, not the student's age
- `02c715f` Vocabulary: inline definitions with a usage example, and a self-test quiz
- `baa0767` Teach a named writing framework alongside every writing submission's feedback

## 2026-09-26

- `7672f8b` Remove prototype notices and the governing-law placeholder after legal review
- `28f9ada` New letter-tiles logo, favicon, and redirect away from the GitHub Pages copy

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-09-25

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `5b1125d` Close direct table access; pause extra learners after a downgrade
- `9dd27cf` Test every pricing-table promise against the real endpoints, per plan
- `05a66f2` Turn on Sentry, and make it deliver reliably without children's writing
- `b5ce6c2` Show prices in each visitor's local currency

## 2026-09-23

- `04d72e5` Move to literacylabai.com
- `6b77d36` Load Sentry from its real CDN, async; remove test marker
- `afbd6e3` Create SANDBOX-TEST.md
- `390fff1` Split pricing into three tiers and build what they actually sell

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-09-22

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `40c7342` Fix bullets splitting into columns when they contain inline markup
- `4f87af0` Fix copy errors and surface features the page never mentioned
- `981e221` Sell the personalisation mechanism, not a list of topics
- `619dd42` Add four missing FAQs, including the biggest unanswered objection
- `fb1c04a` Fix tooltip edge clipping with CSS after the JS clamp proved unverifiable
- `8bd570e` Fix three mobile layout defects exposed by the viewport fix
- `6c54dde` Fix the app rendering zoomed-out on every mobile device
- `fa47e61` Add real trust content instead of fabricated testimonials
- `82fe58c` Add the technical SEO/GEO layer the site was missing entirely
- `85b1b62` Fix a silent ThumbsFeedback save failure, and capture why on thumbs-down
- `c5598b2` Strengthen the zero-score reading fabrication fix with a hard check
- `e1847e8` Fix reading feedback fabricating a correct answer on an all-wrong attempt
- `97670f5` Add tooltips across the dashboard, not just the progress chart

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-09-21

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `071eabe` Add more gridlines and hover tooltips to the progress timeline chart
- `7ad278f` Fix clipped rightmost date label on the progress timeline chart
- `31b18ec` Add standard protective clauses to Terms; make AI-drafting limits explicit
- `001f69c` Fix failed deploy: merge endpoints to stay under Vercel's 12-function cap
- `40edacf` Build real account deletion/export, and align legal docs with reality
- `d77c742` Give every avatar a truly unique icon and drop the color variation
- `9e406f0` Simplify avatar picker copy to a single label
- `56f291b` Give the 50 avatars far more icon variety, de-emphasizing color
- `ccfc7c3` Add 50 preset icon avatars instead of photo uploads
- `289572a` Add a regression test suite and extract testable pure logic
- `273fe18` Add progress time series and a league ladder to peer comparison
- `c9d4e0f` Add anonymous peer comparison: how a learner ranks vs same country+year
- `43ba3a8` Fix character cap shrinking for an older grade at a tier boundary
- `cdc3156` Make writing word/character limits syllabus-based per country and grade
- `5a63daf` Broaden the formal-tone fix and fix a double-punctuation splice glitch
- `bdb7010` Fix casual first-person asides leaking into formal essay revisions
- `0fd021f` Broaden the revision-duplication check to the whole story, not just adjacent text
- `dd3820e` Fix "Your story, revised" duplicating the previous sentence
- `d3b1d5d` Show the student's whole story rewritten, not just a note beside it
- `19283dc` Make the rate limit configurable via env vars
- `60dc75d` Remove the temporary curriculum audit endpoint
- `86d2032` Temporary: add curriculum audit endpoint to verify every country/grade combination
- `3790d3b` Remove temporary step-tracking diagnostic
- `fc6bf8c` Add temporary step tracking to bisect the profile-load crash
- `5dcdc85` Rename reportError helper to logAppError
- `f3fa0f6` Wire up multi-child UI, Sentry frontend, Grow revisions, and the new logo
- `39d4b50` Add rate limiting and multi-child support (backend)
- `582f342` Make Grow suggestions concrete by rewriting the student's own sentence
- `ce0cfac` Update the brand mark to the user-provided logo design
- `3d239bd` Add error monitoring (Sentry)

## 2026-09-20

- `2aaee96` Close the same race condition on grading a submission
- `8b5a7a2` Close the usage-cap race condition on prompt/passage generation
- `9e2363b` Fix Pro accounts seeing "1 of 999 Free Monthly Submissions Used"
- `8022498` Wire up the dead "Read prompt aloud" button for Early Years
- `62fd529` Fix Sign Out and Upgrade to Pro being completely inaccessible on mobile
- `069fa75` Fix the mastery progress dashboard being completely broken
- `f93e1e6` Fix dashboard stat tiles counting the wrong kind of submission
- `fd082db` Fix age-inappropriate "College / Exam Prep" interest defaulting
- `d769bfd` Stop auto-generating (and billing) on every tier/exercise-type switch
- `bcf4d84` Disable the writing textarea once feedback is shown
- `74d6e81` Fix credit-burning tab switches and harden child-profile lookups
- `05e21c3` Fix the real cause of repeated feedback validation failures
- `8652d53` Add annotated feedback and commitment follow-through
- `e8b0e78` Loosen exact target-name matching and add a 3rd feedback generation attempt
- `6b7de50` Surface the actual validation issue when feedback generation fails
- `92bb826` Fix Pro/admin accounts being incorrectly locked out of submissions
- `b62a5df` Temporary debug output on the writing-locked card to diagnose a plan/cap mismatch

## 2026-09-19

- `31cc098` Fix header/mobile banner still showing "Free Plan" for Pro accounts
- `8839da5` Add real Stripe billing for the Pro subscription
- `1936f1b` Add an admin email bypass for the monthly submission cap
- `9cc788b` Rebrand the whole site to the Trusted Advisor design system

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-09-18

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `a06b473` Generate writing prompts with AI instead of one fixed prompt per tier
- `954686b` Generate reading passages with AI instead of a small fixed bank
- `0a61aa9` Wire up random passage selection; fix Pro upsell overclaims
- `152afd4` Expand reading passage bank from 1 to 3 passages per tier
- `2de5988` Add grade_label to the canonical Supabase schema file
- `61e1bd7` Map Canada, UAE/GCC, Singapore and Global ESL to real standards
- `fafd9fd` Add full per-year UK and US curriculum mapping; fix a UK citation error
- `fde0eef` Add full per-year Australian Curriculum mapping and per-grade mastery
- `2bb199b` Add real Australian Curriculum mapping and real per-skill mastery tracking
- `ae5bdb2` Switch AI provider back to OpenAI now that the account is funded
- `03860a1` Show friendly errors instead of raw provider text when AI calls fail
- `07b65d3` Switch AI provider from OpenAI to Google Gemini
- `b310d0f` Add deterministic QA validation for AI feedback with retry-and-correct
- `edc9a04` Switch AI provider from Anthropic to OpenAI
- `4207d30` Differentiate all 3 confidence levels, extend motivation to reading

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-09-17

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `c85af10` Make interests age- and country-targeted instead of one static list
- `40a6bb0` Force first-time setup before workspace access
- `75dd8f6` Wire in Supabase project URL and anon key

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-09-16

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `0573cb8` Add real backend: auth, database, usage-cap enforcement, and LLM feedback
- `e7c65ce` Split confidence by skill, add commitment prompt over satisfaction rating
- `79975f3` Fix stale copy left over from earlier renames and the reading-mode launch
- `efe9dc8` Add "not just a chatbot" section and map US to Common Core/AP
- `9cc2582` Map UK mastery targets to real DfE and AQA syllabus references
- `e7fffb8` Capture confidence and motivation, add reading comprehension mode
- `39d1156` Add 7-region curriculum coverage, Glows/Grows framework, and cost guardrails

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-09-15

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `f0e183a` Fix hero line-break class and a stale internal FAQ link on the landing page
- `0a73788` Rebrand to Mastery Catalyst identity
- `b6bce5f` Rebrand to Trusted Catalyst identity; add Terms, Privacy, and FAQ
- `d1e040a` Add Linear-inspired marketing landing page
- `419c30a` Explain growth tip and micro-mission through the student's interest

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
## 2026-09-14

- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
- `971e4df` Add LiteracyLab AI interactive prototype

- `bf4eddd` Vocabulary tab: gold left stripe on both top panels
- `ae4be0a` Vocabulary tab: Word Dash panel matches the word bank panel
