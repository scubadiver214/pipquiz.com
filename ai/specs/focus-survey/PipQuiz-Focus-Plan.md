# PipQuiz | Measuring progress in focus and skills

**Implementation plan for VS Code and GPT-6.3** · Pilot specification 1.1 · December 2026

## Required family flow

**Every time a parent adds a child, invite that child to establish their own baseline.** This applies to the first profile during signup and every later addition. A parent sets up the session and passes the device to the named child. The child starts the game and answers independently. The first valid completed result becomes that child’s dated starting score immediately. Show it in **Account → Children → Focus & Growth**, accessible from the site header.

Use that result to suggest existing PipQuiz games that exercise the relevant skills. Later independent check-ins show how performance changes. Practice points, time played and hints never alter the original baseline.

## The product decision

Start with **Pip’s Star Watch**, a short, optional, repeatable game. Answer one question for a parent first. **When my child plays the same kind of round, do they still catch the right shapes near the end, and how often do they tap the other shapes?** Show each child’s own starting results and subsequent check-ins. Keep skills such as addition on their own charts.

A 90-second game can show what happened during those 90 seconds. It cannot establish a child’s maximum attention span, diagnose a condition, or show that PipQuiz caused a change. There is no credible conversion from taps to minutes of everyday attention. Give parents evidence they can inspect, then validate any broader claim separately.

The first engineering milestone is a working, private, **synthetic-data demonstration** of signup, the handoff, recommended games, scoring and the parent chart. It lets the team test whether the information is useful before collecting data from children.

## Start in VS Code

Open the existing PipQuiz repository. Add this file to the assistant’s context, or extract the companion ZIP in a development-only directory outside all public asset folders and open its `START-HERE.md`. Select GPT-6.3 if available in your editor. Paste the following request.

```text
Act as PipQuiz’s technical architect, educator and implementation engineer. Read PipQuiz-Focus-Plan.md in full. If supplied, read the companion contracts, QA plan and reference fixtures. Treat the project’s actual source and instructions as authoritative for integration details.

Complete milestones 0 and 1 only. Inspect the existing repository first. Cite real paths for the parent/child authorization boundary, one game-to-dashboard data flow, consent/deletion, feature flags and tests. Locate signup, every add-child path, the desktop and mobile header, Account, child mode and the games catalog. List verified facts separately from assumptions. Write a short integration decision record. Then implement a local, off-by-default synthetic demonstration in the existing stack with a pure scorer, deterministic fixtures, an accessible parent chart and tests. Demonstrate a new parent creating two profiles. Show a separate CTA immediately after each successful save. Defer one, then hand off the device for the other child to start and complete the check-in. Show the first valid result as the fixed personal baseline, suggest suitable games and show the independent check-in history. Verify that a sibling, parent demo or game score cannot set or change the baseline. Include the header and Account entry points. Use the numbers, date windows, exclusions and mixed-result examples in this plan. If an authenticated parent area is missing, use an isolated development story or test harness. Do not expose a public route.

Preserve unrelated changes. Do not install a new framework, collect or import real data, change production configuration, deploy, run live migrations, send emails or call an AI service with child information. Use only project-local checks. Report files changed, actual test results, any skipped checks, discrepancies, and the smallest next milestone. Do not claim that the game measures attention span in minutes.
```

## 1. The family experience

### Signup, header and Account

| Entry point | Required behavior |
| --- | --- |
| Signup, after a successful child save | Show a prominent, personalized invitation before the ordinary game selection. A signup without a child first shows **Add a child**. No assessment starts automatically. |
| Account → Children → Add child | Run the same invitation after every new child is saved, even if another child already has a baseline. If several children are added together, show one named action per child and preserve each pending invitation. |
| Signed-in site header | Add **Focus & Growth** to desktop navigation and the mobile menu. A discreet count can show pending starts to the authenticated parent. Open the child picker if needed, otherwise that child’s Account section. Keep names and scores out of the shared header. |
| Parent Account page | Each child has a card with avatar, name, current status, personal baseline date, next due date, suggested games and a primary action. Show **Start first check-in**, **Try again on [date]**, **View progress** or **Start next check-in** according to state. |
| Child mode | Show only the active child’s invitation and game choices. Require the usual parent gate before returning to family reports, settings or sibling selection. Hide the parent header during a scored round. |
| Existing families | Surface one pending first check-in for each child without a valid result. Preserve previous game history separately. Reopening a profile, editing a name or refreshing the page never creates another invitation. |

