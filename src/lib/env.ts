import { z } from "zod";

const clovaOcrEnvSchema = z
  .object({
    CLOVA_OCR_INVOKE_URL: z.string().url().optional(),
    CLOVA_OCR_SECRET_KEY: z.string().min(1).optional(),
  })
  .refine(
    (env) => env.CLOVA_OCR_INVOKE_URL && env.CLOVA_OCR_SECRET_KEY,
    "CLOVA_OCR_INVOKE_URL과 CLOVA_OCR_SECRET_KEY가 필요합니다.",
  );

export function getClovaOcrEnv() {
  const parsed = clovaOcrEnvSchema.safeParse({
    CLOVA_OCR_INVOKE_URL: process.env.CLOVA_OCR_INVOKE_URL,
    CLOVA_OCR_SECRET_KEY: process.env.CLOVA_OCR_SECRET_KEY,
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues.map((issue) => issue.message).join(" "));
  }

  return {
    invokeUrl: parsed.data.CLOVA_OCR_INVOKE_URL!,
    secretKey: parsed.data.CLOVA_OCR_SECRET_KEY!,
  };
}