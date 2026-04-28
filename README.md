# sadari-tagi

Next.js App Router, Server Actions, Zod, Google Cloud Vision API로 만든 이미지 스캔 스타터입니다. 이미지를 업로드하면 서버 액션이 Vision API를 호출해 텍스트와 라벨을 분석하고, 브라우저의 Web Speech API로 추출된 텍스트를 읽을 수 있습니다.

## Stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS v4
- Server Actions
- Zod
- Google Cloud Vision API

## Getting Started

Install dependencies:

```bash
npm install
```

Create a local env file:

```bash
cp .env.example .env.local
```

Set one of these authentication options in `.env.local`:

- `GOOGLE_APPLICATION_CREDENTIALS`: absolute path to a Google Cloud service account JSON file
- `GOOGLE_APPLICATION_CREDENTIALS_JSON`: service account JSON content for hosted environments

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Project Structure

- `src/app/actions.ts`: Server Action for image scanning
- `src/lib/google-vision.ts`: server-only Google Vision client
- `src/lib/env.ts`: environment validation
- `src/lib/schemas/scan.ts`: Zod schemas and shared types
- `src/components/image-scan-form.tsx`: upload, result, and speech UI

## Scripts

```bash
npm run dev
npm run lint
npm run build
```

## Notes

- Google Cloud Vision must be enabled for the selected Google Cloud project.
- Service account credentials should never be committed. `.env*` files are ignored by git.
- `GOOGLE_APPLICATION_CREDENTIALS_JSON` is useful for deployment platforms where file paths are awkward.
- For production, consider adding request rate limiting and persistent scan history.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
