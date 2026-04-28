"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  getStoredDocumentsSnapshot,
  incrementStudyCount,
  parseStoredDocuments,
  subscribeToStudyStorage,
  type StudyDocument,
} from "@/lib/study-storage";

export function QuizView({ documentId }: { documentId: string }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAnswerVisible, setIsAnswerVisible] = useState(false);
  const countedDocumentIdRef = useRef<string | null>(null);
  const storedDocumentsSnapshot = useSyncExternalStore(
    subscribeToStudyStorage,
    getStoredDocumentsSnapshot,
    () => "[]",
  );
  const studyDocument = useMemo<StudyDocument | null>(() => {
    const documents = parseStoredDocuments(storedDocumentsSnapshot);
    return documents.find((document) => document.id === documentId) ?? null;
  }, [documentId, storedDocumentsSnapshot]);

  const pairs = studyDocument?.pairs ?? [];
  const currentPair = pairs[currentIndex];

  useEffect(() => {
    if (!studyDocument || countedDocumentIdRef.current === studyDocument.id) {
      return;
    }

    countedDocumentIdRef.current = studyDocument.id;
    incrementStudyCount(studyDocument.id);
  }, [studyDocument]);

  const progress = useMemo(() => {
    if (pairs.length === 0) {
      return "0 / 0";
    }

    return `${currentIndex + 1} / ${pairs.length}`;
  }, [currentIndex, pairs.length]);

  function move(delta: number) {
    if (pairs.length === 0) {
      return;
    }

    setCurrentIndex((index) => (index + delta + pairs.length) % pairs.length);
    setIsAnswerVisible(false);
  }

  return (
    <main className="min-h-screen bg-white px-4 py-5 text-black sm:px-6 lg:px-8">
      <div className="mx-auto grid w-full max-w-5xl gap-6">
        <header className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-md border-2 border-black bg-white px-4 text-sm font-black shadow-[3px_3px_0_#111827] transition hover:-translate-y-0.5"
          >
            메인으로
          </Link>
          <span className="rounded-md bg-blue-600 px-3 py-2 text-sm font-black text-white">
            {progress}
          </span>
        </header>

        <section className="rounded-lg border-2 border-black bg-white p-4 shadow-[8px_8px_0_#dc2626] sm:p-6">
          <div className="mb-6 border-b-2 border-black pb-4">
            <p className="text-sm font-black uppercase text-red-600">Quiz</p>
            <h1 className="mt-1 truncate text-2xl font-black text-black sm:text-3xl">
              {studyDocument?.fileName ?? "저장된 학습 파일"}
            </h1>
            {studyDocument ? (
              <p className="mt-2 text-sm font-bold text-black/60">
                {studyDocument.title} · 학습 {studyDocument.studyCount}회
              </p>
            ) : null}
          </div>

          {currentPair ? (
            <div className="grid gap-5">
              <article className="min-h-44 rounded-md border-2 border-black bg-blue-50 p-5">
                <p className="mb-3 text-sm font-black text-blue-700">English</p>
                <p className="text-xl font-black leading-8 text-black">
                  {currentPair.english}
                </p>
              </article>

              <article className="min-h-36 rounded-md border-2 border-black bg-white p-5">
                <p className="mb-3 text-sm font-black text-red-600">Korean</p>
                <p className="text-lg font-bold leading-8 text-black">
                  {isAnswerVisible
                    ? currentPair.korean
                    : "정답을 확인해 보세요."}
                </p>
              </article>

              <div className="grid gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => move(-1)}
                  className="h-11 rounded-md border-2 border-black bg-white px-4 text-sm font-black shadow-[3px_3px_0_#111827] transition hover:-translate-y-0.5"
                >
                  이전
                </button>
                <button
                  type="button"
                  onClick={() => setIsAnswerVisible((visible) => !visible)}
                  className="h-11 rounded-md border-2 border-black bg-red-600 px-4 text-sm font-black text-white shadow-[3px_3px_0_#111827] transition hover:-translate-y-0.5"
                >
                  {isAnswerVisible ? "가리기" : "정답 보기"}
                </button>
                <button
                  type="button"
                  onClick={() => move(1)}
                  className="h-11 rounded-md border-2 border-black bg-blue-600 px-4 text-sm font-black text-white shadow-[3px_3px_0_#111827] transition hover:-translate-y-0.5"
                >
                  다음
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-md border-2 border-dashed border-black p-6 text-center font-bold text-black/60">
              이 파일에서 사용할 문장쌍을 찾지 못했습니다.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
