# AI features: the guide for agents, and suggestions the author approves

The owner's principle: **AI helps without taking control.** Agents never change the story; they suggest, and the author ticks what to keep, git-diff style.

## The guide for AI agents
- Lives once, in `app-src/page/ai-guide.md` (the build puts it in the page as `<script id="aiGuide" type="text/plain">`) (Markdown with a skill header `name: scriptorium-import`).
- Shown in **Legend and help ▸ For AI agents** (Copy the guide, Save as SKILL.md…); on the stories screen's **Import a story…** window; written by the build as `Scriptorium/AI-IMPORT-SKILL.md` and `web/AI-IMPORT-SKILL.md`; rendered as the website page **/import** (`build.py` → `md_html`).
- Two tasks:
  - **A, import** a story written elsewhere (PDF, Word, Pages, Google Doc, screenplay) **word for word**: same spelling, punctuation, dialogue, style; remove only page numbers, headers and PDF hyphens (and list them); `[UNREADABLE]` instead of guessing; a word-for-word check and matching word counts.
  - **B, build the plan** from what the author wrote: characters and groups, locations, belongings, who is where (`keys`), where belongings are, appearances, scene locations and storylines, relationships, arcs, callbacks, descriptions only from the story. Never change the text.
- Three rules first: the author's words exactly; **on any dispute, ask and never settle it by changing the story** (list it under questions); **never write into a story**.
- Section 7 documents the whole-story format; section 8 how to read a story's small files.

## Agent suggestions
- Agents write to **`<stories folder>/agent-suggestions/<story folder>/<set name>/`**: `data.json` (a whole story, or a copy of the story's small files) and optional `about.json` (`{summary, questions[]}`). **Per story**: a story only ever sees its own sets (the owner: "make sure the agent-suggestions are also divided on basis of stories"). For an import, the author makes the empty story first.
- **File ▸ Import ▸ Import Agent Suggestions…** (Mac menu bar and the page's File menu):
  1. lists this story's sets (title, summary, time) — read only when the menu is used;
  2. opening a set reads it and compares it with the story (`sugAgentStory` → `toPieces` both → `sugUnits`): every difference as a unit, grouped by area (characters, locations, belongings, chapters and arcs, storylines, positions, callbacks and relationships, details, texts, settings), described in words (`sugDescribe`: "Move Mira from Wren harbour to the Monastery of Ash…");
  3. ticked by default: additions and changes; **not** ticked: removals, new orders, changes to words the author already wrote (flagged ⚠); texts line by line, **Choose lines…** opens the three-pane view; the agent's questions shown at the top;
  4. **Apply** (`sugApply`): one unsaved change (⌘Z undoes it); positions whose character/chapter/location were left out are dropped; choices that don't fit together are refused with the reason. Nothing is written until Save; the set is left as it is.
- Hosts: `suggestions` / `suggestion` ops (Swift `suggestionSets`/`suggestionFiles`, Python `suggestion_sets`/`suggestion_files`, web store `suggestionSets`/`suggestionFiles`), confined to the story's own folder.

## Demo sets (in `user-data/`, safe to delete)
See [../demo-data.md](../demo-data.md).
