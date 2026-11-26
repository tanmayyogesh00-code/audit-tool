# Website Audit Tool

Fetches any URL and runs SEO, accessibility, and best-practice checks.

## Run locally

```powershell
npm install
npm start
```

Open http://localhost:3000.

## Deploy free on Render

1. **Install Git** if you don't have it: https://git-scm.com/download/win
2. **Make a GitHub account** at github.com
3. **Create a new repo** on GitHub called `audit-tool`, public, no readme/gitignore (empty)
4. **Push this folder to GitHub:**

   ```powershell
   cd C:\Users\AnimeMob\audit-tool
   git init
   git add .
   git commit -m "first version"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/audit-tool.git
   git push -u origin main
   ```

   First push will ask you to log in to GitHub in a browser window.

5. **Deploy on Render:**
   - Go to https://render.com, sign up with your GitHub account (free)
   - Click **New +** → **Web Service**
   - Connect your `audit-tool` repo
   - Settings:
     - **Runtime:** Node
     - **Build command:** `npm install`
     - **Start command:** `npm start`
     - **Instance type:** Free
   - Click **Create Web Service**
   - Wait 2–3 minutes. You'll get a URL like `https://audit-tool-xyz.onrender.com`

6. **Share the URL.** Done.

## Free tier limits (Render)

- Spins down after 15 min idle → first request after that takes ~30s to wake
- 750 hours/month free (enough for one always-on service)
- Outbound bandwidth: 100GB/month

Fine for a portfolio piece or small client use. Upgrade to $7/mo if you need always-on.

## Updating after you change code

```powershell
git add .
git commit -m "describe what changed"
git push
```

Render redeploys automatically.

## .gitignore

Don't commit `node_modules`. Create a `.gitignore` file in this folder with:

```
node_modules/
.env
```
