# flags

Feature flags: which add-ons are on. `api/`: what the rest asks (`Flags`). `service/`: how it is decided: an add-on is on when it is installed, `configs/features/feature-flags.json` allows it, and the person has not turned it off (Site Settings ▸ Feature flags). A switch counts at once, without a restart.

The app's own parts that a copy may leave out are under `"builtin"` in the same file: `Flags.builtIns()` lists those marked `"allowed": true` (now `developer-tools`, Site Settings ▸ Developer tools). Pages are told them as `builtin` (the story page's server settings, `__LIB` on Home and Site Settings).
