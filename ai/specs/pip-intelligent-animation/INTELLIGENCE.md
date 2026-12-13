# Conversation service and educational tools

## Scope and dependencies

Slices 08, 09, 12 and 13 extend the existing authenticated Pip conversation routes. Apply the learning preferences migration before running the API. The service uses the household session, active child cookie, parent opt-ins, conversation store and the arithmetic lesson contract. No new package, browser credential, public model endpoint or MCP server is needed.

## Turn handling

1. The server checks household ownership, active profile and the child's preferences. Manual chat remains available during a dismissal. Automatic triggers also require an eligible preset, allowed frequency window after dismissal, full motion and the corresponding check-in or celebration settings.
2. Quick replies and starts use the catalog. Free text requires the separate parent-confirmed typing option. The API takes one short note **or** a known quick-reply ID. A child cannot submit Pip's side of a conversation.
3. Local checks prioritize distress, private data and unsafe requests, including on the last turn. Serious danger gets a trusted-adult message. Sensitive and unrecognized notes are represented by `[not kept]` in saved transcripts. Valid arithmetic requests are stored as an operation and operands. Teaching never changes game attempts, progress or stars.
4. A local tool can explain arithmetic, teach with a validated lesson, provide practice, suggest a strategy for the most recent active game, use this child's earned stars, recommend an activity, offer a break, or share an approved fact, joke, riddle or story. The helper only knows public game strategies. The ordinary Hint button remains responsible for recorded game hints.
5. When additional conversation is allowed, a model can choose a typed tool or send a short English response. Its input is a normalized question from a restricted vocabulary, the reading band and an optional approved topic from this chat. The API never supplies account or profile identifiers, names, exact age, transcripts, scores, answers or game events to the model. The model has no database or URL arguments. Direct in-process functions keep permission checks and the limited tool vocabulary in one place.
6. The decoder rejects duplicate or unknown fields, unrecognized tools, unsupported expressions, unapproved words, private requests, links, executable text and out-of-range operands. Generated messages have a limit of 80 characters for Sprout and 140 for Scout. Only application code creates quick replies and actions. The response adds `animation`, `intent` and optional `instructionalVisualization` to the existing turn. The browser validates lesson data again.
7. A fresh parent and child eligibility query precedes model use. Settings are checked again after model work, and the transaction checks the conversation and preferences version before appending. Without saved history, server-issued conversation IDs expire in memory after 15 minutes. Both modes stop after four Pip lines. Only the turn count and a bounded educational topic are held in conversation memory.

## Operator configuration

**Real model traffic is disabled by default.** No credential or approval flag is shipped. A verified parent must confirm free text and AI for that child. Keep the server switch off until the service owner has reviewed children's privacy, consent adequacy, provider age eligibility, data handling, safety testing and retention policy. Parent password confirmation and API configuration are technical controls. They do not establish legal compliance.

Configure the API process through its secret store. The included adapter expects a reviewed HTTPS JSON chat-completions gateway supporting non-retained requests, a single completed response and token usage reporting.

| Environment key | Meaning |
| --- | --- |
| `Pip__AI__Enabled` | Explicit server opt-in, default false |
| `Pip__AI__PrivacyReviewApproved` | Separate operational review gate, default false |
| `Pip__AI__Endpoint` | Full approved HTTPS endpoint without URL credentials, query or fragment |
| `Pip__AI__ApiKey` | Bearer secret held by the API process |
| `Pip__AI__Model` | Gateway model route |
| `Pip__AI__MaxTokens` | Completion allowance from 64 to 256, default 128 |
| `Pip__AI__RequestsPerMinute` | Per-profile model request limit from 1 to 8, default 4 |
| `Pip__AI__TimeoutSeconds` | Deadline from 1 to 10 seconds, default 5 |

The adapter sets `store` to false, disables redirects and cookies, limits the reply to 16 KiB and propagates cancellation. The provider must independently satisfy the reviewed data policy. Replace `IPipLanguageModel` in server registration to use a different protocol. Keep output validation, budgeting and authorization in the service.

A bounded cache holds validated directives for up to ten minutes, keyed by profile, reading band, topic and a digest of the normalized request. Personal progress is computed locally after lookup. The existing per-IP chat limit also applies. The API logs aggregate event types for cache hits, exhausted budgets, outages and returned token counts. No model exception body, message or child identifier is logged by these components. Rate limits, temporary sessions and the cache are process-local. Use shared coordination or consistent routing before scaling across API replicas.

## Files and acceptance checks

- `src/api/src/PipQuiz.Api/Pip/PipEndpoints.cs`, `PipServiceCollectionExtensions.cs` and `PipProgressSnapshot.cs` integrate authorization, registration, context and structured turns.
- `Script/PipCatalog.cs` and `Script/PipKeyword.cs` provide local responses and classifications.
- `Intelligence/PipChatSessions.cs`, `PipDialogue.cs`, `PipTextPolicy.cs`, `PipEducation.cs`, `PipLanguageModel.cs` and `PipModelBroker.cs` separate policy, tools, short-lived state and provider calls.
- `src/api/tests/PipQuiz.Api.Tests/Pip/PipIntelligenceTests.cs` covers local and moderated replies, consent gates, teaching accuracy, prompt and output rejection, active profile isolation, budgets, caching, wire format, cancellation, outages, redaction and turn limits.

From `src/api`, run `dotnet test --filter 'FullyQualifiedName~PipQuiz.Api.Tests.Pip.'`. The local run passed 72 tests using disposable PostgreSQL, fake model responses and an in-memory HTTP handler. No live model traffic or external safety review was performed. Language support is deliberately narrow. Pattern detection and vocabulary restrictions can miss unsafe meanings and reject benign questions. Unknown or rejected model responses fall back to a catalog line. Model-generated facts and stories still need production safety and accuracy evaluation.
