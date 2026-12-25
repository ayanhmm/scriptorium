# addons

`api/`: what the rest of the app asks of add-ons. `plugin/`: `AddOnServer` and `AddOnHost`, what an add-on's Java is written against. `service/`: loading them from `user-additional-features/`.

One add-on on its own (item 30, its `start.sh`): `AddOnRegistry.only(id)` keeps that add-on's view and the add-ons with no view of their own, and leaves the other views' add-ons out; `AddOnPage.alone()` / `aloneView()` say which.
