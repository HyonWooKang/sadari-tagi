"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { type SentencePair } from "@/lib/schemas/scan";
import {
  completeStudySession,
  getStoredDocumentsSnapshot,
  parseStoredDocuments,
  subscribeToStudyStorage,
  type StudyDocument,
} from "@/lib/study-storage";

const KOREAN_ONLY_SECONDS = 7;
const ENGLISH_VISIBLE_SECONDS = 5;
const TOTAL_PAIR_SECONDS = KOREAN_ONLY_SECONDS + ENGLISH_VISIBLE_SECONDS;

type StudyStatus = "idle" | "running" | "paused" | "finished";

function shufflePairs(pairs: SentencePair[]) {
  const nextPairs = [...pairs];

  for (let index = nextPairs.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [nextPairs[index], nextPairs[swapIndex]] = [
      nextPairs[swapIndex],
      nextPairs[index],
    ];
  }

  return nextPairs;
}

function formatSeconds(seconds: number) {
  return `${seconds}s`;
}

export function QuizView({ documentId }: { documentId: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<StudyStatus>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [pairElapsedSeconds, setPairElapsedSeconds] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sessionPairs, setSessionPairs] = useState<SentencePair[]>([]);
  const storedDocumentsSnapshot = useSyncExternalStore(
    subscribeToStudyStorage,
    getStoredDocumentsSnapshot,
    () => "[]",
  );
  const studyDocument = useMemo<StudyDocument | null>(() => {
    const documents = parseStoredDocuments(storedDocumentsSnapshot);
    return documents.find((document) => document.id === documentId) ?? null;
  }, [documentId, storedDocumentsSnapshot]);

  const savedPairs = useMemo(
    () => studyDocument?.content ?? [],
    [studyDocument],
  );
  const currentPair = sessionPairs[currentIndex];
  const hasStarted = status !== "idle" && sessionPairs.length > 0;
  const isEnglishVisible =
    hasStarted && pairElapsedSeconds >= KOREAN_ONLY_SECONDS;
  const isPaused = status === "paused";
  const progress = hasStarted
    ? `${Math.min(currentIndex + 1, sessionPairs.length)} / ${sessionPairs.length}`
    : "0 / 0";

  const startStudy = useCallback(() => {
    if (savedPairs.length === 0) {
      return;
    }

    setSessionPairs(shufflePairs(savedPairs));
    setCurrentIndex(0);
    setElapsedSeconds(0);
    setPairElapsedSeconds(0);
    setStatus("running");
  }, [savedPairs]);

  const stopStudy = useCallback(() => {
    setStatus("idle");
    setSessionPairs([]);
    setCurrentIndex(0);
    setElapsedSeconds(0);
    setPairElapsedSeconds(0);
  }, []);

  const togglePause = useCallback(() => {
    setStatus((currentStatus) => {
      if (currentStatus === "running") {
        return "paused";
      }

      if (currentStatus === "paused") {
        return "running";
      }

      return currentStatus;
    });
  }, []);

  const completeSession = useCallback(() => {
    if (!studyDocument || status !== "finished") {
      return;
    }

    completeStudySession({
      documentId: studyDocument.id,
      durationSeconds: elapsedSeconds,
      studiedPairCount: sessionPairs.length,
    });
    router.push("/");
  }, [elapsedSeconds, router, sessionPairs.length, status, studyDocument]);

  useEffect(() => {
    if (status !== "running") {
      return;
    }

    const intervalId = window.setInterval(() => {
      setElapsedSeconds((seconds) => seconds + 1);
      setPairElapsedSeconds((seconds) => {
        const nextSeconds = seconds + 1;

        if (nextSeconds < TOTAL_PAIR_SECONDS) {
          return nextSeconds;
        }

        setCurrentIndex((index) => {
          if (index + 1 >= sessionPairs.length) {
            setStatus("finished");
            return index;
          }

          return index + 1;
        });

        return currentIndex + 1 >= sessionPairs.length ? nextSeconds : 0;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [currentIndex, sessionPairs.length, status]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.code !== "Space" || event.repeat) {
        return;
      }

      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      event.preventDefault();
      togglePause();
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [togglePause]);

  return (
    <main className="min-h-screen bg-white px-4 py-5 text-black sm:px-6 lg:px-8">
      <div className="mx-auto grid w-full max-w-5xl gap-6">
        <header className="grid gap-3 rounded-lg border-2 border-black bg-white p-4 shadow-[6px_6px_0_#2563eb] sm:grid-cols-[auto_1fr_auto] sm:items-center sm:p-5">
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-md border-2 border-black bg-white px-4 text-sm font-black shadow-[3px_3px_0_#111827] transition hover:-translate-y-0.5"
          >
            메인으로
          </Link>
          <div className="min-w-0 sm:text-center">
            <p className="text-xs font-black uppercase text-red-600">Study</p>
            <h1 className="truncate text-2xl font-black text-black sm:text-3xl">
              {studyDocument?.title ?? "저장된 학습 파일"}
            </h1>
          </div>
          <div className="flex items-center gap-2 sm:justify-end">
            <span className="rounded-md bg-blue-600 px-3 py-2 text-sm font-black text-white">
              {formatSeconds(elapsedSeconds)}
            </span>
            <span className="rounded-md border-2 border-black bg-white px-3 py-1.5 text-sm font-black text-black">
              {progress}
            </span>
          </div>
        </header>

        <section className="rounded-lg border-2 border-black bg-white p-4 shadow-[8px_8px_0_#dc2626] sm:p-6">
          <div className="grid min-h-[420px] gap-5">
            <article className="min-h-44 rounded-md border-2 border-black bg-white p-5">
              <p className="mb-3 text-sm font-black text-red-600">Korean</p>
              <p className="text-xl font-black leading-9 text-black sm:text-2xl">
                {currentPair ? currentPair.korean : ""}
              </p>
            </article>

            <article className="min-h-44 rounded-md border-2 border-black bg-blue-50 p-5">
              <p className="mb-3 text-sm font-black text-blue-700">English</p>
              <p className="text-xl font-black leading-9 text-black sm:text-2xl">
                {isEnglishVisible && currentPair ? currentPair.english : ""}
              </p>
            </article>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-center">
            <p className="text-sm font-bold text-black/60">
              {status === "idle"
                ? "시작 전에는 문장이 표시되지 않습니다."
                : null}
              {status === "running"
                ? "7초 뒤 영어 문장, 5초 뒤 다음 문장으로 넘어갑니다."
                : null}
              {status === "paused"
                ? "일시정지 중입니다. Space bar로 다시 시작합니다."
                : null}
              {status === "finished"
                ? "모든 문장을 마쳤습니다. 완료를 눌러 기록을 저장합니다."
                : null}
            </p>
            <button
              type="button"
              onClick={
                status === "idle" || status === "finished"
                  ? startStudy
                  : stopStudy
              }
              disabled={savedPairs.length === 0}
              className="h-11 rounded-md border-2 border-black bg-red-600 px-5 text-sm font-black text-white shadow-[3px_3px_0_#111827] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:bg-black/30 disabled:shadow-none"
            >
              {status === "idle" || status === "finished" ? "시작" : "중단"}
            </button>
            <button
              type="button"
              onClick={completeSession}
              disabled={status !== "finished"}
              className="h-11 rounded-md border-2 border-black bg-blue-600 px-5 text-sm font-black text-white shadow-[3px_3px_0_#111827] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:bg-black/30 disabled:shadow-none"
            >
              완료
            </button>
          </div>

          {isPaused ? (
            <div className="mt-4 rounded-md border-2 border-black bg-white p-3 text-center text-sm font-black text-black">
              PAUSE
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
