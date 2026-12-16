# AI agents (add-on)

Help from AI agents that **only suggests**, never changes your words by itself:

- **File ▸ Import ▸ Import Agent Suggestions…**: what an AI agent suggests for a story is kept beside your stories, in `agent-suggestions/<story folder>/<set>/` (never in the story). Each set opens as a list of every change it makes (characters, places, chapters, scenes line by line…), each to keep or leave; nothing is written until you press Save.
- **Legend and help ▸ For AI agents**: the guide to give an AI assistant (copy it, or save it as SKILL.md) so it can import a story written elsewhere word for word, or write suggestions the right way.
- **Import a story…** on the stories screen: how to bring a story in with an AI assistant, with the same guide.

Files:
- `page/ai-agents.js`: the suggestions inbox (put into the page's script where `<!--#addon ai-agents js-->` marks its place).
- `server/` (`AiAgentsAddOn`, `SuggestionDao`): the two save-time requests the inbox uses, `suggestions` (this story's sets) and `suggestion` (one set's files), built with the app. It only reads.

**Without it:** Import Agent Suggestions…, the For AI agents tab and Import a story… say *"AI agents cannot connect. Contact the app administrator to get it."*, and the server answers no suggestion request. Nothing in your stories or in `agent-suggestions/` changes. (The website's `/import` page and `/AI-IMPORT-SKILL.md` stay: they are the website's.)
