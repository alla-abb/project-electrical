import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  CouplingGeometry,
  GroupMetadata,
  MaterialSelection,
  MotorInputs,
  SavedRun,
  StatusLevel,
} from '../engineering/data';
import {
  buildComparisonCsv,
  triggerDownload,
  type AnalysisResult,
} from '../engineering/solver';
import { Oscilloscope, type DolTransientSnapshot } from './Oscilloscope';
import { TorqueSequencePanel } from './TorqueSequencePanel';
import { MetrologyFitsPanel } from './MetrologyFitsPanel';
import {
  computeBoltClampingAndSlip,
  computeFatigueAndMisalignment,
  computeUncertaintySFBand,
  type MetrologyState,
} from '../engineering/reverseEng';
import type { CadPartId } from './CouplingSchematics';
import { sfx } from '../utils/sfxEngine';

function stressIdMatchesPart(stressId: string, part: CadPartId): boolean {
  if (!part) return false;
  if (part === 'shaft') return stressId === 'shaft-shear';
  if (part === 'key') return stressId === 'key-shear' || stressId === 'key-crush';
  if (part === 'hub') return stressId === 'hub-shear';
  if (part === 'flange') return stressId === 'flange-shear' || stressId === 'bolt-crush';
  if (part === 'bolts') return stressId === 'bolt-shear';
  return false;
}

function partForStressId(stressId: string): Exclude<CadPartId, null> {
  if (stressId === 'shaft-shear') return 'shaft';
  if (stressId === 'key-shear' || stressId === 'key-crush') return 'key';
  if (stressId === 'hub-shear') return 'hub';
  if (stressId === 'flange-shear' || stressId === 'bolt-crush') return 'flange';
  return 'bolts';
}

export type DrawerTab =
  | 'scope'
  | 'metrology'
  | 'torque'
  | 'reverse'
  | 'validation'
  | 'equations'
  | 'bom'
  | 'compare'
  | 'metadata';

function StatusTag({ status }: { status: StatusLevel }) {
  const styles = {
    SAFE: 'text-emerald-400',
    WARN: 'text-amber-400',
    FAULT: 'text-red-400',
  }[status];
  const glyph = status === 'SAFE' ? '●' : status === 'WARN' ? '▲' : '✖';
  return (
    <span className={`font-mono text-[11px] font-bold whitespace-nowrap ${styles}`}>
      {glyph} {status}
    </span>
  );
}

