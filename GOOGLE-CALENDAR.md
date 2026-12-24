# Switch on Google Calendar

Done December 23, 2026: the client ID is in src/lib/google.ts. The steps stay here for a new project or web address. The repository variable in step 8 wins over the ID in the code.

Free, about 15 minutes, once. A computer is easier than a phone. Google sometimes moves or renames buttons.

1. Go to https://console.cloud.google.com and sign in. At the top choose the project box, **New project**, name it `Muscle App`, **Create**, and make sure it is selected.
2. Search for **Google Calendar API** at the top, open it and press **Enable**.
3. Go to https://console.developers.google.com/auth/clients. Press **Get started** if it asks. App name: `Muscle App`. Support email: yours. Audience: **External**. Contact email: yours. Agree and create.
4. Under **Audience**, add your own Gmail address as a test user, and up to 99 more people who test.
5. Under **Data access**, add this permission:
   - `https://www.googleapis.com/auth/calendar.app.created`
6. Under **Clients**, press **Create client**. Type: **Web application**. At **Authorized JavaScript origins** add `https://dancooperre.github.io`, with nothing after it. Leave redirect addresses empty. Press **Create**.
7. Copy the **Client ID**. It ends in `.apps.googleusercontent.com`. It is public, so it is safe to share. Never share or save the **client secret**: the app does not use it.
8. On GitHub, in this repository: Settings, Secrets and variables, Actions, **Variables**, New repository variable. Name `VITE_GOOGLE_CLIENT_ID`, value: the Client ID. Then Actions, Deploy to GitHub Pages, **Run workflow**.

Google can take 5 minutes to a few hours before it works.

## Before everyone can use it

- Since December 24, 2026 the app asks only for `calendar.app.created`: a calendar of its own, named Muscle App. Google Cloud lists it as non-sensitive, and Google says apps with only non-sensitive permissions do not need its review (https://support.google.com/cloud/answer/13463073). No own web address and no video are needed.
- While the app is in testing, only the people on the list can connect. For everyone else: **Audience**, **Publish app**.
- Showing our name and logo on Google's screen needs a brand check, and that one does need an own web address. Without it people see the address of the site.
- Never add a permission that reads other calendars: the review, the video and the own web address would all come back.
- public/privacy.html has to name the permission the app asks for. A test checks it.