**Example after a successful save**

> **Sam’s profile is ready!**
>
> Is Sam with you? Pass the device to Sam for a short game with Pip. Sam’s first round will give you a starting point for tracking progress and help us suggest games to practice.
>
> **Start Sam’s first check-in** · **Do this later** · **Add another child**

The parent can defer the invitation without losing it. Keep it on the child’s Account card and make it reachable through the header. When that profile next opens for play, offer once before the game picker if authorized. Respect dismissal for the rest of that visit. Never block ordinary play. An explicit opt-out suppresses reminders for that child. Re-enabling tracking goes through the parent settings flow.

Offer this flow for every child under the released feature. During an age-limited pilot, show an honest availability message for a child without a supported version. Offer normal games, then prompt that child when an appropriate version becomes available. Never substitute a sibling’s assessment or run a version intended for another age group.

### Parent-to-child handoff

1. Confirm the saved child’s name and avatar, explain data use and obtain the required parent authorization for that child. The parent may preview a separate unscored example.
2. Show **“Please pass the device to Sam. Let Sam choose when to tap. You can help with the controls before the game starts.”** Leave parent mode and lock its navigation. Do not start a timer on the parent’s click.
3. On the child screen show the same avatar, read aloud **“Hi Sam! Ready to play?”** when audio is enabled, and offer **I’m ready** and **Maybe later**. A wrong-profile option returns through the parent gate. Only the active child can initiate practice and the scored round in child mode.
4. Record the first complete, independent, technically valid round. Demos, parent-entered scores, warm-up trials, reported coaching, breaks and interrupted runs cannot create the baseline. If assistance is needed, switch to practice and leave the first-check-in action pending for another eligible day.
5. Thank the child, then offer a recommended game or all games. Unlock the parent chart only after the parent returns through the existing gate. A browser can enforce the handoff and permissions, but cannot verify who physically tapped. Do not use biometric surveillance.

**Example with siblings** — Sam takes the first check-in while Ava is away. Sam’s card now shows **View progress** and a dated result. Ava’s still shows **Start Ava’s first check-in**. A parent can reopen Ava’s invitation on a different device without repeating Sam’s setup.

**Pip’s introduction**

> Tap the star. Let the moon go by. Let’s try a few together!

Show one example of each with a large target, a visual explanation and optional prerecorded narration. Preserve the user’s Pip, audio and reduced-motion settings. If Pip is off, show the same instructions without the character. Use shapes recognizable without color or reading. Offer “Try it” and “Maybe later.” At the end say “Thanks for playing!” Never display a rank, deficit label, timer pressure or lost streak.

### Use the same conditions each time

These are **pilot design choices**. The cited research does not validate these timings, age bands, cutoffs or scoring rules for PipQuiz.

| Decision | First pilot |
| --- | --- |
| Audience | Design for ages 4–10. Start with one version for ages 6–8 to test comprehension and difficulty. Prototype ages 4–5 and 9–10 separately after review. Use the existing parent-provided band when available. |
| Warm-up | Six unscored examples, three of each shape. Catch at least two stars and skip at least two moons. If needed, demonstrate again and repeat once. Then offer ordinary play with no score or negative message. |
| Check-in | 40 opportunities at a fixed 2.25 seconds each. Each picture is active for 1.8 seconds followed by a 0.45-second blank. The scored portion lasts 90 seconds. The introduction and practice take extra time. |
| Balance | Each 45-second half contains ten stars and ten moons in a varied order. Rotate reviewed orders with comparable runs and transitions. No adaptive difficulty, faster pacing or hints during the check-in. |
| Input | One large stationary response area or equivalent key. Count only the first new press in a slot. Ignore held keys, synthetic repeats, blank-period taps and double input. A stop control is always available. |
| Pip | Demonstrate before the timer and encourage afterward. Suspend tutoring, idle prompts, celebration effects, other narration and chat during scored play. Restore the previous settings on every exit. |
| Breaks | A child can stop or take a break anytime. Resume as practice if desired. An interrupted round receives no result. Never infer inattention from a hidden tab or a long pause. |

A full accessible alternative may need different stimuli or timing. Offer ordinary accessible play while developing and evaluating that option. Keep different versions separate. Never make a motor, vision, language or device barrier a low score.

