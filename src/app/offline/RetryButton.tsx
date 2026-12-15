"use client";

export function RetryButton() {
  return (
    <div className="flex justify-center gap-2">
      <button className="btn-primary" onClick={() => window.location.reload()}>Try again</button>
      <button className="btn-secondary" onClick={() => history.back()}>Go back</button>
    </div>
  );
}
