# PipQuiz — Pip Intelligent Animated Learning Companion

## 1. Objective

Design and implement an intelligent, context-aware, animated learning companion named **Pip** for PipQuiz.com.

Pip should behave similarly to Microsoft's Clippy, but with modern AI capabilities, educational intelligence, contextual awareness, interactive animations, and an age-appropriate personality.

Pip should become a recognizable friend, tutor, coach, and learning companion throughout the PipQuiz platform.

Pip must be capable of:

- Observing gameplay and user interactions.
- Recognizing when a child is struggling.
- Offering contextual clues and educational guidance.
- Visually demonstrating mathematical concepts.
- Celebrating accomplishments.
- Encouraging persistence and confidence.
- Engaging in natural, age-appropriate conversations.
- Recognizing when a child might benefit from a break.
- Learning which forms of assistance are most effective for each user.
- Maintaining conversation history across sessions.

The primary audience is children ages 4–10, including children who experience challenges with attention, concentration, memory, and learning engagement.

## 2. Planning and Repository Discovery

Before implementing any functionality, perform a comprehensive review of the existing PipQuiz repository.

Identify:

- Existing frontend architecture and component patterns.
- Backend services and API architecture.
- Authentication and child profile management.
- Existing games and educational activities.
- Gameplay state management.
- Game scoring and progression systems.
- Database architecture.
- Existing Pip assets and animations.
- Existing AI integrations.
- Account settings and parental controls.

Reuse existing architectural patterns, services, components, and infrastructure wherever possible.

Create a detailed implementation plan organized into independently executable slices of work with dependencies, acceptance criteria, and automated testing requirements.

Do not unnecessarily refactor existing games or introduce breaking changes.

## 3. Pip's Personality

Pip should have a consistent, recognizable personality.

Pip is:

- Friendly and approachable.
- Curious about the world.
- Encouraging and patient.
- Occasionally silly and humorous.
- Enthusiastic about learning.
- Emotionally supportive without acting as a therapist.
- Capable of adapting explanations to the child's age and skill level.
- Respectful of the child's desire to play independently.

Pip should avoid repetitive, robotic, or overly scripted responses.

Pip should never shame a child for incorrect answers, compare children negatively, or create pressure to continue playing.

Example dialogue:

- "That was a tricky one! Want a little clue?"
- "You're getting closer. Let's try looking at it another way!"
- "Wow! You figured that out all by yourself!"
- "Want me to show you a neat math trick?"
- "How's your day going?"
- "Would you like to take a little brain break?"
- "Did you know octopuses have three hearts?"
- "I'm curious! What's your favorite dinosaur?"
- "Have a question about something? Ask away!"
- "Mistakes are how we discover new things!"

Pip must clearly identify himself as a computer-powered learning companion, not a human.

## 4. Animated Character System

Use the existing layered Pip SVG mascot as the foundation for all character animations.

Inspect the SVG and identify independently animatable elements, including:

- Eyes and pupils.
- Eyebrows.
- Mouth and tongue.
- Purple letter shapes.
- Pencil body.
- Eraser.
- Pencil tip.

Create a reusable animation controller supporting the following character states:

| State | Animation behavior |
|---|---|
| Hidden | Pip is not visible |
| Entering | Spring-based pop-in animation |
| Idle | Gentle floating and occasional blinking |
| Talking | Mouth movement and expressive eyebrows |
| Listening | Subtle movement and attentive expression |
| Thinking | Eyes look upward, eyebrows move |
| Curious | Head tilt and pupil movement |
| Encouraging | Warm smile and gentle bounce |
| Excited | Energetic jumping |
| Celebrating | Bounce, spin and optional confetti |
| Surprised | Wide eyes and raised eyebrows |
| Teaching | Points toward an instructional visualization |
| Writing | Pencil tip appears to write or draw |
| Resting | Relaxed expression |
| Leaving | Animated shrink or fade out |

Use a finite state machine or equivalent predictable state-management architecture.

Support smooth transitions between animations and prevent conflicting animation sequences.

Animations should remain lightweight and performant on mobile devices, tablets, and desktop browsers.

Honor reduced-motion accessibility preferences.

## 5. Interactive Speech Bubbles