### Establish a personal baseline on the first round

| Time | Parent experience | Measurement rule |
| --- | --- | --- |
| First valid child check-in | **Starting score saved** with date, stars caught and moons tapped | Freeze the first run ID immediately for this child and compatible setup. No more tests are required to establish the baseline. |
| After the first round | **Games to try** and the next check-in date | Offer an optional game that practices one observed skill. Never add its score to the check-in chart. |
| Optional early check-ins | Additional observations, for example days 4 and 7 | Permit two extra measured rounds within days 1–14, at least two calendar days apart. Three qualifying rounds support an additional pooled comparison. They never replace the first score. |
| Later check-ins | **Since the first check-in** and weekly invitations | Offer weekly, at least seven calendar days after the previous valid round. Compare the first and latest comparable round, showing both rates and dates. Individual rounds can fluctuate. |
| After three early and three recent rounds | **Three-round comparison** | Compare the first three if completed by day 14 with the latest three subsequent rounds in the last 35 days. With days 1, 4, 7, 14, 21 and 28, this additional view becomes available on day 28. |
| Missed dates | Preserve the start and history with gaps | Missing the early window disables only the additional grouped comparison for that series. A new check-in never becomes a replacement baseline. Hide stale current differences after 35 days without a valid recent result. |

Use the account’s local calendar date at issue in a fixed series time zone. Limit measured starts to one per child per day. When the early window closes use the weekly schedule. An interrupted attempt consumes the measured start that day, leaves the child’s prior results unchanged and can be offered again on a later eligible day. Warm-up alone consumes no start. No catch-up testing, score resets or best-of runs.

If setup changes, keep the original dated baseline visible in its own history and explain why a new series needs its own starting point. Access, deletion and retention rules still apply. A child who plays before completing the check-in has a baseline from the date actually tested. Never backdate it or imply it predates all practice.

### Turn each baseline into a practice plan

Inventory the actual PipQuiz catalog. Tag each game or mode with the skill it exercises, suitable ages, input options, typical duration and supported starting difficulty. Use existing games first. The examples below describe mechanics to look for. Verify real game IDs and routes before linking anything.

| Observation | Game mechanic to suggest | How to practice |
| --- | --- | --- |
| More missed stars late in the round | Visual search, pattern matching or a short sequence to finish | Begin with a short, comfortable round. Offer a slightly longer one after consistent independent success. |
| Frequent taps on moons | Wait for a cue, sort by a rule or select only matching objects | Model “pause, check, choose” and allow time to decide. |
| Missed stars throughout, few extra taps | Find a target among distinct objects | Start with fewer distractors and a generous response window. Check controls first. |
| Mixed or sparse evidence | A varied, age-appropriate game the child enjoys | Let the child choose. Avoid labeling a weakness from one check-in. |
| Separate learning need, such as number facts | A matching math or literacy game | Use the independent skill results for level selection. Star Watch cannot establish math proficiency. |

**Immediately after the baseline**, show one to three compatible games with a short reason and a **Play** button. Include **Browse all games**. For instance, “Try a matching game to practice checking each shape before choosing.” Offer practice suggestions even if the child never completes the optional early rounds. If no match exists, fall back to the real catalog without inventing a game or a claim.

**During normal games**, Pip may provide hints and adjust difficulty. Record guided and independent attempts separately. Use age-appropriate progression, give the child a choice to stop and avoid repeated drilling of the exact check-in. Keep benchmark forms separate from game content.

**At the next check-in**, use the same fixed task rules without coaching. Refresh suggestions using the latest comparable observations. Show the parent what the child practiced and what changed on the separate check-in. If both catches and moon taps rise, show the tradeoff. Decide which games to expand by studying independent outcomes, including flat or declining results. Better game scores are a practice outcome. The transfer of those skills to a new task remains a question to evaluate.

## 2. Measure what the child did

For a completed round, count a tap on a star as a hit, an untapped star as a miss, a tap on a moon as a false tap and an untapped moon as a correct skip. Store the two tapped counts per half and derive the rest from the fixed denominators. Keep counts and full precision until display.

