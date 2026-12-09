export function Footer() {
  return (
    <footer className="border-t border-slate-800 bg-slate-950/90 mt-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-300">
        <div>
          <span className="font-semibold text-white">INFRAINTEL</span>
          <span className="text-slate-400"> - From incidents to intelligence.</span>
        </div>
        <p className="text-slate-400">
          All [DEMO] assets and historical records are synthetic demo data. Predictions are statistical estimates, not guarantees.
        </p>
      </div>
    </footer>
  );
}
