# Learning notebook roadmap

The first slice supports one complete study session. An owner opens `/create`, reads a lesson, changes explanation level, writes a note and returns to the saved step. A fresh browser has a **Start Learning** button. **Resume Learning** appears beside the checkpoint after the app writes and reads back a record. For free-form writing or existing documents, open **Study documents**.

## What this slice stores

The guided notebook stores the subject, last page in each subject, current step, steps marked read, selected check answer and note in the current browser profile. The tutor keeps conversations by lesson. The study document editor retains its separate document store. Clearing browser data can remove this work. A different device requires a future authenticated storage and recovery feature.

The lesson count advances when the learner marks a section read or answers its check correctly. Completing a page records those specific actions. Demonstrating independent skill will require a separate assessment.

## Signed-in walkthrough

| Environment | Result |
| --- | --- |
| Baseline at `9f250c2`, local owner session | An existing document retained its note on reload. Switching from an Ethernet question to a Linux topic reused the Ethernet conversation. There was no lesson checkpoint. With no provider configured, the classroom returned a visible connection error. |
| Feature branch, local owner session | Starting the switch lesson, marking one step read, taking a note and reloading reopened the analogy at 1 of 4. MAC and Linux pages had their own notes. Signing out and back in retained the checkpoint in the same browser. A failed browser write showed an unsaved status. Desktop and mobile views supported reading, sources and keyboard panel navigation. |
| Tutor through the signed-in UI | With a deterministic upstream response, the real classroom API sent the lesson, stage and prior exchange. A simulated provider limit preserved the question for retry. Switching subjects omitted the old conversation, and returning restored it. The earlier document remained accessible. |
| Automated regression | The suite exercises stale or failed writes, page-scoped conversations, retained follow-ups, wrong-answer progress, expired access, and explicit provider errors. Provider test responses use fixtures. |
| Private staging and production | Signed-in acceptance with a deployed build and real model credentials remains open. |

## Delivery phases

| Phase | Scope in the current app | Next deliverable or decision |
| --- | --- | --- |
| 0. Baseline | Existing owner sign-in, document studio, coach routes and tests provide the starting point. | Repeat sign-in and capture the initial and follow-up tutor payload on each supported provider in a private test environment. |
| 1. Reading workspace | Subject navigation, lesson canvas, collapsible tutor and sources, visible save state and reading progress. | Expand device coverage to physical phones and screen readers. |
| 2. Notebooks | Starter subjects, pages and autosaved per-lesson notes. Existing rich-text documents remain accessible. | Allow the owner to organize notebooks, sections and pages, search across them, and import and export a versioned archive. |
| 3. Checkpoints and memory | Verified local checkpoints restore the last subject, page and step. | Add an editable learner profile and permissioned durable storage. Let learners inspect, correct, delete, and exclude memories from other notebooks. Verify recovery on a second device. |
| 4. Teaching | Authored plain explanations, real-world analogies, professional wording and a short check share the active lesson. | Add learner-specific pacing, explain-back feedback, interview practice and recognition of recurring mistakes. |
| 5. Sources and visuals | The switch lesson includes a licensed photograph, attribution, descriptive text and selected reading and video links. | Separate fresh official research from curated lesson links and model reasoning. Verify the source, license and relevance of each additional visual. |
| 6. Learning from documents | Existing documents and guided pages have separate contexts. | Import a synthetic Markdown manual first. Preserve headings, cite exact passages and respect the owner's source selections. Check that embedded instructions cannot change application behavior. |
| 7. Revision | The guided page records a knowledge check. The existing revision area remains available. | Connect verified results to a personal roadmap, spaced flashcards, practice assessments and a review date. |
| 8. Evidence | Lesson notes support a learner's own account of their work. | Add private artifacts linked to lab steps. Distinguish self-reported completion, independently verified work and external credentials. |
| 9. Reliability and privacy | The classroom has an owner gate. Browser write failures and stale notebook revisions have visible recovery paths. | Establish per-owner storage and deletion boundaries, budget enforcement, backups and a measured restoration drill before wider use. |
| 10. Release | This is a feature branch. | Rehearse on an authorized private staging environment with synthetic accounts and files. Record results and obtain separate production approval. |

