# Deployment

## Run the built demo locally for free

The jury can use the built application on the demonstration laptop. Use Node.js 22.13 or newer. From Windows PowerShell:

```powershell
Set-Location C:\Users\sriha\Documents\VitaNexus-AI
npm.cmd ci
if (-not (Test-Path -LiteralPath .env)) { Copy-Item -LiteralPath .env.example -Destination .env }
npm.cmd run build
npm.cmd start
```

Open [http://127.0.0.1:3210](http://127.0.0.1:3210). The default bind is loopback. Use the default rule-based explanation for an offline presentation. Keep a copy of the synthetic sample reports under `public/samples/` within reach for the upload demo.

The server persists state in SQLite under `.data/`. Keep this directory between runs. Run the rehearsal against a separate `VITA_DB` path when you want to preserve the current jury database.

## Prepare the GitHub repository

1. Verify `npm.cmd test` and `npm.cmd run build`.
2. Verify `.env`, the SQLite files, original uploads and test artifacts are ignored. Include only the fictional samples and the placeholder environment template.
3. Initialize Git from the project directory if needed. Stage the source, lockfile and documentation, then inspect the staged files before committing.

```powershell
git init -b main
git add .
git diff --cached --name-only
git diff --cached --check
git commit -m "Add VitaNexus AI hackathon prototype"
```

4. Create a repository in your GitHub account, then use the repository's provided remote URL.

```powershell
git remote add origin https://github.com/YOUR-ACCOUNT/YOUR-REPOSITORY.git
git push -u origin main
```

## Vercel and Supabase migration

A Vercel deployment requires a managed API and persistence layer. Vercel function filesystems cannot provide durable SQLite storage. The Node server and any Windows OCR bridge also require adaptation to the target runtime.

1. Create a Supabase project in an account you control. Use available free-tier capacity for synthetic demonstrations and check the account's current quotas before provisioning.
2. Review the candidate SQL migration and test it in a disposable Supabase project. Use Supabase Auth and verify the Row Level Security policies and private report bucket. Keep administrative write access with the server. Follow [DATABASE.md](DATABASE.md).
3. Move the existing API contract into Vercel-compatible functions or point the frontend to a separately hosted HTTPS API. Use the managed database and document storage on every mutation. Supply a Linux-compatible or external OCR adapter before enabling image and scanned-document upload in that environment.
4. Set the build command to `npm run build` and the output directory to `dist` for the Vite client. Configure Vercel routing so API routes reach the managed API and the remaining routes serve the client entry.
5. Import the GitHub repository into Vercel. Set required managed credentials in the project's environment settings. Expose only public browser configuration through Vite's public environment mechanism.
6. Deploy a preview with synthetic seed records. Verify doctor and patient permissions, upload and OCR, report language switching, and durable writes after a cold start. Promote only after those checks pass.

The local build is the demonstration target. An online demo requires the managed adapter, authentication and hosting work above.

## Cinematic edition account screens

`/login`, `/register` and `/recovery` provide account interface previews and explain the missing identity-provider configuration. Synthetic entry lives at `/demo` and remains fully usable. A public environment with real accounts must connect these interfaces to a verified identity provider, assign clinician roles server-side, and use durable authorized persistence. Keep the synthetic service isolated from real account data.
