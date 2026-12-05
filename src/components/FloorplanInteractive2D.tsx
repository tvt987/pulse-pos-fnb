import { useMemo, useRef, useState } from 'react';
import { Flame, Maximize2, Plus, Trash2 } from 'lucide-react';
import type { KdsTicket, Language, TableSlot } from '../types/pos';
import {
  FLOOR_MAX_X,
  FLOOR_MAX_Z,
  FLOOR_MIN_X,
  FLOOR_MIN_Z,
  type FireCodeCapacitySummary,
  type FloorplanMutationResult,
  type NewTableDraft,
} from '../engines/floorplanEditorEngine';
import { deriveRoasteryTables } from '../engines/roastery3dEngine';

interface FloorplanInteractive2DProps {
  language: Language;
  tables: TableSlot[];
  kdsTickets: KdsTicket[];
  selectedTableId: string;
  nowMs: number;
  fireCodeCapacity: FireCodeCapacitySummary;
  onSelectTable: (tableId: string) => void;
  onMoveTable: (tableId: string, floorX: number, floorZ: number) => FloorplanMutationResult;
  onAddTable: (draft: NewTableDraft) => FloorplanMutationResult;
  onUpdateSeats: (tableId: string, seats: number) => FloorplanMutationResult;
  onRemoveTable: (tableId: string) => FloorplanMutationResult;
  onOpenFullModal: () => void;
}

const SVG_W = 300;
const SVG_H = 224;
const WORLD_MIN_X = -7.6;
const WORLD_MAX_X = 7.8;
const WORLD_MIN_Z = -5.5;
const WORLD_MAX_Z = 5.6;

function worldToSvg(x: number, z: number): { sx: number; sy: number } {
  const sx = ((x - WORLD_MIN_X) / (WORLD_MAX_X - WORLD_MIN_X)) * SVG_W;
  const sy = ((z - WORLD_MIN_Z) / (WORLD_MAX_Z - WORLD_MIN_Z)) * SVG_H;
  return { sx, sy };
}

function svgToWorld(sx: number, sy: number): { x: number; z: number } {
  const rawX = WORLD_MIN_X + (sx / SVG_W) * (WORLD_MAX_X - WORLD_MIN_X);
  const rawZ = WORLD_MIN_Z + (sy / SVG_H) * (WORLD_MAX_Z - WORLD_MIN_Z);
  return {
    x: Math.max(FLOOR_MIN_X, Math.min(FLOOR_MAX_X, rawX)),
    z: Math.max(FLOOR_MIN_Z, Math.min(FLOOR_MAX_Z, rawZ)),
  };
}