export function DiagnosticDrawer({
  activeTab,
  onTabChange,
  motor,
  geometry,
  materials,
  res,
  powered,
  running = true,
  dolTransient = null,
  savedRuns,
  metadata,
  metrology,
  onMetrologyChange,
  onApplyMeanToGeometry,
  onSelectHubMaterial,
  onApplyRecommended,
  onMetadataChange,
  onLoadRun,
  onDeleteRun,
  onSaveRunQuick,
  selectedPart = null,
  onSelectPart,
}: {
  activeTab: DrawerTab;
  onTabChange: (tab: DrawerTab) => void;
  motor: MotorInputs;
  geometry: CouplingGeometry;
  materials: MaterialSelection;
  res: AnalysisResult;
  powered: boolean;
  running?: boolean;
  dolTransient?: DolTransientSnapshot | null;
  savedRuns: SavedRun[];
  metadata: GroupMetadata;
  metrology: MetrologyState;
  onMetrologyChange: (next: MetrologyState) => void;
  onApplyMeanToGeometry: (patch: Partial<CouplingGeometry>) => void;
  onSelectHubMaterial: (hubId: string) => void;
  onApplyRecommended: () => void;
  onMetadataChange: (patch: Partial<GroupMetadata>) => void;
  onLoadRun: (run: SavedRun) => void;
  onDeleteRun: (id: string) => void;
  onSaveRunQuick: (label: string) => void;
  selectedPart?: CadPartId;
  onSelectPart?: (part: CadPartId) => void;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [quickLabel, setQuickLabel] = useState('');
  const [baselineId, setBaselineId] = useState<string>('');

  const handleCopy = (text: string, key: string) => {
    sfx.playSnapshotSave();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
  };

  const frictionSlip = computeBoltClampingAndSlip(
    geometry,
    materials,
    res.torqueDesignNm,
    0.2,
    metrology.frictionMu
  );

  const fatigue = computeFatigueAndMisalignment({
    dMm: geometry.d,
    shaftSpanMm: geometry.shaftSpanMm,
    speedRpm: res.speedRpm,
    torqueNomNm: res.torqueNomNm,
    shaftSyMpa: res.shaftMat.sy,
    shaftSutMpa: res.shaftMat.sut,
    surfaceRaUm: metrology.surfaceRaUm,
    torqueRipplePct: metrology.torqueRipplePct,
    misalignmentDeg: metrology.misalignmentDeg,
    dutyHours: metrology.dutyHours,
  });

  const uncertainty = computeUncertaintySFBand(motor, geometry, materials, metrology);

  const tabs: { id: DrawerTab; label: string; count?: string }[] = [
    { id: 'metrology', label: 'Metrology & Fits' },
    { id: 'reverse', label: 'Reverse Sizing' },
    { id: 'scope', label: 'Oscilloscope' },
    {
      id: 'validation',
      label: 'Stress & Checks',
      count: res.faultCount > 0 ? `${res.faultCount}F` : res.warnCount > 0 ? `${res.warnCount}W` : 'OK',
    },
    { id: 'torque', label: 'Torque Sequence' },
    { id: 'bom', label: 'BOM & Mass' },
    { id: 'equations', label: 'Worked Equations' },
    { id: 'compare', label: 'Saved Runs', count: String(savedRuns.length) },
    { id: 'metadata', label: 'Group Info' },
  ];

  const stages: { id: string; label: string; tabIds: DrawerTab[] }[] = [
    { id: 'measure', label: '1 · Measure', tabIds: ['metrology', 'reverse'] },
    { id: 'analyze', label: '2 · Analyze', tabIds: ['scope', 'validation'] },
    { id: 'assemble', label: '3 · Assemble', tabIds: ['torque', 'bom'] },
    { id: 'report', label: '4 · Report', tabIds: ['equations', 'compare', 'metadata'] },
  ];

  const currentStage =
    stages.find((s) => s.tabIds.includes(activeTab)) ?? stages[1];
  const visibleTabs = tabs.filter((t) => currentStage.tabIds.includes(t.id));

  const baseRun =
    savedRuns.find((r) => r.id === baselineId) ?? savedRuns[0] ?? null;

  return (
    <section className="panel-plate rounded-sm overflow-hidden">
      {/* Workflow Stage Header + Contextual Sub-Tabs */}
      <div className="bg-[#14181a] border-b border-[#3a4146] px-2.5 pt-2 flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 pb-1.5">
          {stages.map((st) => {
            const isStageActive = st.id === currentStage.id;
            const hasAlert =
              st.id === 'analyze' && (res.faultCount > 0 || res.warnCount > 0);
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onTabChange(st.tabIds[0])}
                className={`px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider rounded-[2px] border transition-colors cursor-pointer whitespace-nowrap ${
                  isStageActive
                    ? 'bg-[#2e291d] border-[#d4a64a] text-[#f5df9c] font-bold'
                    : 'bg-[#1a1f22] border-[#363e43] text-[#98a19a] hover:text-[#e6e0cc] hover:border-[#555f66]'
                }`}
              >
                {st.label}
                {hasAlert && (
                  <span
                    className={`ml-1.5 ${res.faultCount > 0 ? 'text-red-400' : 'text-amber-300'}`}
                  >
                    ●
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          {visibleTabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onTabChange(t.id)}
                className={`px-3 py-1.5 text-[11px] font-mono whitespace-nowrap shrink-0 rounded-t-[2px] border-t border-x transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#22272a] border-[#596064] text-[#f3dc97] font-bold -mb-[1px]'
                    : 'bg-transparent border-transparent text-[#9da39a] hover:text-[#eae4d1]'
                }`}
              >
                {t.label}
                {t.count && (
                  <span
                    className={`ml-1.5 text-[10px] ${
                      t.count.endsWith('F')
                        ? 'text-red-400'
                        : t.count.endsWith('W')
                          ? 'text-amber-300'
                          : 'text-[#8b9188]'
                    }`}
                  >
                    [{t.count}]
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      <div className="p-4">
        {activeTab === 'scope' && (
          <Oscilloscope
            motor={motor}
            geometry={geometry}
            res={res}
            powered={powered}
            running={running}
            dolTransient={dolTransient}
          />
        )}

        {activeTab === 'reverse' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-mono text-xs font-bold text-slate-200">
                  Measured vs. Recommended Dimensions (DIN 6885-1 / ISO Protected Flange)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Recommendations solve for T_d = {res.torqueDesignNm.toFixed(1)} N·m using {motor.criterion === 'vonMises' ? 'von Mises' : 'Tresca'} criterion at target SF = {motor.targetSF.toFixed(1)}.
                </p>
              </div>
              <button
                type="button"
                onClick={onApplyRecommended}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold rounded-sm bg-[#d4a64a] text-[#14120c] hover:bg-[#e5be6b] transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Apply Recommended Sizing
              </button>
            </div>
            <div className="overflow-x-auto border border-[#3a4146] rounded-sm">
              <table className="w-full text-left font-mono text-xs">
                <thead className="bg-[#161a1c] text-slate-400 border-b border-[#3a4146]">
                  <tr>
                    <th className="py-2 px-3">Parameter</th>
                    <th className="py-2 px-2">Sym.</th>
                    <th className="py-2 px-3 text-right">Measured</th>
                    <th className="py-2 px-3 text-right">Recommended</th>
                    <th className="py-2 px-3 text-right">Delta %</th>
                    <th className="py-2 px-3">Verdict</th>
                    <th className="py-2 px-3">Standard Basis</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2e3438] tabular-nums">
                  {res.reverseRows.map((row) => (
                    <tr key={row.symbol} className="hover:bg-white/[0.02]">
                      <td className="py-1.5 px-3 text-slate-200">{row.param}</td>
                      <td className="py-1.5 px-2 text-[#f3dc97]">{row.symbol}</td>
                      <td className="py-1.5 px-3 text-right text-slate-100">
                        {row.measured} {row.unit}
                      </td>
                      <td className="py-1.5 px-3 text-right text-emerald-300">
                        {row.recommended} {row.unit}
                      </td>
                      <td
                        className={`py-1.5 px-3 text-right ${
                          row.verdict === 'UNDERSIZED' || row.verdict === 'MISMATCH'
                            ? 'text-red-400'
                            : row.verdict === 'OVERSIZED'
                              ? 'text-amber-300'
                              : 'text-slate-400'
                        }`}
                      >
                        {row.deltaPct >= 0 ? '+' : ''}
                        {row.deltaPct.toFixed(1)}%
                      </td>
                      <td className="py-1.5 px-3">
                        <span
                          className={`text-[10.5px] font-bold ${
                            row.verdict === 'OK'
                              ? 'text-emerald-400'
                              : row.verdict === 'OVERSIZED'
                                ? 'text-amber-300'
                                : 'text-red-400'
                          }`}
                        >
                          {row.verdict}
                        </span>
                      </td>
                      <td className="py-1.5 px-3 text-slate-400 font-sans text-[11.5px]">
                        {row.note}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'validation' && (
          <div className="flex flex-col gap-4">
            {/* Stress Checks Table */}
            <div>
              <h3 className="font-mono text-xs font-bold text-slate-200 mb-2">
                Component Stress & Safety Factor Summary ({motor.criterion === 'vonMises' ? 'Governing: von Mises' : 'Governing: Tresca / Max Shear'})
              </h3>
              <div className="overflow-x-auto border border-[#3a4146] rounded-sm">
                <table className="w-full text-left font-mono text-xs">
                  <thead className="bg-[#161a1c] text-slate-400 border-b border-[#3a4146]">
                    <tr>
                      <th className="py-2 px-3">Component / Mode</th>
                      <th className="py-2 px-2">Formula</th>
                      <th className="py-2 px-3 text-right">Stress (MPa)</th>
                      <th className="py-2 px-3 text-right">SF Tresca</th>
                      <th className="py-2 px-3 text-right">SF von Mises</th>
                      <th className="py-2 px-3 text-right">Target SF</th>
                      <th className="py-2 px-3 text-right">Util. %</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2e3438] tabular-nums">
                    {res.stresses.map((s) => {
                      const isSelected = stressIdMatchesPart(s.id, selectedPart);
                      return (
                      <tr
                        key={s.id}
                        onClick={() => onSelectPart?.(isSelected ? null : partForStressId(s.id))}
                        className={`transition-colors ${onSelectPart ? 'cursor-pointer' : ''} ${
                          isSelected
                            ? 'bg-[#2e291d] ring-1 ring-inset ring-[#d4a64a]'
                            : s.status === 'FAULT'
                              ? 'bg-red-950/20 hover:bg-red-950/30'
                              : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className="py-2 px-3">
                          <div className={`font-semibold ${isSelected ? 'text-[#f5df9c]' : 'text-slate-100'}`}>
                            {s.component} · {s.mode}
                            {isSelected && <span className="ml-2 text-[9px] text-[#d4a64a]">◄ CAD</span>}
                          </div>
                          <div className="text-[10.5px] font-sans text-slate-400">{s.note}</div>
                        </td>
                        <td className="py-2 px-2 text-[#f3dc97] text-[10.5px] whitespace-nowrap">{s.formulaLabel}</td>
                        <td className="py-2 px-3 text-right text-slate-100 font-semibold">{s.stressMpa.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right text-slate-300">{s.sfTresca.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right text-slate-300">{s.sfVonMises.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right text-slate-400">{s.targetSF.toFixed(1)}</td>
                        <td
                          className={`py-2 px-3 text-right font-semibold ${
                            s.utilizationPct > 100
                              ? 'text-red-400'
                              : s.utilizationPct > 75
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                          }`}
                        >
                          {s.utilizationPct.toFixed(0)}%
                        </td>
                        <td className="py-2 px-3"><StatusTag status={s.status} /></td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Geometry & Collision Checks */}
            <div>
              <h3 className="font-mono text-xs font-bold text-slate-200 mb-2">
                Geometry, Wrench Clearance & Collision Checks
              </h3>
              <div className="overflow-x-auto border border-[#3a4146] rounded-sm">
                <table className="w-full text-left font-mono text-xs">
                  <thead className="bg-[#161a1c] text-slate-400 border-b border-[#3a4146]">
                    <tr>
                      <th className="py-2 px-3">Check</th>
                      <th className="py-2 px-3 text-right">Measured</th>
                      <th className="py-2 px-3">Requirement</th>
                      <th className="py-2 px-3 text-right">Margin</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">Rationale</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2e3438] tabular-nums">
                    {res.geometryChecks.map((g) => (
                      <tr key={g.id} className={g.status === 'FAULT' ? 'bg-red-950/20' : 'hover:bg-white/[0.02]'}>
                        <td className="py-2 px-3 text-slate-100 font-semibold">{g.name}</td>
                        <td className="py-2 px-3 text-right text-slate-200">{g.measuredLabel}</td>
                        <td className="py-2 px-3 text-[#f3dc97]">{g.requirementLabel}</td>
                        <td className={`py-2 px-3 text-right ${g.marginMm < 0 ? 'text-red-400' : 'text-emerald-300'}`}>
                          {g.marginMm >= 0 ? '+' : ''}{g.marginMm.toFixed(1)} mm
                        </td>
                        <td className="py-2 px-3"><StatusTag status={g.status} /></td>
                        <td className="py-2 px-3 text-slate-400 font-sans text-[11.5px]">{g.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Advisory Preload Friction-Grip Slip Verification */}
            <div>
              <h3 className="font-mono text-xs font-bold text-slate-200 mb-2">
                Joint Friction-Grip Slip Check (Advisory · μ = {metrology.frictionMu.toFixed(2)})
              </h3>
              <div className="overflow-x-auto border border-[#3a4146] rounded-sm">
                <table className="w-full text-left font-mono text-xs">
                  <tbody className="tabular-nums">
                    <tr className="hover:bg-white/[0.02]">
                      <td className="py-2 px-3 text-slate-100 font-semibold">
                        Flange Face Friction Grip ({frictionSlip.nBolts}×M{frictionSlip.boltDiaMm} Cl {frictionSlip.boltClassId})
                      </td>
                      <td className="py-2 px-2 text-[#f3dc97] text-[10.5px] whitespace-nowrap">
                        T_fric = μ · n · F_i · (D_bc / 2)
                      </td>
                      <td className="py-2 px-3 text-right text-emerald-300 font-semibold whitespace-nowrap">
                        {frictionSlip.frictionTorqueNm.toFixed(0)} N·m
                      </td>
                      <td className="py-2 px-3 text-right text-slate-300 whitespace-nowrap">
                        vs T_d {res.torqueDesignNm.toFixed(0)} N·m
                      </td>
                      <td className="py-2 px-3 text-right font-semibold whitespace-nowrap">
                        SF {frictionSlip.slipSF.toFixed(2)}×
                      </td>
                      <td className="py-2 px-3 text-right">
                        <StatusTag status={frictionSlip.status} />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Shaft Fatigue & Cyclic Misalignment Life Check (Marin + Modified Goodman + Basquin) */}
            <div className="bg-[#181c1e] border border-[#3a4146] rounded-sm p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#2e3539]">
                <div>
                  <h3 className="font-mono text-xs font-bold text-[#f3dc97]">
                    Shaft Fatigue & Cyclic Misalignment Life (Modified Goodman / Basquin)
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Evaluates alternating torque ripple and cyclic bending induced by rigid-coupling angular misalignment using active surface finish (Ra {metrology.surfaceRaUm} µm).
                  </p>
                </div>
                <StatusTag status={fatigue.status} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 mb-2.5">
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] text-[#9fa79f]">
                    Torque Ripple (±ΔT % of T_nom)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    step={1}
                    value={metrology.torqueRipplePct}
                    onChange={(e) => {
                      sfx.playTypingTick();
                      onMetrologyChange({
                        ...metrology,
                        torqueRipplePct: Math.max(0, Math.min(80, Number(e.target.value) || 0)),
                      });
                    }}
                    className="scada-input px-2 py-1 text-xs font-mono tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] text-[#9fa79f]">
                    Angular Misalignment α (deg)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={1.0}
                    step={0.01}
                    value={metrology.misalignmentDeg}
                    onChange={(e) => {
                      sfx.playTypingTick();
                      onMetrologyChange({
                        ...metrology,
                        misalignmentDeg: Math.max(0, Math.min(1.0, Number(e.target.value) || 0)),
                      });
                    }}
                    className="scada-input px-2 py-1 text-xs font-mono tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] text-[#9fa79f]">
                    Target Duty Life (hours)
                  </span>
                  <input
                    type="number"
                    min={100}
                    max={100000}
                    step={500}
                    value={metrology.dutyHours}
                    onChange={(e) => {
                      sfx.playTypingTick();
                      onMetrologyChange({
                        ...metrology,
                        dutyHours: Math.max(100, Number(e.target.value) || 10000),
                      });
                    }}
                    className="scada-input px-2 py-1 text-xs font-mono tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 font-mono text-[10.5px]">
                <div className="bg-[#111916] border border-[#2c3a32] rounded-[2px] px-2 py-1.5">
                  <div className="text-[#809b8c] text-[9px] uppercase">Endurance S_e</div>
                  <div className="text-[#7dffb0] font-bold tabular-nums">{fatigue.seMpa.toFixed(1)} MPa</div>
                </div>
                <div className="bg-[#111916] border border-[#2c3a32] rounded-[2px] px-2 py-1.5">
                  <div className="text-[#809b8c] text-[9px] uppercase">Mean σ'_m</div>
                  <div className="text-slate-100 font-bold tabular-nums">{fatigue.sigmaMeanMpa.toFixed(1)} MPa</div>
                </div>
                <div className="bg-[#111916] border border-[#2c3a32] rounded-[2px] px-2 py-1.5">
                  <div className="text-[#809b8c] text-[9px] uppercase">Alt. σ'_a</div>
                  <div className="text-[#f3dc97] font-bold tabular-nums">{fatigue.sigmaAltMpa.toFixed(1)} MPa</div>
                </div>
                <div className="bg-[#111916] border border-[#2c3a32] rounded-[2px] px-2 py-1.5">
                  <div className="text-[#809b8c] text-[9px] uppercase">Bend σ_b (α)</div>
                  <div className="text-slate-200 font-bold tabular-nums">{fatigue.bendingAltMpa.toFixed(1)} MPa</div>
                </div>
                <div className="bg-[#111916] border border-[#2c3a32] rounded-[2px] px-2 py-1.5">
                  <div className="text-[#809b8c] text-[9px] uppercase">Goodman SF</div>
                  <div
                    className={`font-bold tabular-nums ${
                      fatigue.status === 'SAFE'
                        ? 'text-emerald-400'
                        : fatigue.status === 'WARN'
                          ? 'text-amber-300'
                          : 'text-red-400'
                    }`}
                  >
                    {fatigue.goodmanSF.toFixed(2)}×
                  </div>
                </div>
                <div className="bg-[#111916] border border-[#2c3a32] rounded-[2px] px-2 py-1.5">
                  <div className="text-[#809b8c] text-[9px] uppercase">Basquin Life</div>
                  <div className="text-[#7dffb0] font-bold tabular-nums">
                    {fatigue.estLifeHours === null
                      ? 'INFINITE'
                      : fatigue.estLifeHours >= 1e5
                        ? `${(fatigue.estLifeHours / 1e3).toFixed(0)}k hr`
                        : `${fatigue.estLifeHours.toFixed(0)} hr`}
                  </div>
                </div>
              </div>
              <div className="mt-2 font-mono text-[10px] text-[#8d9a92]">
                Marin factors: k_a={fatigue.ka.toFixed(2)} (Ra {metrology.surfaceRaUm} µm) · k_b={fatigue.kb.toFixed(2)} (Ø{geometry.d}) · k_c={fatigue.kc.toFixed(3)} · Target cycles={(fatigue.designCycles / 1e6).toFixed(1)}×10⁶
              </div>
            </div>

            {/* Measurement Uncertainty Safety Factor Band (±δ Propagation) */}
            <div className="bg-[#181c1e] border border-[#3a4146] rounded-sm p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#2e3539]">
                <div>
                  <h3 className="font-mono text-xs font-bold text-[#7dffb0]">
                    Measurement Uncertainty SF Band (Worst-Case ±δ Propagation)
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Propagates caliper/micrometer ±uncertainty from the Metrology tab into min–max safety factor bounds. Top driver:{' '}
                    <span className="font-mono text-[#f3dc97]">
                      {uncertainty.topContributor.symbol} (±{uncertainty.topContributor.deltaMm.toFixed(3)} mm, −{uncertainty.topContributor.sfDropPct.toFixed(2)}% SF)
                    </span>
                    {uncertainty.usingNominalCount > 0 ? ` · ${uncertainty.usingNominalCount} dim(s) using instrument resolution.` : '.'}
                  </p>
                </div>
                <StatusTag status={uncertainty.status} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-[10.5px]">
                {uncertainty.rows.map((u) => {
                  const maxScale = Math.max(u.targetSF * 2.2, u.sfHigh * 1.12, 3.5);
                  const lowPct = Math.min(100, (u.sfLow / maxScale) * 100);
                  const nomPct = Math.min(100, (u.sfNom / maxScale) * 100);
                  const highPct = Math.min(100, (u.sfHigh / maxScale) * 100);
                  const targetPct = Math.min(100, (u.targetSF / maxScale) * 100);
                  const barColor =
                    u.status === 'FAULT'
                      ? 'bg-red-500/75'
                      : u.status === 'WARN'
                        ? 'bg-amber-400/75'
                        : 'bg-emerald-400/75';
                  return (
                    <div
                      key={u.id}
                      onClick={() => onSelectPart?.(partForStressId(u.id))}
                      className={`bg-[#111916] border rounded-[2px] px-2.5 py-1.5 ${
                        stressIdMatchesPart(u.id, selectedPart)
                          ? 'border-[#d4a64a]'
                          : 'border-[#2c3a32]'
                      } ${onSelectPart ? 'cursor-pointer hover:border-[#4c6155]' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-slate-200 truncate">
                          {u.component} · {u.mode}
                        </span>
                        <span className="tabular-nums whitespace-nowrap text-[10px]">
                          <span className="text-slate-400">[</span>
                          <span className={u.status === 'FAULT' ? 'text-red-400' : u.status === 'WARN' ? 'text-amber-300' : 'text-emerald-300'}>
                            {u.sfLow.toFixed(2)}
                          </span>
                          <span className="text-slate-500"> · </span>
                          <span className="text-slate-100 font-bold">{u.sfNom.toFixed(2)}</span>
                          <span className="text-slate-500"> · </span>
                          <span className="text-slate-300">{u.sfHigh.toFixed(2)}</span>
                          <span className="text-slate-400">]</span>
                          <span className="ml-1.5 text-[#809b8c]">±{u.bandPct.toFixed(2)}%</span>
                        </span>
                      </div>
                      <div className="relative h-2 bg-[#090f0c] rounded-full overflow-hidden border border-[#223029]">
                        <div
                          className="absolute top-0 bottom-0 w-[1.5px] bg-[#f3dc97]/80 z-10"
                          style={{ left: `${targetPct}%` }}
                          title={`Target SF ${u.targetSF.toFixed(1)}`}
                        />
                        <div
                          className={`absolute top-0.5 bottom-0.5 rounded-full ${barColor}`}
                          style={{ left: `${lowPct}%`, width: `${Math.max(1.5, highPct - lowPct)}%` }}
                        />
                        <div
                          className="absolute top-0 bottom-0 w-[2px] bg-white z-20"
                          style={{ left: `${nomPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 font-mono text-[10px] text-[#8d9a92]">
                Governing min SF band: [{uncertainty.minSFLow.toFixed(2)} … {uncertainty.minSFHigh.toFixed(2)}] (nominal {uncertainty.minSFNom.toFixed(2)}) · Gold tick = target SF · White tick = nominal SF
              </div>
            </div>
          </div>
        )}

        {activeTab === 'equations' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-400">
                Live substituted step-by-step equations ready to paste into your lab report or LaTeX document.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      res.equations.map((e) => `${e.title}\n  ${e.symbolic}\n  ${e.substituted}\n  = ${e.result}`).join('\n\n'),
                      'plain'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono rounded-sm bg-[#161a1c] border border-[#495156] text-slate-200 hover:border-[#d4a64a] cursor-pointer"
                >
                  {copiedKey === 'plain' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'plain' ? 'Copied Text' : 'Copy Plain Text'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      res.equations.map((e) => `% ${e.title}\n\\[\n${e.latex}\n\\]`).join('\n\n'),
                      'latex'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono rounded-sm bg-[#161a1c] border border-[#495156] text-[#f3dc97] hover:border-[#d4a64a] cursor-pointer"
                >
                  {copiedKey === 'latex' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'latex' ? 'Copied LaTeX' : 'Copy LaTeX'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {res.equations.map((eq, idx) => (
                <div key={idx} className="panel-recess rounded-sm p-3 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-[#d4a64a]">{eq.section}</span>
                    <span className="text-xs font-semibold text-slate-200">{eq.title}</span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 mt-1">{eq.symbolic}</div>
                  <div className="font-mono text-[11px] text-slate-200">{eq.substituted}</div>
                  <div className="font-mono text-xs font-bold text-emerald-300 mt-0.5 tabular-nums">
                    ⇒ {eq.result}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'bom' && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="panel-recess rounded-sm p-3">
                <div className="font-mono text-[10px] text-slate-400">Total Assembly Mass</div>
                <div className="font-mono text-xl font-bold text-[#f3dc97] tabular-nums mt-0.5">
                  {res.totalMassKg.toFixed(2)} <span className="text-xs text-slate-400">kg</span>
                </div>
              </div>
              <div className="panel-recess rounded-sm p-3">
                <div className="font-mono text-[10px] text-slate-400">Rotational Inertia J</div>
                <div className="font-mono text-xl font-bold text-slate-100 tabular-nums mt-0.5">
                  {(res.couplingInertiaKgM2 * 1000).toFixed(2)} <span className="text-xs text-slate-400">g·m²</span>
                </div>
              </div>
              <div className="panel-recess rounded-sm p-3">
                <div className="font-mono text-[10px] text-slate-400">Shroud Rim Ext.</div>
                <div className="font-mono text-xl font-bold text-slate-100 tabular-nums mt-0.5">
                  {res.shroudExtMm.toFixed(1)} <span className="text-xs text-slate-400">mm</span>
                </div>
              </div>
              <div className="panel-recess rounded-sm p-3">
                <div className="font-mono text-[10px] text-slate-400">Est. Material + Mfg.</div>
                <div className="font-mono text-xl font-bold text-emerald-300 tabular-nums mt-0.5">
                  ${res.totalCostUsd.toFixed(2)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border border-[#3a4146] rounded-sm">
              <table className="w-full text-left font-mono text-xs">
                <thead className="bg-[#161a1c] text-slate-400 border-b border-[#3a4146]">
                  <tr>
                    <th className="py-2 px-3">BOM Item</th>
                    <th className="py-2 px-3">Specification</th>
                    <th className="py-2 px-3 text-right">Qty</th>
                    <th className="py-2 px-3 text-right">Unit Mass</th>
                    <th className="py-2 px-3 text-right">Total Mass</th>
                    <th className="py-2 px-3 text-right">Est. Cost (USD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2e3438] tabular-nums">
                  {res.bom.map((b) => (
                    <tr key={b.item} className="hover:bg-white/[0.02]">
                      <td className="py-2 px-3 text-slate-100 font-semibold">{b.item}</td>
                      <td className="py-2 px-3 text-slate-300 font-sans text-[11.5px]">{b.spec}</td>
                      <td className="py-2 px-3 text-right text-[#f3dc97]">{b.qty}</td>
                      <td className="py-2 px-3 text-right text-slate-300">{b.unitMassKg.toFixed(3)} kg</td>
                      <td className="py-2 px-3 text-right text-slate-100 font-semibold">{b.totalMassKg.toFixed(3)} kg</td>
                      <td className="py-2 px-3 text-right text-emerald-300">${b.estCostUsd.toFixed(2)}</td>
                    </tr>
                  ))}
                  <tr className="bg-[#161a1c] font-bold">
                    <td colSpan={4} className="py-2 px-3 text-slate-200">Total Coupling Assembly Estimate</td>
                    <td className="py-2 px-3 text-right text-[#f3dc97]">{res.totalMassKg.toFixed(3)} kg</td>
                    <td className="py-2 px-3 text-right text-emerald-300">${res.totalCostUsd.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-500">
              Volumes computed analytically from hollow cylinder hub, solid flange web, protective outer rim shroud, bolt holes, and keyway cutouts using material densities. Costs are indicative educational estimates including basic CNC turning/drilling allowance.
            </p>
          </div>
        )}

        {activeTab === 'compare' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const lbl = quickLabel.trim() || `Lab Run #${savedRuns.length + 1}`;
                  onSaveRunQuick(lbl);
                  setQuickLabel('');
                }}
              >
                <input
                  type="text"
                  value={quickLabel}
                  onChange={(e) => setQuickLabel(e.target.value)}
                  placeholder="Label e.g. Bench Meas. #1"
                  className="scada-input px-2.5 py-1 text-xs w-52 font-sans"
                />
                <button
                  type="submit"
                  className="px-3 py-1 text-xs font-mono font-semibold rounded-sm bg-[#d4a64a] text-[#14120c] hover:bg-[#e5be6b] cursor-pointer whitespace-nowrap"
                >
                  + Snapshot Current Run
                </button>
              </form>
              {savedRuns.length > 0 && (
                <div className="flex items-center gap-2">
                  <label className="font-mono text-[10.5px] text-slate-400 flex items-center gap-1.5">
                    Baseline:
                    <select
                      value={baseRun?.id ?? ''}
                      onChange={(e) => {
                        sfx.playSelectChange();
                        setBaselineId(e.target.value);
                      }}
                      className="scada-input px-2 py-1 text-[11px]"
                    >
                      {savedRuns.map((r) => (
                        <option key={r.id} value={r.id}>{r.label}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playPrintPaper();
                      triggerDownload(buildComparisonCsv(savedRuns), 'coupling_run_comparison.csv', 'text/csv;charset=utf-8');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono rounded-sm bg-[#161a1c] border border-[#495156] text-slate-200 hover:border-[#d4a64a] cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Comparison CSV
                  </button>
                </div>
              )}
            </div>

            {savedRuns.length === 0 ? (
              <div className="panel-recess rounded-sm py-8 text-center text-slate-400 text-xs">
                No saved lab runs yet. Snapshot your current measured configuration, then modify or auto-size to compare runs side by side (persisted locally in your browser).
              </div>
            ) : (
              <div className="overflow-x-auto border border-[#3a4146] rounded-sm">
                <table className="w-full text-left font-mono text-xs tabular-nums">
                  <thead className="bg-[#161a1c] text-slate-400 border-b border-[#3a4146]">
                    <tr>
                      <th className="py-2 px-3 sticky left-0 bg-[#161a1c]">Metric</th>
                      {savedRuns.map((run) => (
                        <th key={run.id} className="py-2 px-3 min-w-[165px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-100 truncate max-w-[130px]" title={run.label}>
                              {run.label}
                            </span>
                            {baseRun?.id === run.id && (
                              <span className="text-[9px] text-[#f3dc97]">BASE</span>
                            )}
                          </div>
                          <div className="text-[10px] font-normal text-slate-500 mt-0.5">{run.timestamp}</div>
                          <div className="flex items-center gap-2 mt-1.5">
                            <button
                              type="button"
                              onClick={() => onLoadRun(run)}
                              className="inline-flex items-center gap-1 text-[10px] text-[#f3dc97] hover:text-[#fef3c7] cursor-pointer"
                            >
                              <Upload className="w-3 h-3" /> Load
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteRun(run.id)}
                              className="inline-flex items-center gap-1 text-[10px] text-red-400 hover:text-red-300 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" /> Remove
                            </button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2e3438]">
                    {[
                      { label: 'Overall Verdict', render: (r: SavedRun) => <StatusTag status={r.summary.status} /> },
                      { label: 'Output Power (kW)', val: (r: SavedRun) => r.summary.powerOutKw, fmt: (v: number) => v.toFixed(2) },
                      { label: 'Speed (rpm)', val: (r: SavedRun) => r.summary.speedRpm, fmt: (v: number) => v.toFixed(0) },
                      { label: 'Design Torque Td (N·m)', val: (r: SavedRun) => r.summary.torqueDesignNm, fmt: (v: number) => v.toFixed(1) },
                      { label: 'Shaft Ød / Hub Ødh (mm)', render: (r: SavedRun) => `${r.geometry.d} / ${r.geometry.dh}` },
                      { label: 'Dbc / Do / tf (mm)', render: (r: SavedRun) => `${r.geometry.Dbc} / ${r.geometry.Do} / ${r.geometry.tf}` },
                      { label: 'Bolts', render: (r: SavedRun) => `${r.geometry.n}×M${r.geometry.db}` },
                      { label: 'Min Safety Factor', val: (r: SavedRun) => r.summary.minSF, fmt: (v: number) => v.toFixed(2) },
                      { label: 'Governing Mode', render: (r: SavedRun) => <span className="text-[10.5px] text-slate-300">{r.summary.governingComponent}</span> },
                      { label: 'Shaft Shear τ (MPa)', val: (r: SavedRun) => r.summary.shaftTauMpa, fmt: (v: number) => v.toFixed(1) },
                      { label: 'Key Shear τ (MPa)', val: (r: SavedRun) => r.summary.keyTauMpa, fmt: (v: number) => v.toFixed(1) },
                      { label: 'Bolt Shear τ (MPa)', val: (r: SavedRun) => r.summary.boltTauMpa, fmt: (v: number) => v.toFixed(1) },
                      { label: 'Collisions', render: (r: SavedRun) => <span className={r.summary.collisionCount > 0 ? 'text-red-400 font-bold' : 'text-emerald-400'}>{r.summary.collisionCount}</span> },
                      { label: 'Assembly Mass (kg)', val: (r: SavedRun) => r.summary.totalMassKg, fmt: (v: number) => v.toFixed(2) },
                      { label: 'Est. Cost (USD)', val: (r: SavedRun) => r.summary.estCostUsd, fmt: (v: number) => `$${v.toFixed(2)}` },
                    ].map((row) => (
                      <tr key={row.label} className="hover:bg-white/[0.02]">
                        <td className="py-1.5 px-3 text-[#ded9c8] sticky left-0 bg-[#1f2427]">{row.label}</td>
                        {savedRuns.map((run) => {
                          if (row.render) {
                            return <td key={run.id} className="py-1.5 px-3 text-slate-100">{row.render(run)}</td>;
                          }
                          const v = row.val!(run);
                          const bv = baseRun ? row.val!(baseRun) : v;
                          const showDelta = baseRun && baseRun.id !== run.id && bv !== 0;
                          const pct = showDelta ? ((v - bv) / bv) * 100 : 0;
                          return (
                            <td key={run.id} className="py-1.5 px-3 text-slate-100">
                              <span>{row.fmt!(v)}</span>
                              {showDelta && (
                                <span className="ml-1.5 text-[10px] text-slate-400">
                                  ({pct >= 0 ? '+' : ''}{pct.toFixed(1)}%)
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'metrology' && (
          <MetrologyFitsPanel
            geometry={geometry}
            materials={materials}
            res={res}
            metrology={metrology}
            onChange={onMetrologyChange}
            onApplyMeanToGeometry={onApplyMeanToGeometry}
            onSelectHubMaterial={onSelectHubMaterial}
          />
        )}

        {activeTab === 'torque' && (
          <TorqueSequencePanel
            geometry={geometry}
            materials={materials}
            torqueDesignNm={res.torqueDesignNm}
            frictionMu={metrology.frictionMu}
            powered={powered}
          />
        )}

        {activeTab === 'metadata' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { key: 'university', label: 'University / Faculty' },
              { key: 'course', label: 'Course Code & Title' },
              { key: 'assignmentTitle', label: 'Assignment Title' },
              { key: 'groupNumber', label: 'Group Number' },
              { key: 'students', label: 'Student Names & IDs' },
              { key: 'instructor', label: 'Instructor / TA' },
              { key: 'labDate', label: 'Lab Date', type: 'date' },
              { key: 'sampleId', label: 'Coupling Sample ID' },
            ].map((f) => (
              <label key={f.key} className="flex flex-col gap-1">
                <span className="font-mono text-[10.5px] text-slate-400">{f.label}</span>
                <input
                  type={f.type ?? 'text'}
                  value={metadata[f.key as keyof GroupMetadata]}
                  onChange={(e) => {
                    sfx.playTypingTick();
                    onMetadataChange({ [f.key]: e.target.value });
                  }}
                  className="scada-input px-2.5 py-1.5 text-xs font-sans"
                />
              </label>
            ))}
            <label className="flex flex-col gap-1 md:col-span-2 lg:col-span-3">
              <span className="font-mono text-[10.5px] text-slate-400">Measurement Notes & Assumptions</span>
              <textarea
                rows={3}
                value={metadata.notes}
                onChange={(e) => {
                  sfx.playTypingTick();
                  onMetadataChange({ notes: e.target.value });
                }}
                className="scada-input px-2.5 py-1.5 text-xs font-sans resize-y"
              />
            </label>
          </div>
        )}
      </div>
    </section>
  );
}
