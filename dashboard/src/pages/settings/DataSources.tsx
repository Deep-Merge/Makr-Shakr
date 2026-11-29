import { useState } from "react";
import clsx from "clsx";
import { Database, Radio, RotateCcw, Info } from "lucide-react";
import { DOMAINS, anyLive, resetSources, setSource, sourceOf } from "../../data/sources";
import type { SourceMode } from "../../data/types";
import { Card, CardHeader, Modal, Segmented } from "../../components/ui";
import { Pill } from "../../components/status";

/** Seed → live migration console: one row per data domain. */
export function DataSources() {
  const [confirmReset, setConfirmReset] = useState(false);
  const live = DOMAINS.filter((d) => sourceOf(d.key) === "live").length;

  const change = (key: (typeof DOMAINS)[number]["key"], mode: SourceMode) => {
    if (sourceOf(key) === mode) return;
    setSource(key, mode);
    window.location.reload();
  };

  return (
    <Card pad={false}>
      <div className="card-pad pb-0">
        <CardHeader title="Data sources" icon={<Database size={16} />}
          sub="Switch each data area from sample data to the live integration service, one at a time"
          right={<>
            <Pill tone={live ? "ok" : "muted"} dot>{live} of {DOMAINS.length} live</Pill>
            <button className="btn-ghost btn-sm" onClick={() => setConfirmReset(true)}><RotateCcw size={13} /> Reset to defaults</button>
          </>} />
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-info/20 bg-info/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-ink-200">
          <Info size={14} className="mt-0.5 shrink-0 text-info" />
          <span>
            Switching a domain to <span className="font-medium text-ok">Live</span> makes every panel in that area call the integration service at
            <span className="mx-1 font-mono text-[11px] text-ink-100">/api/v1</span>. If that endpoint isn't available yet, the panel shows an error
            instead of sample data — a guessed number is never shown as real. While any domain is live, the demo clock is forced to real time.
            The page reloads after each change.
          </span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="table min-w-[860px]">
          <thead>
            <tr><th>Data area</th><th>Source</th><th>Live endpoint</th><th>Status</th><th>What it needs</th></tr>
          </thead>
          <tbody>
            {DOMAINS.map((d) => {
              const mode = sourceOf(d.key);
              return (
                <tr key={d.key}>
                  <td>
                    <div className="flex items-center gap-2.5">
                      <span className={clsx("grid h-7 w-7 place-items-center rounded-lg", mode === "live" ? "bg-ok/10 text-ok" : "bg-white/[0.04] text-ink-300")}>
                        {mode === "live" ? <Radio size={14} /> : <Database size={14} />}
                      </span>
                      <div>
                        <div className="font-medium text-ink-100">{d.label}</div>
                        <div className="font-mono text-[10px] text-ink-400">{d.key}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <Segmented size="sm" value={mode} onChange={(v) => change(d.key, v)}
                      options={[{ value: "seed", label: "Sample" }, { value: "live", label: "Live" }]} />
                  </td>
                  <td className="font-mono text-xs text-ink-200">{d.liveEndpoint}</td>
                  <td>{d.liveReady ? <Pill tone="ok" dot>Endpoint ready</Pill> : <Pill tone="muted">Planned</Pill>}</td>
                  <td className="max-w-[280px] text-xs text-ink-300">{d.needs}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset data sources?"
        footer={<>
          <button className="btn-ghost" onClick={() => setConfirmReset(false)}>Cancel</button>
          <button className="btn-primary" onClick={() => { resetSources(); window.location.reload(); }}>Reset and reload</button>
        </>}>
        <p className="text-sm text-ink-200">
          Every data area goes back to its default source (sample data, unless the build enables live domains).
          {anyLive() ? " Live domains you switched on here will stop calling the integration service." : ""}
        </p>
      </Modal>
    </Card>
  );
}
