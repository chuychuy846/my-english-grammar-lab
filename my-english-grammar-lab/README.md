# My English Grammar Lab

React + Vite project prepared from the supplied TSX source.

## Run locally
1. Install Node.js (LTS).
2. In this folder run `npm install`.
3. Run `npm run dev` and open the local URL shown in the terminal.
4. Run `npm run build` to check the production build.

## Deploy
Upload this project folder to a GitHub repository, then import that repository into Vercel. Framework preset: Vite; build command: `npm run build`; output directory: `dist`.

## Important configuration
The source currently contains demo Firebase configuration. Login and cross-device cloud sync will not work until a real Firebase project is configured. Gemini features also need a valid Gemini API key configured in the app. Do not expose production secrets in public client-side code; use a server-side endpoint for production.
