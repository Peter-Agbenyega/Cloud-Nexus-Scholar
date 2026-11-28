# Sign in to your own classroom

From the project folder on your computer, run:

```sh
node scripts/classroom-owner.mjs
node scripts/classroom-owner.mjs --copy
npm run dev
```

Open <http://localhost:3000> and paste the copied owner password. Your browser can save it in your password manager. If the app is already running, restart it after initial setup. On subsequent visits, use the saved password or run the copy command again.

The setup command creates a random owner password in a private file outside the repository. It puts the password hash and the session signing secret in a new, Git-ignored `.env`. The OpenAI project key is stored separately in `.env.local`. Keep the password and signing secret private. Sessions expire after eight hours.

For an HTTPS deployment, configure `SCHOLAR_OWNER_TOKEN_HASH` and `SCHOLAR_SESSION_SECRET` in the hosting provider’s secret settings before activating the private classroom. Use the names and values generated in your local `.env`. Keep the production API key in the hosting provider’s server-side secret settings. Without the owner settings the deployment stays locked.
