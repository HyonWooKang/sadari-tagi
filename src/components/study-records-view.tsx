"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import {
  getStudyRecordsSnapshot,
  parseStudyRecords,
  subscribeToStudyRecords,
} from "@/lib/study-storage";

function formatDuration(seconds: number) {
  return `${seconds}s`;
}

function formatKstDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function StudyRecordsView() {
  const recordsSnapshot = useSyncExternalStore(
    subscribeToStudyRecords,
    getStudyRecordsSnapshot,
    () => "[]",
  );
  const records = useMemo(
    () => parseStudyRecords(recordsSnapshot),
    [recordsSnapshot],
  );

  return (
    <main className="min-h-screen bg-white px-4 py-5 text-black sm:px-6 lg:px-8">
      <div className="mx-auto grid w-full max-w-5xl gap-6">
        <header className="flex flex-col gap-3 rounded-lg border-2 border-black bg-white p-5 shadow-[6px_6px_0_#2563eb] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-black uppercase text-red-600">Records</p>
            <h1 className="text-3xl font-black text-black">학습 기록</h1>
          </div>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-md border-2 border-black bg-white px-4 text-sm font-black shadow-[3px_3px_0_#111827] transition hover:-translate-y-0.5"
          >
            메인으로
          </Link>
        </header>

        <section className="rounded-lg border-2 border-black bg-white p-4 shadow-[8px_8px_0_#dc2626] sm:p-6">
          {records.length > 0 ? (
            <ul className="grid gap-3">
              {records.map((record, index) => (
                <li
                  key={record.id}
                  className="rounded-md border-2 border-black bg-white p-4"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-black text-blue-600">
                        #{index + 1} · {record.studyNumber}번째 공부
                      </p>
                      <p className="truncate text-lg font-black text-black">
                        {record.documentTitle}
                      </p>
                      <p className="mt-1 text-sm font-bold text-black/60">
                        {formatKstDate(record.completedAt)} KST
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-bold text-black/60">
                      {formatDuration(record.durationSeconds)} · {record.studiedPairCount}개 문장
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-md border-2 border-dashed border-black p-6 text-center text-sm font-semibold text-black/60">
              아직 완료한 학습 기록이 없습니다.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