When Pip appears, display an animated speech bubble near the character.

Text should appear one character at a time, similar to a typewriter animation.

Support:

- Configurable typing speed.
- Tap or click to reveal the complete message.
- Suggested response buttons.
- Free-text conversation when enabled by a parent.
- Optional text-to-speech.
- Optional speech recognition, subject to parental permissions.
- Dismiss and minimize controls.
- Expandable conversation history.
- Responsive positioning.
- Instructional content and embedded visualizations.

Example:

**Pip:** "I noticed you've been working on this puzzle for a while. Would you like some help?"

Available responses:

- Yes, give me a clue!
- Show me how it works.
- Let me try again.
- Maybe later.

If the child dismisses assistance, respect that decision and apply an appropriate cooldown.

## 6. Global Game Awareness and Telemetry

Create a centralized game integration framework that enables Pip to understand what is happening across every PipQuiz game.

Pip should not require custom, tightly coupled logic inside each individual game.

Introduce a shared game-event contract and event publisher.

Example events:

- GAME_STARTED
- GAME_PAUSED
- GAME_RESUMED
- GAME_COMPLETED
- QUESTION_PRESENTED
- ANSWER_SUBMITTED
- ANSWER_INCORRECT
- ANSWER_CORRECT
- REPEATED_INCORRECT_ANSWERS
- HINT_REQUESTED
- USER_IDLE
- USER_ACTIVE
- LEVEL_COMPLETED
- PERSONAL_BEST_ACHIEVED
- DIFFICULTY_INCREASED
- PUZZLE_PROGRESS_UPDATED
- SESSION_DURATION_THRESHOLD
- USER_EXITING_GAME

Event payloads should include relevant structured context:

- Game identifier.
- Game category.
- Current difficulty.
- Current question or puzzle.
- Learning objective.
- Number of attempts.
- Time spent on the current activity.
- Recent success rate.
- Recent incorrect answers.
- Available hints.
- Current game state.
- Recent Pip interactions.

Use this information to construct a temporary learning-context snapshot.

Do not send unnecessary personal information to external AI providers.

## 7. Intelligent Intervention Engine

Build a centralized intervention engine that determines when Pip should appear, what Pip should say, and whether an intervention is appropriate.

Combine deterministic rules, contextual awareness, bounded randomness, and optional AI-generated responses.

### Example intervention scenarios

| User behavior | Pip's potential response |
|---|---|
| Two consecutive incorrect answers | Offer encouragement |
| Three consecutive incorrect answers | Offer a contextual clue |
| Extended time on one problem | Ask whether assistance would help |
| Repeated incorrect mathematical operation | Offer a visual demonstration |
| Rapid incorrect answers | Suggest slowing down |
| Sustained successful progress | Occasionally celebrate |
| Personal best achieved | Celebrate the achievement |
| New game started | Offer optional instructions |
| New difficulty reached | Provide encouragement |
| Extended gameplay session | Offer a brain break |
| User temporarily idle | Offer assistance or a friendly check-in |
| User actively succeeding | Avoid interrupting unless an appropriate opportunity occurs |
| Repeated dismissal of Pip | Reduce intervention frequency |
| User clicks Pip | Immediately open the conversation |

Treat these thresholds as configurable starting points, not universal assumptions about children's learning abilities.

### Random interactions

Pip should occasionally initiate conversations unrelated to the immediate game.

Examples include:

- Asking how the child's day is going.
- Sharing an interesting educational fact.
- Asking a fun trivia question.
- Suggesting a different learning activity.
- Offering a joke or riddle.
- Offering a short movement break.
- Asking whether the child has any questions.

Random interactions must be bounded by:

- Minimum time between appearances.
- Maximum interventions per session.
- User preferences.
- Current gameplay intensity.
- Recent dismissals.
- Age-appropriate settings.
- Whether the child is concentrating on a timed challenge.
- Natural breaks between questions or levels.

Randomness should determine when eligible interactions occur, not override safety or interruption rules.

## 8. Adaptive Learning Assistance

Implement progressive assistance levels rather than immediately providing an answer.

### Level 1 — Encouragement

"You're getting closer! Give it another try."

### Level 2 — Conceptual clue

"Remember, addition means putting groups together."

