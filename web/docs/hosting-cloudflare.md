# Putting the web version on Cloudflare Pages (free)

Scriptorium's web version is plain files (the `web/site/` folder), so any static host can serve it. Cloudflare Pages is the recommended free one: free HTTPS, a worldwide network, a history of every deployment with one-click rollback, and no git needed. Cloudflare's screens change from time to time; the ideas stay the same.

## 1. Make the folder ready

```bash
python3 web/src/build.py --web
```

This fills `web/site/` (front page, app, privacy page, pictures, `_headers`, `404.html`). It reads your own values from `settings.txt` (the Google client ID, the feedback form link, an optional contact address, and Google's addresses) and writes `web/site/config.js` from them; nothing outside is written into the code. To offer a feedback form, put its link after `feedbackUrl =` in `settings.txt` (a Google Form with a star rating works well; set it to *Anyone with the link* and do not collect email addresses), then rebuild. The front page, the app's footer and the privacy page show it; leave it empty and none of them do.

## 2. Make a Cloudflare account

Go to <https://dash.cloudflare.com/sign-up>, sign up with an email and password and confirm the email. No card is needed for Pages.

## 3. Upload the folder (no tools needed)

1. In the dashboard open **Workers & Pages** and choose **Create**, then the **Pages** tab, then **Upload your static files** (also called *Direct Upload*).
2. Give the project a name. The name becomes the address: `https://<name>.pages.dev`. Choose it carefully; it appears in Google's settings and on your privacy page.
3. Drag the **`site`** folder inside `web/` (the folder itself) into the upload box and press **Deploy site**.
4. Open the address it shows. The front page should load with its pictures.

## 4. Updating later

- **No tools:** open the project, choose **Create new deployment**, and upload `web/site` again.
- **With a command:** install Node, run `npx wrangler login` once, then `./deploy-web.sh <project-name>` from the `web/` folder. It rebuilds and uploads, and nothing goes to git.
- A bad deployment: open the project's **Deployments** list and **Roll back** to an earlier one.

## 5. Tell Google about the new address

1. Open <https://console.cloud.google.com/auth/clients>, click your client, and under **Authorised JavaScript origins** press **Add URI**: `https://<name>.pages.dev` (no slash, no path). Keep `http://localhost:8792`. Save, and give it a few minutes.
2. On the live site, press **Add/remove folder... then Add Google Drive...** and sign in once to check.
3. On the consent screen (**Branding**), put the home page `https://<name>.pages.dev/` and the privacy policy `https://<name>.pages.dev/privacy`. Then, when you are ready for everyone to use Drive, press **Publish app** on the **Audience** page.
4. A `pages.dev` address belongs to Cloudflare, not to you, so Google may not accept it for its brand checks. If it complains, a custom domain you own fixes it (about $10 to $15 a year; optional).

## 6. After it works

- **Look at it:** each deployment and its files are listed in the project. Cloudflare's *Web Analytics* is free and cookie-free; switching it on is a choice (the privacy page says there is no analytics, so the page must be changed if you do).
- **Stronger headers:** `web/site/_headers` (made from `web/src/web-headers.txt`) keeps to safe ones. A `Content-Security-Policy` can be added after Drive sign-in has been tested on the live site, because a policy that is too strict can block Google's sign-in script.
- **Later move:** copy the `web/site/` folder to any other static host. Add that new address to Google's authorised origins.
