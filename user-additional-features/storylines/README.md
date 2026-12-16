# Storylines (add-on)

**Elements ▸ Storylines…**: the threads that run through your story (*The main plot*, *A rivalry*…), each with a colour and a description shown when you hover it; add, rename, reorder and remove them. A scene is put on one or more storylines from its settings (the storyline chips and **＋**), and **Filters ▸ Storylines** shows only the chapters and scenes on the storylines you switch on.

- `page/storylines.js`: the Storylines window and the scene's storyline picker (put into the page's script where `<!--#addon storylines js-->` marks its place).

**Without it:** Elements ▸ Storylines… and a scene's storyline chips and ＋ say *"Storylines cannot connect. Contact the app administrator to get it."*; Filters has no storyline section, and a storyline filter set earlier is not used (the chart shows every chapter). Nothing in your stories changes: their storylines are kept, saved and merged as before, and each scene still shows the storylines it is on.

Uses from the core: `plotlineUses`, `sceneSub` and the hover tips (`plHover`), which show storylines read-only; the chart's filter (`buildCols`) and the Filters panel, which ask `ADDONS.storylines` first.
