# Switching on Google Drive for the web version

The web version (`web/`) can keep people's stories in **their own Google Drive**. Nothing goes through a server of yours: each visitor's browser talks straight to Google. For that, Google needs to know your page exists, which takes a one-time, free setup of about 15 minutes. You end up with one **client ID** (a public identifier, not a secret) to paste into `web/config.js`.

Google changes the look of its console from time to time, so the button names below may differ slightly. The ideas stay the same.

## What the app asks for

Only the **`drive.file`** permission: the app can see and change only the files and folders it makes itself, inside a folder called **Scriptorium** in the person's My Drive. It cannot see anything else in their Drive. Each person signs in with their own Google account and can revoke access at any time at <https://myaccount.google.com/permissions>.

## Steps

1. Go to <https://console.cloud.google.com/> and sign in with the Google account that will own the app. Make a **new project** (call it "Scriptorium"). This is free; no billing account is needed.
2. In **APIs & Services → Library**, find **Google Drive API** and press **Enable**.
3. Open **OAuth consent screen** (now called **Google Auth Platform**). Choose **External**. Fill in the app name (Scriptorium), a support email and a developer contact email. Add the **`.../auth/drive.file`** scope (the "See, edit, create and delete only the specific Google Drive files you use with this app" one). Add your site's address under authorised domains. For a public app Google also asks for a **privacy policy** link and a home page link. The web version already has both: the home page is `https://YOURNAME.pages.dev/` (the front page) and the privacy policy is `https://YOURNAME.pages.dev/privacy.html`. Read the privacy page first and make sure it says what you want. Put an address for questions in `contactEmail` in `web/config.js` so that it shows a contact line.
4. Open **Credentials → Create credentials → OAuth client ID**. Choose **Web application**. Under **Authorised JavaScript origins** add every address the page is served from, with no path and no trailing slash:
   - `http://localhost:8792` (to try it on your own computer: `python3 web/src/serve-web.py`, then open `http://localhost:8792/`)
   - `https://YOURNAME.pages.dev` (or your own domain, once it is hosted)

   You do not need any redirect address. Press **Create** and copy the **Client ID** (it ends in `.apps.googleusercontent.com`).
5. Open **`settings.txt`** (in the `web/` folder; if it is not there yet, run `python3 web/src/build.py --web` once and it is made from `web/src/web-settings.txt`). Paste the Client ID after `googleClientId =`:

   ```
   googleClientId = 1234567890-abcdefg.apps.googleusercontent.com
   ```

   Then run `python3 web/src/build.py --web`. That writes `web/site/config.js` from `settings.txt` (do not edit `web/site/config.js` itself: a rebuild replaces it). Google's own addresses are in the same file, so nothing outside is written into the code.
6. Reload the page, press **Add/remove folder… → Add Google Drive…** and sign in. The first time, Google shows its permission screen.
7. **Let everyone in.** While the consent screen's publishing status is **Testing**, only the test users you list (up to 100) can sign in. When you are ready, press **Publish app** to move it to **In production**. Because `drive.file` is one of Google's lower-risk ("non-sensitive") permissions, a full security review has not normally been required for it, but check Google's current rules when you publish: they decide this, not us.

## Good to know

- **Signing in again about every hour.** Without a server there is nothing to keep a long-lived sign-in, so Google's sign-in lasts about an hour. When it runs out mid-session, the page shows **Sign in again**, saves the change that was waiting, and carries on: nothing is lost.
- **Viewable copy:** nothing like `story.html` is written to Drive (or anywhere) automatically. **File ▸ Export a Viewable Application Copy…** downloads one on request.
- **A deleted story** goes to a **Deleted stories** folder inside the Scriptorium folder in Drive; Drive's own bin holds anything removed from there.
- **Works in every browser** (Safari, Firefox, phones too), unlike the folder-on-your-computer choice, which needs Chrome, Edge, Brave or Opera on a computer.
- Google's rules, quotas and consent-screen requirements are Google's to change. Re-check them before launching publicly.
