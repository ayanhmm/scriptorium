# web/guide

`GuideRoute`: the user's guide, `/guide` (its first part), `/guide/<part>` and `/guide/pictures/<file>`, with the secret, as `/settings`. A name that is not a part's, or that tries to step out of docs/guide/, is the 404 page. `/api/guide` gives the parts' names and titles only, for the ⌘K box. It asks the `guide` feature (`Guide`) and puts the page together with `Pages.guideWith`.
