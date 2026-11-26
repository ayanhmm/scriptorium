---
name: scriptorium-import
description: Import a story written elsewhere (a PDF, Word or Pages document, Google Doc, plain text, a screenplay or a Scrivener export) into Scriptorium, keeping every word, line of dialogue and formatting choice exactly as the author wrote it. Also explains how Scriptorium stores a story, for reading or checking one.
---

# Scriptorium: importing a story, and how a story is stored

Scriptorium is a story-planning and writing app (a Mac app, a local server, and a web version that keeps stories in a folder or in Google Drive). This guide is for an AI agent helping an author bring a story they wrote elsewhere into Scriptorium.

## 1. The rule above every other rule: the author's words, exactly

The story must come out **exactly** as the author wrote it. You are moving their words, not editing them.

- Copy every word **verbatim**: the same spelling (deliberate misspellings, dialect and invented words included), punctuation, capitals, numbers, quotation marks (straight or curly, as in the source), dashes, ellipses, and paragraph order.
- **Never** summarise, shorten, paraphrase, correct grammar, modernise, translate, "smooth", reorder, or add anything: no new titles, scenes, names, transitions or descriptions.
- **Dialogue stays exactly as written**: the same words, punctuation, quote marks, and the same dialogue tags ("she said") in the same places. Prose dialogue stays prose (see section 4 for script-style dialogue).
- **Keep the writing style**: line breaks inside a paragraph, deliberate one-line paragraphs, blank lines used as pauses, italics and bold used for emphasis (see the markup in section 4).
- Remove **only** what is clearly not part of the story: page numbers, running headers and footers, a printed table of contents, and hyphens that a PDF added to split a word across a line end (only when the word is not normally hyphenated). **List every removal** in your report.
- If text is unreadable (scanned pages, OCR errors), do not guess: keep what you can read, mark the place with `[UNREADABLE]`, and tell the author.
- **When in doubt, ask the author** before changing anything, especially about structure (where chapters and scenes begin).

Before you finish, **check your work word for word**: put the source text and your imported text side by side (ignoring only whitespace differences and the removals you listed) and confirm they are identical. Report the word count of the source and of the import; they must match.

## 2. How to import (the safe way)

Write the whole story as **one JSON file** in the format of section 3, then do one of these:

1. **New story (recommended):** in the author's stories folder, make a new folder named after the story (lowercase, hyphens, for example `the-salt-road`) and save the file inside it as `data.json`. It appears on Scriptorium's stories screen. When the author opens it and presses Save, Scriptorium rewrites it into its own small files and keeps your file as a backup.
2. **Into an open story:** the author chooses **File ▸ Import a Copy…** and picks your file. This **replaces** that story's content (⌘Z brings it back), so use it only on an empty or throwaway story.

Where the stories folder is:
- **Mac app:** the `user-data` folder next to the app, or a folder added with **File ▸ Add or Remove Stories Folder…**.
- **Web version:** the folder the author picked, or the "Scriptorium" folder in their Google Drive.

Do **not** write a story's own small files (`index/`, `entries/`, `bodies/`…) yourself, and never edit a story's files while Scriptorium has that story open. Let Scriptorium write them.

## 3. The whole-story file (version 4)

```json
{
  "version": 4,
  "meta": { "title": "The Salt Road" },
  "moments": [ { "id": "m1", "title": "The harbour at dusk" }, { "id": "m2", "title": "A map without a sea" } ],
  "entities": [], "places": [], "weapons": [], "keys": [], "wkeys": [],
  "details": {
    "episode:m1": {
      "text": { "premise": "One line about the chapter, only if the author wrote one." },
      "scenes": { "plot": [
        { "id": "s1", "title": "Scene 1", "text": "First paragraph exactly as written.\nSecond paragraph exactly as written." },
        { "id": "s2", "title": "Scene 2", "text": "The scene after the scene break." }
      ] },
      "notes": [ { "id": "n1", "text": "A footnote, word for word." } ]
    }
  }
}
```

Required: `version` (4), and the lists `moments`, `entities`, `places`, `weapons`, `keys`, `wkeys` (empty lists are fine). Everything else is optional.

- **`meta.title`**: the story's title, as the author writes it.
- **`moments`**: the chapters, **in reading order**. `id`: a short id, letters, digits, `_` or `-`, at most 20 characters (`m1`, `m2`…), unique. `title`: the chapter heading as written (up to 120 characters); if the source has none, "Chapter 1", "Chapter 2"….
- **`details["episode:<chapter id>"]`**: what is inside a chapter.
  - `scenes.plot`: the chapter's scenes, in order. Each: `id` (unique within the chapter, same id rules, for example `s1`), `title` (the scene's heading if the source has one, otherwise "Scene 1", "Scene 2"…), `text` (the scene, word for word). Optional: `status` (`idea`, `outlined`, `draft`, `written`, `revised` or `final`).
  - A chapter with no scene breaks is **one scene**. A scene break in the source (`***`, `#`, `* * *`, a centred ornament, or an obvious gap) starts a new scene; the break marker itself is not copied.
  - At most 60 scenes per chapter and 60,000 characters per scene: if a scene is longer, split it at a paragraph break into "Part 1", "Part 2" and tell the author.
  - `text.premise`: only if the author wrote a summary for the chapter. Do not write one yourself.
  - `notes`: side notes (for footnotes or endnotes). Each: `id` (`n1`…), `text` (word for word, up to 24,000 characters), optional `title`.
