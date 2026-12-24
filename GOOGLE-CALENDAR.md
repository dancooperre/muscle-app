# Switch on Google Calendar

Done December 23, 2026: the client ID is in src/lib/google.ts. The steps stay here for a new project or web address. The repository variable in step 8 wins over the ID in the code.

Free, about 15 minutes, once. A computer is easier than a phone. Google sometimes moves or renames buttons.

1. Go to https://console.cloud.google.com and sign in. At the top choose the project box, **New project**, name it `Muscle App`, **Create**, and make sure it is selected.
2. Search for **Google Calendar API** at the top, open it and press **Enable**.
3. Go to https://console.developers.google.com/auth/clients. Press **Get started** if it asks. App name: `Muscle App`. Support email: yours. Audience: **External**. Contact email: yours. Agree and create.
4. Under **Audience**, add your own Gmail address as a test user, and up to 99 more people who test.
5. Under **Data access**, add this permission:
   - `https://www.googleapis.com/auth/calendar.events.owned`
6. Under **Clients**, press **Create client**. Type: **Web application**. At **Authorized JavaScript origins** add `https://muscle.cooperlandcompany.com`, with nothing after it. Leave redirect addresses empty. Press **Create**.
7. Copy the **Client ID**. It ends in `.apps.googleusercontent.com`. It is public, so it is safe to share. Never share or save the **client secret**: the app does not use it.
8. On GitHub, in this repository: Settings, Secrets and variables, Actions, **Variables**, New repository variable. Name `VITE_GOOGLE_CLIENT_ID`, value: the Client ID. Then Actions, Deploy to GitHub Pages, **Run workflow**.

Google can take 5 minutes to a few hours before it works.

## Before everyone can use it

- While testing, only the people on the list can connect. They see a warning that Google has not verified the app, and say yes again every 7 days.
- For the public, press **Publish app** and ask Google to verify it. It needs a public home page, a privacy policy on the same site, proof that you own the site's address, and a short video of the sign-in. Google says the review can take up to 10 days. Until then the limit is 100 new users in total.
- A new web address must be added at step 6 as well.
- Google wants the home page on a domain you own, so the app moved from dancooperre.github.io/muscle-app to https://muscle.cooperlandcompany.com on December 24, 2026. The address is set in GitHub (Settings, Pages) and is one CNAME record at GoDaddy. Never touch the other records there: they run the company website and email.
- The pages for the review are public/about.html (home page) and public/privacy.html (privacy policy). When the app uses calendar data in a new way, change privacy.html first. A test checks that it names the permissions the app asks for.
