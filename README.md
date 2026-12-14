# PlaySlot

Part 3A is a single Next.js App Router page. The padel example illustrates an overlap in team availability. It reads no live data.

## Clean install

Use Node.js 24 and npm. From the folder containing `package.json` and `package-lock.json`, run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Use `npm ci` for a fresh checkout or after the lockfile changes. It replaces `node_modules` and leaves the lockfile unchanged.

No keys are needed. For future integrations, copy `.env.example` to `.env.local` and keep credentials out of Git.

## Local verification

Stop the development server and run each command after the previous one succeeds.

```sh
npm run lint
npm run typecheck
npm run build
npm start
```

At 360 px and desktop width, check for horizontal scrolling, follow **How it works** to the three steps and open **See an example**. Escape or the close button should dismiss the dialog.