### Level 3 — Guided question

"What happens if you start with five and count three more?"

### Level 4 — Visual demonstration

Animate the mathematical operation using objects, diagrams, or a number line.

### Level 5 — Guided walkthrough

Break the problem into smaller, interactive steps.

### Level 6 — Worked example

Demonstrate a similar problem or reveal the solution when permitted by the game's learning rules.

Track whether the child successfully completes the problem after receiving assistance.

Use this information to improve future assistance, without making medical or psychological assessments.

## 9. Interactive Instructional Animation Engine

One of Pip's most important capabilities should be the ability to visually explain educational concepts.

Create a reusable instructional visualization engine that supports structured animation instructions.

Pip should be able to create or display instructional animations dynamically within the game experience.

### Addition example

Problem: 4 + 3

Pip says:

"Let's start with four apples. Now let's add three more!"

Animation sequence:

1. Display four apples.
2. Highlight the first group.
3. Animate three additional apples entering.
4. Combine the two groups.
5. Allow the child to count the apples.
6. Ask the child to provide the answer.
7. Celebrate a correct response.

### Subtraction example

Problem: 8 - 3

Display eight balloons and animate three floating away.

Ask the child how many remain.

### Multiplication example

Problem: 3 × 4

Animate three groups containing four objects each.

Visually demonstrate repeated addition and grouping.

### Division example

Problem: 12 ÷ 3

Display twelve objects and three baskets.

Allow the child to distribute the objects equally.

### Additional supported visualizations

- Interactive number lines.
- Counting blocks.
- Ten frames.
- Fractions using pizza slices.
- Place value blocks.
- Multiplication arrays.
- Number bonds.
- Missing-number equations.
- Pattern recognition.
- Shape identification.
- Clock faces and time.
- Money and counting change.
- Memory exercises.
- Sequencing activities.
- Word spelling.
- Letter recognition.

Create reusable, parameterized visualization components rather than building individual animations for every possible problem.

The instructional system should support:

- Play and pause.
- Replay.
- Step-by-step navigation.
- Adjustable animation speed.
- Interactive answers.
- Touchscreen interactions.
- Optional narration.
- Reduced-motion alternatives.

The underlying game should validate all mathematical values and educational content before displaying an instructional animation.

Never execute arbitrary HTML, JavaScript, or executable code generated by an LLM.

## 10. Artificial Intelligence Architecture

Pip should support genuine, natural conversations beyond predefined dialogue.

Introduce a provider-agnostic AI service layer that can integrate with supported large language models.

Do not directly couple the Pip frontend to a specific LLM provider.

Implement a hybrid architecture consisting of:

### Deterministic behavior engine

Responsible for:

- Intervention timing.
- Gameplay observation.
- Cooldowns.
- Character state transitions.
- Basic encouragement.
- Standard hints.
- Known educational explanations.
- Privacy and safety enforcement.

### LLM-powered conversational intelligence

Responsible for:

- Natural conversation.
- Educational questions.
- Alternative explanations.
- Contextual encouragement.
- Age-appropriate trivia.
- Creative storytelling.
- Personalized learning dialogue.
- Selecting appropriate instructional visualizations.

### Educational tools layer

Provide controlled tools that the LLM can request, including:

- Explain a math problem.
- Generate a practice question.
- Retrieve a game hint.
- Create an instructional visualization.
- Retrieve approved educational facts.
- Suggest a learning activity.
- Retrieve permitted game progress.
- Recommend an appropriate break.
- Tell an age-appropriate joke.
- Create a short educational story.

Use structured tool calling and validated response schemas.

All AI requests must go through the backend.

Never expose AI provider credentials to the browser.

## 11. Model Context Protocol (MCP)

Evaluate whether an MCP server would provide architectural value for Pip's educational capabilities.

If appropriate, implement a dedicated PipQuiz MCP server that exposes narrowly scoped, read-only educational tools.

Potential MCP tools:

- get_current_game_context
- get_learning_progress
- get_available_game_hints
- explain_math_problem
- generate_practice_problem
- create_instructional_animation
- get_approved_educational_fact
- recommend_learning_activity
- get_game_instructions
- search_approved_knowledge_sources

Pip should only have access to authorized information belonging to the active child profile.

