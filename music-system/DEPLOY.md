# Deploy guide (Vercel frontend + Render backend)

## What was wrong
1. **Render's disk is temporary.** Songs/covers saved to `Backend/uploads` vanish on every deploy/restart,
   so uploads "worked" and then disappeared. They are now stored in your MongoDB Atlas database (GridFS).
2. **Cover images used a relative URL** (`/uploads/covers/...`) in 3 places, which pointed at Vercel instead of Render.
3. **Login cookie is blocked on phones** (Vercel -> Render is cross-site). The app now also sends a Bearer token.
4. **Audio streaming** now supports HTTP Range requests (required by iPhone/iPad Safari).
5. `CLIENT_ORIGIN` had no `https://`, `app.set('trust proxy')` was missing (rate-limit crashed behind Render's proxy),
   `.env` had a typo (`MAX_AUDIO_MB80`) and secrets were hard-coded in `env.js`.

## Render (Backend)  - Root Directory: `Backend`
Build command: `npm install`   Start command: `npm start`

Environment variables (see `Backend/.env.example`):
| Key | Value |
|---|---|
| NODE_ENV | production |
| MONGO_URI | your Atlas connection string |
| JWT_SECRET | long random string |
| CLIENT_ORIGIN | https://music-system-three.vercel.app |
| MAX_AUDIO_MB | 80 |

In MongoDB Atlas > Network Access allow `0.0.0.0/0` so Render can connect.

## Vercel (Frontend) - Root Directory: `Frontend`
Environment variable: `VITE_API_URL` = `https://music-system-eqx5.onrender.com` (no trailing slash), then **Redeploy**
(Vite bakes env vars in at build time). `vercel.json` makes page refreshes work.

## IMPORTANT - rotate your secrets
Your old `.env` (Atlas username/password, JWT secret, admin password) was inside the zip / git history.
Change the Atlas DB password and generate a new JWT_SECRET, then update Render.
Songs uploaded before this fix are lost on Render (they were on a temporary disk) - upload them again.
