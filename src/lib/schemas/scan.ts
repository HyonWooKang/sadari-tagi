import { z } from "zod";

export const scanModeSchema = z.enum(["all", "text", "labels"]);

export const MAX_IMAGE_SIZE_BYTES = 8 * 1024 * 1024;
export const MAX_PDF_SIZE_BYTES = 10 * 1024 * 1024;

const acceptedImageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

export const scanImageFormSchema = z.object({
  image: z
    .custom<File>(
      (value) =>
        value instanceof Blob && typeof (value as File).name === "string",
      "이미지 파일을 선택해 주세요.",
    )
    .refine((file) => file.size > 0, "비어 있는 파일은 분석할 수 없습니다.")
    .refine(
      (file) => file.size <= MAX_IMAGE_SIZE_BYTES,
      "이미지는 8MB 이하만 업로드할 수 있습니다.",
    )
    .refine(
      (file) => acceptedImageTypes.has(file.type),
      "JPG, PNG, WebP, HEIC 이미지만 지원합니다.",
    ),
  mode: scanModeSchema.default("all"),
});

export const visionLabelSchema = z.object({
  description: z.string(),
  score: z.number().min(0).max(1),
});

export const scanResultSchema = z.object({
  text: z.string(),
  labels: z.array(visionLabelSchema),
});

export const sentencePairSchema = z.object({
  id: z.string(),
  korean: z.string(),
  english: z.string(),
});

export const pdfOcrResultSchema = z.object({
  text: z.string(),
  pairs: z.array(sentencePairSchema),
});

export type ScanMode = z.infer<typeof scanModeSchema>;
export type ScanImageFormInput = z.infer<typeof scanImageFormSchema>;
export type ScanResult = z.infer<typeof scanResultSchema>;
export type SentencePair = z.infer<typeof sentencePairSchema>;
export type PdfOcrResult = z.infer<typeof pdfOcrResultSchema>;

export function parseScanImageFormData(formData: FormData) {
  return scanImageFormSchema.safeParse({
    image: formData.get("image"),
    mode: formData.get("mode") ?? "all",
  });
}

export const scanPdfFormSchema = z.object({
  pdf: z
    .custom<File>(
      (value) =>
        value instanceof Blob && typeof (value as File).name === "string",
      "PDF 파일을 선택해 주세요.",
    )
    .refine((file) => file.size > 0, "비어 있는 파일은 분석할 수 없습니다.")
    .refine(
      (file) => file.size <= MAX_PDF_SIZE_BYTES,
      "OCR 처리를 위해 PDF는 10MB 이하만 업로드할 수 있습니다.",
    )
    .refine(
      (file) =>
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf"),
      "PDF 파일만 업로드할 수 있습니다.",
    ),
});

export type ScanPdfFormInput = z.infer<typeof scanPdfFormSchema>;

export function parseScanPdfFormData(formData: FormData) {
  return scanPdfFormSchema.safeParse({
    pdf: formData.get("pdf"),
  });
}
