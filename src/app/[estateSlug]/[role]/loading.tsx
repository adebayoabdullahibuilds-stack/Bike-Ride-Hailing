export default function LoadingRoleHome() {
  return (
    <main className="resident-loading" role="status" aria-live="polite">
      <span className="loading-mark" aria-hidden="true">ER</span>
      <p>Loading your estate home…</p>
    </main>
  );
}
