# story

What is in a story, one thing at a time: the answers of the `/api/stories/…` addresses.
`api/`: `StoryReading`. `service/`: `StoryReadingService` (each answer), `BookFiles` (puts a story's files together, as the page's `fromPieces` does) and `Book` (what it makes), `EntryTexts` and `Paragraphs` (the texts), `Scenes` (how a scene is told), `PieceNames` (which file a thing is in).

It reads what is on disk and changes nothing. It does not check the story yet: the rules (`validateData`) are still the page's (step 2 of the [plan](../../../../../docs/creation-context/plan-2026-12-25-pages-and-apis.md)).
