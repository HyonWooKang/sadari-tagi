"use client";

import { type SentencePair } from "@/lib/schemas/scan";

export const STUDY_STORAGE_KEY = "sadari-tagi.study-pdfs.v1";
export const STUDY_RECORDS_STORAGE_KEY = "sadari-tagi.study-records.v1";

const STUDY_STORAGE_EVENT = "sadari-tagi.study-pdfs.changed";
const STUDY_RECORDS_EVENT = "sadari-tagi.study-records.changed";
const STUDY_DB_NAME = "sadari-tagi-study-files";
const STUDY_DB_VERSION = 1;
const STUDY_PDF_STORE_NAME = "pdfs";

export type StudySourceFile = {
  name: string;
  type: string;
  size: number;
};

export type StudyDocument = {
  id: string;
  dayNumber: number;
  title: string;
  fileName: string;
  fileType: "application/pdf" | "image" | "mixed";
  pdfStorageKey: string;
  sourceStorageKey: string;
  sourceFiles: StudySourceFile[];
  createdAt: string;
  studyCount: number;
  ocrText: string;
  content: SentencePair[];
  pairs: SentencePair[];
};

export type StudyRecord = {
  id: string;
  documentId: string;
  documentTitle: string;
  studyNumber: number;
  completedAt: string;
  durationSeconds: number;
  studiedPairCount: number;
};

export function getStoredDocumentsSnapshot() {
  if (typeof window === "undefined") {
    return "[]";
  }

  return window.localStorage.getItem(STUDY_STORAGE_KEY) ?? "[]";
}

export function getStudyRecordsSnapshot() {
  if (typeof window === "undefined") {
    return "[]";
  }

  return window.localStorage.getItem(STUDY_RECORDS_STORAGE_KEY) ?? "[]";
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
      const fileName =
        typeof document.fileName === "string"
          ? document.fileName
          : "untitled.pdf";
      const sourceFiles = Array.isArray(document.sourceFiles)
        ? document.sourceFiles.map((file: Partial<StudySourceFile>) => ({
            name: typeof file.name === "string" ? file.name : fileName,
            type:
              typeof file.type === "string"
                ? file.type
                : "application/octet-stream",
            size: Number.isFinite(file.size) ? file.size : 0,
          }))
        : [{ name: fileName, type: "application/pdf", size: 0 }];
      const fileType =
        document.fileType === "image" || document.fileType === "mixed"
          ? document.fileType
          : "application/pdf";

      return {
        id: String(document.id),
        dayNumber,
        title:
          typeof document.title === "string"
            ? document.title
            : `day${dayNumber}-${fileName}`,
        fileName,
        fileType,
        pdfStorageKey:
          typeof document.pdfStorageKey === "string"
            ? document.pdfStorageKey
            : String(document.id),
        sourceStorageKey:
          typeof document.sourceStorageKey === "string"
            ? document.sourceStorageKey
            : typeof document.pdfStorageKey === "string"
              ? document.pdfStorageKey
              : String(document.id),
        sourceFiles,
        createdAt:
          typeof document.createdAt === "string"
            ? document.createdAt
            : new Date().toISOString(),
        studyCount: Number.isInteger(document.studyCount)
          ? document.studyCount
          : 0,
        ocrText: typeof document.ocrText === "string" ? document.ocrText : "",
        content: pairs,
        pairs,
      } satisfies StudyDocument;
    });
  } catch {
    return [];
  }
}

export function parseStudyRecords(raw: string): StudyRecord[] {
  try {
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return [];
    }

    const normalizedRecords = parsed.map((record) => ({
      id: String(record.id),
      documentId: String(record.documentId),
      documentTitle:
        typeof record.documentTitle === "string"
          ? record.documentTitle
          : "저장된 학습 파일",
      studyNumber: Number.isInteger(record.studyNumber)
        ? record.studyNumber
        : 0,
      completedAt:
        typeof record.completedAt === "string"
          ? record.completedAt
          : new Date().toISOString(),
      durationSeconds: Number.isFinite(record.durationSeconds)
        ? record.durationSeconds
        : 0,
      studiedPairCount: Number.isInteger(record.studiedPairCount)
        ? record.studiedPairCount
        : 0,
    }));

    const studyCounts = new Map<string, number>();
    const recordsWithStudyNumbers = [...normalizedRecords]
      .sort(
        (a, b) =>
          new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime(),
      )
      .map((record) => {
        const nextStudyNumber =
          record.studyNumber || (studyCounts.get(record.documentId) ?? 0) + 1;
        studyCounts.set(record.documentId, nextStudyNumber);

        return {
          ...record,
          studyNumber: nextStudyNumber,
        };
      });

    return recordsWithStudyNumbers.sort(
      (a, b) =>
        new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
    );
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

export function subscribeToStudyRecords(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(STUDY_RECORDS_EVENT, onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(STUDY_RECORDS_EVENT, onStoreChange);
  };
}

export function notifyStudyStorageChanged() {
  window.dispatchEvent(new Event(STUDY_STORAGE_EVENT));
}

export function notifyStudyRecordsChanged() {
  window.dispatchEvent(new Event(STUDY_RECORDS_EVENT));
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

export function saveStudyRecords(records: StudyRecord[]) {
  window.localStorage.setItem(
    STUDY_RECORDS_STORAGE_KEY,
    JSON.stringify(records),
  );
  notifyStudyRecordsChanged();
}

export function getNextDayNumber(documents: StudyDocument[]) {
  return (
    documents.reduce((max, document) => Math.max(max, document.dayNumber), 0) +
    1
  );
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

function createRecordId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function completeStudySession({
  documentId,
  durationSeconds,
  studiedPairCount,
}: {
  documentId: string;
  durationSeconds: number;
  studiedPairCount: number;
}) {
  const documents = parseStoredDocuments(getStoredDocumentsSnapshot());
  const studyDocument = documents.find(
    (document) => document.id === documentId,
  );

  if (!studyDocument) {
    return;
  }

  saveStudyDocuments(
    documents.map((document) =>
      document.id === documentId
        ? { ...document, studyCount: document.studyCount + 1 }
        : document,
    ),
  );

  const records = parseStudyRecords(getStudyRecordsSnapshot());
  const record: StudyRecord = {
    id: createRecordId(),
    documentId,
    documentTitle: studyDocument.title,
    studyNumber: studyDocument.studyCount + 1,
    completedAt: new Date().toISOString(),
    durationSeconds,
    studiedPairCount,
  };

  saveStudyRecords([record, ...records]);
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
    request.addEventListener("error", () =>
      reject(request.error ?? new Error("IndexedDB를 열지 못했습니다.")),
    );
  });
}

export async function saveStudyFiles(documentId: string, files: File[]) {
  const database = await openStudyDatabase();

  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STUDY_PDF_STORE_NAME, "readwrite");
    const store = transaction.objectStore(STUDY_PDF_STORE_NAME);
    store.put(files, documentId);

    transaction.addEventListener("complete", () => {
      database.close();
      resolve();
    });
    transaction.addEventListener("error", () => {
      database.close();
      reject(
        transaction.error ??
          new Error("PDF를 IndexedDB에 저장하지 못했습니다."),
      );
    });
  });
}

export async function saveStudyPdf(documentId: string, pdf: File) {
  return saveStudyFiles(documentId, [pdf]);
}
