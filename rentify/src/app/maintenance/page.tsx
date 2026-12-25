
export default function MaintenancePage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-950 px-6 text-white">
      <div className="max-w-lg text-center">
        <div className="mb-6 text-7xl">🛠️</div>

        <h1 className="mb-4 text-4xl font-bold">
          We'll Be Back Soon!
        </h1>

        <p className="mb-8 text-slate-300 leading-7">
          Rentify is currently undergoing scheduled maintenance.
          We're working to improve your experience.
          Please check back in a little while.
        </p>

        <div className="inline-flex items-center gap-3 rounded-full border border-slate-700 bg-slate-900 px-5 py-3 text-sm text-slate-300">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-yellow-400" />
          Maintenance in progress
        </div>

        <p className="mt-10 text-sm text-slate-500">
          © 2026 Rentify. All rights reserved.
        </p>
      </div>
    </main>
  );
}
