import { z } from "zod";

export const scanModeSchema = z.enum(["all", "text", "labels"]);

export const MAX_IMAGE_SIZE_BYTES = 8 * 1024 * 1024;
export const MAX_PDF_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_STUDY_FILE_COUNT = 12;

const acceptedImageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const acceptedStudyFileTypes = new Set([
  "application/pdf",
  ...acceptedImageTypes,
]);

function isPdfFile(file: File) {
  return (
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
  );
}

function isAcceptedStudyFile(file: File) {
  return isPdfFile(file) || acceptedStudyFileTypes.has(file.type);
}

function isStudyFileWithinSizeLimit(file: File) {
  return (
    file.size <= (isPdfFile(file) ? MAX_PDF_SIZE_BYTES : MAX_IMAGE_SIZE_BYTES)
  );
}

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
export type StudyOcrResult = PdfOcrResult;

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

export const scanStudyFilesFormSchema = z.object({
  files: z
    .array(
      z
        .custom<File>(
          (value) =>
            value instanceof Blob && typeof (value as File).name === "string",
          "PDF 또는 이미지 파일을 선택해 주세요.",
        )
        .refine((file) => file.size > 0, "비어 있는 파일은 분석할 수 없습니다.")
        .refine(
          isAcceptedStudyFile,
          "PDF, JPG, PNG, WebP, HEIC 이미지만 지원합니다.",
        )
        .refine(
          isStudyFileWithinSizeLimit,
          "PDF는 10MB 이하, 이미지는 8MB 이하만 업로드할 수 있습니다.",
        ),
    )
    .min(1, "파일을 1개 이상 선택해 주세요.")
    .max(
      MAX_STUDY_FILE_COUNT,
      `한 번에 최대 ${MAX_STUDY_FILE_COUNT}개까지 업로드할 수 있습니다.`,
    ),
  prompt: z.string().max(6000, "기본 prompt가 너무 깁니다.").optional(),
  pageInfo: z.string().max(1200, "페이지 정보는 1200자 이하로 입력해 주세요.").optional(),
  extraInfo: z.string().max(1200, "기타 정보는 1200자 이하로 입력해 주세요.").optional(),
});

export type ScanPdfFormInput = z.infer<typeof scanPdfFormSchema>;
export type ScanStudyFilesFormInput = z.infer<typeof scanStudyFilesFormSchema>;

export function parseScanPdfFormData(formData: FormData) {
  return scanPdfFormSchema.safeParse({
    pdf: formData.get("pdf"),
  });
}

export function parseScanStudyFilesFormData(formData: FormData) {
  return scanStudyFilesFormSchema.safeParse({
    files: formData
      .getAll("files")
      .filter(
        (value): value is File =>
          value instanceof Blob && typeof (value as File).name === "string",
      ),
    prompt: formData.get("prompt")?.toString(),
    pageInfo: formData.get("pageInfo")?.toString(),
    extraInfo: formData.get("extraInfo")?.toString(),
  });
}
