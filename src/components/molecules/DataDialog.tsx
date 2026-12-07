"use client";
import React, { useEffect, useRef, useState } from "react";
import {
  BACKUP_REMINDER_DAYS,
  DATA_AREAS,
  LAST_BACKUP_KEY,
  applyBackup,
  areaValues,
  backupFileName,
  canMerge,
  createBackup,
  formatSize,
  hasData,
  lastBackupText,
  needsBackupReminder,
  parseBackup,
  parseLastBackup,
  previewMerge,
  readStoredValues,
  resetArea,
  serializeBackup,
  serializeLastBackup,
  storedSize,
  type AreaPreview,
  type Backup,
  type DataArea,
  type LastBackup,
  type StoredValues,
} from "@/lib/backup";
import { notifyStorageChange } from "@/components/utils/useStorageChange";
import { MAX_QR_VERSION, decodeTransfer, encodeTransfer, transferLink } from "@/lib/transfer";
import { encodeQrText, qrPath, type QrCode } from "@/lib/qr";

const BUTTON =
  "inline-flex min-h-[40px] items-center justify-center rounded-lg border border-light-200 px-3 text-sm font-medium text-light-800 transition-colors hover:border-futureOrange-500 hover:text-futureOrange-600 disabled:pointer-events-none disabled:opacity-40 dark:border-night-100 dark:text-snow-100 dark:hover:text-futureOrange-500 pointer-fine:min-h-[32px]";
const DANGER =
  "inline-flex min-h-[40px] items-center justify-center rounded-lg border border-aurora-50 bg-aurora-50 px-3 text-sm font-semibold text-white transition-colors hover:opacity-90 pointer-fine:min-h-[32px]";
const PRIMARY =
  "inline-flex min-h-[40px] items-center justify-center rounded-lg bg-futureOrange-500 px-3 text-sm font-semibold text-white transition-colors hover:bg-futureOrange-600 disabled:pointer-events-none disabled:opacity-40 pointer-fine:min-h-[32px]";

function readValues(): StoredValues {
  try {
    return readStoredValues(localStorage);
  } catch {
    return {}; // storage blocked
  }
}

function readLastBackup(): LastBackup | null {
  try {
    return parseLastBackup(localStorage.getItem(LAST_BACKUP_KEY));
  } catch {
    return null;
  }
}

/** Remembers a backup and tells the navbar (its reminder dot) about it. */
function rememberBackup(via: LastBackup["via"]): LastBackup {
  const last: LastBackup = { at: new Date().toISOString(), via };
  try {
    localStorage.setItem(LAST_BACKUP_KEY, serializeLastBackup(last));
    notifyStorageChange([LAST_BACKUP_KEY]);
  } catch {
    // storage blocked: the reminder just stays
  }
  return last;
}

function formatStamp(iso: string): string {
  if (!iso) return "unbekanntem Datum";
  return new Date(iso).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" });
}

type ImportSource = "file" | "link";
type ImportState =
  | { kind: "none" }
  | { kind: "error"; text: string }
  | { kind: "done"; text: string }
  | {
      kind: "preview";
      backup: Backup;
      areas: AreaPreview[];
      chosen: string[];
      /** Chosen areas that are merged instead of replaced (only those that can). */
      merge: string[];
      source: ImportSource;
    };

/** Preview of a backup's text (from a file or a transfer link), or the reason it can't be read. */
function previewOf(text: string, source: ImportSource): ImportState {
  const parsed = parseBackup(text);
  if (!parsed.ok) return { kind: "error", text: parsed.error };
  const chosen = parsed.areas.filter((p) => Object.keys(p.values).length > 0).map((p) => p.area.id);
  // Merging is the default where a tool supports it: nothing here gets lost.
  const merge = DATA_AREAS.filter(canMerge).map((a) => a.id);
  return { kind: "preview", backup: parsed.backup, areas: parsed.areas, chosen, merge, source };
}

type TransferState = { link: string; qr: QrCode | null; copied: boolean } | null;

/**
 * "Meine Daten": what the Playground keeps in this browser, per tool, with
 * reset, download as a backup file and restore from one.
 */
