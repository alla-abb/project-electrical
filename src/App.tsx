import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Download,
  FileDown,
  FileJson,
  FileSpreadsheet,
  Printer,
  Upload,
} from 'lucide-react';
import {
  PRESETS,
  createInitialState,
  type AppState,
  type CouplingGeometry,
  type GroupMetadata,
  type MaterialSelection,
  type MotorInputs,
  type SavedRun,
} from './engineering/data';
import {
  buildCsvExport,
  solveCoupling,
  summarizeRun,
  triggerDownload,
} from './engineering/solver';
import {
  AnalogDialGauge,
  BrassRivet,
  CabinetLatch,
  ChromeToggleSwitch,
  HexBolt,
  LcdReadout,
  MainBreakerSwitch,
  StatusLed,
  VentLouvers,
} from './components/CabinetPrimitives';
import {
  CouplingCrossSectionSvg,
  CouplingEndViewSvg,
} from './components/CouplingSchematics';
import { ControlRack } from './components/ControlRack';
import {
  DiagnosticDrawer,
  type DrawerTab,
} from './components/DiagnosticDrawer';
import { PrintReport } from './components/PrintReport';
import { exportCouplingPdf } from './utils/pdfReport';

const STATE_STORAGE_KEY = 'rfc_analyzer_state_v1';
const RUNS_STORAGE_KEY = 'rfc_analyzer_runs_v1';

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STATE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed.motor && parsed.geometry && parsed.materials && parsed.metadata) {
        return parsed;
      }
    }
  } catch {
    // ignore storage parse error
  }
  return createInitialState();
}

function loadSavedRuns(): SavedRun[] {
  try {
    const raw = localStorage.getItem(RUNS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedRun[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage parse error
  }
  return [];
}

/** Tiny offline mechanical relay/toggle click synthesized via Web Audio API (no external audio files) */
function playRelayClick(heavy = false) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = heavy ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(heavy ? 180 : 620, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 55 : 140, ctx.currentTime + (heavy ? 0.065 : 0.025));
    gain.gain.setValueAtTime(heavy ? 0.14 : 0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (heavy ? 0.07 : 0.028));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (heavy ? 0.075 : 0.032));
    setTimeout(() => ctx.close().catch(() => {}), 150);
  } catch {
    // ignore if audio blocked
  }
}