export function FloorplanInteractive2D({
  language,
  tables,
  kdsTickets,
  selectedTableId,
  nowMs,
  fireCodeCapacity,
  onSelectTable,
  onMoveTable,
  onAddTable,
  onUpdateSeats,
  onRemoveTable,
  onOpenFullModal,
}: FloorplanInteractive2DProps) {
  const isVi = language === 'vi';
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const nodes = useMemo(
    () => deriveRoasteryTables(tables, kdsTickets, nowMs, false, 65),
    [tables, kdsTickets, nowMs],
  );

  const selectedSlot = useMemo(
    () => tables.find((t) => t.id === selectedTableId) ?? tables[0],
    [tables, selectedTableId],
  );

  const capacityStatus = !fireCodeCapacity.compliant
    ? 'EXCEEDED'
    : fireCodeCapacity.utilizationPercent >= 85
      ? 'WARNING'
      : 'COMPLIANT';

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingId || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * SVG_W;
    const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * SVG_H;
    const { x, z } = svgToWorld(sx, sy);
    onMoveTable(draggingId, x, z);
  };

  const handleQuickAddTable = () => {
    let nextNum = tables.filter((t) => t.kind === 'dine-in').length + 1;
    const existingCodes = new Set(tables.map((t) => t.code.toUpperCase()));
    while (existingCodes.has(`T${String(nextNum).padStart(2, '0')}`)) {
      nextNum += 1;
    }
    const code = `T${String(nextNum).padStart(2, '0')}`;
    onAddTable({
      code,
      zoneKey: 'patio',
      seats: 4,
    });
  };

  const barRect = worldToSvg(-3.4, -3.7);
  const barEnd = worldToSvg(3.0, -2.55);
  const roasterRect = worldToSvg(4.7, -5.1);
  const roasterEnd = worldToSvg(7.6, -0.4);

  return (
    <div className="space-y-3" data-testid="floorplan-2d-designer">
      {/* Fire-Code Seat Capacity Bar */}
      <div
        className="rounded-xl border p-2.5"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between text-[11px] font-bold">
          <span className="flex items-center gap-1.5">
            <Flame
              className="h-3.5 w-3.5"
              style={{
                color:
                  capacityStatus === 'EXCEEDED'
                    ? 'var(--accent-rose)'
                    : capacityStatus === 'WARNING'
                      ? 'var(--accent-caramel)'
                      : 'var(--accent-emerald)',
              }}
            />
            <span>{isVi ? 'Sức chứa PCCC' : 'Fire-Code Capacity'}</span>
          </span>
          <span
            data-testid="fire-code-seats-readout"
            className="font-mono-num"
            style={{
              color:
                capacityStatus === 'EXCEEDED' ? 'var(--accent-rose)' : 'var(--text-primary)',
            }}
          >
            {fireCodeCapacity.totalSeats}/{fireCodeCapacity.maxFireCodeSeats}{' '}
            {isVi ? 'ghế' : 'seats'}
          </span>
        </div>
        <div
          className="mt-1.5 h-2 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--bg-inset)' }}
        >
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${Math.min(100, fireCodeCapacity.utilizationPercent)}%`,
              backgroundColor:
                capacityStatus === 'EXCEEDED'
                  ? 'var(--accent-rose)'
                  : capacityStatus === 'WARNING'
                    ? 'var(--accent-caramel)'
                    : 'var(--accent-emerald)',
            }}
          />
        </div>
        <div
          className="mt-1 flex items-center justify-between text-[10px]"
          style={{ color: 'var(--text-muted)' }}
        >
          <span>{isVi ? 'Kéo thả bàn cập nhật 3D tức thì' : 'Drag any table to move live in 3D'}</span>
          <span className="font-mono-num font-bold">{capacityStatus}</span>
        </div>
      </div>

      {/* Interactive Bidirectional 2D Architectural SVG Canvas */}
      <div
        className="overflow-hidden rounded-xl border"
        style={{ backgroundColor: '#1b1411', borderColor: 'var(--border-strong)' }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="block h-auto w-full touch-none select-none"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={() => setDraggingId(null)}
          onPointerLeave={() => setDraggingId(null)}
        >
          <defs>
            <pattern id="fp-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path
                d="M 20 0 L 0 0 0 20"
                fill="none"
                stroke="rgba(212, 166, 106, 0.12)"
                strokeWidth="0.6"
              />
            </pattern>
          </defs>
          <rect x="0" y="0" width={SVG_W} height={SVG_H} fill="url(#fp-grid)" />

          {/* Left Crittall Sunlit Window Wall */}
          <rect x="0" y="4" width="6" height={SVG_H - 8} fill="#d4a66a" opacity="0.65" />
          <text
            x="10"
            y={SVG_H * 0.5}
            fill="#d4a66a"
            fontSize="7"
            fontFamily="monospace"
            transform={`rotate(-90, 10, ${SVG_H * 0.5})`}
            textAnchor="middle"
          >
            CRITTALL WINDOWS
          </text>

          {/* Top Espresso Bar Block */}
          <rect
            x={barRect.sx}
            y={barRect.sy}
            width={barEnd.sx - barRect.sx}
            height={barEnd.sy - barRect.sy}
            rx="4"
            fill="#3a2920"
            stroke="#d4a66a"
            strokeWidth="1"
          />
          <text
            x={(barRect.sx + barEnd.sx) * 0.5}
            y={(barRect.sy + barEnd.sy) * 0.5 + 3}
            fill="#f3d5a5"
            fontSize="8"
            fontFamily="monospace"
            fontWeight="700"
            textAnchor="middle"
          >
            ESPRESSO BAR · KDS
          </text>

          {/* Right Copper Drum Roaster Alcove */}
          <rect
            x={roasterRect.sx}
            y={roasterRect.sy}
            width={roasterEnd.sx - roasterRect.sx}
            height={roasterEnd.sy - roasterRect.sy}
            rx="4"
            fill="#2c1d16"
            stroke="#d27d4d"
            strokeDasharray="3 2"
            strokeWidth="1"
          />
          <circle
            cx={(roasterRect.sx + roasterEnd.sx) * 0.5}
            cy={(roasterRect.sy + roasterEnd.sy) * 0.5}
            r="14"
            fill="#8b4e2b"
            stroke="#e8c88c"
            strokeWidth="1.2"
          />
          <text
            x={(roasterRect.sx + roasterEnd.sx) * 0.5}
            y={roasterEnd.sy - 6}
            fill="#e8c88c"
            fontSize="7"
            fontFamily="monospace"
            textAnchor="middle"
          >
            ROASTER
          </text>

          {/* Draggable 2D-to-3D Tables */}
          {nodes.map((node) => {
            const { sx, sy } = worldToSvg(node.position.x, node.position.z);
            const selected = node.id === selectedTableId;
            return (
              <g
                key={node.id}
                data-testid={`fp2d-table-${node.id}`}
                style={{ cursor: draggingId === node.id ? 'grabbing' : 'grab' }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  (e.currentTarget as SVGGElement).setPointerCapture?.(e.pointerId);
                  onSelectTable(node.id);
                  setDraggingId(node.id);
                }}
              >
                {selected && (
                  <circle
                    cx={sx}
                    cy={sy}
                    r="16.5"
                    fill="none"
                    stroke="#f2c478"
                    strokeWidth="1.8"
                    strokeDasharray="3 2"
                  />
                )}
                <rect
                  x={sx - 13}
                  y={sy - 10}
                  width="26"
                  height="20"
                  rx={node.archetype === 'tasting-bar' ? 10 : 4}
                  fill={selected ? '#c85a32' : '#2d221c'}
                  stroke={node.glowColorHex}
                  strokeWidth="1.8"
                />
                <text
                  x={sx}
                  y={sy + 3}
                  fill="#faf6f0"
                  fontSize="8.5"
                  fontFamily="monospace"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {node.code}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Table Controls */}
      {selectedSlot && (
        <div
          className="rounded-xl border p-2.5 text-[11px]"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold">
              {selectedSlot.code} · {selectedSlot.label[language]}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onUpdateSeats(selectedSlot.id, Math.max(2, selectedSlot.seats - 1))}
                className="h-6 w-6 cursor-pointer rounded border font-mono-num font-bold"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                -
              </button>
              <span className="min-w-[44px] text-center font-mono-num font-bold">
                {selectedSlot.seats} {isVi ? 'ghế' : 'st'}
              </span>
              <button
                type="button"
                onClick={() => onUpdateSeats(selectedSlot.id, Math.min(10, selectedSlot.seats + 1))}
                className="h-6 w-6 cursor-pointer rounded border font-mono-num font-bold"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                +
              </button>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              data-testid="fp2d-add-table"
              onClick={handleQuickAddTable}
              className="btn-terracotta flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isVi ? 'Thêm bàn 3D' : 'Add 3D Table'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenFullModal}
              className="flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
            >
              <Maximize2 className="h-3 w-3" />
              <span>{isVi ? 'Chi tiết' : 'Editor'}</span>
            </button>
            {selectedSlot.kind === 'dine-in' && selectedSlot.lines.length === 0 && (
              <button
                type="button"
                aria-label="Remove table"
                onClick={() => onRemoveTable(selectedSlot.id)}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--accent-rose)' }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
