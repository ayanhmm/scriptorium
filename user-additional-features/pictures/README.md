# Pictures (add-on)

An item's **Pictures** tab (a character, a belonging, a place, a chapter): add pictures by choosing files or dropping them in, give each a caption, and click one to see it large. To keep things light, the tab first shows only the captions, each with a **Fetch image** button: a picture is read from the story's folder only when you press it.

- `page/pictures.js`, `page/pictures.css`: the Pictures tab, adding pictures, the lightbox (put into the page where `<!--#addon pictures js|css-->` mark their places).
- `server/` (`PicturesAddOn`, `PictureDao`): the pictures' addresses, built with the app. `GET /img/<story>/<file>` sends one (plain file names only, only from that story's `images/` folder, never through a shortcut); `POST /api/image/<story>` adds one under a new name.

**Without it:** an item's Pictures tab says *"Pictures cannot connect. Contact the app administrator to get it."*, and the server answers no picture address. Nothing in your stories changes: the pictures stay in each story's `images/` folder and their captions in the story, and the Table view still lists the captions.