Authorization must be enforced by the backend independently of the language model.

Do not expose unrestricted database access, filesystem access, arbitrary web browsing, administrative functionality, or arbitrary code execution to Pip.

MCP should remain optional. If existing application services and structured function calling provide equivalent functionality with less complexity, prefer that approach for the initial implementation.

## 12. Structured AI Responses

Require the AI service to return validated structured responses that the frontend can safely render.

Example response:

```json
{
  "message": "Let's try using apples to solve this problem!",
  "emotion": "encouraging",
  "animation": "teaching",
  "intent": "educational_assistance",
  "suggestedResponses": [
    "Show me!",
    "Let me try again"
  ],
  "instructionalVisualization": {
    "type": "addition",
    "operands": [4, 3],
    "objectType": "apple",
    "interactionMode": "guided",
    "revealAnswer": false
  }
}
```

Supported response types should include:

- Conversation.
- Encouragement.
- Contextual hint.
- Instructional visualization.
- Celebration.
- Trivia.
- Joke.
- Riddle.
- Brain break.
- Game recommendation.
- Guided practice.

Validate every response against an explicit schema.

The frontend should map recognized animation identifiers and visualization types to approved application components.

## 13. Conversation History and Learning Memory

Persist approved Pip conversations and learning interactions by child profile and session.

Within the existing Account section, provide a conversation history experience that allows authorized parents to review conversations by date.

Track:

- Conversation session identifier.
- Game context.
- Conversation timestamps.
- Assistance requested.
- Hints offered.
- Instructional demonstrations.
- Whether assistance was accepted.
- Whether the child successfully completed the activity afterward.
- Permitted learning preferences.

Distinguish between:

- Temporary conversational context.
- Persistent educational preferences.
- Conversation history.
- Gameplay analytics.

Avoid storing unnecessary sensitive information.

Implement configurable retention, deletion, and parental controls.

Pip should not create psychological profiles, diagnose learning disabilities, infer sensitive personal characteristics, or create emotional dependency.

## 14. Child Safety and Parental Controls

Because PipQuiz is designed for young children, safety and privacy must be fundamental architectural requirements.

Implement:

- Age-appropriate content filtering.
- Input and output moderation.
- Prompt injection protection.
- Server-side authorization.
- Parental consent workflows where required.
- Data minimization.
- Conversation deletion.
- Configurable retention periods.
- Restricted educational knowledge retrieval.
- Provider-specific privacy configuration.
- Safe fallback responses.
- Parent-accessible conversation history.

Evaluate applicable COPPA, children's privacy, and AI provider requirements before production deployment.

Pip must not:

- Ask for addresses, phone numbers, passwords, school locations, or unnecessary identifying information.
- Encourage children to keep secrets from parents.
- Encourage emotional dependence or exclusive relationships.
- Present himself as a real person.
- Provide inappropriate adult content.
- Encourage dangerous activities.
- Offer medical or psychological diagnoses.
- Facilitate unrestricted communication with strangers.
- Generate inappropriate external links.
- Make purchases or perform external actions.

When a child expresses serious distress or describes an unsafe situation, use a carefully designed safety response encouraging them to seek help from a trusted adult.

Do not launch unrestricted conversational AI until the safety controls, consent requirements, and provider eligibility have been verified.

## 15. Account Configuration

Add a Pip Preferences section within Account Settings.

Provide appropriate parent-controlled settings for:

- Enable or disable Pip.
- Enable or disable AI conversations.
- Enable or disable unsolicited appearances.
- Enable or disable educational hints.
- Enable or disable instructional animations.
- Enable or disable friendly check-ins.
- Enable or disable sound.
- Enable or disable narration.
- Enable or disable microphone access.
- Configure animation intensity.
- Configure appearance frequency.
- Configure break reminders.
- Configure conversation retention.
- Review and delete conversation history.

Provide four interaction presets:

**Quiet Companion**

Pip only appears when explicitly requested.

**Learning Coach**

Pip appears when educational assistance may be beneficial.

**Friendly Companion**

Pip offers educational assistance and occasional friendly check-ins.

**Custom**

Parents configure individual interaction preferences.

