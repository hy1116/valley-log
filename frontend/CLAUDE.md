# The frontend

Read with the root `CLAUDE.md`. `npm run build` (type check and bundle) and `npm run lint` are the checks; the frontend has no tests.

- The UI is clean and neutral (zinc tokens in `src/index.css`, light and dark), not decorated in the style of the game. Green is for completed things only. The theme is `data-theme` on `<html>`, set by `public/theme.js` and `src/theme.ts`: do not use `prefers-color-scheme` in CSS.
- **Client-side routes** need three places: `src/main.tsx`, the forwards in `SpaController` (or a reload gives 404), and `sections.ts` if it is a dashboard section.
- **Static files without a hash in their name** (favicon, icons) are cached by Cloudflare for hours: raise the `?v=` in the HTML when one changes.
- Snapshot fields can be null for farms on older mods: show the mod update instead of breaking.
- Notices for players go at the top of `src/notices.ts`; never change the `id` of one that was published.