export default function App() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [savedRuns, setSavedRuns] = useState<SavedRun[]>(loadSavedRuns);
  const [powered, setPowered] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [activeTab, setActiveTab] = useState<DrawerTab>('scope');
  const [exportOpen, setExportOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [undoGeometry, setUndoGeometry] = useState<CouplingGeometry | null>(null);
  const [runDraftLabel, setRunDraftLabel] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const saveMenuRef = useRef<HTMLDivElement | null>(null);

  const clickSfx = useCallback(
    (heavy = false) => {
      if (soundEnabled) playRelayClick(heavy);
    },
    [soundEnabled]
  );

  const res = useMemo(
    () => solveCoupling(state.motor, state.geometry, state.materials),
    [state.motor, state.geometry, state.materials]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(RUNS_STORAGE_KEY, JSON.stringify(savedRuns));
    } catch {
      // ignore quota errors
    }
  }, [savedRuns]);

  // Close Save / Export popovers on outside click or Escape key
  useEffect(() => {
    if (!exportOpen && !saveOpen) return;
    const onDown = (e: MouseEvent) => {
      if (exportOpen && exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
      if (saveOpen && saveMenuRef.current && !saveMenuRef.current.contains(e.target as Node)) {
        setSaveOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExportOpen(false);
        setSaveOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [exportOpen, saveOpen]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2600);
  };

  const handleMotorChange = (patch: Partial<MotorInputs>) => {
    setState((prev) => ({ ...prev, presetId: 'custom', motor: { ...prev.motor, ...patch } }));
  };

  const handleGeometryChange = (patch: Partial<CouplingGeometry>) => {
    setState((prev) => ({ ...prev, presetId: 'custom', geometry: { ...prev.geometry, ...patch } }));
  };

  const handleMaterialsChange = (patch: Partial<MaterialSelection>) => {
    setState((prev) => ({ ...prev, presetId: 'custom', materials: { ...prev.materials, ...patch } }));
  };

  const handleMetadataChange = (patch: Partial<GroupMetadata>) => {
    setState((prev) => ({ ...prev, metadata: { ...prev.metadata, ...patch } }));
  };

  const handlePresetSelect = (id: string) => {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) return;
    clickSfx(false);
    setUndoGeometry(null);
    setState((prev) => ({
      ...prev,
      presetId: preset.id,
      motor: { ...preset.motor },
      geometry: { ...preset.geometry },
      materials: { ...preset.materials },
    }));
    showToast(`Loaded preset: ${preset.name}`);
  };

  const handleApplyRecommended = () => {
    setUndoGeometry({ ...state.geometry });
    setState((prev) => ({
      ...prev,
      presetId: 'custom',
      geometry: { ...res.recommended },
    }));
    showToast(`Auto-sized to Ø${res.recommended.d} shaft, ${res.recommended.n}×M${res.recommended.db} (Undo available)`);
  };

  const handleUndoGeometry = () => {
    if (!undoGeometry) return;
    setState((prev) => ({ ...prev, geometry: { ...undoGeometry } }));
    setUndoGeometry(null);
    showToast('Restored previous measured geometry');
  };

  const handleSaveRun = (label: string) => {
    const clean = label.trim() || `Lab Run #${savedRuns.length + 1}`;
    const newRun: SavedRun = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: clean,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      motor: { ...state.motor },
      geometry: { ...state.geometry },
      materials: { ...state.materials },
      summary: summarizeRun(res),
    };
    setSavedRuns((prev) => [...prev, newRun]);
    setSaveOpen(false);
    setRunDraftLabel('');
    showToast(`Saved run "${clean}" to comparison table`);
  };

  const handleLoadRun = (run: SavedRun) => {
    setUndoGeometry({ ...state.geometry });
    setState((prev) => ({
      ...prev,
      presetId: 'custom',
      motor: { ...run.motor },
      geometry: { ...run.geometry },
      materials: { ...run.materials },
    }));
    showToast(`Loaded "${run.label}"`);
  };

  const handleDeleteRun = (id: string) => {
    setSavedRuns((prev) => prev.filter((r) => r.id !== id));
    showToast('Removed saved run');
  };

  const handleDownloadPdf = async () => {
    if (pdfBusy) return;
    clickSfx(false);
    setPdfBusy(true);
    try {
      const filename = await exportCouplingPdf(state, res, savedRuns);
      showToast(`Downloaded PDF report: ${filename}`);
    } catch {
      showToast('Could not generate PDF — try Browser Print from Export menu');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleExportCsv = () => {
    const csv = buildCsvExport(state, res);
    const slug = (state.metadata.sampleId || 'coupling').replace(/[^a-z0-9-_]/gi, '_');
    triggerDownload(csv, `${slug}_analysis.csv`, 'text/csv;charset=utf-8');
    setExportOpen(false);
    showToast('Exported CSV analysis sheet');
  };

  const handleExportJson = () => {
    const slug = (state.metadata.sampleId || 'coupling').replace(/[^a-z0-9-_]/gi, '_');
    triggerDownload(JSON.stringify({ state, savedRuns }, null, 2), `${slug}_backup.json`, 'application/json');
    setExportOpen(false);
    showToast('Exported JSON state & saved runs');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed.state?.motor && parsed.state?.geometry && parsed.state?.materials) {
          setState(parsed.state);
          if (Array.isArray(parsed.savedRuns)) setSavedRuns(parsed.savedRuns);
          showToast('Imported JSON backup');
        } else {
          showToast('Invalid JSON format — missing coupling state');
        }
      } catch {
        showToast('Could not parse JSON file');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  const torqueGaugeMax = Math.max(200, Math.ceil((res.torqueDesignNm * 1.55) / 50) * 50);
  const sfGaugeMax = Math.max(5, Math.ceil(Math.max(res.minSF, state.motor.targetSF * 2)));

  return (
    <>
      <div className="no-print min-h-screen p-2.5 sm:p-5 lg:p-6">
        {/* Outer Vintage Hammered Steel Electrical Box */}
        <div className="cabinet-enclosure max-w-[1520px] mx-auto rounded-[8px] p-3.5 sm:p-5 relative">
          {/* Enclosure Corner Slotted Pan-Head Screws */}
          <HexBolt angle={22} className="absolute top-2.5 left-2.5" />
          <HexBolt angle={-38} className="absolute top-2.5 right-2.5" />
          <HexBolt angle={64} className="absolute bottom-2.5 left-2.5" />
          <HexBolt angle={12} className="absolute bottom-2.5 right-2.5" />

          {/* Heavy-Duty Quarter-Turn Cabinet Door Latches (Right edge, desktop) */}
          <CabinetLatch className="hidden xl:flex absolute -right-[9px] top-1/4" />
          <CabinetLatch className="hidden xl:flex absolute -right-[9px] bottom-1/4" />

          {/* Inner Rubber Gasket Door Panel */}
          <div className="cabinet-gasket rounded-[4px] p-3 sm:p-4 mx-1.5 my-1">
            {/* Stamped Louver Vents + Engraved Riveted Brass Nameplate Header */}
            <header className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <VentLouvers count={4} className="hidden lg:flex shrink-0" />

              <div className="nameplate-metal flex-1 min-w-[280px] rounded-[3px] px-5 py-3 relative flex flex-wrap items-center justify-between gap-4">
                <BrassRivet className="absolute top-1.5 left-1.5" />
                <BrassRivet className="absolute top-1.5 right-1.5" />
                <BrassRivet className="absolute bottom-1.5 left-1.5" />
                <BrassRivet className="absolute bottom-1.5 right-1.5" />

                <div className="min-w-0 pl-2">
                  <div className="flex items-center gap-2 text-[10px] font-mono text-[#c5a86a]">
                    <span>{state.metadata.course}</span>
                    <span aria-hidden="true">·</span>
                    <span>UNIT {state.metadata.sampleId}</span>
                  </div>
                  <h1
                    className="text-lg sm:text-[22px] font-bold tracking-wider text-[#f3ebd1] leading-tight mt-0.5"
                    style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
                  >
                    RIGID FLANGED SHAFT COUPLING ANALYZER
                  </h1>
                  <div className="font-mono text-[10px] text-[#b4ad99] mt-0.5">
                    Protected Shroud · DIN 6885-1 Parallel Keys · ISO Metric Bolts · 230/400V 3Φ Control Box
                  </div>
                </div>

                {/* Chrome-Bezel Faceted Jewel Pilot Lamps */}
                <div className="flex items-center gap-2.5 sm:gap-3.5 px-3 py-2 rounded-[3px] bg-[#131618] border border-[#3a4044] shadow-inner mr-1">
                  <StatusLed label="PWR" symbol="●" active={powered} tone="amber" />
                  <StatusLed label="SAFE" symbol="●" active={powered && res.overallStatus === 'SAFE'} tone="safe" />
                  <StatusLed label="WARN" symbol="▲" active={powered && res.overallStatus === 'WARN'} tone="warn" />
                  <StatusLed label="FAULT" symbol="✖" active={powered && res.overallStatus === 'FAULT'} tone="fault" />
                </div>
              </div>

              <VentLouvers count={4} className="hidden lg:flex shrink-0" />
            </header>

            {/* Switchgear & Action Bar */}
            <div className="panel-plate rounded-[3px] px-3 py-2.5 mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <MainBreakerSwitch
                  isOn={powered}
                  trippedFault={res.overallStatus === 'FAULT'}
                  onToggle={() => {
                    clickSfx(true);
                    setPowered((p) => !p);
                  }}
                />

                <div className="h-10 w-[1px] bg-[#3f464b] hidden sm:block" />

                <label className="flex flex-col gap-1">
                  <span className="dymo-label self-start px-1.5 py-0.5 rounded-[1px] font-mono text-[8.5px] text-[#d4cdba]">
                    PRESET BENCH
                  </span>
                  <select
                    value={state.presetId === 'custom' ? '' : state.presetId}
                    onChange={(e) => handlePresetSelect(e.target.value)}
                    className="scada-input px-2.5 py-1.5 text-[11px] max-w-[270px]"
                  >
                    {state.presetId === 'custom' && <option value="">Custom Configuration</option>}
                    {PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        [{p.expectedTag}] {p.name}
                      </option>
                    ))}
                  </select>
                </label>

                <ChromeToggleSwitch
                  label="Relay SFX"
                  checked={soundEnabled}
                  onLabel="ON"
                  offLabel="MUTE"
                  onChange={(next) => {
                    setSoundEnabled(next);
                    if (next) playRelayClick(false);
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Save Run Inline Popover */}
                <div className="relative" ref={saveMenuRef}>
                  <button
                    type="button"
                    onClick={() => {
                      clickSfx(false);
                      setSaveOpen((o) => !o);
                      setExportOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono rounded-[2px] bg-[#161a1d] border border-[#495156] text-[#ece6d5] hover:border-[#d4a64a] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5 text-[#d4a64a]" />
                    Save Run
                  </button>
                  {saveOpen && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSaveRun(runDraftLabel);
                      }}
                      className="absolute right-0 mt-1.5 z-30 w-64 p-2.5 rounded-[3px] bg-[#191e20] border border-[#6e5d38] shadow-2xl flex flex-col gap-2"
                    >
                      <label className="font-mono text-[10px] text-[#e5dec8]">Run Label for Comparison</label>
                      <input
                        type="text"
                        autoFocus
                        value={runDraftLabel}
                        onChange={(e) => setRunDraftLabel(e.target.value)}
                        placeholder={`Lab Run #${savedRuns.length + 1}`}
                        className="scada-input px-2 py-1 text-xs font-sans"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSaveOpen(false)}
                          className="px-2 py-1 text-[10.5px] font-mono text-slate-400 hover:text-slate-200 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-2.5 py-1 text-[10.5px] font-mono font-bold rounded-[2px] bg-[#d4a64a] text-[#14120c] hover:bg-[#e5be6b] cursor-pointer"
                        >
                          Save Snapshot
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {/* Export Dropdown */}
                <div className="relative" ref={exportMenuRef}>
                  <button
                    type="button"
                    onClick={() => {
                      clickSfx(false);
                      setExportOpen((o) => !o);
                      setSaveOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono rounded-[2px] bg-[#161a1d] border border-[#495156] text-[#f3dc97] hover:border-[#d4a64a] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export
                  </button>
                  {exportOpen && (
                    <div className="absolute right-0 mt-1.5 z-30 w-60 p-1.5 rounded-[3px] bg-[#191e20] border border-[#6e5d38] shadow-2xl flex flex-col gap-0.5">
                      <button
                        type="button"
                        onClick={handleExportCsv}
                        className="flex items-center gap-2 px-2.5 py-2 text-left text-[11px] font-mono text-[#e9e4d3] hover:bg-white/[0.06] rounded-[2px] cursor-pointer"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                        Export CSV Report
                      </button>
                      <button
                        type="button"
                        onClick={handleExportJson}
                        className="flex items-center gap-2 px-2.5 py-2 text-left text-[11px] font-mono text-[#e9e4d3] hover:bg-white/[0.06] rounded-[2px] cursor-pointer"
                      >
                        <FileJson className="w-3.5 h-3.5 shrink-0" />
                        Export JSON Backup
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExportOpen(false);
                          fileInputRef.current?.click();
                        }}
                        className="flex items-center gap-2 px-2.5 py-2 text-left text-[11px] font-mono text-[#c4beb0] hover:bg-white/[0.06] rounded-[2px] cursor-pointer border-t border-[#32383c] mt-0.5 pt-2"
                      >
                        <Upload className="w-3.5 h-3.5 shrink-0" />
                        Import JSON Backup
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExportOpen(false);
                          window.print();
                        }}
                        className="flex items-center gap-2 px-2.5 py-2 text-left text-[11px] font-mono text-[#a9a598] hover:bg-white/[0.06] rounded-[2px] cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 shrink-0" />
                        Browser Print Dialog
                      </button>
                    </div>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportJson}
                    className="hidden"
                  />
                </div>

                <button
                  type="button"
                  disabled={pdfBusy}
                  onClick={() => void handleDownloadPdf()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono font-bold rounded-[2px] bg-[#d4a64a] text-[#14120c] hover:bg-[#e5be6b] disabled:opacity-60 disabled:cursor-wait transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  {pdfBusy ? 'Generating PDF…' : 'Print PDF'}
                </button>
              </div>
            </div>

            {/* Overload Fault Interlock Strip */}
            {powered && res.overallStatus === 'FAULT' && (
              <div className="mb-3 hazard-stripe p-[2px] rounded-[3px]">
                <div className="px-3.5 py-2 rounded-[1px] bg-[#2a0c0c] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-red-100 text-xs font-mono">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>
                      <strong>FAULT INTERLOCK:</strong> {res.faultCount} critical check(s) failed — governing mode:{' '}
                      {res.governingCheck.component} {res.governingCheck.mode} (SF {res.governingCheck.sfGoverning.toFixed(2)}).
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clickSfx(true);
                      handleApplyRecommended();
                    }}
                    className="px-2.5 py-1 text-[11px] font-mono font-bold rounded-[2px] bg-red-600 text-white hover:bg-red-500 cursor-pointer whitespace-nowrap"
                  >
                    Auto-Size to Safe Spec
                  </button>
                </div>
              </div>
            )}

            {/* Main Console Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-[324px_1fr] gap-3 items-start">
              <ControlRack
                motor={state.motor}
                geometry={state.geometry}
                materials={state.materials}
                res={res}
                canUndo={undoGeometry !== null}
                onMotorChange={handleMotorChange}
                onGeometryChange={handleGeometryChange}
                onMaterialsChange={handleMaterialsChange}
                onApplyRecommended={handleApplyRecommended}
                onUndoGeometry={handleUndoGeometry}
                onSwitchClick={() => clickSfx(false)}
              />

              <main className="flex flex-col gap-3 min-w-0">
                {/* Vintage Cream-Face Weston Analog Panel Meters */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <AnalogDialGauge
                    label="DESIGN TORQUE (Ks·Tnom)"
                    value={res.torqueDesignNm}
                    min={0}
                    max={torqueGaugeMax}
                    unit="N·m"
                    powered={powered}
                    warnZoneStart={Math.min(0.85, ((res.maxAllowableTorqueNm * state.motor.serviceFactor) / torqueGaugeMax) * 0.85)}
                    dangerZoneStart={Math.min(0.96, (res.maxAllowableTorqueNm * state.motor.serviceFactor) / torqueGaugeMax)}
                    formatVal={(v) => v.toFixed(1)}
                    status={res.overallStatus}
                  />
                  <AnalogDialGauge
                    label="MIN SAFETY FACTOR"
                    value={Math.min(res.minSF, sfGaugeMax)}
                    min={0}
                    max={sfGaugeMax}
                    unit={`target ${state.motor.targetSF.toFixed(1)}`}
                    powered={powered}
                    invertedZones
                    dangerZoneStart={1.2 / sfGaugeMax}
                    warnZoneStart={state.motor.targetSF / sfGaugeMax}
                    formatVal={() => (res.minSF > 99 ? '>99' : res.minSF.toFixed(2))}
                    status={res.overallStatus}
                  />
                  <AnalogDialGauge
                    label="PEAK UTILIZATION"
                    value={Math.min(res.peakUtilizationPct, 160)}
                    min={0}
                    max={160}
                    unit="% of allow."
                    powered={powered}
                    warnZoneStart={75 / 160}
                    dangerZoneStart={100 / 160}
                    formatVal={() => `${res.peakUtilizationPct.toFixed(0)}%`}
                    status={res.governingCheck.status}
                  />
                </div>

                {/* Recessed Green-Phosphor VFD Digital Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2.5">
                  <LcdReadout
                    label="SHAFT POWER P_OUT"
                    value={res.powerOutKw.toFixed(2)}
                    unit="kW"
                    subtext={`Pin ${res.powerInKw.toFixed(2)} kW · η ${state.motor.efficiencyPct}%`}
                    powered={powered}
                  />
                  <LcdReadout
                    label="SHAFT SPEED N"
                    value={res.speedRpm.toFixed(0)}
                    unit="rpm"
                    subtext={`ω ${res.omegaRadS.toFixed(1)} rad/s`}
                    powered={powered}
                  />
                  <LcdReadout
                    label="NOMINAL TORQUE"
                    value={res.torqueNomNm.toFixed(1)}
                    unit="N·m"
                    subtext={`Ks=${state.motor.serviceFactor.toFixed(2)} → Td=${res.torqueDesignNm.toFixed(1)}`}
                    powered={powered}
                  />
                  <LcdReadout
                    label="TWIST ANGLE θ"
                    value={res.twistDegPerM.toFixed(2)}
                    unit="°/m"
                    subtext={`Total ${res.twistDeg.toFixed(3)}° / ${state.geometry.shaftSpanMm}mm`}
                    powered={powered}
                  />
                  <LcdReadout
                    label="GOVERNING CHECK"
                    value={res.governingCheck.component}
                    subtext={`${res.governingCheck.mode} · ${res.overallStatus}`}
                    powered={powered}
                    status={res.overallStatus}
                  />
                </div>

                {/* Dual Live SVG Blueprints */}
                <div className="grid grid-cols-1 xl:grid-cols-[1.58fr_1fr] gap-3">
                  <div className="panel-plate rounded-[3px] p-2">
                    <CouplingCrossSectionSvg
                      geometry={state.geometry}
                      res={res}
                      powered={powered}
                    />
                  </div>
                  <div className="panel-plate rounded-[3px] p-2">
                    <CouplingEndViewSvg
                      geometry={state.geometry}
                      res={res}
                      powered={powered}
                    />
                  </div>
                </div>
              </main>
            </div>

            {/* Lower CRT Oscilloscope & Diagnostic Drawer */}
            <div className="mt-3">
              <DiagnosticDrawer
                activeTab={activeTab}
                onTabChange={(t) => {
                  clickSfx(false);
                  setActiveTab(t);
                }}
                motor={state.motor}
                res={res}
                powered={powered}
                savedRuns={savedRuns}
                metadata={state.metadata}
                onApplyRecommended={handleApplyRecommended}
                onMetadataChange={handleMetadataChange}
                onLoadRun={handleLoadRun}
                onDeleteRun={handleDeleteRun}
                onSaveRunQuick={handleSaveRun}
              />
            </div>

            {/* Bottom Enclosure Vent & Group Footer */}
            <footer className="mt-3 px-2 flex flex-wrap items-center justify-between gap-3 text-[10.5px] font-mono text-[#8d9187]">
              <div className="flex items-center gap-3">
                <span className="dymo-label px-2 py-0.5 rounded-[1px] text-[#c7c0ac]">
                  {state.metadata.groupNumber}
                </span>
                <span>{state.metadata.university}</span>
              </div>
              <div className="flex items-center gap-4">
                <span>Offline-ready · Local browser storage</span>
                <VentLouvers count={2} className="hidden sm:flex w-16" />
              </div>
            </footer>
          </div>

          {toast && (
            <div
              role="status"
              className="fixed bottom-5 right-5 z-50 px-3.5 py-2 rounded-[2px] bg-[#141918] border border-[#d4a64a] text-[#f3dc97] font-mono text-xs shadow-2xl"
            >
              {toast}
            </div>
          )}
        </div>
      </div>

      {/* Clean Light-Paper Academic Print-to-PDF Report */}
      <PrintReport state={state} res={res} savedRuns={savedRuns} />
    </>
  );
}
