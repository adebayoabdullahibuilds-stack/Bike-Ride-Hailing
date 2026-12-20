"use client";

export default function RoleHomeError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="resident-error" role="alert">
      <p className="card-kicker">ESTATE RIDE</p>
      <h1>We couldn&apos;t load this estate page.</h1>
      <p>Please try again. If the problem continues, contact estate management.</p>
      <button className="secondary-button" onClick={reset} type="button">
        Try again
      </button>
    </main>
  );
}