Default to a low-interruption Learning Coach mode with open-ended AI conversations disabled until enabled through the appropriate parental controls.

## 16. Performance and AI Cost Optimization

Do not send every gameplay event to an LLM.

Use local and server-side deterministic rules to process routine events.

Only invoke an LLM when conversational intelligence or a nonstandard educational explanation is required.

Implement:

- Debounced event processing.
- Context summarization.
- Educational response caching.
- Predefined dialogue libraries.
- Configurable token budgets.
- Per-profile rate limits.
- Conversation length limits.
- AI request cancellation.
- Configurable model routing.
- API timeout handling.
- Cost and usage monitoring.
- Graceful fallback when AI services are unavailable.

Pip's core animation, standard hints, and basic educational assistance must continue functioning without an active LLM connection.

## 17. Multi-Agent Implementation Strategy

Divide implementation into independently testable slices.

Use specialized sub-agents where supported by Cursor.

| Slice | Agent responsibility |
|---|---|
| 01 | Repository discovery and architecture |
| 02 | SVG animation and character state machine |
| 03 | Speech bubbles and conversation UI |
| 04 | Shared game-event framework |
| 05 | Context-aware intervention engine |
| 06 | Adaptive hint and assistance system |
| 07 | Educational visualization engine |
| 08 | Backend AI orchestration |
| 09 | Educational tool calling and optional MCP |
| 10 | Conversation persistence and learning memory |
| 11 | Account preferences and parental controls |
| 12 | Child safety, privacy and security |
| 13 | AI cost and performance optimization |
| 14 | Cross-game integration |
| 15 | Automated testing and accessibility |
| 16 | Documentation and deployment readiness |

The architecture agent should define common interfaces and contracts before parallel implementation begins.

Use a high-reasoning frontier model for architecture, security, and complex integration planning.

Use specialized implementation agents for frontend, backend, animation, database, and testing responsibilities.

Require each agent to document:

- Scope.
- Dependencies.
- Implementation decisions.
- Files created or modified.
- Tests implemented.
- Acceptance criteria.
- Known limitations.

Prevent agents from independently introducing conflicting architectural patterns.

## 18. Testing Requirements

Implement automated tests covering:

- Character animation state transitions.
- Speech bubble behavior.
- Gameplay event publishing.
- Intervention eligibility.
- Randomized appearance scheduling.
- Cooldowns and dismissal behavior.
- Progressive hint delivery.
- Mathematical accuracy.
- Instructional visualization correctness.
- AI response schema validation.
- Content moderation.
- Prompt injection resistance.
- Child-profile isolation.
- Parental preferences.
- Conversation persistence.
- Data deletion.
- AI provider outages.
- Mobile responsiveness.
- Accessibility.
- Reduced-motion preferences.

Use deterministic random seeds and simulated clocks when testing randomized behaviors.

Include end-to-end scenarios demonstrating Pip helping a struggling child without revealing the answer prematurely.

## 19. Definition of Done

The implementation is complete when:

- Pip is available globally throughout PipQuiz.
- Existing games can publish standardized gameplay events.
- Pip can recognize configured indicators that assistance may be useful.
- Pip offers contextually appropriate encouragement and clues.
- Pip can visually demonstrate mathematical concepts.
- Pip can participate in safe, age-appropriate conversations when authorized.
- Pip can appear at controlled randomized intervals.
- Pip avoids unnecessarily interrupting active gameplay.
- Pip respects user dismissals and parental preferences.
- Authorized parents can review and delete conversation history.
- Core functionality operates without an LLM.
- AI usage is measurable and cost-controlled.
- The platform remains responsive across supported devices.
- Security, privacy, accessibility, and automated testing requirements are satisfied.
- New games can integrate with Pip without duplicating the companion's architecture.

## Final Agent Instructions

Begin in planning mode.

Create the architecture, implementation roadmap, shared contracts, proposed data models, security model, dependency graph, and acceptance criteria before modifying production code.

Prioritize a working end-to-end vertical slice in one existing math game before expanding integration across the entire PipQuiz platform.

The ultimate goal is not simply to build an animated chatbot.

The goal is to create an intelligent educational companion that makes learning more approachable, visual, interactive, and enjoyable while respecting children's independence, attention, privacy, and safety.