| Parent-facing measure | Calculation | Interpretation |
| --- | --- | --- |
| Stars caught | 100 × star hits / stars shown | Higher means more targets caught. Always show moon taps alongside. |
| Moons tapped | 100 × moon taps / moons shown | Lower means more non-targets skipped. Catches rising alongside moon taps may reflect more tapping. |
| First and final 45 seconds | Repeat both rates separately for each half | Describes how performance changed during this particular task. Each half has only ten of each shape per round. |
| Since the first check-in | Latest comparable single-round rate minus first valid single-round rate, in percentage points | Keep the original date and counts visible. No delta until a second result exists. |
| Three-round comparison | Recent pooled rate minus early pooled rate, in percentage points | Descriptive change in like-for-like rounds. No attention quotient, percentile, confidence badge or diagnosis. |
| Check-in coverage | Completed, interrupted and otherwise excluded attempts by date | Helps parents see gaps and helps the team detect selection bias. Completion does not establish attention. |

Pool by summing counts first and dividing by total opportunities. Three rounds provide 60 stars and 60 moons, or 30 of each for a half. Round percentages and differences to at most one decimal place after calculating, never subtract rounded labels. A single extra star moves one round by five percentage points. Displaying counts prevents small changes from looking more precise than they are.

**Fictional example, first check-in to latest check-in**

Sam’s Sep 1 baseline is 13/20 stars (65%) and 2/20 moons (10%). On Oct 26 Sam caught 18/20 stars (90%) and tapped 3/20 moons (15%). That is five more catches and one more moon tap. Both observations matter. Sam could try a game that rewards checking a rule before choosing.

**Additional three-round comparison for the same child**

| What happened | First 3, Sep 1–7 | Latest 3, Oct 12–26 | Difference |
| --- | ---: | ---: | ---: |
| Stars caught | 42/60 (70%) | 51/60 (85%) | +15 percentage points |
| Moons tapped | 6/60 (10%) | 6/60 (10%) | 0 percentage points |
| Stars caught in first half | 24/30 (80%) | 26/30 (86.7%) | +6.7 percentage points |
| Stars caught in last half | 18/30 (60%) | 25/30 (83.3%) | +23.3 percentage points |
| Moons tapped in last half | 4/30 (13.3%) | 3/30 (10%) | −3.3 percentage points |

> Sam caught nine more stars across the latest three rounds. Seven of the extra catches came in the last 45 seconds. Sam tapped six moons in each set. Ask Sam, “What helped you remember which shape to tap?”

### What the chart must handle

- When hits and false taps both rise, say “Sam caught more stars and also tapped more moons.” Keep both measures visible. Avoid a blanket improvement message.
- When results are flat, report the counts. When a result falls, use equally neutral language. Suggest another check-in under similar conditions. Do not infer a reason, penalize the child or offer extra attempts to improve the number.
- When there are no taps or every shape is tapped in a completed round, keep the observed counts. If that round is in either comparison group, suppress change summaries and suggest checking the input and instructions. Do not silently discard extremes.
- When a child stops, the page is hidden, timing fails, outside help is reported or the runner is interrupted, mark the reason without a numeric score. Do not retrospectively erase low scores based on how they look.
- A new task version, scoring rule, age band, input method, device class, language or presentation accommodation starts a separate comparison series. Rotate approved equivalent orders within a version. Retain old series as history subject to retention. A changed order is a hypothesis of comparability to verify.

### Parent graph

Use a Cartesian line chart. The horizontal axis is actual check-in date with proportional spacing. The vertical axis stays at 0–100%. Use a solid line with circle markers for stars caught and a dashed line with diamond markers for moons tapped. Label “More stars” and “Fewer moon taps” as the respective directions. Pin the first valid point and its counts as **My starting score**. Label the latest comparable point. In the additional three-round view, shade the early and recent periods and include the dates. Show an interruption as a gap. Do not draw through missing weeks, incompatible setups or a series reset.

Default to the whole round. Let parents switch to either half, open a point by touch or keyboard for its counts, date, setup and inclusion status, or view the same results in an accessible table. Provide a short text summary and a next activity. Filters change visible points only. Label the actual dates used in the comparison even if the family filters them out. The single-round and pooled views can tell different stories. Keep the denominators visible and never switch between them without a label.

For a stand-alone reproduction use these chronological counts, each out of 20. The optional ZIP contains the exact first and second halves, sample graph and an offline report.

