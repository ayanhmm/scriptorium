# rules

The story's rules are in two places until the page is split (step 5 of the [plan](../../../../docs/creation-context/plan-2026-12-25-pages-and-apis.md)): in the page, which saves with them, and in Java (`story/check`, `story/pieces`). These keep the two the same.

- `page-rules.mjs` runs the page's own functions, straight from `static/page/js`, in Node.
- `vary.mjs` invents stories by chance (the same for the same seed): good, old, spoiled, and past every limit.
- `make-cases.mjs` writes what the page answers for them, a case a line. The Java group `story_rules` compares.

**Changed a rule?** Change it in both, then `node src/test/checks/rules/make-cases.mjs src/test/resources/rules/cases.jsonl` and `src/test/run.sh java story_rules`. The server group `rules` fails while the kept cases are not what the page answers now.

**Many more cases** (as on 2026-12-25: about 85,000 the same), in a scratch folder:

```bash
node src/test/checks/rules/make-cases.mjs /tmp/cases.jsonl 900 5001
JAVA_TEST_OPTS="-Dscriptorium.cases=/tmp/cases.jsonl" src/test/run.sh java story_rules
```
