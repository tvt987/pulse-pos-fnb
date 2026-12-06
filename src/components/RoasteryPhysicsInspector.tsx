import { memo, startTransition } from 'react';
import type { Currency, Language } from '../types/pos';
import { formatMoney } from '../engines/pricingEngine';
import type {
  DarcyEspressoInput,
  DarcyEspressoResult,
  ExactErlangCResult,
  NewsvendorPastryInput,
  NewsvendorPastryResult,
} from '../engines/roasteryPhysicsEngine';

interface QueueLabPanelProps {
  language: Language;
  baristaCount: number;
  onBaristaCountChange: (c: number) => void;
  queueOrdersPerHour: number;
  onQueueOrdersPerHourChange: (lam: number) => void;
  exactErlangResult: ExactErlangCResult;
}

export const QueueLabPanel = memo(function QueueLabPanel({
  language,
  baristaCount,
  onBaristaCountChange,
  queueOrdersPerHour,
  onQueueOrdersPerHourChange,
  exactErlangResult,
}: QueueLabPanelProps) {
  const isVi = language === 'vi';
  return (
    <div className="space-y-3" data-testid="erlang-c-inspector-lab">
      <div
        className="rounded-xl border p-2.5"
        style={{
          backgroundColor: exactErlangResult.overloaded
            ? 'var(--accent-rose-soft)'
            : 'var(--bg-elevated)',
          borderColor: exactErlangResult.overloaded
            ? 'var(--accent-rose)'
            : 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center justify-between text-xs font-bold">
          <span>Erlang-C M/M/{exactErlangResult.servers}</span>
          <span
            data-testid="erlang-stability-badge"
            className="rounded-full px-2 py-0.5 font-mono-num text-[10px]"
            style={{
              backgroundColor: exactErlangResult.overloaded
                ? 'var(--accent-rose)'
                : 'var(--accent-emerald)',
              color: '#ffffff',
            }}
          >
            {exactErlangResult.stabilityStatus}
          </span>
        </div>

        <div className="mt-2.5 space-y-2 text-[11px]">
          <label className="block">
            <div className="flex justify-between font-semibold">
              <span>{isVi ? 'Tốc độ đơn đến (λ)' : 'Arrival Rate (λ)'}</span>
              <span className="font-mono-num">{queueOrdersPerHour} ord/hr</span>
            </div>
            <input
              type="range"
              min={10}
              max={115}
              step={1}
              value={queueOrdersPerHour}
              data-testid="erlang-lambda-slider"
              onChange={(e) => {
                const v = Number(e.target.value);
                startTransition(() => onQueueOrdersPerHourChange(v));
              }}
              className="mt-1 w-full accent-[#c85a32]"
            />
          </label>

          <label className="block">
            <div className="flex justify-between font-semibold">
              <span>{isVi ? 'Số Barista 3D (c)' : '3D Baristas (c)'}</span>
              <span className="font-mono-num">{baristaCount} staff (mu=24/h)</span>
            </div>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={baristaCount}
              data-testid="erlang-barista-slider"
              onChange={(e) => onBaristaCountChange(Number(e.target.value))}
              className="mt-1 w-full accent-[#2d6a4f]"
            />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 font-mono-num text-[11px]">
        <div className="rounded-xl border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Offered Load (a)</div>
          <div className="text-sm font-bold">{exactErlangResult.trafficIntensityErlangs.toFixed(2)}</div>
        </div>
        <div className="rounded-xl border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Utilization (ρ)</div>
          <div className="text-sm font-bold">{(exactErlangResult.utilizationRho * 100).toFixed(1)}%</div>
        </div>
        <div className="rounded-xl border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Wait Prob C(c,a)</div>
          <div className="text-sm font-bold">{(exactErlangResult.erlangC * 100).toFixed(1)}%</div>
        </div>
        <div className="rounded-xl border p-2" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Mean Wait Wq</div>
          <div
            className="text-sm font-bold"
            style={{ color: exactErlangResult.overloaded ? 'var(--accent-rose)' : 'var(--accent-emerald)' }}
          >
            {exactErlangResult.overloaded
              ? 'OVERLOAD'
              : `${Math.round(exactErlangResult.avgQueueWaitSeconds ?? 0)}s`}
          </div>
        </div>
      </div>

      <div
        className="flex items-center justify-between rounded-xl border p-2.5 text-[11px]"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <div className="font-bold">
            {isVi ? 'Nhân sự tối ưu SLA 180s:' : 'Optimal SLA 180s Staff:'}{' '}
            <span className="font-mono-num" style={{ color: 'var(--accent-emerald)' }}>
              c* = {exactErlangResult.recommendedServersForSla}
            </span>
          </div>
          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
            P0 = {exactErlangResult.p0.toFixed(4)} · W ={' '}
            {exactErlangResult.overloaded
              ? 'INF'
              : `${Math.round((exactErlangResult.avgTotalTicketMinutes ?? 0) * 60)}s`}
          </div>
        </div>
        <button
          type="button"
          data-testid="apply-optimal-baristas"
          onClick={() =>
            onBaristaCountChange(Math.min(5, Math.max(1, exactErlangResult.recommendedServersForSla)))
          }
          className="btn-terracotta cursor-pointer rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold"
        >
          {isVi ? 'Áp dụng c*' : 'Apply c*'}
        </button>
      </div>
    </div>
  );
});

interface BrewAndNewsvendorPanelProps {
  language: Language;
  currency: Currency;
  darcyInput: DarcyEspressoInput;
  onDarcyInputChange: (patch: Partial<DarcyEspressoInput>) => void;
  darcyResult: DarcyEspressoResult;
  newsvendorInput: NewsvendorPastryInput;
  onNewsvendorInputChange: (patch: Partial<NewsvendorPastryInput>) => void;
  newsvendorResult: NewsvendorPastryResult;
}

export const BrewAndNewsvendorPanel = memo(function BrewAndNewsvendorPanel({
  language,
  currency,
  darcyInput,
  onDarcyInputChange,
  darcyResult,
  newsvendorInput,
  onNewsvendorInputChange,
  newsvendorResult,
}: BrewAndNewsvendorPanelProps) {
  const isVi = language === 'vi';
  const eyClamped = Math.max(14, Math.min(26, darcyResult.extractionYieldPercent));
  const tdsClamped = Math.max(6, Math.min(14, darcyResult.tdsPercent));
  const dotX = 24 + ((eyClamped - 14) / 12) * 232;
  const dotY = 112 - ((tdsClamped - 6) / 8) * 98;
  const scaX1 = 24 + ((18 - 14) / 12) * 232;
  const scaX2 = 24 + ((22 - 14) / 12) * 232;

  return (
    <div className="space-y-3" data-testid="darcy-newsvendor-lab">
      <div
        className="rounded-xl border p-2.5"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold">
          <span>{isVi ? 'Chiết xuất Darcy SCA' : 'Darcy Espresso SCA'}</span>
          <span
            data-testid="darcy-zone-badge"
            className="rounded px-1.5 py-0.5 font-mono-num text-[9.5px]"
            style={{
              backgroundColor:
                darcyResult.zone === 'SCA_SWEET_SPOT'
                  ? 'var(--accent-emerald-soft)'
                  : 'var(--accent-amber-soft)',
              color:
                darcyResult.zone === 'SCA_SWEET_SPOT'
                  ? 'var(--accent-emerald)'
                  : 'var(--accent-amber)',
            }}
          >
            {darcyResult.zone === 'SCA_SWEET_SPOT'
              ? 'SCA 18-22%'
              : darcyResult.zone === 'UNDER_EXTRACTED'
                ? 'SOUR <18%'
                : 'BITTER >22%'}
          </span>
        </div>

        <svg viewBox="0 0 270 128" className="block w-full rounded-lg bg-[#1b1411]">
          <rect
            x={scaX1}
            y="16"
            width={scaX2 - scaX1}
            height="96"
            fill="rgba(52, 211, 153, 0.16)"
            stroke="rgba(52, 211, 153, 0.55)"
            strokeDasharray="3 2"
          />
          <text
            x={(scaX1 + scaX2) * 0.5}
            y="28"
            fill="#6ee7b7"
            fontSize="8"
            fontFamily="monospace"
            textAnchor="middle"
          >
            SCA 18-22%
          </text>
          <line x1="24" y1="112" x2="256" y2="112" stroke="#7d6b5e" strokeWidth="1" />
          <line x1="24" y1="14" x2="24" y2="112" stroke="#7d6b5e" strokeWidth="1" />
          <text x="140" y="124" fill="#cbb8a6" fontSize="7.5" fontFamily="monospace" textAnchor="middle">
            Extraction Yield EY% (14% - 26%)
          </text>
          <circle
            cx={dotX}
            cy={dotY}
            r="6"
            fill={darcyResult.zone === 'SCA_SWEET_SPOT' ? '#34d399' : '#f59e0b'}
            stroke="#faf6f0"
            strokeWidth="1.6"
          />
          <text
            x={Math.min(218, Math.max(46, dotX))}
            y={Math.max(38, dotY - 9)}
            fill="#faf6f0"
            fontSize="8.5"
            fontFamily="monospace"
            fontWeight="700"
            textAnchor="middle"
          >
            {darcyResult.extractionYieldPercent.toFixed(1)}% / {darcyResult.tdsPercent.toFixed(1)}%
          </text>
        </svg>

        <div className="mt-2 grid grid-cols-3 gap-1.5 font-mono-num text-[10px]">
          <div className="rounded bg-black/5 p-1 text-center">
            <div style={{ color: 'var(--text-muted)' }}>EY%</div>
            <div className="font-bold">{darcyResult.extractionYieldPercent.toFixed(2)}%</div>
          </div>
          <div className="rounded bg-black/5 p-1 text-center">
            <div style={{ color: 'var(--text-muted)' }}>TDS%</div>
            <div className="font-bold">{darcyResult.tdsPercent.toFixed(2)}%</div>
          </div>
          <div className="rounded bg-black/5 p-1 text-center">
            <div style={{ color: 'var(--text-muted)' }}>Ratio</div>
            <div className="font-bold">1:{darcyResult.brewRatio.toFixed(2)}</div>
          </div>
        </div>

        <div className="mt-2 space-y-1.5 text-[10.5px]">
          <label className="block">
            <div className="flex justify-between">
              <span>{isVi ? 'Áp suất bơm' : 'Pump Pressure'}</span>
              <span className="font-mono-num font-bold">{darcyInput.pressureBar.toFixed(1)} bar</span>
            </div>
            <input
              type="range"
              min={6}
              max={11}
              step={0.5}
              value={darcyInput.pressureBar}
              onChange={(e) => onDarcyInputChange({ pressureBar: Number(e.target.value) })}
              className="w-full accent-[#c85a32]"
            />
          </label>
          <label className="block">
            <div className="flex justify-between">
              <span>{isVi ? 'Cỡ xay hạt' : 'Grind Size'}</span>
              <span className="font-mono-num font-bold">{darcyInput.grindMicrons} um</span>
            </div>
            <input
              type="range"
              min={220}
              max={520}
              step={10}
              value={darcyInput.grindMicrons}
              onChange={(e) => onDarcyInputChange({ grindMicrons: Number(e.target.value) })}
              className="w-full accent-[#c85a32]"
            />
          </label>
          <label className="block">
            <div className="flex justify-between">
              <span>{isVi ? 'Thời gian chiết' : 'Shot Time'}</span>
              <span className="font-mono-num font-bold">{darcyInput.shotTimeSec} s</span>
            </div>
            <input
              type="range"
              min={18}
              max={40}
              step={1}
              value={darcyInput.shotTimeSec}
              onChange={(e) => onDarcyInputChange({ shotTimeSec: Number(e.target.value) })}
              className="w-full accent-[#2d6a4f]"
            />
          </label>
        </div>
      </div>

      <div
        className="rounded-xl border p-2.5 text-[11px]"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between font-bold">
          <span>{isVi ? 'Tối ưu bánh nướng Newsvendor' : 'Newsvendor Pastry Par Q*'}</span>
          <span
            data-testid="newsvendor-par-readout"
            className="rounded px-1.5 py-0.5 font-mono-num text-xs"
            style={{ backgroundColor: 'var(--accent-emerald-soft)', color: 'var(--accent-emerald)' }}
          >
            Q* = {newsvendorResult.optimalParUnits}
          </span>
        </div>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5 font-mono-num text-[10px]">
          <div>Crit. Fractile: {(newsvendorResult.criticalFractile * 100).toFixed(1)}%</div>
          <div>Z*: +{newsvendorResult.zScore.toFixed(2)}</div>
          <div>cu: {formatMoney(newsvendorResult.underageCostVnd, currency)}</div>
          <div>co: {formatMoney(newsvendorResult.overageCostVnd, currency)}</div>
        </div>
        <label className="mt-2 block text-[10.5px]">
          <div className="flex justify-between">
            <span>{isVi ? 'Nhu cầu trung bình/ngày' : 'Mean Daily Demand'}</span>
            <span className="font-mono-num font-bold">{newsvendorInput.meanDemand} pcs</span>
          </div>
          <input
            type="range"
            min={20}
            max={120}
            step={2}
            value={newsvendorInput.meanDemand}
            onChange={(e) => onNewsvendorInputChange({ meanDemand: Number(e.target.value) })}
            className="w-full accent-[#c85a32]"
          />
        </label>
        <div
          className="mt-1.5 flex items-center justify-between border-t pt-1.5 font-mono-num text-[10.5px]"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span style={{ color: 'var(--text-muted)' }}>
            {isVi ? 'Lãi kỳ vọng/ngày:' : 'Expected Profit/d:'}
          </span>
          <span className="font-bold" style={{ color: 'var(--accent-emerald)' }}>
            {formatMoney(newsvendorResult.expectedDailyProfitVnd, currency)}
          </span>
        </div>
      </div>
    </div>
  );
});