## Acceptance coverage

“Local test” below refers to component, store or route tests. The store can simulate quota and revision failures. The route tests can simulate provider failures without spending money. Neither verifies a hosted provider account. Track signed-in browser, private staging and production results separately.

| ID | Scenario | Evidence in this slice and remaining acceptance condition |
| --- | --- | --- |
| AT-01 | Resume a verified checkpoint | Local test restores subject, page, step and note after remount. Repeat after signing out and back in, then on a second device once sync exists. |
| AT-02 | Connect two previously studied topics | Local tests check page isolation. Add an explicit, scoped connection between two lessons and verify the owner can exclude a notebook. |
| AT-03 | Adapt an explanation | The learner can select a reading level or analogy and keep the active page. Test a persisted preference against a fresh live answer. |
| AT-04 | Translate everyday language into professional terms | Authored explanations demonstrate both levels. Independently assess the learner's own explanation and give term-specific feedback. |
| AT-05 | Show a relevant visual | Inspect the switch photograph, caption, credit, license and alternative text in the lesson. Extend to a second equipment topic before claiming general retrieval. |
| AT-06 | Open, edit, save and navigate | Local component test reads a page and edits a note. The document studio is linked for rich-text editing. Exercise both through signed-in navigation. |
| AT-07 | Manage permanent notebooks | Multiple subjects and pages are implemented. Add and test creating, moving, searching and recovering a page with an attached image. |
| AT-08 | Recover the latest saved text | Local tests cover remount, failed writes, read-back verification, corruption and stale revisions. Repeat in a browser with storage deliberately unavailable. |
| AT-09 | Answer from a selected document | Document conversations are scoped. Add passage-level citations, a no-support response and a cross-document isolation test for imported sources. |
| AT-10 | Import a manual | Planned. Use a synthetic manual with nested headings and repeated terms. Compare source content, heading order and search results before any private import. |
| AT-11 | Distinguish official research | Lesson pages have curated source links. Test a separately labeled official research result with retrieval time, relevant passage and valid URL. |
| AT-12 | Diagnose a recurring misunderstanding | A check can report an incorrect choice and explain it. Test recording repeated errors and changing the next lesson without inferring mastery. |
| AT-13 | Enforce privacy | Local auth tests cover owner sign-in, logout, session integrity and cross-site writes. Shared-device data isolation and multi-user authorization require separate acceptance. |
| AT-14 | Survive a provider failure | Local route tests cover provider quota and configuration failures. Retest deployed providers and quota behavior in private staging. |
| AT-15 | Enforce cost limits | Request bounds and quota error handling exist. Test true per-owner budget enforcement, simultaneous requests and prevention of excess spend before expanding access. |
| AT-16 | Restore a backup | Planned. Export synthetic notes, checkpoints and metadata, restore into an empty workspace and compare both contents and resume position. |
| AT-17 | Study on mobile | Responsive controls are implemented. Verify reading, notes, resume and tutor on a narrow viewport with keyboard and touch. |
| AT-18 | Preserve existing workflows | Existing document-store and classroom-route tests remain available. Run the complete suite and smoke-test legacy course links and the document studio. |
| AT-19 | Correct remembered information | Learners can edit page notes. Add an inspectable memory record and verify correction, deletion and opting out affect subsequent answers. |
| AT-20 | Report only demonstrated progress | Local tests distinguish opening a step from completing it and require a correct answer for the check. Add independent practical assessment before recording mastery. |

## Reproducing the local checks

Use a fresh browser profile with synthetic notes for manual testing. From the repository root after installing dependencies, run:

```sh
npm test -- tests/guided-notebook-checkpoint.test.tsx tests/guided-notebook-ui.test.tsx tests/classroom-auth.test.ts tests/classroom-coach.test.ts tests/study-document-store.test.ts
```

For each additional check, record the build revision, environment, synthetic setup, steps, expected and actual results, and **PASS**, **FAIL** or **BLOCKED**. Record a production release or a live model response only after verifying it in that environment. Keep private files, account details and actual learning history out of the evidence.