| 2026 date | Sep 1 | Sep 4 | Sep 7 | Sep 14 | Sep 21 | Sep 28 | Oct 5 | Oct 12 | Oct 19 | Oct 26 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Stars | 13 | 15 | 14 | 16 | 14 | gap | 16 | 17 | 16 | 18 |
| Moons | 2 | 3 | 1 | 3 | 2 | gap | 2 | 2 | 1 | 3 |

### Keep learning and attention questions separate

For a first skill, select an existing addition game if the repository has one. Offer matched, novel items at a fixed difficulty on a separate occasion. Compare correct independent first answers divided by all eligible first opportunities. Report hints before a first answer, unanswered items and guided outcomes separately so easier work or extra help cannot inflate the result. For example, show “8 of 10 addition problems solved on the first try without help, previously 6 of 10.” Restrict comparisons to the same skill, item specification and difficulty. Display the per-period counts.

Pip can teach in normal games. Track practice volume, help and lesson completions as context. Never credit longer sessions, more clicks, chat, correct math answers or days logged in as proof of sustained attention. Do not combine learning and focus measures into a weighted score.

## 3. Architecture and delivery

Use the existing application. React/TypeScript, ASP.NET Core, Aspire and PostgreSQL are working assumptions from earlier planning. No current checkout was available to verify them. Fit the plan to actual routes, authentication, migrations and testing conventions. One module within the existing application is sufficient.

| Component | Responsibility |
| --- | --- |
| Signup, navigation and Account | Subscribe to successful profile creation. Return one invitation per authorized child. Share the same server state across the header, Account and child launcher. |
| Games catalog | Resolve skill tags to eligible games, rank by fit, log practice separately and link back to the next due check-in. |
| Parent preferences and authorization | Enforce account ownership, feature permission, consent state, access to summaries, withdrawal, export and deletion server-side. Child play access must never unlock the parent area. |
| Check-in scheduler | Decide if a check-in is due, assign a reviewed form and comparison series, issue an expiring single-use run ID and enforce the day limit transactionally. |
| Client runner | Use a monotonic clock, preloaded assets, local input capture and a cancellable state machine. Avoid a network request per shape. Stop on timing loss. |
| Server scorer | Rebuild the assigned sequence, validate the bounded submission, count hits and false taps per half, and commit exactly once. Never trust client-supplied totals or ownership. |
| Data store | Store the series, minimal authorization reference, dated run state, immutable protocol and scoring versions, form ID, four counts and any exclusion reason. Derive comparisons deterministically. |
| Parent report | Return authorized summary, sample sizes, dates, exclusions and counts. Generate explanatory sentences from rules with no AI dependency. |

### How a result reaches the chart

After the parent opts in, the server checks eligibility. The child practices, then the server issues a run. The client submits the completed round once. The server validates the submission and saves a summary for the parent chart. The child receives an acknowledgement only. Use an idempotency key on issue and completion, reject conflicting retries, and test simultaneous tabs. On a network failure, retry the same in-memory submission while the grant is active. Never invent a result after refresh.

### Child privacy

Begin with synthetic profiles. Before inviting families, map actual data flows, review applicable child-privacy requirements including US COPPA with qualified counsel, and confirm direct notice and verifiable parental consent where required. A signed-in parent or a checkbox alone should not be assumed sufficient. Give parents access, withdrawal and deletion controls. Minimize collection and document a justified retention schedule. Use no camera, audio recording, gaze tracking, digital fingerprint, free-text health notes, third-party trackers, replay tools or model calls. Keep raw timing inputs out of persistent storage and logs. Disable optional email integration by default.

### Delivery sequence

| Milestone | Depends on | Exit test |
| --- | --- | --- |
| 0. Discover the repository | Existing checkout | A short decision record maps signup, all child creation paths, header, Account, actual catalog entries, an actual game save, profile authorization, parent reporting, Pip interventions, test commands and privacy gaps to paths. |
| 1. Demonstrate the report | 0 | A two-child demo shows per-child CTAs, handoff, the original 13/20 and 2/20 baseline and game suggestions. The secondary chart, accessible table and pure scorer reproduce 42/60 to 51/60, 6/60 unchanged, both halves, an interrupted date and a mixed result. No live child data. |
| 2. Build the child experience | 1 | A locked child-mode handoff and offline runner pass deterministic clock, practice, stop, focus loss, audio and input tests. Scored play never triggers teaching. Test on tablet and keyboard. |
| 3. Add secure storage | 0–2 | In an isolated test database, profile-save retries produce one invitation and the first valid run locks one baseline per child and series. Result retries create one result, cross-family reads and writes fail, withdrawal blocks a late submission and deletion removes derived data. |
| 4. Connect the two experiences | 2–3 | A two-child synthetic family signs up, defers one invitation, follows a recommended game link, returns through the header and completes weekly follow-ups using a controlled clock. The authorized dashboard exactly matches the fixture. Switching profiles leaks no cached data. |
| 5. Pilot and evaluate | 4 plus privacy and educator review | Consenting families can opt out, explain what the chart means, and finish without pressure. Review repeatability and alternative forms before expanding access. |
| 6. Expand skills and ages | 5 for each relevant version | One matched independent skill measure, then separately calibrated age variants. Publish only the interpretations supported by each evaluation. |

