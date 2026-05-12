# sadari-tagi Copilot Instructions

- Use Next.js App Router, React Server Components, and Server Actions for server-side workflows.
- Keep CLOVA OCR calls in server-only modules or Server Actions. Never expose credentials to client components.
- Use Zod for runtime validation at form, environment, and external API boundaries.
- Prefer small, typed modules under `src/lib` for shared server utilities and schemas.
- Keep UI changes consistent with Tailwind CSS v4 and the existing `src/app` structure.
- Use a whiteboard visual concept for the app UI: white surfaces with blue, red, and black accents.
- Primary workflow: image drag-and-drop/paste upload, CLOVA OCR Korean/English sentence mapping, localStorage-backed study list, and quiz navigation.
- Validate changes with `npm run lint` and `npm run build` when practical.
