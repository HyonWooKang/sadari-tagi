import "server-only";

import { ImageAnnotatorClient } from "@google-cloud/vision";
import { getVisionEnv } from "@/lib/env";
import { mapKoreanEnglishSentences } from "@/lib/ocr-text";
import type { PdfOcrResult, ScanMode, ScanResult } from "@/lib/schemas/scan";
import { pdfOcrResultSchema, scanResultSchema } from "@/lib/schemas/scan";

let visionClient: ImageAnnotatorClient | null = null;

function getVisionClient() {
  if (visionClient) {
    return visionClient;
  }

  const { credentials, projectId } = getVisionEnv();

  visionClient = new ImageAnnotatorClient({
    credentials,
    projectId,
  });

  return visionClient;
}

export async function analyzeImageWithVision(
  image: File,
  mode: ScanMode,
): Promise<ScanResult> {
  const client = getVisionClient();
  const imageBuffer = Buffer.from(await image.arrayBuffer());

  const features = [
    ...(mode !== "labels" ? [{ type: "TEXT_DETECTION" as const }] : []),
    ...(mode !== "text"
      ? [{ type: "LABEL_DETECTION" as const, maxResults: 10 }]
      : []),
  ];

  const [response] = await client.annotateImage({
    image: { content: imageBuffer },
    features,
  });

  return scanResultSchema.parse({
    text:
      response.fullTextAnnotation?.text ??
      response.textAnnotations?.[0]?.description ??
      "",
    labels:
      response.labelAnnotations?.map((label) => ({
        description: label.description ?? "Unknown",
        score: label.score ?? 0,
      })) ?? [],
  });
}

export async function analyzePdfWithVision(pdf: File): Promise<PdfOcrResult> {
  const client = getVisionClient();
  const pdfBuffer = Buffer.from(await pdf.arrayBuffer());

  const [response] = await client.batchAnnotateFiles({
    requests: [
      {
        inputConfig: {
          content: pdfBuffer,
          mimeType: "application/pdf",
        },
        features: [{ type: "DOCUMENT_TEXT_DETECTION" }],
        pages: [1, 2, 3, 4, 5],
      },
    ],
  });

  const text =
    response.responses?.[0]?.responses
      ?.map(
        (page) =>
          page.fullTextAnnotation?.text ??
          page.textAnnotations?.[0]?.description ??
          "",
      )
      .filter(Boolean)
      .join("\n\n") ?? "";

  return pdfOcrResultSchema.parse({
    text,
    pairs: mapKoreanEnglishSentences(text),
  });
}

async function analyzeImageDocumentTextWithVision(image: File) {
  const client = getVisionClient();
  const imageBuffer = Buffer.from(await image.arrayBuffer());

  const [response] = await client.annotateImage({
    image: { content: imageBuffer },
    features: [{ type: "DOCUMENT_TEXT_DETECTION" }],
  });

  return (
    response.fullTextAnnotation?.text ??
    response.textAnnotations?.[0]?.description ??
    ""
  );
}

function isPdfFile(file: File) {
  return (
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
  );
}

export async function analyzeStudyFilesWithVision(
  files: File[],
): Promise<PdfOcrResult> {
  const texts = await Promise.all(
    files.map(async (file) => {
      const result = isPdfFile(file)
        ? await analyzePdfWithVision(file)
        : { text: await analyzeImageDocumentTextWithVision(file) };

      return [`[${file.name}]`, result.text].filter(Boolean).join("\n");
    }),
  );
  const text = texts.filter(Boolean).join("\n\n");

  return pdfOcrResultSchema.parse({
    text,
    pairs: mapKoreanEnglishSentences(text),
  });
}
