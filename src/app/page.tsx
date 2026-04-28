import { PdfStudyDashboard } from "@/components/pdf-study-dashboard";

export default function Home() {
  return (
    <main className="min-h-screen bg-white px-4 py-6 text-black sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-7">
        <header className="rounded-lg border-2 border-black bg-white p-5 shadow-[8px_8px_0_#2563eb] sm:p-6">
          <p className="text-sm font-black uppercase text-blue-600">
            sadari-tagi
          </p>
          <h1 className="mt-2 max-w-3xl text-3xl font-black text-black sm:text-4xl">
            화이트보드처럼 PDF를 올리고 바로 Quiz로 복습합니다.
          </h1>
          <p className="mt-3 max-w-2xl text-base font-semibold leading-7 text-black/70">
            파일명과 PDF 데이터, OCR로 얻은 한글/영어 문장 매핑을 브라우저
            localStorage에 저장합니다.
          </p>
        </header>

        <PdfStudyDashboard />
      </div>
    </main>
  );
}
