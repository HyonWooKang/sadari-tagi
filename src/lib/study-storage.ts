"use client";

import { type SentencePair } from "@/lib/schemas/scan";

export const STUDY_STORAGE_KEY = "sadari-tagi.study-pdfs.v1";

const STUDY_STORAGE_EVENT = "sadari-tagi.study-pdfs.changed";
const STUDY_DB_NAME = "sadari-tagi-study-files";
const STUDY_DB_VERSION = 1;
const STUDY_PDF_STORE_NAME = "pdfs";

export type StudyDocument = {
  id: string;
  dayNumber: number;
  title: string;
  fileName: string;
  fileType: "application/pdf";
  pdfStorageKey: string;
  createdAt: string;
  studyCount: number;
  ocrText: string;
  content: SentencePair[];
  pairs: SentencePair[];
};

export function getStoredDocumentsSnapshot() {
  if (typeof window === "undefined") {
    return "[]";
  }

  return window.localStorage.getItem(STUDY_STORAGE_KEY) ?? "[]";
}

export function parseStoredDocuments(raw: string): StudyDocument[] {
  try {
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.map((document, index) => {
      const pairs = Array.isArray(document.pairs)
        ? document.pairs
        : Array.isArray(document.content)
          ? document.content
          : [];
      const dayNumber = Number.isInteger(document.dayNumber)
        ? document.dayNumber
        : parsed.length - index;
      const fileName = typeof document.fileName === "string" ? document.fileName : "untitled.pdf";

      return {
        id: String(document.id),
        dayNumber,
        title: typeof document.title === "string" ? document.title : `day${dayNumber} ${fileName}`,
        fileName,
        fileType: "application/pdf",
        pdfStorageKey:
          typeof document.pdfStorageKey === "string" ? document.pdfStorageKey : String(document.id),
        createdAt: typeof document.createdAt === "string" ? document.createdAt : new Date().toISOString(),
        studyCount: Number.isInteger(document.studyCount) ? document.studyCount : 0,
        ocrText: typeof document.ocrText === "string" ? document.ocrText : "",
        content: pairs,
        pairs,
      } satisfies StudyDocument;
    });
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

export function assertLocalStorageAvailable() {
  const testKey = "sadari-tagi.storage-test";
  window.localStorage.setItem(testKey, "ok");
  window.localStorage.removeItem(testKey);
}

export function saveStudyDocuments(documents: StudyDocument[]) {
  window.localStorage.setItem(STUDY_STORAGE_KEY, JSON.stringify(documents));
  notifyStudyStorageChanged();
}

export function getNextDayNumber(documents: StudyDocument[]) {
  return documents.reduce((max, document) => Math.max(max, document.dayNumber), 0) + 1;
}

export function incrementStudyCount(documentId: string) {
  const documents = parseStoredDocuments(getStoredDocumentsSnapshot());
  const nextDocuments = documents.map((document) =>
    document.id === documentId
      ? { ...document, studyCount: document.studyCount + 1 }
      : document,
  );

  saveStudyDocuments(nextDocuments);
}

function openStudyDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("이 브라우저에서는 IndexedDB를 사용할 수 없습니다."));
      return;
    }

    const request = window.indexedDB.open(STUDY_DB_NAME, STUDY_DB_VERSION);

    request.addEventListener("upgradeneeded", () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STUDY_PDF_STORE_NAME)) {
        database.createObjectStore(STUDY_PDF_STORE_NAME);
      }
    });
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error ?? new Error("IndexedDB를 열지 못했습니다.")));
  });
}

export async function saveStudyPdf(documentId: string, pdf: File) {
  const database = await openStudyDatabase();

  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STUDY_PDF_STORE_NAME, "readwrite");
    const store = transaction.objectStore(STUDY_PDF_STORE_NAME);
    store.put(pdf, documentId);

    transaction.addEventListener("complete", () => {
      database.close();
      resolve();
    });
    transaction.addEventListener("error", () => {
      database.close();
      reject(transaction.error ?? new Error("PDF를 IndexedDB에 저장하지 못했습니다."));
    });
  });
}