export default function DataDialog({
  open,
  onClose,
  incoming = null,
}: {
  open: boolean;
  onClose: () => void;
  /** Payload of a transfer link (`#daten=…`) the page was opened with. */
  incoming?: string | null;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState<StoredValues>({});
  const [confirmReset, setConfirmReset] = useState<string | null>(null);
  const [importState, setImportState] = useState<ImportState>({ kind: "none" });
  const [transfer, setTransfer] = useState<TransferState>(null);
  const [lastBackup, setLastBackup] = useState<LastBackup | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setValues(readValues());
      setLastBackup(readLastBackup());
      setConfirmReset(null);
      setImportState({ kind: "none" });
      setTransfer(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Opened via a transfer link: show the same preview as for a file.
  useEffect(() => {
    if (!open || !incoming) return;
    let cancelled = false;
    decodeTransfer(incoming).then((decoded) => {
      if (cancelled) return;
      setImportState(decoded.ok ? previewOf(decoded.text, "link") : { kind: "error", text: decoded.error });
    });
    return () => {
      cancelled = true;
    };
  }, [open, incoming]);

  // Tools react to the change in their own effects (and may store their
  // defaults again), so read the new state after they had their turn.
  const refreshSoon = () => setTimeout(() => setValues(readValues()), 50);

  const download = () => {
    const now = new Date();
    const blob = new Blob([serializeBackup(createBackup(values, now))], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = backupFileName(now);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setLastBackup(rememberBackup("file"));
  };

  const pickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // the same file can be picked again
    if (!file) return;
    setImportState(previewOf(await file.text(), "file"));
  };

  const makeTransfer = async () => {
    const payload = await encodeTransfer(values, new Date());
    const link = transferLink(window.location.href, payload);
    setTransfer({ link, qr: encodeQrText(link, MAX_QR_VERSION), copied: false });
    setLastBackup(rememberBackup("link"));
  };

  const copyLink = async () => {
    if (!transfer) return;
    try {
      await navigator.clipboard.writeText(transfer.link);
      setTransfer({ ...transfer, copied: true });
    } catch {
      // no clipboard (plain HTTP): the link field is selectable by hand
    }
  };

  const shareLink = () => {
    if (!transfer) return;
    navigator.share({ title: "Playground: Meine Daten", url: transfer.link }).catch(() => {
      // dismissed by the user
    });
  };

  const applyImport = () => {
    if (importState.kind !== "preview") return;
    try {
      const changed = applyBackup(importState.backup, importState.chosen, localStorage, importState.merge);
      notifyStorageChange(changed);
    } catch {
      setImportState({ kind: "error", text: "Speichern nicht möglich (Speicher voll oder gesperrt)." });
      return;
    }
    const labels = DATA_AREAS.filter((a) => importState.chosen.includes(a.id)).map((a) =>
      canMerge(a) && importState.merge.includes(a.id) ? `${a.label} (zusammengeführt)` : a.label
    );
    setImportState({ kind: "done", text: `Übernommen: ${labels.join(", ")}.` });
    refreshSoon();
  };

  const reset = (area: DataArea) => {
    if (confirmReset !== area.id) {
      setConfirmReset(area.id);
      return;
    }
    try {
      resetArea(area, localStorage);
      notifyStorageChange(area.keys);
    } catch {
      // storage blocked: nothing to reset
    }
    setConfirmReset(null);
    setImportState({ kind: "done", text: `${area.label} zurückgesetzt.` });
    refreshSoon();
  };

  const total = storedSize(values);
  const anyData = Object.keys(values).length > 0;
  const remind = needsBackupReminder(lastBackup, new Date(), anyData);

  return (
    <dialog
      ref={ref}
      aria-labelledby="data-dialog-title"
      onClose={onClose}
      // Keys typed here must not flip tools (ToolPager listens on window).
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // click on the backdrop
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(36rem,calc(100vw-2rem))] overflow-auto rounded-2xl border border-light-200 bg-snow-50 p-0 text-light-900 shadow-xl backdrop:bg-night-300/60 dark:border-night-100 dark:bg-night-200 dark:text-snow-50"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="data-dialog-title" className="text-lg font-bold">
              Meine Daten
            </h2>
            <div className="mt-1 text-sm text-light-500 dark:text-snow-300">
              Alles bleibt nur in diesem Browser auf diesem Gerät ({formatSize(total)}). Eine Sicherung nimmt es mit.
            </div>
            {anyData && (
              <div
                data-last-backup
                className={`mt-1 text-sm ${remind ? "font-semibold text-futureOrange-600 dark:text-futureOrange-500" : "text-light-500 dark:text-snow-300"}`}
              >
                {lastBackupText(lastBackup, new Date())}
                {remind && ` Älter als ${BACKUP_REMINDER_DAYS} Tage, Zeit für eine neue Sicherung.`}
              </div>
            )}
          </div>
          <button type="button" aria-label="Schließen" onClick={onClose} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-light-500 hover:bg-light-100 hover:text-futureOrange-500 dark:text-snow-100 dark:hover:bg-night-100">
            ✕
          </button>
        </div>

        <section aria-label="Sicherung" className="flex flex-wrap gap-2">
          <button type="button" className={PRIMARY} onClick={download} disabled={!anyData}>
            Sicherung herunterladen
          </button>
          <button type="button" className={BUTTON} onClick={() => fileInput.current?.click()}>
            Sicherung laden …
          </button>
          <button type="button" className={BUTTON} onClick={makeTransfer} disabled={!anyData}>
            Aufs Handy mitnehmen
          </button>
          <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" aria-label="Sicherungsdatei" onChange={pickFile} />
        </section>

        {transfer && importState.kind !== "preview" && (
          <TransferPanel
            state={transfer}
            onCopy={copyLink}
            onShare={typeof navigator !== "undefined" && typeof navigator.share === "function" ? shareLink : undefined}
            onClose={() => setTransfer(null)}
          />
        )}

        {importState.kind === "done" && (
          <div role="status" className="rounded-lg bg-aurora-300/20 px-3 py-2 text-sm text-light-900 dark:text-snow-50">
            {importState.text}
          </div>
        )}

        {importState.kind === "error" && (
          <div role="alert" className="rounded-lg bg-aurora-50/10 px-3 py-2 text-sm text-aurora-50 dark:text-aurora-100">
            {importState.text}
          </div>
        )}

        {importState.kind === "preview" ? (
          <ImportPreview
            state={importState}
            current={values}
            onToggle={(id) =>
              setImportState({
                ...importState,
                chosen: importState.chosen.includes(id) ? importState.chosen.filter((c) => c !== id) : [...importState.chosen, id],
              })
            }
            onMode={(id, merge) =>
              setImportState({
                ...importState,
                merge: merge ? [...importState.merge.filter((m) => m !== id), id] : importState.merge.filter((m) => m !== id),
              })
            }
            onApply={applyImport}
            onCancel={() => setImportState({ kind: "none" })}
          />
        ) : (
          <ul aria-label="Gespeicherte Daten" className="flex flex-col divide-y divide-light-200 rounded-xl border border-light-200 dark:divide-night-100 dark:border-night-100">
            {DATA_AREAS.map((area) => {
              const own = areaValues(area, values);
              const filled = hasData(area, values);
              return (
                <li key={area.id} data-area={area.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">{area.label}</div>
                    <div className="truncate text-xs text-light-500 dark:text-snow-300">
                      {filled ? `${area.summarize(values)} · ${formatSize(storedSize(own))}` : "Nichts gespeichert"}
                    </div>
                  </div>
                  {filled && (
                    <button
                      type="button"
                      onClick={() => reset(area)}
                      onBlur={() => setConfirmReset((c) => (c === area.id ? null : c))}
                      className={confirmReset === area.id ? DANGER : BUTTON}
                    >
                      {confirmReset === area.id ? "Wirklich löschen?" : "Zurücksetzen"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </dialog>
  );
}

function ImportPreview({
  state,
  current,
  onToggle,
  onMode,
  onApply,
  onCancel,
}: {
  state: Extract<ImportState, { kind: "preview" }>;
  current: StoredValues;
  onToggle: (id: string) => void;
  onMode: (id: string, merge: boolean) => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  const count = state.chosen.length;
  return (
    <section aria-label="Sicherung wiederherstellen" className="flex flex-col gap-3">
      <div className="text-sm">
        {state.source === "link" ? "Übertragungs-Link" : "Sicherung"} vom <strong>{formatStamp(state.backup.createdAt)}</strong>. Gewählte Bereiche werden <strong>ersetzt</strong>, die anderen bleiben, wie sie sind. Prio List und gemerkte Orte werden
        standardmäßig <strong>zusammengeführt</strong>: Neues kommt dazu, hier geht nichts verloren.
      </div>
      <ul className="flex flex-col divide-y divide-light-200 rounded-xl border border-light-200 dark:divide-night-100 dark:border-night-100">
        {state.areas.map(({ area, values, invalidKeys }) => {
          const inBackup = Object.keys(values).length > 0;
          const checked = state.chosen.includes(area.id);
          const merging = checked && canMerge(area) && state.merge.includes(area.id);
          const merged = merging ? previewMerge(area, state.backup, current) : null;
          return (
            <li key={area.id} data-area={area.id}>
              <label className="flex cursor-pointer items-start gap-3 px-3 py-2">
                <input type="checkbox" checked={checked} onChange={() => onToggle(area.id)} className="mt-1 h-5 w-5 shrink-0 accent-futureOrange-500" />
                <span className="min-w-0 text-sm">
                  <span className="font-semibold">{area.label}</span>
                  <span className="block text-xs text-light-500 dark:text-snow-300">
                    Sicherung: {inBackup ? area.summarize(values) : "leer"}
                    {" · "}jetzt: {hasData(area, current) ? area.summarize(current) : "leer"}
                  </span>
                  {merged && <span className="block text-xs font-medium text-light-800 dark:text-snow-100">Zusammenführen: {merged.summary}</span>}
                  {invalidKeys.length > 0 && (
                    <span className="block text-xs text-aurora-50 dark:text-aurora-100">Teile davon sind beschädigt und werden übersprungen.</span>
                  )}
                </span>
              </label>
              {checked && canMerge(area) && (
                <div role="radiogroup" aria-label={`${area.label}: Art der Übernahme`} className="flex gap-1 px-3 pb-2 pl-11">
                  {[
                    { merge: true, label: "Zusammenführen" },
                    { merge: false, label: "Ersetzen" },
                  ].map((option) => {
                    const active = option.merge === merging;
                    return (
                      <button
                        key={option.label}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => onMode(area.id, option.merge)}
                        className={`min-h-[40px] rounded-lg border px-3 text-xs font-semibold transition-colors pointer-fine:min-h-[28px] ${
                          active
                            ? "border-futureOrange-500 bg-futureOrange-500/10 text-futureOrange-600 dark:text-futureOrange-500"
                            : "border-light-200 text-light-600 hover:border-futureOrange-500 dark:border-night-100 dark:text-snow-200"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={BUTTON} onClick={onCancel}>
          Abbrechen
        </button>
        <button type="button" className={PRIMARY} onClick={onApply} disabled={count === 0}>
          {count === 1 ? "1 Bereich übernehmen" : `${count} Bereiche übernehmen`}
        </button>
      </div>
    </section>
  );
}

function TransferPanel({
  state,
  onCopy,
  onShare,
  onClose,
}: {
  state: NonNullable<TransferState>;
  onCopy: () => void;
  onShare?: () => void;
  onClose: () => void;
}) {
  const { qr } = state;
  const view = qr ? qr.size + 8 : 0;
  return (
    <section aria-label="Übertragungs-Link" className="flex flex-col gap-3 rounded-xl border border-light-200 p-3 dark:border-night-100">
      {qr ? (
        <>
          <div className="text-sm">
            Mit der Kamera des anderen Geräts scannen. Es öffnet sich der Playground mit einer Vorschau, nichts wird ohne Bestätigung übernommen.
          </div>
          {/* Always dark on white, also in dark mode, so every scanner reads it. */}
          <svg
            role="img"
            aria-label="QR-Code mit dem Übertragungs-Link"
            data-qr-version={qr.version}
            viewBox={`0 0 ${view} ${view}`}
            shapeRendering="crispEdges"
            className="mx-auto aspect-square w-full max-w-[min(20rem,calc(100dvh-16rem))] rounded-lg bg-white"
          >
            <rect width={view} height={view} fill="#fff" />
            <path d={qrPath(qr)} fill="#000" />
          </svg>
        </>
      ) : (
        <div role="note" className="text-sm">
          Zu viele Daten für einen QR-Code. Den Link kopieren oder teilen (z. B. per Messenger an dich selbst) oder die Sicherungsdatei nutzen.
        </div>
      )}
      <input
        readOnly
        value={state.link}
        aria-label="Übertragungs-Link"
        onFocus={(e) => e.currentTarget.select()}
        className="w-full rounded-lg border border-light-200 bg-transparent px-2 py-1 font-mono text-xs text-light-700 dark:border-night-100 dark:text-snow-200"
      />
      <div className="text-xs text-light-500 dark:text-snow-300">
        Die Daten stecken im Link selbst ({formatSize(state.link.length)}) und gehen an keinen Server. Wer den Link hat, kann sie lesen.
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={BUTTON} onClick={onClose}>
          Fertig
        </button>
        {onShare && (
          <button type="button" className={BUTTON} onClick={onShare}>
            Teilen …
          </button>
        )}
        <button type="button" className={PRIMARY} onClick={onCopy}>
          {state.copied ? "Kopiert ✓" : "Link kopieren"}
        </button>
      </div>
    </section>
  );
}
