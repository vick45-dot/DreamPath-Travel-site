# Putting DreamPath Travel online

Two free services: **GitHub** keeps the code, **Render** runs the site, **Neon** holds the database.
Anyone with the link can open the site from any phone or computer on any network.

## 1. Push the code to GitHub

1. On github.com press **New repository**. Name it `dreampath-travel`. Choose **Private** (you can make it public later). Do **not** tick "Add a README". Press **Create repository**.
2. In PowerShell, inside the project folder:

```
git init
git add .
git commit -m "DreamPath Travel"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/dreampath-travel.git
git push -u origin main
```

A browser window opens the first time so you can sign in to GitHub. Check on github.com that `server`, `client` and `render.yaml` are listed.

`.gitignore` already keeps `node_modules`, `.env` and the built site out of GitHub.

## 2. Make the database (Neon)

1. Sign up at neon.com and create a project named `dreampath`. Choose the **Europe (Frankfurt)** region. `render.yaml` puts the site in Frankfurt too, and keeping them together keeps pages fast.
2. On the project page press **Connect**. Switch **Connection pooling** off, then copy the connection string. It looks like `postgresql://...neon.tech/neondb?sslmode=require`. Keep it private.

## 3. Make the site (Render)

1. Sign up at render.com with your GitHub account.
2. Press **New**, then **Blueprint**, pick the `dreampath-travel` repository and continue.
3. When Render asks for `DATABASE_URL`, paste the Neon connection string. Press **Apply**.
4. Wait for the first build (about 5 minutes). When it says **Live**, open the link at the top of the page (`https://dreampath-travel-xxxx.onrender.com`).

The first start creates the tables and the demo data by itself.

## 4. Check it from another network

Turn Wi-Fi off on your phone, use mobile data, open the Render link and sign in with a demo button. If you see old content, refresh the page.

## Things to know

- **It sleeps.** The free plan stops the site after 15 minutes without visitors, and the next visit takes about a minute to wake it. Open the link yourself about 5 minutes before you present.
- **Background jobs pause while it sleeps.** Deadline checks and reminders only run while the site is awake.
- **Reset the demo before presenting.** In PowerShell, in the project folder (close the window afterwards):

```
$env:DATABASE_URL = "PASTE-THE-NEON-STRING-HERE"
npm run seed:reset
```

- **Uploaded vendor photos do not last.** The free plan wipes the disk on each restart. The demo listings use photos that are in the code, so they are fine.
- **Anyone with the link can use the demo buttons.** After your presentation set `DEMO_MODE` to `false` in Render, under Environment.
- **Photo licences.** The README says each photo's licence still needs confirming before the site is public. Keep the GitHub repository private until you have.
- **"Too many attempts" for many people at once.** The sign-in limit is 30 attempts per 15 minutes per visitor. If a whole class hits it together, change `TRUST_PROXY` in Render's Environment settings (try 2 or 4).
