# Cloud Nexus Scholar

Cloud Nexus Scholar is a private classroom for cloud computing, cybersecurity, and certification study. Open the home page to ask the coach a question or continue a saved lesson. Choose the simple explanation to learn a concept for the first time, or the professional explanation for an engineering decision and a way to test it. The revision library includes practice and recall questions you can use offline once a lesson is loaded.

## Run your classroom locally

With Node.js 22.12+ or 24 and the Git checkout on your computer, run these commands from the project folder.

```sh
npm ci
node scripts/classroom-owner.mjs
node scripts/classroom-owner.mjs --copy
npm run dev -- --hostname localhost
```

Open [the local classroom](http://localhost:3000) and paste the owner password. Run the first owner setup command once per checkout. The copy command works on subsequent visits. [Owner sign-in details](scripts/owner-sign-in.md)

The live coach reads `OPENAI_API_KEY` from the server environment. For local development, use the ignored `.env.local` in the checkout where you run the app. Its default model is `gpt-4.1-mini`. The revision library works independently of the live connection. Study notes, Google Docs bookmarks, and review progress are saved in the current browser.

## Assignment workspace

Earlier coursework and assignment tools remain available in **More tools**.

## Academic Agent Workflow

When an assignment prompt is pasted into the assignment detail view, the app now follows this flow:

1. `Assignment Intelligence Engine`
   - Parses the prompt into a structured assignment profile.
   - Extracts course, unit, type, word count, peer reply rules, due dates, APA/citation requirements, deliverables, rubric clues, and practical evidence hints.
   - Core function: `parseAssignmentPrompt()` in [lib/assignment-agent.ts](lib/assignment-agent.ts)

2. `Human Academic Writing Engine`
   - Builds a generation prompt that keeps the writing plain, student-like, and aligned to the assignment constraints.
   - Supports `initial_post`, `full_assignment`, `outline`, `rubric_cleanup`, `apa_reference_cleanup`, and `submission_comment`.
   - Client calls the API route at [app/api/assignment-agent/route.ts](app/api/assignment-agent/route.ts)

3. `Submission Compliance Guard`
   - Checks word count, in-text citations, APA references, prompt coverage, deliverables, rubric alignment, generic writing signals, peer-reply readiness, and practical evidence requirements.
   - Returns a structured compliance report plus the next action.
   - Core functions: `runComplianceCheck()`, `calculateReadinessScore()`, and `updateAssignmentStatus()` in [lib/assignment-agent.ts](lib/assignment-agent.ts)

## Assignment Data Model

Assignment records now persist in local storage through [lib/assignment-store.ts](lib/assignment-store.ts).

Each record tracks:

- Assignment metadata
- Parsed assignment profile
- Final draft
- Submission comment
- Compliance report
- Missing items
- Warnings
- Readiness score
- Status
- Updated timestamp

The local store seeds itself from the existing syllabus data, then layers user edits and compliance state on top.

## UI Changes

### Dashboard

The assignment tracker at `/assignments` shows the following details.

- Submitted vs not submitted counts
- Peer replies still needed
- Ready-now count
- Assignment cards with due dates, citation flags, readiness scores, and required action

### Assignment Detail View

The assignment workspace now includes:

- Prompt import and parsing
- Prompt summary
- Deliverables checklist
- Rubric checklist
- Draft generator
- Compliance panel
- Submission comment generator
- Manual submit-state control

### Unit Assignment Cards

Each assignment card now shows:

- Status signal
- Readiness score
- Word-count requirement
- Citation requirement
- First missing item or warning

## Reusable Functions

Implemented reusable functions requested for the next version:

- `parseAssignmentPrompt()`
- `generateAcademicDraft()` via the assignment-agent API prompt builder flow
- `runComplianceCheck()`
- `calculateReadinessScore()`
- `updateAssignmentStatus()`
- `generateSubmissionComment()`

## Persistence

No LMS integration was added. Assignment state is stored locally in the browser for now so future LMS or calendar integrations can attach to the same record model later.

## Verification

Build verified with:

```bash
npm run build
```

Test suite:

```bash
npm test
```

Current test coverage focuses on the academic agent workflow:

- `parseAssignmentPrompt()` requirement extraction
- `runComplianceCheck()` status, missing items, warnings, and next action
- `calculateReadinessScore()` and `updateAssignmentStatus()`
- local assignment record seeding and persistence behavior
- `/api/assignment-agent` request validation and mocked draft generation
- `AssignmentWorkspace` workflow integration for load, parse, and generate steps
