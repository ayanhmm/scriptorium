# flags

Feature flags: which add-ons are on. `api/`: what the rest asks (`Flags`). `service/`: how it is decided: an add-on is on when it is installed, `configs/features/feature-flags.json` allows it, and the person has not turned it off (Site Settings ▸ Feature flags). A switch counts at once, without a restart.
