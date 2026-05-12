import "server-only";

import { z } from "zod";
import { getClovaOcrEnv } from "@/lib/env";
import { mapKoreanEnglishSentences } from "@/lib/ocr-text";
import type { OcrResult, ScanMode, ScanResult } from "@/lib/schemas/scan";
import { ocrResultSchema, scanResultSchema } from "@/lib/schemas/scan";

const clovaFieldSchema = z.object({
  inferText: z.string().optional(),
  lineBreak: z.boolean().optional(),
});

const clovaImageSchema = z.object({
  name: z.string().optional(),
  inferResult: z.string().optional(),
  message: z.string().optional(),
  fields: z.array(clovaFieldSchema).optional(),
});

const clovaResponseSchema = z.object({
  images: z.array(clovaImageSchema).optional(),
});

const clovaErrorResponseSchema = z.object({
  code: z.string().optional(),
  message: z.string().optional(),
  path: z.string().optional(),
});

function getClovaFormat(file: File) {
  if (file.type === "image/png" || file.name.toLowerCase().endsWith(".png")) {
    return "png";
  }

  return "jpg";
}

function createRequestId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function extractImageText(image: z.infer<typeof clovaImageSchema>) {
  if (image.inferResult && image.inferResult !== "SUCCESS") {
    throw new Error(image.message ?? "Clova OCR이 이미지 분석에 실패했습니다.");
  }

  return (
    image.fields
      ?.map((field) => `${field.inferText ?? ""}${field.lineBreak ? "\n" : " "}`)
      .join("")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/[ \t]{2,}/g, " ")
      .trim() ?? ""
  );
}

async function parseClovaResponse(response: Response) {
  const text = await response.text();
  const payload: unknown = text ? JSON.parse(text) : {};

  if (!response.ok) {
    const errorPayload = clovaErrorResponseSchema.safeParse(payload);
    const message = errorPayload.success
      ? [errorPayload.data.code, errorPayload.data.message, errorPayload.data.path]
          .filter(Boolean)
          .join(" | ")
      : `Clova OCR 요청에 실패했습니다. 상태 코드: ${response.status}`;

    throw new Error(message);
  }

  return clovaResponseSchema.parse(payload);
}

async function callClovaOcr(file: File) {
  const { invokeUrl, secretKey } = getClovaOcrEnv();
  const image = {
    format: getClovaFormat(file),
    name: file.name.replace(/\.[^.]+$/, "") || "image",
    data: Buffer.from(await file.arrayBuffer()).toString("base64"),
  };
  const response = await fetch(invokeUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-OCR-SECRET": secretKey,
    },
    body: JSON.stringify({
      version: "V2",
      requestId: createRequestId(),
      timestamp: Date.now(),
      images: [image],
    }),
  });
  const payload = await parseClovaResponse(response);

  return payload.images ?? [];
}

export async function analyzeImageWithClovaOcr(
  image: File,
  mode: ScanMode,
): Promise<ScanResult> {
  void mode;

  const images = await callClovaOcr(image);
  const text = images.map(extractImageText).filter(Boolean).join("\n\n");

  return scanResultSchema.parse({
    text,
    labels: [],
  });
}

export async function analyzeStudyImagesWithClovaOcr(
  files: File[],
): Promise<OcrResult> {
  const results = await Promise.all(
    files.map(async (file, index) => {
      const images = await callClovaOcr(file);
      const text = images.map(extractImageText).filter(Boolean).join("\n");

      return [`[${file.name || `image-${index + 1}`}]`, text]
        .filter(Boolean)
        .join("\n");
    }),
  );
  const text = results
    .filter(Boolean)
    .join("\n\n");
  const pairs = mapKoreanEnglishSentences(text);

  return ocrResultSchema.parse({
    text,
    pairs,
    mappingSource: "clova",
    mappingMessage: "Clova OCR 결과를 로컬 규칙으로 문장쌍 매핑했습니다.",
  });
}