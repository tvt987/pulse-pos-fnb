import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Lock,
  MapPin,
  Minus,
  PencilRuler,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { Language, TableSlot } from '../types/pos';
import type { Dictionary } from '../data/i18n';
import {
  FLOORPLAN_ZONES,
  generateNextTableIdentity,
  isTableOccupied,
  MAX_TABLE_SEATS,
  MIN_TABLE_SEATS,
  resolveZoneKeyFromTable,
  type FloorplanErrorCode,
  type FloorplanMutationResult,
  type FloorplanZoneKey,
  type NewTableDraft,
  type TableUpdatePatch,
} from '../engines/floorplanEditorEngine';

export interface FloorplanDesignerModalProps {
  open: boolean;
  onClose: () => void;
  tables: TableSlot[];
  dict: Dictionary;
  language: Language;
  onAddTable: (draft: NewTableDraft) => FloorplanMutationResult;
  onUpdateTable: (tableId: string, patch: TableUpdatePatch) => FloorplanMutationResult;
  onReorderTable: (tableId: string, direction: 'up' | 'down') => FloorplanMutationResult;
  onRemoveTable: (tableId: string) => FloorplanMutationResult;
}

export function FloorplanDesignerModal({
  open,
  onClose,
  tables,
  dict,
  language,
  onAddTable,
  onUpdateTable,
  onReorderTable,
  onRemoveTable,
}: FloorplanDesignerModalProps) {
  const dineInTables = useMemo(
    () => tables.filter((t) => t.kind === 'dine-in'),
    [tables]
  );

  const suggestedNext = useMemo(() => generateNextTableIdentity(tables), [tables]);

  const [codeDraft, setCodeDraft] = useState<string>(suggestedNext.code);
  const [zoneDraft, setZoneDraft] = useState<FloorplanZoneKey>('patio');
  const [seatsDraft, setSeatsDraft] = useState<number>(4);
  const [errorCode, setErrorCode] = useState<FloorplanErrorCode | null>(null);
  const [errorTableCode, setErrorTableCode] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCodeDraft(suggestedNext.code);
    setErrorCode(null);
    setErrorTableCode(null);
  }, [open, suggestedNext.code]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const d = dict.floorplanDesigner;

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onAddTable({
      code: codeDraft,
      zoneKey: zoneDraft,
      seats: seatsDraft,
    });
    if (!res.ok && res.error) {
      setErrorCode(res.error);
      setErrorTableCode(codeDraft || null);
      return;
    }
    setErrorCode(null);
    setErrorTableCode(null);
  };

  const handleRemoveClick = (table: TableSlot) => {
    const res = onRemoveTable(table.id);
    if (!res.ok && res.error) {
      setErrorCode(res.error);
      setErrorTableCode(table.code);
      return;
    }
    setErrorCode(null);
    setErrorTableCode(null);
  };

  const handleSeatsUpdate = (table: TableSlot, nextSeats: number) => {
    const clamped = Math.min(MAX_TABLE_SEATS, Math.max(MIN_TABLE_SEATS, nextSeats));
    const res = onUpdateTable(table.id, { seats: clamped });
    if (!res.ok && res.error) {
      setErrorCode(res.error);
      setErrorTableCode(table.code);
      return;
    }
    setErrorCode(null);
    setErrorTableCode(null);
  };

  const handleZoneUpdate = (table: TableSlot, nextZone: FloorplanZoneKey) => {
    const res = onUpdateTable(table.id, { zoneKey: nextZone });
    if (!res.ok && res.error) {
      setErrorCode(res.error);
      setErrorTableCode(table.code);
      return;
    }
    setErrorCode(null);
    setErrorTableCode(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={d.title}
      data-testid="floorplan-designer-modal"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
      >
        {/* Espresso Header Bar */}
        <div
          className="flex items-start justify-between gap-3 px-5 py-4"
          style={{
            backgroundColor: 'var(--bg-header)',
            color: 'var(--header-ink)',
          }}
        >
          <div className="flex items-start gap-3">
            <div
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: '#C85A32', color: '#FAF6F0' }}
            >
              <PencilRuler className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold tracking-tight text-[#FAF6F0] sm:text-lg">
                {d.title}
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--header-muted)' }}>
                {d.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close floorplan designer"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-header-elevated)',
              borderColor: 'var(--bg-header-border)',
              color: '#FAF6F0',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {/* Guard / Validation Error Banner */}
          {errorCode && (
            <div
              role="alert"
              data-testid="floorplan-error-banner"
              className="flex items-start gap-2.5 rounded-xl border-2 px-3.5 py-2.5 text-xs font-bold"
              style={{
                backgroundColor: 'var(--accent-rose-soft)',
                borderColor: 'var(--accent-rose)',
                color: 'var(--accent-rose)',
              }}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="flex-1">
                {errorTableCode ? `[${errorTableCode}] ` : ''}
                {d.errors[errorCode]}
              </div>
              <button
                type="button"
                onClick={() => {
                  setErrorCode(null);
                  setErrorTableCode(null);
                }}
                aria-label="Dismiss alert"
                className="cursor-pointer opacity-75 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Add New Table Form */}
          <form
            onSubmit={handleAddSubmit}
            className="rounded-2xl border p-4"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold tracking-wide uppercase" style={{ color: 'var(--text-primary)' }}>
                {d.addSectionTitle}
              </h3>
              <span
                className="rounded-full px-2 py-0.5 font-mono-num text-[10px] font-bold"
                style={{
                  backgroundColor: 'var(--accent-emerald-soft)',
                  color: 'var(--accent-emerald)',
                }}
              >
                2–10 {dict.pos.seatsUnit}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
              {/* Table Code */}
              <div className="sm:col-span-3">
                <label
                  htmlFor="floorplan-new-code"
                  className="mb-1 block text-[11px] font-bold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {d.codeLabel}
                </label>
                <input
                  id="floorplan-new-code"
                  data-testid="floorplan-new-code"
                  type="text"
                  value={codeDraft}
                  onChange={(e) => setCodeDraft(e.target.value.toUpperCase())}
                  placeholder={d.codePlaceholder}
                  maxLength={8}
                  className="w-full rounded-xl border px-3 py-2 font-mono-num text-xs font-extrabold uppercase outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              {/* Zone Pills */}
              <div className="sm:col-span-5">
                <span
                  className="mb-1 block text-[11px] font-bold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {d.zoneLabel}
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {FLOORPLAN_ZONES.map((z) => {
                    const active = zoneDraft === z.key;
                    return (
                      <button
                        key={z.key}
                        type="button"
                        data-testid={`new-zone-${z.key}`}
                        onClick={() => setZoneDraft(z.key)}
                        className="cursor-pointer rounded-xl border px-1.5 py-2 text-[11px] font-bold transition-colors"
                        style={{
                          backgroundColor: active
                            ? 'var(--espresso-solid)'
                            : 'var(--bg-surface)',
                          borderColor: active
                            ? 'var(--espresso-solid)'
                            : 'var(--border-strong)',
                          color: active ? 'var(--espresso-ink)' : 'var(--text-secondary)',
                        }}
                      >
                        {z.label[language]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Capacity Stepper */}
              <div className="sm:col-span-4">
                <span
                  className="mb-1 block text-[11px] font-bold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {d.seatsLabel}
                </span>
                <div
                  className="flex items-center justify-between rounded-xl border p-1"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <button
                    type="button"
                    data-testid="new-seats-dec"
                    onClick={() => setSeatsDraft((s) => Math.max(MIN_TABLE_SEATS, s - 1))}
                    disabled={seatsDraft <= MIN_TABLE_SEATS}
                    aria-label="Decrease new table seats"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg disabled:cursor-not-allowed disabled:opacity-40"
                    style={{ backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span
                    data-testid="new-seats-value"
                    className="flex items-center gap-1 font-mono-num text-xs font-extrabold"
                  >
                    <Users className="h-3.5 w-3.5" style={{ color: 'var(--accent-amber)' }} />
                    {seatsDraft} {dict.pos.seatsUnit}
                  </span>
                  <button
                    type="button"
                    data-testid="new-seats-inc"
                    onClick={() => setSeatsDraft((s) => Math.min(MAX_TABLE_SEATS, s + 1))}
                    disabled={seatsDraft >= MAX_TABLE_SEATS}
                    aria-label="Increase new table seats"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg disabled:cursor-not-allowed disabled:opacity-40"
                    style={{ backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-3.5 flex justify-end">
              <button
                type="submit"
                data-testid="add-table-submit"
                className="btn-terracotta flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
                <span>{d.addBtn}</span>
              </button>
            </div>
          </form>

          {/* Existing Dine-In Tables Manager */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold tracking-wide uppercase">
                {d.existingTitle} ({dineInTables.length} {d.dineInCountSuffix})
              </h3>
              <span
                className="flex items-center gap-1.5 text-[11px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                <Lock className="h-3 w-3" style={{ color: 'var(--accent-amber)' }} />
                {d.protectedHint}
              </span>
            </div>

            <div className="space-y-2">
              {dineInTables.map((table, idx) => {
                const occupied = isTableOccupied(table);
                const zoneKey = resolveZoneKeyFromTable(table);

                return (
                  <div
                    key={table.id}
                    data-testid={`designer-row-${table.id}`}
                    className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 sm:flex-nowrap"
                    style={{
                      backgroundColor: occupied
                        ? 'var(--accent-amber-soft)'
                        : 'var(--bg-surface)',
                      borderColor: occupied
                        ? 'var(--accent-amber)'
                        : 'var(--border-subtle)',
                    }}
                  >
                    {/* Identity & Status */}
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-8 w-11 shrink-0 items-center justify-center rounded-lg font-mono-num text-xs font-extrabold"
                        style={{
                          backgroundColor: occupied
                            ? 'var(--accent-amber)'
                            : 'var(--bg-inset)',
                          color: occupied ? '#FFFFFF' : 'var(--text-primary)',
                        }}
                      >
                        {table.code}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold">
                          {table.label[language]}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <span
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                            style={{
                              backgroundColor: occupied
                                ? 'var(--bg-surface)'
                                : 'var(--accent-emerald-soft)',
                              color: occupied
                                ? 'var(--accent-amber)'
                                : 'var(--accent-emerald)',
                            }}
                          >
                            {occupied && <Lock className="h-2.5 w-2.5" />}
                            {occupied ? d.occupiedBadge : d.availableBadge}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Controls: Zone, Capacity, Reorder, Delete */}
                    <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                      {/* Zone Select */}
                      <div
                        className="flex items-center gap-1 rounded-lg border px-2 py-1"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-strong)',
                        }}
                      >
                        <MapPin
                          className="h-3 w-3 shrink-0"
                          style={{ color: 'var(--text-muted)' }}
                        />
                        <select
                          aria-label={`${d.zoneLabel} ${table.code}`}
                          data-testid={`edit-zone-${table.id}`}
                          value={zoneKey}
                          onChange={(e) =>
                            handleZoneUpdate(table, e.target.value as FloorplanZoneKey)
                          }
                          className="cursor-pointer bg-transparent text-[11px] font-bold outline-none"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {FLOORPLAN_ZONES.map((z) => (
                            <option key={z.key} value={z.key}>
                              {z.label[language]}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Capacity Stepper */}
                      <div
                        className="flex items-center gap-1 rounded-lg border p-0.5"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-strong)',
                        }}
                      >
                        <button
                          type="button"
                          data-testid={`edit-seats-dec-${table.id}`}
                          onClick={() => handleSeatsUpdate(table, table.seats - 1)}
                          disabled={table.seats <= MIN_TABLE_SEATS}
                          aria-label={`Decrease seats for ${table.code}`}
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md disabled:cursor-not-allowed disabled:opacity-40"
                          style={{ backgroundColor: 'var(--bg-elevated)' }}
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span
                          data-testid={`edit-seats-val-${table.id}`}
                          className="w-7 text-center font-mono-num text-[11px] font-extrabold"
                        >
                          {table.seats}
                        </span>
                        <button
                          type="button"
                          data-testid={`edit-seats-inc-${table.id}`}
                          onClick={() => handleSeatsUpdate(table, table.seats + 1)}
                          disabled={table.seats >= MAX_TABLE_SEATS}
                          aria-label={`Increase seats for ${table.code}`}
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md disabled:cursor-not-allowed disabled:opacity-40"
                          style={{ backgroundColor: 'var(--bg-elevated)' }}
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      {/* Reorder Controls */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          data-testid={`move-up-${table.id}`}
                          disabled={idx === 0}
                          onClick={() => onReorderTable(table.id, 'up')}
                          title={d.moveUp}
                          aria-label={`${d.moveUp} ${table.code}`}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border disabled:cursor-not-allowed disabled:opacity-35"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          data-testid={`move-down-${table.id}`}
                          disabled={idx === dineInTables.length - 1}
                          onClick={() => onReorderTable(table.id, 'down')}
                          title={d.moveDown}
                          aria-label={`${d.moveDown} ${table.code}`}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border disabled:cursor-not-allowed disabled:opacity-35"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Delete Button (guards occupied tables explicitly) */}
                      <button
                        type="button"
                        data-testid={`delete-table-${table.id}`}
                        data-occupied={occupied ? 'true' : 'false'}
                        onClick={() => handleRemoveClick(table)}
                        title={occupied ? d.errors.TABLE_OCCUPIED : d.deleteBtn}
                        aria-label={`${d.deleteBtn} ${table.code}`}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition-colors hover:opacity-90"
                        style={{
                          backgroundColor: occupied
                            ? 'var(--bg-surface)'
                            : 'var(--accent-rose-soft)',
                          borderColor: occupied
                            ? 'var(--border-strong)'
                            : 'var(--accent-rose)',
                          color: occupied
                            ? 'var(--text-muted)'
                            : 'var(--accent-rose)',
                        }}
                      >
                        {occupied ? (
                          <Lock className="h-3.5 w-3.5" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between border-t px-5 py-3.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
            IndexedDB + BroadcastChannel Live Sync
          </span>
          <button
            type="button"
            data-testid="floorplan-done-btn"
            onClick={onClose}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition-opacity hover:opacity-95"
            style={{
              backgroundColor: 'var(--espresso-solid)',
              color: 'var(--espresso-ink)',
            }}
          >
            <Check className="h-3.5 w-3.5" />
            <span>{d.closeBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default FloorplanDesignerModal;
