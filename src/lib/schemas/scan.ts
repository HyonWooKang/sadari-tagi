import { z } from "zod";

export const scanModeSchema = z.enum(["all", "text", "labels"]);

export const MAX_IMAGE_SIZE_BYTES = 8 * 1024 * 1024;
export const MAX_STUDY_FILE_COUNT = 12;

const acceptedImageTypes = new Set([
  "image/jpeg",
  "image/png",
]);

function isAcceptedImageFile(file: File) {
  const fileName = file.name.toLowerCase();

  return (
    acceptedImageTypes.has(file.type) ||
    fileName.endsWith(".jpg") ||
    fileName.endsWith(".jpeg") ||
    fileName.endsWith(".png")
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
      "JPG, PNG 이미지만 지원합니다.",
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

export const ocrResultSchema = z.object({
  text: z.string(),
  pairs: z.array(sentencePairSchema),
  mappingSource: z.enum(["clova"]).default("clova"),
  mappingMessage: z.string().optional(),
});

export type ScanMode = z.infer<typeof scanModeSchema>;
export type ScanImageFormInput = z.infer<typeof scanImageFormSchema>;
export type ScanResult = z.infer<typeof scanResultSchema>;
export type SentencePair = z.infer<typeof sentencePairSchema>;
export type OcrResult = z.infer<typeof ocrResultSchema>;
export type PdfOcrResult = OcrResult;
export type StudyOcrResult = OcrResult;

export function parseScanImageFormData(formData: FormData) {
  return scanImageFormSchema.safeParse({
    image: formData.get("image"),
    mode: formData.get("mode") ?? "all",
  });
}

export const scanStudyFilesFormSchema = z.object({
  files: z
    .array(
      z
        .custom<File>(
          (value) =>
            value instanceof Blob && typeof (value as File).name === "string",
          "이미지 파일을 선택해 주세요.",
        )
        .refine((file) => file.size > 0, "비어 있는 파일은 분석할 수 없습니다.")
        .refine(
          isAcceptedImageFile,
          "Clova OCR 연동은 JPG, PNG 이미지만 지원합니다.",
        )
        .refine(
          (file) => file.size <= MAX_IMAGE_SIZE_BYTES,
          "이미지는 8MB 이하만 업로드할 수 있습니다.",
        ),
    )
    .min(1, "파일을 1개 이상 선택해 주세요.")
    .max(
      MAX_STUDY_FILE_COUNT,
      `한 번에 최대 ${MAX_STUDY_FILE_COUNT}개까지 업로드할 수 있습니다.`,
    ),
});

export type ScanStudyFilesFormInput = z.infer<typeof scanStudyFilesFormSchema>;

export function parseScanStudyFilesFormData(formData: FormData) {
  return scanStudyFilesFormSchema.safeParse({
    files: formData
      .getAll("files")
      .filter(
        (value): value is File =>
          value instanceof Blob && typeof (value as File).name === "string",
      ),
  });
}
