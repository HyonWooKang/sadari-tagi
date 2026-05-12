# sadari-tagi

Next.js App Router, Server Actions, Zod, CLOVA OCR로 만든 영어 학습용 OCR 앱입니다. 이미지를 업로드하면 서버 액션이 CLOVA OCR을 호출해 텍스트를 추출하고, 로컬 매핑 규칙으로 한글/영어 문장쌍을 만든 뒤 저장 전 리뷰 화면으로 넘깁니다.

## Stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS v4
- Server Actions
- Zod
- CLOVA OCR

## Getting Started

Install dependencies:

```bash
npm install
```

Create a local env file:

```bash
cp .env.example .env.local
```

Set these CLOVA OCR values in `.env.local`:

- `CLOVA_OCR_INVOKE_URL`: API Gateway Invoke URL from CLOVA OCR domain settings
- `CLOVA_OCR_SECRET_KEY`: Secret Key from CLOVA OCR API Gateway settings

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Project Structure

- `src/app/actions.ts`: Server Action for image scanning
- `src/lib/clova-ocr.ts`: server-only CLOVA OCR client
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

- CLOVA OCR API Gateway integration must be configured for the selected domain.
- CLOVA OCR accepts one image per request, so multi-image uploads are processed as multiple OCR requests and then merged locally.
- Secret keys should never be committed. `.env*` files are ignored by git.
- For production, consider adding request rate limiting and persistent scan history.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
