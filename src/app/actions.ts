"use server";

import { analyzeImageWithVision } from "@/lib/google-vision";
import { analyzePdfWithVision } from "@/lib/google-vision";
import { analyzeStudyFilesWithVision } from "@/lib/google-vision";
import {
  parseScanImageFormData,
  parseScanPdfFormData,
  parseScanStudyFilesFormData,
  type PdfOcrResult,
  type ScanResult,
  type StudyOcrResult,
} from "@/lib/schemas/scan";

export type ScanActionState = {
  status: "idle" | "success" | "error";
  message: string;
  result?: ScanResult;
  fieldErrors?: Record<string, string[]>;
};

export const initialScanActionState: ScanActionState = {
  status: "idle",
  message: "이미지를 업로드하면 텍스트와 라벨을 분석합니다.",
};

export async function scanImageAction(
  _previousState: ScanActionState,
  formData: FormData,
): Promise<ScanActionState> {
  const parsed = parseScanImageFormData(formData);

  if (!parsed.success) {
    return {
      status: "error",
      message: "입력값을 확인해 주세요.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const result = await analyzeImageWithVision(
      parsed.data.image,
      parsed.data.mode,
    );

    return {
      status: "success",
      message:
        result.text || result.labels.length > 0
          ? "분석을 완료했습니다."
          : "감지된 내용이 없습니다.",
      result,
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "이미지 분석 중 오류가 발생했습니다.";

    return {
      status: "error",
      message,
    };
  }
}

export type PdfScanActionState = {
  status: "success" | "error";
  message: string;
  result?: PdfOcrResult;
  fieldErrors?: Record<string, string[]>;
};

export async function scanPdfAction(
  formData: FormData,
): Promise<PdfScanActionState> {
  const parsed = parseScanPdfFormData(formData);

  if (!parsed.success) {
    return {
      status: "error",
      message: "PDF 입력값을 확인해 주세요.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const result = await analyzePdfWithVision(parsed.data.pdf);

    return {
      status: "success",
      message:
        result.pairs.length > 0
          ? "PDF를 저장하고 OCR 매핑을 완료했습니다."
          : "OCR은 완료했지만 문장 매핑이 비어 있습니다.",
      result,
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "PDF 분석 중 오류가 발생했습니다.";

    return {
      status: "error",
      message,
    };
  }
}

export type StudyFilesScanActionState = {
  status: "success" | "error";
  message: string;
  result?: StudyOcrResult;
  fieldErrors?: Record<string, string[]>;
};

export async function scanStudyFilesAction(
  formData: FormData,
): Promise<StudyFilesScanActionState> {
  const parsed = parseScanStudyFilesFormData(formData);

  if (!parsed.success) {
    return {
      status: "error",
      message: "업로드 파일을 확인해 주세요.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const result = await analyzeStudyFilesWithVision(parsed.data.files);

    return {
      status: "success",
      message:
        result.pairs.length > 0
          ? "파일을 저장하고 OCR 매핑을 완료했습니다."
          : "OCR은 완료했지만 문장 매핑이 비어 있습니다.",
      result,
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "파일 분석 중 오류가 발생했습니다.";

    return {
      status: "error",
      message,
    };
  }
}
