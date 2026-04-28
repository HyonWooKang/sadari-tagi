"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import type { DragEvent, FormEvent } from "react";
import { scanPdfAction } from "@/app/actions";
import { type SentencePair } from "@/lib/schemas/scan";

export const STUDY_STORAGE_KEY = "sadari-tagi.study-pdfs.v1";
const STUDY_STORAGE_EVENT = "sadari-tagi.study-pdfs.changed";

export type StudyDocument = {
  id: string;
  fileName: string;
  fileType: "application/pdf";
  fileDataUrl: string;
  createdAt: string;
  ocrText: string;
  pairs: SentencePair[];
};

function createId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getStoredDocumentsSnapshot() {
  if (typeof window === "undefined") {
    return "[]";
  }

  return window.localStorage.getItem(STUDY_STORAGE_KEY) ?? "[]";
}

export function parseStoredDocuments(raw: string): StudyDocument[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function subscribeToStudyStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(STUDY_STORAGE_EVENT, onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(STUDY_STORAGE_EVENT, onStoreChange);
  };
}

export function notifyStudyStorageChanged() {
  window.dispatchEvent(new Event(STUDY_STORAGE_EVENT));
}

function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result)));
    reader.addEventListener("error", () => reject(new Error("PDF 파일을 읽지 못했습니다.")));
    reader.readAsDataURL(file);
  });
}

function assertLocalStorageAvailable() {
  const testKey = "sadari-tagi.storage-test";
  window.localStorage.setItem(testKey, "ok");
  window.localStorage.removeItem(testKey);
}

export function PdfStudyDashboard() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [message, setMessage] = useState("PDF를 올리면 한글과 영어 문장을 OCR로 매핑합니다.");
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
    () => documents.reduce((total, document) => total + document.pairs.length, 0),
    [documents],
  );

  function saveDocuments(nextDocuments: StudyDocument[]) {
    window.localStorage.setItem(STUDY_STORAGE_KEY, JSON.stringify(nextDocuments));
    notifyStudyStorageChanged();
  }

  function selectFile(file: File | undefined) {
    setError("");

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setSelectedFile(null);
      setError("PDF 파일만 업로드할 수 있습니다.");
      return;
    }

    setSelectedFile(file);
    setMessage(`${file.name} 파일을 분석할 준비가 됐습니다.`);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    selectFile(event.dataTransfer.files[0]);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedFile) {
      setError("먼저 PDF 파일을 선택해 주세요.");
      return;
    }

    startTransition(async () => {
      try {
        assertLocalStorageAvailable();
        setError("");
        setMessage("PDF를 OCR로 읽는 중입니다.");

        const formData = new FormData();
        formData.set("pdf", selectedFile);

        const scanState = await scanPdfAction(formData);
        if (scanState.status === "error" || !scanState.result) {
          setError(scanState.fieldErrors?.pdf?.[0] ?? scanState.message);
          return;
        }

        const fileDataUrl = await fileToDataUrl(selectedFile);
        const studyDocument: StudyDocument = {
          id: createId(),
          fileName: selectedFile.name,
          fileType: "application/pdf",
          fileDataUrl,
          createdAt: new Date().toISOString(),
          ocrText: scanState.result.text,
          pairs: scanState.result.pairs,
        };

        saveDocuments([studyDocument, ...documents]);
        setSelectedFile(null);
        if (inputRef.current) {
          inputRef.current.value = "";
        }
        setMessage(scanState.message);
      } catch (caughtError) {
        const nextMessage = caughtError instanceof Error ? caughtError.message : "PDF 저장 중 오류가 발생했습니다.";
        setError(nextMessage);
      }
    });
  }

  return (
    <div className="grid gap-6">
      <form onSubmit={handleSubmit} className="grid gap-4 rounded-lg border-2 border-black bg-white p-4 shadow-[8px_8px_0_#111827] sm:p-6">
        <label
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex min-h-64 cursor-pointer flex-col items-center justify-center gap-4 rounded-md border-2 border-dashed p-6 text-center transition ${
            isDragging ? "border-blue-600 bg-blue-50" : "border-black bg-white hover:bg-blue-50"
          }`}
        >
          <input
            ref={inputRef}
            name="pdf"
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={(event) => selectFile(event.target.files?.[0])}
          />
          <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-black bg-blue-600 text-2xl font-black text-white">
            +
          </span>
          <span className="text-xl font-black text-black sm:text-2xl">PDF를 여기에 드롭</span>
          <span className="max-w-xl text-sm leading-6 text-black/70">
            클릭해서 선택해도 됩니다. 파일은 localStorage에 저장하고, OCR 결과의 한글과 영어 문장을 Quiz에서 사용합니다.
          </span>
          {selectedFile ? (
            <span className="rounded-md border border-blue-600 bg-blue-50 px-3 py-2 text-sm font-bold text-blue-700">
              {selectedFile.name}
            </span>
          ) : null}
        </label>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className={`text-sm font-semibold ${error ? "text-red-600" : "text-black/70"}`}>{error || message}</p>
          <button
            type="submit"
            disabled={isPending || !selectedFile}
            className="h-11 rounded-md border-2 border-black bg-red-600 px-5 text-sm font-black text-white shadow-[4px_4px_0_#111827] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:bg-black/30 disabled:shadow-none"
          >
            {isPending ? "OCR 중" : "저장하기"}
          </button>
        </div>
      </form>

      <section className="rounded-lg border-2 border-black bg-white p-4 shadow-[8px_8px_0_#2563eb] sm:p-6">
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-black uppercase text-red-600">localStorage</p>
            <h2 className="text-2xl font-black text-black">공부한 내용</h2>
          </div>
          <p className="text-sm font-bold text-black/60">{documents.length}개 파일, {totalPairs}개 문장쌍</p>
        </div>

        {documents.length > 0 ? (
          <ul className="grid gap-3">
            {documents.map((document) => (
              <li key={document.id} className="flex flex-col gap-3 rounded-md border-2 border-black bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-base font-black text-black">{document.fileName}</p>
                  <p className="mt-1 text-sm font-semibold text-black/60">
                    {document.pairs.length}개 문장쌍 저장됨
                  </p>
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
            아직 저장한 PDF가 없습니다.
          </div>
        )}
      </section>
    </div>
  );
}