# story (tests)

`StoryRulesTest` (group `story_rules`): Java's checking, splitting, joining and merging answer what the page's own rules answer, to the letter, for every line of `src/test/resources/rules/cases.jsonl`. How the cases are made: [src/test/checks/rules/](../../../checks/rules/README.md).

`RulesTest` (group `rules`): the kept cases (src/test/resources/rules/cases.jsonl) are still what the page's own rules answer today (make-cases.mjs run with node).

`ServerScenarioTest` (group `server`): the local server's own scenario, as a browser would use it (saves, every file-by-file op, versions, turns, presence, suggestions, older layouts), in parts `ServerScenarioOpen`, `ServerScenarioSaves`, `ServerScenarioTurns`, `ServerScenarioCopies` and `ServerScenarioLayouts` that share `ServerScenario`.
