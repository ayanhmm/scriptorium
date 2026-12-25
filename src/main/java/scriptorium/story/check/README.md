# story/check

Is this a story? `StoryCheck` checks a whole one and brings one from an earlier version up to date: the same as the page's `validateData`. What can't be a story is refused (`BadStory`, with the reason in words); what is past a limit is left out and said (`Cuts`).

One class per part: `Things` (groups, characters, locations, belongings), `Chapters` (with arcs and storylines), `Positions` (with filters), `Columns` (the details panel's, and what each version changed), `Details` and `Scenes` (what is written on each thing), `Links` (callbacks, relationships), `Maps`, `MapShapes`, `MapSymbols`. `Known` holds the ids met so far; `Read` the small readings they share.

Uses only `util`. Used by `story/service`. Test: Java group `story_rules`.
