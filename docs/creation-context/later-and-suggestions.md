# Kept for later, suggestions, turned down

Scriptorium-only list. Ideas that apply to any app also go in the owner's preferences folder, `<workspace>/app creation via claude/pending-ideas.md`; keep both in step.

## Kept for later (the owner postponed these)
| Added | Idea | Notes |
|---|---|---|
| 2026-11-30 | **Split the Mac app's and the website's code** so each can change on its own. | "keep it shared - only for now tho okay?". Today one page (template.html, home.html) serves all three versions; splitting means every change made twice. Revisit when he asks. |
| 2026-11-26 | **Continuity checks**: find contradictions (someone in two places at once, ages or dates that don't add up, a belonging held by two people at once). | "we will build on 1 more later, keep this for now". Natural fit: the AI agent reports them as questions or suggestions, never changing the story. |

## Suggested by Claude, not answered yet
| Added | Suggestion | Why |
|---|---|---|
| 2026-11-29 | Left out of the first code review: removing the old one-request save path (only the tests use it; kept for them, as recommended in the second review), and Drive's rare duplicate file when two first writes of the same file overlap. (The shared doc-page stylesheet, the shared named-address script, accented folder names and the unused base colours were done in the second review, 2026-11-30.) | Safe to leave. |
| 2026-11-27 | After applying an agent's suggestion set, offer to mark it as used (move it aside). | So the same set isn't looked through again. |
| 2026-11-26 | A different limit than 12 chapters in memory. | Only the 10-minute rule was asked for. Memory clean-up per scene was measured on 2026-12-26 and left out: at most 2% of the page's JavaScript memory (see `features/memory-and-loading.md`). |
| 2026-11-27 | Put the preferences folder (`app creation via claude`) under local git. | Offered; not answered. |

## Suggested by Claude and built
- The same link at every start, with *Make a new link* in Site Settings (2026-12-26).
- The intro page's pictures and clips, and the guide's, taken again (2026-12-26): `src/test/pictures/`.
- Side panels (Cast, Formatting, Scene settings) and every Cast group start folded, what is opened stays open (2026-12-26).
- The unsaved edits of a closed tab offered back when the story opens (2026-12-25). Old ones are not tidied away: they stay until brought back or thrown away.
- Second review points 25–27 (2026-11-30): the page in parts, long lines split, one storage rules file (26 as "shared rules only").
- Second design review, points 1–24 (2026-11-30): shared helpers for repeated code in the page, website, storage, Mac app, server and tests; backups trimmed per kind; accented story-folder names everywhere.
- AI import guide (help tab, SKILL.md, website `/import`), compare any two versions, who else has the story open (2026-11-26, from Claude's "any other feature worth adding?" list).
- The stories screen's look in the Mac app too (offered on the website first).

## Turned down (don't offer again)
| Date | Idea | His words |
|---|---|---|
| 2026-11-26 | A light/dark switch on the website's own pages (front page, /import, /privacy). | "cool, not required" |
