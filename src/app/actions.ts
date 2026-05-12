"use server";

import {
  analyzeImageWithClovaOcr,
  analyzeStudyImagesWithClovaOcr,
} from "@/lib/clova-ocr";
import {
  parseScanImageFormData,
  parseScanStudyFilesFormData,
  type ScanResult,
  type StudyOcrResult,
} from "@/lib/schemas/scan";

export type ScanActionState = {
  status: "idle" | "success" | "error";
  message: string;
  result?: ScanResult;
  fieldErrors?: Record<string, string[]>;
};

function isUsefulErrorMessage(value: string) {
  const trimmed = value.trim();

  return (
    trimmed.length > 0 &&
    trimmed !== "undefined undefined: undefined" &&
    !/^undefined(?:\s+undefined)*(?::\s*undefined)?$/i.test(trimmed)
  );
}

function normalizeProviderErrorMessage(message: string) {
  if (/1021|template is released|Not Found Deploy Info/i.test(message)) {
    return "Clova OCR 템플릿 또는 서비스가 아직 배포되지 않았습니다. CLOVA OCR 콘솔에서 템플릿 저장 후 상단의 서비스 배포를 완료한 뒤 다시 시도해 주세요.";
  }

  if (/0011|images=size must be between 0 and 1/i.test(message)) {
    return "Clova OCR은 요청 1번에 이미지 1장만 받을 수 있습니다. 앱은 여러 이미지를 한 장씩 나누어 처리하도록 수정했습니다. dev 서버를 재시작한 뒤 다시 시도해 주세요.";
  }

  if (/CLOVA_OCR_INVOKE_URL|CLOVA_OCR_SECRET_KEY/i.test(message)) {
    return "Clova OCR 연동 정보가 없습니다. .env.local에 CLOVA_OCR_INVOKE_URL과 CLOVA_OCR_SECRET_KEY를 설정해 주세요.";
  }

  if (/401|403|unauthorized|forbidden|secret/i.test(message)) {
    return "Clova OCR 인증에 실패했습니다. Invoke URL과 Secret Key가 같은 도메인의 값인지 확인해 주세요.";
  }

  return message;
}

function describeActionError(error: unknown, fallbackMessage: string) {
  if (error instanceof Error && isUsefulErrorMessage(error.message)) {
    return normalizeProviderErrorMessage(error.message);
  }

  if (error && typeof error === "object") {
    const possibleError = error as {
      message?: unknown;
      details?: unknown;
      code?: unknown;
    };
    const parts = [possibleError.message, possibleError.details].filter(
      (value): value is string =>
        typeof value === "string" && isUsefulErrorMessage(value),
    );

    if (parts.length > 0) {
      return normalizeProviderErrorMessage(parts.join(" "));
    }
  }

  return fallbackMessage;
}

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
    const result = await analyzeImageWithClovaOcr(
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
    const message = describeActionError(
      error,
      "이미지 분석 중 오류가 발생했습니다. JPG/PNG 형식과 Clova OCR 설정을 확인해 주세요.",
    );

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
    const result = await analyzeStudyImagesWithClovaOcr(parsed.data.files);

    return {
      status: "success",
      message:
        result.pairs.length > 0
          ? (result.mappingMessage ?? "파일 OCR 매핑을 완료했습니다.")
          : "OCR은 완료했지만 문장 매핑이 비어 있습니다.",
      result,
    };
  } catch (error) {
    const message = describeActionError(
      error,
      "파일 분석 중 오류가 발생했습니다. JPG/PNG 이미지 형식, 용량, Clova OCR 설정을 확인해 주세요.",
    );

    return {
      status: "error",
      message,
    };
  }
}
