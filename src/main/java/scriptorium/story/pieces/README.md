# story/pieces

A story as the small files it is kept in, the same as the page's own functions (named in brackets).

- `Split` (`toPieces`) and `Join` (`fromPieces`); `Lists` says which list is in which file, `PieceNames` (`pieceName`) which file a thing is in. Write a file with `util.Js.file`: byte for byte what the page writes, so its fingerprint is the same.
- `ParagraphIds` (`paraList`): a text as paragraphs that keep their ids. `Paragraphs`: back to text, its words counted, its first lines. `EntryTexts` puts texts back into a description.
- `Merge` (`mergePiece`): someone else's change to a file joined with this writer's; what both changed is an `Issue`, and `Items.put` (`setAt`) puts the chosen side in. `BodyIds` readies texts for it; `Same` compares.

Nothing here reads or writes a disk. `Split` and `Merge` are not used by the app yet (step 3 of the [plan](../../../../../../docs/creation-context/plan-2026-12-25-pages-and-apis.md)). Test: Java group `story_rules`.
