"use client";

import { useActionState, useMemo, useState } from "react";
import Image from "next/image";
import { scanImageAction } from "@/app/actions";

const initialScanActionState = {
  status: "idle" as const,
  message: "이미지를 업로드하면 Clova OCR로 텍스트를 분석합니다.",
};

export function ImageScanForm() {
  const [state, formAction, pending] = useActionState(
    scanImageAction,
    initialScanActionState,
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const readableText = useMemo(() => state.result?.text.trim() ?? "", [state.result]);

  function handlePreview(file: File | undefined) {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setPreviewUrl(file ? URL.createObjectURL(file) : null);
  }

  function speakResult() {
    if (!readableText || typeof window === "undefined") {
      return;
    }

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(readableText));
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
      <form action={formAction} className="space-y-5 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-900" htmlFor="image">
            이미지
          </label>
          <input
            id="image"
            name="image"
            type="file"
            accept="image/jpeg,image/png,.jpg,.jpeg,.png"
            className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 file:mr-4 file:rounded-md file:border-0 file:bg-slate-900 file:px-3 file:py-2 file:text-sm file:font-medium file:text-white"
            onChange={(event) => handlePreview(event.target.files?.[0])}
          />
          {state.fieldErrors?.image ? (
            <p className="text-sm text-red-600">{state.fieldErrors.image[0]}</p>
          ) : null}
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-slate-900">분석 모드</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              ["all", "전체"],
              ["text", "텍스트"],
              ["labels", "라벨"],
            ].map(([value, label]) => (
              <label
                key={value}
                className="flex items-center justify-center rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 has-[:checked]:border-slate-950 has-[:checked]:bg-slate-950 has-[:checked]:text-white"
              >
                <input
                  className="sr-only"
                  type="radio"
                  name="mode"
                  value={value}
                  defaultChecked={value === "all"}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        {previewUrl ? (
          <Image
            src={previewUrl}
            alt="업로드 미리보기"
            width={720}
            height={420}
            unoptimized
            className="max-h-80 w-full rounded-md border border-slate-200 object-contain"
          />
        ) : null}

        <button
          type="submit"
          disabled={pending}
          className="h-11 w-full rounded-md bg-slate-950 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          {pending ? "분석 중" : "분석하기"}
        </button>

        <p className={state.status === "error" ? "text-sm text-red-600" : "text-sm text-slate-600"}>
          {state.message}
        </p>
      </form>

      <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-950">분석 결과</h2>
          <button
            type="button"
            onClick={speakResult}
            disabled={!readableText}
            className="h-9 rounded-md border border-slate-300 px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            읽어주기
          </button>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-medium text-slate-700">텍스트</h3>
          <pre className="min-h-36 whitespace-pre-wrap rounded-md bg-slate-50 p-3 text-sm leading-6 text-slate-800">
            {readableText || "아직 추출된 텍스트가 없습니다."}
          </pre>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-medium text-slate-700">라벨</h3>
          {state.result?.labels.length ? (
            <ul className="space-y-2">
              {state.result.labels.map((label) => (
                <li
                  key={`${label.description}-${label.score}`}
                  className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-sm"
                >
                  <span className="font-medium text-slate-800">{label.description}</span>
                  <span className="text-slate-500">{Math.round(label.score * 100)}%</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-500">아직 감지된 라벨이 없습니다.</p>
          )}
        </div>
      </section>
    </div>
  );
}