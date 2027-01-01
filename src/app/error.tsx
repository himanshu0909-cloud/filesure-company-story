"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div role="alert" className="p-8"><p>The story could not be displayed.</p><button className="mt-3 underline" onClick={reset}>Try again</button></div>;
}
