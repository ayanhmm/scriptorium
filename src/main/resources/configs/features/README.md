# configs/features

`feature-flags.json`: the parts that can be turned on or off, with the words shown for each. `"allowed": false` keeps one off for good on this copy. Read by `flags/`; the person's own switches are in `user-data/.settings/feature-flags.json`, never here. `"builtin"`: parts of the app itself (`developer-tools`), offered only when marked `"allowed": true`.