Keep each change behind a default-off flag. Disabling collection must preserve parents’ ability to inspect and delete retained data. Roll back by disabling new runs, cancelling active grants and stopping invitations. Never drop history as a rollback shortcut.

## 4. Build evidence in stages

1. **Can children understand it?** As a planning estimate, observe 6–10 consenting families in the first band using a few representative devices. Watch for confusion, frustration, fatigue and unreachable controls. Ask parents to explain a rising, mixed and interrupted chart in their own words. Fix barriers first. This stage is for usability.
2. **Is it repeatable?** With an assessment specialist, design a larger repeatability study sized for precision. Counterbalance form order, check early practice gains, difficulty, floor and ceiling effects, missing sessions and device differences. Estimate within-child variation, agreement across alternate forms and uncertainty for three-round changes. If ordinary variation overwhelms the intended change, revise the task or aggregate more observations before making stronger statements.
3. **Does it extend beyond this game?** Use an independent, age-appropriate, licensed measure or new task with different stimuli that PipQuiz never rehearses. Optionally ask parents a separate, concrete question about a consistent offline activity, such as how many reminders were needed to finish a familiar puzzle. Keep the answer optional and separate from the score. Parent reports alone cannot establish transfer.
4. **Did PipQuiz cause the difference?** Before making effectiveness claims, preregister an adequately powered study with a comparable active control, equal check-in exposure, independent outcomes, follow-up, planned handling of missing data and appropriate research oversight. Compare changes between groups and report uncertainty, including null findings. An individual trend chart cannot answer this question.

If families specifically want a duration measure, later test separate, standardized longer rounds and report observed performance by elapsed block. A child completing a three-minute round has demonstrated performance on that three-minute task. No maximum can be inferred. Do not extend play until a child fails.

### Evidence behind the design

- [Clark et al. (2023), Psychological Assessment](https://pubmed.ncbi.nlm.nih.gov/36633982/) examined age-tailored tasks and distinguished response inhibition from sustained attention. Their evidence applies to their instruments.
- [Zabel et al. (2009), The Clinical Neuropsychologist](https://pubmed.ncbi.nlm.nih.gov/19452302/) reported substantial variability on repeat computerized attention testing in children. This motivates caution about individual changes.
- [Slattery et al. (2022), Neuroscience & Biobehavioral Reviews](https://pubmed.ncbi.nlm.nih.gov/35337900/) found limited evidence of broader benefit from cognitive attention training. The distinction between task gains and everyday outcomes matters.
- [National Center on Intensive Intervention, academic progress monitoring](https://intensiveintervention.org/resource/academic-progress-monitoring-tools-chart) provides a useful framework for checking reliability, validity, sensitivity, alternate forms and bias. It does not endorse Star Watch.
- [What Works Clearinghouse, Procedures and Standards Handbook v5.0](https://ies.ed.gov/ncee/wwc/Docs/referenceresources/Final_WWC-HandbookVer5.0-0-508.pdf) informs the choice of independent outcomes for a future study.
- [FTC COPPA guidance](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions) and [16 CFR Part 312](https://www.law.cornell.edu/cfr/text/16/part-312) inform the privacy review. [The FTC’s Lumosity case](https://www.ftc.gov/news-events/news/press-releases/2016/01/lumosity-pay-2-million-settle-ftc-deceptive-advertising-charges-its-brain-training-program) illustrates why real-world benefit claims require supporting evidence.

**Success for the first release** means a parent can see what changed, how many observations support the comparison, what remains uncertain and one encouraging activity to try next. A valid report can show improvement, no visible change or a decline.
