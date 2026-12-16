# Keeping this handover folder up to date

The owner (2026-11-29): this folder is the handover for future chats, and it must be **kept up to date in every task**, the same way as his preferences folder (`app creation via claude/`, skill *create-an-app-based-on-ayans-preference*).

## In every task on Scriptorium, before finishing
| Something happened | Update |
|---|---|
| A feature added or changed | [../features/catalogue.md](../features/catalogue.md) (row: what, code, test) and the deep-dive file if it touches saving/sharing, memory, AI or menus/look |
| How the code works changed (new helper, new op, new file) | [../architecture/frontend.md](../architecture/frontend.md), [backend.md](../architecture/backend.md), [data-format.md](../architecture/data-format.md) |
| The owner decided something, or corrected Claude | [../decisions.md](../decisions.md) (dated, his words in quotes); general taste also in the preferences folder |
| An idea postponed, suggested, built or turned down | [../later-and-suggestions.md](../later-and-suggestions.md) (and the preferences folder's `pending-ideas.md` if it is general) |
| A test added | [tests.md](tests.md) |
| "Commit locally" | [../log/commits.md](../log/commits.md) (hash, date, message) |
| Every working session | [../log/session-log.md](../log/session-log.md): date, what he asked, what was done, what's left |
| A new gotcha that cost time | [../start-here.md](../start-here.md) |
| Status changed (last commit, test counts) | the *Status* box in [../README.md](../README.md) |

Also keep the short summary in the preferences folder in step: `app creation via claude/projects/scriptorium/` (its README points here for the full handover).

## Rules for these notes
- Short files, each about one thing; split one that grows past a couple of screens and link it from the README.
- Date anything new (YYYY-MM-DD). Fix what is wrong instead of adding a contradicting note.
- Never record secrets, passwords, or the content of his private story.
- This folder is `Scriptorium/docs/creation-context/` (was `handover/` until 2026-12-16), in git since 2026-12-09: commit its changes along with the code commits the owner asks for (only when he asks; never push). Nothing private goes in it: no secrets, nothing from his own story.