- **Characters** (`entities`), **locations** (`places`) and **belongings** (`weapons`): add them **only if the author asks** or the source has a cast list. A character's `id` is its name (unique). A location needs `id` (short id, for example `p1`) and `name`. A belonging's `id` is its name. Descriptions go in `details["char:<name>"].text` (`premise`, `appearance`, `backstory`, `notes`), `details["place:<id>"].text` (`premise`, `appearance`, `history`, `notes`) or `details["weapon:<name>"].text` (`premise`, `appearance`, `powers`, `notes`), word for word.
- **`keys`** (who is where in each chapter, drawn on the chart): leave empty. The author places people on the chart.

### Text: paragraphs and line breaks

Inside a `text`, each line (separated by `\n`) is one paragraph. Use one `\n` between paragraphs. Keep an empty line only where the source deliberately leaves extra space inside a scene.

## 4. Formatting inside a text (use only to reproduce the source)

Marks are written with the brackets `⟦` (U+27E6) and `⟧` (U+27E7). Use them **only** where the source has that formatting.

| Source formatting | Write |
|---|---|
| bold | `⟦b⟧words⟦/b⟧` |
| italic | `⟦i⟧words⟦/i⟧` |
| underline | `⟦u⟧words⟦/u⟧` |
| strike-through | `⟦s⟧words⟦/s⟧` |
| text colour | `⟦c:#rrggbb⟧words⟦/c⟧` |
| highlight | `⟦h:#rrggbb⟧words⟦/h⟧` |
| font | `⟦f:serif⟧words⟦/f⟧` (`serif`, `sans`, `mono`, `hand`, `display`, `rounded`) |
| size | `⟦z:18⟧words⟦/z⟧` (pixels, 6 to 99) |

- **Script-style dialogue** (a screenplay or play, where a line starts with the speaker's name): write the line as `⟦dn⟧NAME⟦/dn⟧the spoken words`, at the start of the line. The name and the words stay exactly as in the source. **Prose dialogue** ("Come here," she said.) is not converted: it stays prose.
- **Footnotes:** the marked words become a link to a side note of the same chapter: `[the marked words](#n:n1)`, and the note `n1` holds the footnote text.
- Never use `⟦`, `⟧`, or `[…](#…)` for anything else. If the source itself contains these characters, tell the author.

## 5. Checklist and report

1. Read the whole source. Find the title, the chapters, the scene breaks, footnotes, and formatting.
2. Ask the author about anything unclear (front matter, prologue and epilogue, whether to add characters).
3. Write the file (section 3), copying text verbatim.
4. Compare source and import word for word (section 1).
5. Report to the author: the number of chapters and scenes, the word counts (source and import, which must match), every removal (page numbers, headers, PDF hyphens), every `[UNREADABLE]` place, and anything you split or asked about.

## 6. How Scriptorium stores a story (for reading or checking one)

Once saved by Scriptorium, a story's folder holds small files, each about one thing (layout 4):

- `data.json`: the title and settings (`meta.layout: 4`).
- `index/chapters.json` (`moments`, `arcs`, `subarcs`), `index/cast.json` (`groups`, `entities`, `filters`), `index/places.json`, `index/belongings.json`, `index/storylines.json` (`plotlines`), `index/links.json` (callbacks and relationships).
- `chart/<chapter id>.json`: who and what is where in that chapter (`keys`, `wkeys`).
- `entries/<kind>--<id>.json`: an entry's description (`key` is `episode:m1`, `char:Mira`…): its scenes' titles, status, location, storylines and story time, with a cached word count and preview; its side notes' titles; its pictures.
- `bodies/<kind>--<id>.json`: the entry's text. Each text is a list of paragraphs `[{"id": "p…", "t": "the paragraph"}]` (older files hold plain text): `text.<column>`, `notes.<note id>.text` and `scenes.<column>.<scene id>`.
- `snaps/<kind>--<id>.json`: the scenes' saved snapshots.
- `versions/<file path>/<time>-<fingerprint>-<parents>.json`: every saved version of every file (the newest 30 each). A fingerprint is the first 16 hex digits of the SHA-256 of the file's exact bytes.
- `backups/`: whole-story copies. `card.json`: the stories screen's card. `images/`: pictures.
- `.saving`: present only while someone is saving (saves take turns). `.presence/`: who has the story open.
- Every file says who saved it and when (`_by`, `_at`) and which version it was built on (`_parent`, `_merged`).

To **read** a story kept this way, put each `entries/` file together with its `bodies/` and `snaps/` file of the same name. To **change** one, do not write these files yourself: build a whole-story file (section 3) and import it, or ask the author to make the change in Scriptorium.
