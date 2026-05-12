"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import type { DragEvent, FormEvent } from "react";
import { scanStudyFilesAction } from "@/app/actions";
import {
  assertLocalStorageAvailable,
  getNextDayNumber,
  getStoredDocumentsSnapshot,
  parseStoredDocuments,
  saveStudyDocuments,
  saveStudyFiles,
  subscribeToStudyStorage,
  type StudyDocument,
} from "@/lib/study-storage";
import type { SentencePair } from "@/lib/schemas/scan";

const acceptedTypes = new Set([
  "image/jpeg",
  "image/png",
]);

const pastedImageExtensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
};

type ReviewPair = SentencePair & {
  checked: boolean;
};

type PendingReview = {
  id: string;
  dayNumber: number;
  title: string;
  fileName: string;
  fileType: StudyDocument["fileType"];
  files: File[];
  sourceFiles: StudyDocument["sourceFiles"];
  ocrText: string;
};

function createId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createPastedImageFile(file: File, index: number) {
  const type = file.type || "image/png";
  const extension = pastedImageExtensions[type] ?? "png";

  return new File([file], `pasted-image-${Date.now()}-${index + 1}.${extension}`, {
    type,
    lastModified: Date.now(),
  });
}

function isAcceptedFile(file: File) {
  const fileName = file.name.toLowerCase();

  return (
    acceptedTypes.has(file.type) ||
    fileName.endsWith(".jpg") ||
    fileName.endsWith(".jpeg") ||
    fileName.endsWith(".png")
  );
}

function createBundleName(files: File[]) {
  if (files.length === 1) {
    return files[0].name;
  }

  return `${files[0].name} 외 ${files.length - 1}개`;
}

function getBundleType(files: File[]): StudyDocument["fileType"] {
  const hasImage = files.some((file) => file.type.startsWith("image/"));

  return hasImage ? "image" : "application/pdf";
}

