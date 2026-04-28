import Link from "next/link";
import { PdfStudyDashboard } from "@/components/pdf-study-dashboard";

export default function Home() {
  return (
    <main className="min-h-screen bg-white px-4 py-6 text-black sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-7">
        <header className="flex flex-col gap-4 rounded-lg border-2 border-black bg-white p-5 shadow-[8px_8px_0_#2563eb] sm:flex-row sm:items-start sm:justify-between sm:p-6">
          <div>
            <p className="text-sm font-black uppercase text-blue-600">
              sadari-tagi
            </p>
            <h1 className="mt-2 max-w-3xl text-3xl font-black text-black sm:text-4xl">
              화이트보드처럼 파일을 올리고 바로 Quiz로 복습합니다.
            </h1>
            <p className="mt-3 max-w-2xl text-base font-semibold leading-7 text-black/70">
              파일명과 원본 데이터, OCR로 얻은 한글/영어 문장 매핑을 브라우저
              저장소에 보관합니다.
            </p>
          </div>
          <Link
            href="/records"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-md border-2 border-black bg-white px-4 text-sm font-black shadow-[3px_3px_0_#111827] transition hover:-translate-y-0.5"
          >
            기록 보기
          </Link>
        </header>

        <PdfStudyDashboard />
      </div>
    </main>
  );
}
