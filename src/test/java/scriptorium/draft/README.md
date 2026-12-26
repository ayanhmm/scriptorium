# draft (tests)

Group `drafts`: changing a story through the server's drafts (/api/stories/<story>/drafts/…). `DraftsTest` runs the group (steps,
Undo, two tabs merged); `DraftsChanges` the story's things changed in a draft; `DraftsKept` drafts kept over a restart, taken over,
and refused. `Tab` is one browser tab's draft; `DraftKit` what they share.