export function PdfStudyDashboard() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [pendingReview, setPendingReview] = useState<PendingReview | null>(null);
  const [reviewPairs, setReviewPairs] = useState<ReviewPair[]>([]);
  const [message, setMessage] = useState(
    "JPG 또는 PNG 이미지를 올리면 한글과 영어 문장을 OCR로 매핑합니다.",
  );
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const storedDocumentsSnapshot = useSyncExternalStore(
    subscribeToStudyStorage,
    getStoredDocumentsSnapshot,
    () => "[]",
  );
  const documents = useMemo(
    () => parseStoredDocuments(storedDocumentsSnapshot),
    [storedDocumentsSnapshot],
  );

  const totalPairs = useMemo(
    () =>
      documents.reduce((total, document) => total + document.content.length, 0),
    [documents],
  );

  const selectFiles = useCallback((files: File[]) => {
    setError("");

    if (files.length === 0) {
      setSelectedFiles([]);
      return;
    }

    const rejectedFile = files.find((file) => !isAcceptedFile(file));
    if (rejectedFile) {
      setSelectedFiles([]);
      setError(`${rejectedFile.name}은 지원하지 않는 파일입니다. JPG 또는 PNG 이미지를 올려 주세요.`);
      return;
    }

    setSelectedFiles(files);
    setMessage(`${createBundleName(files)} 분석을 준비했습니다.`);
  }, []);

  useEffect(() => {
    function handlePaste(event: ClipboardEvent) {
      const clipboardItems = Array.from(event.clipboardData?.items ?? []);
      const imageFiles = clipboardItems
        .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
        .map((item) => item.getAsFile())
        .filter((file): file is File => file !== null)
        .map(createPastedImageFile);

      if (imageFiles.length === 0) {
        return;
      }

      event.preventDefault();
      selectFiles([...selectedFiles, ...imageFiles]);
    }

    window.addEventListener("paste", handlePaste);

    return () => {
      window.removeEventListener("paste", handlePaste);
    };
  }, [selectFiles, selectedFiles]);

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    selectFiles(Array.from(event.dataTransfer.files));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (selectedFiles.length === 0) {
      setError("먼저 JPG 또는 PNG 이미지 파일을 선택해 주세요.");
      return;
    }

    startTransition(async () => {
      try {
        assertLocalStorageAvailable();
        setError("");
        setMessage("파일을 OCR로 읽는 중입니다.");

        const formData = new FormData();
        selectedFiles.forEach((file) => formData.append("files", file));

        const scanState = await scanStudyFilesAction(formData);
        if (scanState.status === "error" || !scanState.result) {
          setError(
            scanState.fieldErrors?.files?.[0] ??
              scanState.message,
          );
          return;
        }

        const id = createId();
        const dayNumber = getNextDayNumber(documents);
        const fileName = createBundleName(selectedFiles);
        const title = `day${dayNumber}-${fileName}`;

        setPendingReview({
          id,
          dayNumber,
          title,
          fileName,
          fileType: getBundleType(selectedFiles),
          files: selectedFiles,
          sourceFiles: selectedFiles.map((file) => ({
            name: file.name,
            type: file.type || "application/octet-stream",
            size: file.size,
          })),
          ocrText: scanState.result.text,
        });
        setReviewPairs(
          scanState.result.pairs.map((pair) => ({ ...pair, checked: false })),
        );
        setMessage(`${scanState.message} 저장 전에 표를 확인해 주세요.`);
      } catch (caughtError) {
        const nextMessage =
          caughtError instanceof Error
            ? caughtError.message
            : "이미지 저장 중 오류가 발생했습니다.";
        setError(nextMessage);
      }
    });
  }

  function updateReviewPair(
    pairId: string,
    field: "korean" | "english",
    value: string,
  ) {
    setReviewPairs((pairs) =>
      pairs.map((pair) =>
        pair.id === pairId ? { ...pair, [field]: value } : pair,
      ),
    );
  }

  function toggleReviewPair(pairId: string, checked: boolean) {
    setReviewPairs((pairs) =>
      pairs.map((pair) => (pair.id === pairId ? { ...pair, checked } : pair)),
    );
  }

  function deleteCheckedReviewPairs() {
    setReviewPairs((pairs) => pairs.filter((pair) => !pair.checked));
  }

  function cancelReview() {
    setPendingReview(null);
    setReviewPairs([]);
    setMessage("파일을 다시 선택하거나 OCR을 다시 실행할 수 있습니다.");
  }

  function saveReviewedDocument() {
    if (!pendingReview) {
      return;
    }

    const pairs = reviewPairs
      .map((pair) => ({
        korean: pair.korean.trim(),
        english: pair.english.trim(),
      }))
      .filter((pair) => pair.korean && pair.english)
      .map((pair, index) => ({
        id: `pair-${index + 1}`,
        korean: pair.korean,
        english: pair.english,
      }));

    if (pairs.length === 0) {
      setError("저장할 한글-영어 문장쌍이 없습니다.");
      return;
    }

    startTransition(async () => {
      try {
        setError("");
        await saveStudyFiles(pendingReview.id, pendingReview.files);

        const studyDocument: StudyDocument = {
          id: pendingReview.id,
          dayNumber: pendingReview.dayNumber,
          title: pendingReview.title,
          fileName: pendingReview.fileName,
          fileType: pendingReview.fileType,
          pdfStorageKey: pendingReview.id,
          sourceStorageKey: pendingReview.id,
          sourceFiles: pendingReview.sourceFiles,
          createdAt: new Date().toISOString(),
          studyCount: 0,
          ocrText: pendingReview.ocrText,
          content: pairs,
          pairs,
        };

        saveStudyDocuments([studyDocument, ...documents]);
        setSelectedFiles([]);
        setPendingReview(null);
        setReviewPairs([]);
        if (inputRef.current) {
          inputRef.current.value = "";
        }
        setMessage("검토한 문장을 저장했습니다.");
      } catch (caughtError) {
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "검토한 문장을 저장하지 못했습니다.",
        );
      }
    });
  }

  return (
    <div className="grid gap-6">
      <form
        onSubmit={handleSubmit}
        className="grid gap-4 rounded-lg border-2 border-black bg-white p-4 shadow-[8px_8px_0_#111827] sm:p-6"
      >
        <div className="grid gap-4">
          <label
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex min-h-64 cursor-pointer flex-col items-center justify-center gap-4 rounded-md border-2 border-dashed p-6 text-center transition ${
              isDragging
                ? "border-blue-600 bg-blue-50"
                : "border-black bg-white hover:bg-blue-50"
            }`}
          >
            <input
              ref={inputRef}
              name="files"
              type="file"
              accept="image/jpeg,image/png,.jpg,.jpeg,.png"
              multiple
              className="sr-only"
              onChange={(event) => selectFiles(Array.from(event.target.files ?? []))}
            />
            <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-black bg-blue-600 text-2xl font-black text-white">
              +
            </span>
            <span className="text-xl font-black text-black sm:text-2xl">
              이미지를 여기에 드롭
            </span>
            <span className="max-w-xl text-sm leading-6 text-black/70">
              클릭해서 선택해도 됩니다. JPG/PNG 이미지 여러 장을 한 번에
              Clova OCR로 읽고, 붙여넣은 이미지도 함께 사용할 수 있습니다.
            </span>
            {selectedFiles.length > 0 ? (
              <div className="grid max-w-xl gap-2">
                {selectedFiles.map((file) => (
                  <span
                    key={`${file.name}-${file.size}`}
                    className="rounded-md border border-blue-600 bg-blue-50 px-3 py-2 text-sm font-bold text-blue-700"
                  >
                    {file.name}
                  </span>
                ))}
              </div>
            ) : null}
          </label>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p
            className={`text-sm font-semibold ${error ? "text-red-600" : "text-black/70"}`}
          >
            {error || message}
          </p>
          <button
            type="submit"
            disabled={isPending || selectedFiles.length === 0}
            className="h-11 rounded-md border-2 border-black bg-red-600 px-5 text-sm font-black text-white shadow-[4px_4px_0_#111827] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:bg-black/30 disabled:shadow-none"
          >
            {isPending ? "OCR 중" : "사다리 만들어줘"}
          </button>
        </div>
      </form>

      {pendingReview ? (
        <section className="rounded-lg border-2 border-black bg-white p-4 shadow-[8px_8px_0_#dc2626] sm:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm font-black uppercase text-blue-600">review</p>
              <h2 className="mt-1 text-2xl font-black text-black">
                저장 전 문장 검토
              </h2>
              <p className="mt-2 text-sm font-semibold text-black/60">
                좌측은 한글, 우측은 영어입니다. 셀에 마우스를 대고 바로 수정할 수 있습니다.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={deleteCheckedReviewPairs}
                disabled={!reviewPairs.some((pair) => pair.checked)}
                className="h-10 rounded-md border-2 border-black bg-white px-4 text-sm font-black text-black shadow-[3px_3px_0_#111827] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
              >
                체크 삭제
              </button>
              <button
                type="button"
                onClick={cancelReview}
                className="h-10 rounded-md border-2 border-black bg-white px-4 text-sm font-black text-black shadow-[3px_3px_0_#111827] transition hover:-translate-y-0.5"
              >
                다시 선택
              </button>
              <button
                type="button"
                onClick={saveReviewedDocument}
                disabled={isPending}
                className="h-10 rounded-md border-2 border-black bg-blue-600 px-4 text-sm font-black text-white shadow-[3px_3px_0_#111827] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:bg-black/30 disabled:shadow-none"
              >
                {isPending ? "저장 중" : "검토 완료 저장"}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-md border-2 border-black">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="bg-blue-50 text-xs font-black uppercase text-black">
                <tr>
                  <th className="w-14 border-b-2 border-r-2 border-black p-3">삭제</th>
                  <th className="w-16 border-b-2 border-r-2 border-black p-3">순번</th>
                  <th className="border-b-2 border-r-2 border-black p-3">한글</th>
                  <th className="border-b-2 border-black p-3">영어</th>
                </tr>
              </thead>
              <tbody>
                {reviewPairs.length > 0 ? (
                  reviewPairs.map((pair, index) => (
                    <tr key={pair.id} className="align-top odd:bg-white even:bg-black/[0.02]">
                      <td className="border-r-2 border-t-2 border-black p-3 text-center">
                        <input
                          type="checkbox"
                          checked={pair.checked}
                          onChange={(event) => toggleReviewPair(pair.id, event.target.checked)}
                          className="h-5 w-5 accent-red-600"
                          aria-label={`${index + 1}번 문장 삭제 선택`}
                        />
                      </td>
                      <td className="border-r-2 border-t-2 border-black p-3 font-black text-black">
                        {index + 1}
                      </td>
                      <td className="border-r-2 border-t-2 border-black p-2">
                        <textarea
                          value={pair.korean}
                          onChange={(event) => updateReviewPair(pair.id, "korean", event.target.value)}
                          className="min-h-20 w-full resize-y rounded-md border border-transparent bg-transparent p-2 font-semibold leading-6 text-black outline-none transition hover:border-blue-600 hover:bg-blue-50 focus:border-blue-600 focus:bg-blue-50"
                        />
                      </td>
                      <td className="border-t-2 border-black p-2">
                        <textarea
                          value={pair.english}
                          onChange={(event) => updateReviewPair(pair.id, "english", event.target.value)}
                          className="min-h-20 w-full resize-y rounded-md border border-transparent bg-transparent p-2 font-semibold leading-6 text-black outline-none transition hover:border-red-600 hover:bg-red-50 focus:border-red-600 focus:bg-red-50"
                        />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="p-6 text-center font-bold text-black/60">
                      OCR 결과에서 문장쌍을 찾지 못했습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="rounded-lg border-2 border-black bg-white p-4 shadow-[8px_8px_0_#2563eb] sm:p-6">
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-black uppercase text-red-600">
              localStorage + IndexedDB
            </p>
            <h2 className="text-2xl font-black text-black">공부한 내용</h2>
          </div>
          <p className="text-sm font-bold text-black/60">
            {documents.length}개 파일, {totalPairs}개 문장쌍
          </p>
        </div>

        {documents.length > 0 ? (
          <ul className="grid gap-3">
            {documents.map((document, index) => (
              <li
                key={document.id}
                className="flex flex-col gap-3 rounded-md border-2 border-black bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border-2 border-black bg-white text-sm font-black text-black">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-base font-black text-black">
                      {document.title}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-black/60">
                      {document.content.length}개 문장쌍 · 학습 {document.studyCount}회 · {new Date(document.createdAt).toLocaleDateString("ko-KR")}
                    </p>
                  </div>
                </div>
                <Link
                  href={`/quiz/${document.id}`}
                  className="inline-flex h-10 items-center justify-center rounded-md border-2 border-black bg-blue-600 px-4 text-sm font-black text-white shadow-[3px_3px_0_#111827] transition hover:-translate-y-0.5"
                >
                  Quiz 바로가기
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-md border-2 border-dashed border-black p-6 text-center text-sm font-semibold text-black/60">
            아직 저장한 학습 파일이 없습니다.
          </div>
        )}
      </section>
    </div>
  );
}
