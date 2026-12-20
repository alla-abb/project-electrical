import {
  BOLT_MATERIALS,
  DIN_6885_KEYS,
  HUB_MATERIALS,
  ISO_BOLT_SPECS,
  ISO_METRIC_BOLTS,
  PRESETS,
  SERVICE_CLASSES,
  SHAFT_MATERIALS,
  type AppState,
  type SavedRun,
} from '../engineering/data';

/**
 * Builds a completely self-contained, zero-dependency, offline single-file HTML5 document
 * styled as a vintage hammered-steel electrical control box with molded-case breaker,
 * chrome jewel pilot lamps, cream Weston analog meters, VFD readouts, live SVG schematics,
 * P31 CRT oscilloscope, Undo, Copy Plain/LaTeX equations, and safe NaN-clamped inputs.
 */
export function generateOfflineSingleFileHtml(state: AppState, savedRuns: SavedRun[]): string {
  const payload = JSON.stringify({
    DIN_6885_KEYS,
    ISO_METRIC_BOLTS,
    ISO_BOLT_SPECS,
    SHAFT_MATERIALS,
    HUB_MATERIALS,
    BOLT_MATERIALS,
    SERVICE_CLASSES,
    PRESETS,
    initialState: state,
    initialRuns: savedRuns,
  }).replace(/<\/script/gi, '<\\/script');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Rigid Flanged Coupling Analyzer — Offline Control Box</title>
<style>
  :root {
    --bg: #0e100f; --panel: #22272a; --recess: #14181a; --border: #41494e;
    --ink: #e9e4d3; --muted: #a1a49a; --brass: #d4a64a; --vfd: #5cf2b9;
    --amber: #f59e0b; --safe: #10b981; --fault: #ef4444;
    --mono: "JetBrains Mono","Cascadia Mono","SFMono-Regular","Consolas",ui-monospace,monospace;
    --sans: "Segoe UI",system-ui,-apple-system,sans-serif;
  }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 14px; background: var(--bg); color: var(--ink); font-family: var(--sans); font-size: 13px; }
  .cabinet {
    max-width: 1480px; margin: 0 auto; border-radius: 8px; padding: 16px; position: relative;
    border: 2px solid #4a5256;
    background: linear-gradient(160deg, #2d3336 0%, #22272a 48%, #191d20 100%);
    box-shadow: inset 0 2px 0 rgba(255,255,255,.14), 0 0 0 5px #0b0d0c, 0 0 0 7px #3b4246, 0 24px 50px rgba(0,0,0,.78);
  }
  .gasket { border: 1.5px solid #0b0d0c; border-radius: 4px; padding: 12px; background: #1f2427; box-shadow: inset 0 2px 10px rgba(0,0,0,.65); }
  .nameplate {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
    padding: 12px 18px; border-radius: 3px; border: 1.5px solid #8a7340; margin-bottom: 12px;
    background: linear-gradient(180deg,#323739 0%,#1b1f21 48%,#141719 100%);
    box-shadow: inset 0 1px 0 rgba(244,219,152,.3), 0 3px 8px rgba(0,0,0,.5);
  }
  .title { font-weight: 800; letter-spacing: .05em; font-size: 18px; margin: 0; color: #f3ebd1; }
  .subtitle { font-family: var(--mono); font-size: 10.5px; color: #b4ad99; margin-top: 2px; }
  .lamps { display: flex; gap: 12px; align-items: center; background: #131618; border: 1px solid #3a4044; padding: 7px 11px; border-radius: 3px; }
  .lamp-wrap { display: flex; flex-direction: column; align-items: center; gap: 4px; font-family: var(--mono); font-size: 9px; }
  .lamp-bezel { width: 26px; height: 26px; border-radius: 50%; padding: 3px; background: conic-gradient(#d7dce0,#69737a,#f1f5f9,#4a5258,#d7dce0); }
  .lamp { width: 100%; height: 100%; border-radius: 50%; border: 1px solid #000; background: #1f2427; }
  .dymo { background: #111314; border: 1px solid #3c4145; padding: 2px 6px; border-radius: 1px; letter-spacing: .08em; }
  .toolbar {
    display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 12px;
    background: #23282b; border: 1px solid var(--border); padding: 9px 12px; border-radius: 3px;
  }
  .hazard { padding: 2px; border-radius: 2px; background: repeating-linear-gradient(-45deg,#d99b1e 0 7px,#141718 7px 14px); display: inline-flex; }
  .breaker {
    display: inline-flex; align-items: center; gap: 8px; padding: 4px 10px 4px 4px; cursor: pointer;
    background: #161a1c; border: 1px solid #495156; border-radius: 3px; color: var(--ink); font-family: var(--mono); font-size: 11px;
  }
  .breaker-body { width: 42px; height: 48px; background: #1b1f22; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 3px 0; font-size: 8px; font-weight: 700; }
  .breaker-slot { position: relative; width: 24px; height: 24px; background: #090b0c; border: 1px solid #3d4549; border-radius: 2px; }
  .breaker-lever { position: absolute; left: 2px; right: 2px; height: 11px; border-radius: 1px; transition: top .18s ease; border: 1px solid #fca5a5; }
  .btn, select, input[type="number"], input[type="text"], textarea {
    font-family: var(--mono); font-size: 11px; color: var(--ink); background: #0e1213;
    border: 1px solid #3d4549; border-radius: 2px; padding: 6px 9px;
  }
  .btn { cursor: pointer; background: #161a1d; border-color: #495156; }
  .btn:hover { border-color: var(--brass); }
  .btn-brass { background: var(--brass); color: #14120c; border-color: #f3dc97; font-weight: 700; }
  .btn-danger { border-color: #7f1d1d; color: #fca5a5; }
  .grid-main { display: grid; grid-template-columns: 312px 1fr; gap: 12px; }
  @media (max-width: 1050px) { .grid-main { grid-template-columns: 1fr; } }
  .panel { background: var(--panel); border: 1px solid var(--border); border-radius: 3px; overflow: hidden; }
  .panel-hd {
    padding: 8px 12px; background: #161a1c; border-bottom: 1px solid #3c4347;
    font-family: var(--mono); font-size: 10.5px; font-weight: 700; color: #f3dc97;
    display: flex; justify-content: space-between; align-items: center;
  }
  .rack-body { padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; max-height: 760px; overflow-y: auto; }
  .field { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 11px; }
  .field label { color: #ded9c8; }
  .field input[type="number"] { width: 82px; text-align: right; padding: 3px 6px; }
  .field select { max-width: 165px; padding: 3px 6px; }
  .sec-title { font-family: var(--mono); font-size: 10px; color: var(--brass); margin-top: 8px; padding-top: 6px; border-top: 1px solid #343b3f; }
  .right-col { display: flex; flex-direction: column; gap: 12px; }
  .gauges { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .gauge-card { background: linear-gradient(180deg,#1b1e20,#101214); border: 2px solid #40474b; border-radius: 4px; padding: 7px; }
  .lcds { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
  @media (max-width: 900px) { .lcds { grid-template-columns: repeat(2, 1fr); } .gauges { grid-template-columns: 1fr; } }
  .lcd { background: #06130f; border: 2px solid #2b3432; border-radius: 3px; padding: 8px 10px; box-shadow: inset 0 2px 8px rgba(0,0,0,.85); }
  .lcd-lbl { font-family: var(--mono); font-size: 9.5px; color: #6ca892; }
  .lcd-val { font-family: var(--mono); font-size: 18px; font-weight: 700; color: var(--vfd); font-variant-numeric: tabular-nums; margin-top: 2px; }
  .lcd-sub { font-family: var(--mono); font-size: 10px; color: #5f9682; }
  .schematics { display: grid; grid-template-columns: 1.55fr 1fr; gap: 10px; }
  @media (max-width: 900px) { .schematics { grid-template-columns: 1fr; } }
  .tabs { display: flex; flex-wrap: wrap; gap: 4px; background: #161a1c; border-bottom: 1px solid #3a4146; padding: 6px 8px 0; }
  .tab {
    font-family: var(--mono); font-size: 11px; padding: 7px 11px; border: 1px solid transparent;
    border-bottom: none; background: transparent; color: #9da39a; cursor: pointer; border-radius: 2px 2px 0 0;
  }
  .tab.active { background: var(--panel); border-color: #596064; color: #f3dc97; font-weight: 700; }
  .tab-body { padding: 12px; }
  table { width: 100%; border-collapse: collapse; font-family: var(--mono); font-size: 11px; font-variant-numeric: tabular-nums; }
  th, td { border-bottom: 1px solid #2d3438; padding: 6px 8px; text-align: left; }
  th { background: #161a1c; color: #b8b3a2; }
  .r { text-align: right; }
  .safe { color: var(--safe); font-weight: 700; }
  .warn { color: var(--amber); font-weight: 700; }
  .fault { color: var(--fault); font-weight: 700; }
  .eq-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
  @media (max-width: 900px) { .eq-grid { grid-template-columns: 1fr; } }
  .eq-card { background: var(--recess); border: 1px solid #363d41; border-radius: 2px; padding: 9px; font-family: var(--mono); font-size: 11px; }
  .off .lcd-val { color: #1c2924; }
  .off svg, .off canvas { opacity: 0.35; }
  .print-banner { display: none; }
  @media print {
    body { background: #fff !important; color: #0f172a !important; padding: 0; }
    .cabinet, .gasket { background: #fff !important; border: none; box-shadow: none; padding: 0; }
    .toolbar, .rack-panel, .tabs, .no-print { display: none !important; }
    .grid-main { display: block; }
    .print-banner { display: block !important; border-bottom: 2px solid #0f172a; margin-bottom: 10px; padding-bottom: 6px; }
    .panel, .gauge-card, .lcd, .eq-card { background: #fff !important; border-color: #94a3b8 !important; color: #0f172a !important; box-shadow: none !important; }
    .lcd-val, .lcd-lbl, th, td { color: #0f172a !important; background: #fff !important; }
    th { background: #f1f5f9 !important; }
  }
</style>
</head>
<body>
<div class="cabinet" id="cabinet">
  <div class="gasket">
    <div class="print-banner" id="print-banner"></div>
    <div class="nameplate">
      <div>
        <h1 class="title">RIGID FLANGED SHAFT COUPLING ANALYZER</h1>
        <div class="subtitle">Protected Shroud · DIN 6885-1 Parallel Keys · ISO Metric Bolts · Offline Control Box</div>
      </div>
      <div class="lamps" id="leds"></div>
    </div>
    <div class="toolbar no-print">
      <button class="breaker" id="btn-breaker" type="button" aria-label="Toggle main breaker">
        <span class="hazard"><span class="breaker-body">
          <span style="color:#34d399">I</span>
          <span class="breaker-slot"><span class="breaker-lever" id="brk-lever"></span></span>
          <span style="color:#cbd5e1">0</span>
        </span></span>
        <span style="text-align:left"><span class="dymo" style="display:block;font-size:8.5px;margin-bottom:2px">MAIN BREAKER</span><span id="brk-txt">ENERGIZED</span></span>
      </button>
      <select id="preset-select" aria-label="Preset selector"></select>
      <button class="btn btn-brass" id="btn-autosize" type="button">Auto-Size</button>
      <button class="btn" id="btn-undo" type="button" style="display:none">Undo</button>
      <button class="btn" id="btn-save-run" type="button">Snapshot Run</button>
      <button class="btn" id="btn-csv" type="button">Export CSV</button>
      <button class="btn" id="btn-json" type="button">Export JSON</button>
      <button class="btn btn-brass" id="btn-print" type="button">Print / PDF</button>
    </div>
    <div class="grid-main">
      <div class="panel rack-panel">
        <div class="panel-hd"><span>CONTROL RACK</span><span id="lbl-mode"></span></div>
        <div class="rack-body" id="rack"></div>
      </div>
      <div class="right-col">
        <div class="gauges" id="gauges"></div>
        <div class="lcds" id="lcds"></div>
        <div class="schematics">
          <div class="panel"><div class="panel-hd"><span>LONGITUDINAL CROSS-SECTION (A-A)</span></div><div style="padding:8px" id="svg-cs"></div></div>
          <div class="panel"><div class="panel-hd"><span>BOLT-CIRCLE END VIEW</span></div><div style="padding:8px" id="svg-end"></div></div>
        </div>
      </div>
    </div>
    <div class="panel" style="margin-top:12px">
      <div class="tabs" id="tabs"></div>
      <div class="tab-body" id="tab-body"></div>
    </div>
  </div>
</div>
<script id="boot-data" type="application/json">${payload}</script>
<script>
(function(){
  const DATA = JSON.parse(document.getElementById('boot-data').textContent);
  const STORAGE_KEY = 'rfc_offline_runs_v2';
  let state = JSON.parse(JSON.stringify(DATA.initialState));
  let undoGeo = null;
  let savedRuns = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    savedRuns = raw ? JSON.parse(raw) : (DATA.initialRuns || []);
  } catch (e) { savedRuns = DATA.initialRuns || []; }
  let powered = true;
  let activeTab = 'scope';
  let scopeMode = 'torque-speed';
  const SQRT3 = Math.sqrt(3);

  const el = (id) => document.getElementById(id);
  const clamp = (v, lo, hi, fallback) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback; };
  const lookupKey = (d) => {
    const c = clamp(d, 6, 150, 35);
    for (let i = 0; i < DATA.DIN_6885_KEYS.length; i++) {
      const r = DATA.DIN_6885_KEYS[i];
      if (i === 0 ? c >= r.dMin && c <= r.dMax : c > r.dMin && c <= r.dMax) return r;
    }
    return DATA.DIN_6885_KEYS[DATA.DIN_6885_KEYS.length - 1];
  };
  const roundTo = (v, s) => Math.round(v / s) * s;
  const getShaft = (id) => DATA.SHAFT_MATERIALS.find(m => m.id === id) || DATA.SHAFT_MATERIALS[0];
  const getHub = (id) => DATA.HUB_MATERIALS.find(m => m.id === id) || DATA.HUB_MATERIALS[1];
  const getBolt = (id) => DATA.BOLT_MATERIALS.find(m => m.id === id) || DATA.BOLT_MATERIALS[2];

  function recommend(Td, motor, materials, span) {
    const sm = getShaft(materials.shaftId), km = getShaft(materials.keyId), hm = getHub(materials.hubId), bm = getBolt(materials.boltId);
    const tdNmm = Math.max(100, Td * 1000);
    const cf = motor.criterion === 'vonMises' ? 1 / SQRT3 : 0.5;
    const tSF = clamp(motor.targetSF, 1.2, 10, 2.0);
    let d = Math.max(12, Math.ceil(Math.cbrt((16 * tdNmm) / (Math.PI * (sm.sy * cf / tSF)))));
    if (d > 20 && d % 2) d++;
    if (d > 60 && d % 5) d = Math.ceil(d / 5) * 5;
    const sk = lookupKey(d);
    let dh = roundTo(2 * d, 2), lh = roundTo(1.5 * d, 2), Dbc = roundTo(3 * d, 2), Do = roundTo(4 * d, 2);
    let tf = Math.max(8, Math.ceil(0.5 * d)), ts = Math.max(6, Math.ceil(0.25 * d));
    const hTgt = hm.brittle ? Math.max(hm.targetSF, tSF) : tSF;
    const tauHubAll = hm.brittle ? (0.9 * hm.sut) / hTgt : (hm.sy * cf) / hTgt;
    for (let i = 0; i < 10; i++) {
      const th = (16 * tdNmm * dh) / Math.max(1, Math.PI * (Math.pow(dh, 4) - Math.pow(d, 4)));
      if (th <= tauHubAll && (dh - d) / 2 >= sk.t2 + 0.25 * d) break;
      dh += 4;
    }
    tf = Math.max(tf, Math.ceil((2 * tdNmm) / (Math.PI * dh * dh * tauHubAll)));
    const n = d > 180 ? 8 : d > 100 ? 6 : d > 40 ? 4 : 3;
    const tauBAll = (bm.sy * cf) / tSF;
    const sigCAll = hm.brittle ? hm.sut / hTgt : hm.sy / hTgt;
    Dbc = Math.max(Dbc, roundTo(dh + 2.6 * Math.max(10, d * 0.28), 2));
    let db = DATA.ISO_METRIC_BOLTS[0];
    for (const c of DATA.ISO_METRIC_BOLTS) {
      db = c;
      if ((8 * tdNmm) / (n * Dbc * Math.PI * c * c) <= tauBAll && (2 * tdNmm) / (n * Dbc * c * tf) <= sigCAll && Dbc * Math.sin(Math.PI / n) >= 2.2 * c) break;
    }
    Dbc = Math.max(Dbc, Math.ceil(Math.max(dh + 2.5 * db, (2.25 * db) / Math.sin(Math.PI / n)) / 2) * 2);
    tf = Math.max(tf, Math.ceil((2 * tdNmm) / (n * Dbc * db * sigCAll)));
    Do = Math.max(Do, Math.ceil(Math.max(Dbc + 2 * (1.25 * db + ts), Dbc + 3 * db) / 2) * 2);
    const Lk = Math.max(12, Math.ceil(Math.max((2 * tdNmm) / (d * sk.b * (km.sy * cf / tSF)), (4 * tdNmm) / (d * sk.h * (km.sy / tSF)), 0.7 * lh)));
    if (Lk > lh - 2) lh = Lk + 6;
    return { d, dh, lh, Dbc, Do, tf, ts, n, db, Lk: Math.min(Lk, lh - 2), shaftSpanMm: clamp(span, 50, 5000, 500), autoKey: true, keyB: sk.b, keyH: sk.h, keyT1: sk.t1, keyT2: sk.t2 };
  }

  function solve() {
    const m = state.motor, rawG = state.geometry, mt = state.materials;
    const g = {
      d: clamp(rawG.d, 6, 300, 35), dh: clamp(rawG.dh, 10, 600, 70), lh: clamp(rawG.lh, 8, 400, 54),
      Dbc: clamp(rawG.Dbc, 16, 900, 105), Do: clamp(rawG.Do, 24, 1200, 152), tf: clamp(rawG.tf, 3, 150, 18),
      ts: clamp(rawG.ts, 2, 100, 9), n: Math.max(2, Math.round(clamp(rawG.n, 2, 24, 4))),
      db: clamp(rawG.db, 4, 64, 12), Lk: clamp(rawG.Lk, 4, 350, 46), shaftSpanMm: clamp(rawG.shaftSpanMm, 20, 5000, 500),
      autoKey: !!rawG.autoKey, keyB: clamp(rawG.keyB, 1, 80, 10), keyH: clamp(rawG.keyH, 1, 60, 8),
      keyT1: clamp(rawG.keyT1, 0.5, 40, 5), keyT2: clamp(rawG.keyT2, 0.5, 40, 3.3),
    };
    if (g.dh <= g.d + 2) g.dh = g.d + 2;
    if (g.Do <= g.Dbc + 4) g.Do = g.Dbc + 4;
    const sm = getShaft(mt.shaftId), km = getShaft(mt.keyId), hm = getHub(mt.hubId), bm = getBolt(mt.boltId);
    const eta = clamp(m.efficiencyPct, 5, 100, 88) / 100;
    const pf = clamp(m.powerFactor, 0.1, 1, 0.85);
    let pIn, pOut, rpm;
    if (m.mode === 'ac3') {
      pIn = (SQRT3 * clamp(m.voltageV, 50, 1500, 400) * clamp(m.currentA, 0.1, 1000, 14.5) * pf) / 1000;
      pOut = pIn * eta;
      rpm = ((120 * clamp(m.frequencyHz, 25, 120, 50)) / Math.max(2, m.poles || 4)) * (1 - clamp(m.slipPct, 0, 50, 3.3) / 100);
    } else {
      const pk = (m.powerUnit === 'HP' ? 0.7457 : 1) * clamp(m.powerValue, 0.1, 2000, 7.5);
      pOut = m.powerIsInput ? pk * eta : pk;
      pIn = m.powerIsInput ? pk : pk / eta;
      rpm = clamp(m.speedRpm, 10, 12000, 1450);
    }
    const omega = (2 * Math.PI * Math.max(1, rpm)) / 60;
    const tNom = (pOut * 1000) / Math.max(1e-6, omega);
    const tDes = tNom * clamp(m.serviceFactor, 1, 5, 1.25);
    const tdNmm = tDes * 1000;
    const stdKey = lookupKey(g.d);
    const key = g.autoKey ? stdKey : { b: g.keyB, h: g.keyH, t1: g.keyT1, t2: g.keyT2 };
    const isVM = m.criterion === 'vonMises';
    const tgt = clamp(m.targetSF, 1, 10, 2);
    const hTgt = hm.brittle ? Math.max(hm.targetSF, tgt) : tgt;
    const mkS = (comp, mode, f, stress, sy, sut, brittle, tSF) => {
      const lt = brittle ? 0.9 * sut : 0.5 * sy;
      const lv = brittle ? 0.9 * sut : sy / SQRT3;
      const lg = isVM ? lv : lt;
      const st = Math.max(1e-6, stress);
      const sfT = lt / st, sfV = lv / st, sfG = isVM ? sfV : sfT;
      const status = brittle ? (sfG < 2 ? 'FAULT' : sfG < tSF ? 'WARN' : 'SAFE') : (sfG < 1.2 ? 'FAULT' : sfG < tSF ? 'WARN' : 'SAFE');
      return { comp, mode, f, stress, sfT, sfV, sfG, tSF, util: (stress / (lg / tSF)) * 100, status };
    };
    const mkB = (comp, mode, f, stress, sy, sut, brittle, tSF) => {
      const lim = brittle ? sut : sy;
      const sf = lim / Math.max(1e-6, stress);
      const status = brittle ? (sf < 2 ? 'FAULT' : sf < tSF ? 'WARN' : 'SAFE') : (sf < 1.2 ? 'FAULT' : sf < tSF ? 'WARN' : 'SAFE');
      return { comp, mode, f, stress, sfT: sf, sfV: sf, sfG: sf, tSF, util: (stress / (lim / tSF)) * 100, status };
    };
    const stresses = [
      mkS('Shaft', 'Torsion', '16Td/(πd³)', (16 * tdNmm) / (Math.PI * Math.pow(g.d, 3)), sm.sy, sm.sut, false, tgt),
      mkS('Key', 'Shear', '2Td/(dbLk)', (2 * tdNmm) / (g.d * key.b * g.Lk), km.sy, km.sut, false, tgt),
      mkB('Key', 'Crushing', '4Td/(dhLk)', (4 * tdNmm) / (g.d * key.h * g.Lk), km.sy, km.sut, false, tgt),
      mkS('Hub', 'Torsion', '16Td·dh/[π(dh⁴−d⁴)]', (16 * tdNmm * g.dh) / Math.max(1, Math.PI * (Math.pow(g.dh, 4) - Math.pow(g.d, 4))), hm.sy, hm.sut, hm.brittle, hTgt),
      mkS('Flange', 'Web Shear', '2Td/(πdh²tf)', (2 * tdNmm) / (Math.PI * g.dh * g.dh * g.tf), hm.sy, hm.sut, hm.brittle, hTgt),
      mkS('Bolts', 'Shear', '8Td/(nDbcπdb²)', (8 * tdNmm) / (g.n * g.Dbc * Math.PI * g.db * g.db), bm.sy, bm.sut, false, tgt),
      mkB('Flange Hole', 'Bearing', '2Td/(nDbcdbtf)', (2 * tdNmm) / (g.n * g.Dbc * g.db * g.tf), hm.sy, hm.sut, hm.brittle, hTgt),
    ];
    const J = (Math.PI * Math.pow(g.d / 1000, 4)) / 32;
    const twistDeg = ((tDes * (g.shaftSpanMm / 1000)) / (sm.G * 1e9 * J)) * (180 / Math.PI);
    const twistDegPerM = twistDeg / Math.max(0.01, g.shaftSpanMm / 1000);
    const geo = [
      { n: 'Hub Wall Above Key', m: ((g.dh - g.d) / 2).toFixed(1) + ' mm', r: '≥ ' + (key.t2 + 0.25 * g.d).toFixed(1) + ' mm', s: (g.dh - g.d) / 2 < key.t2 + 2 ? 'FAULT' : (g.dh - g.d) / 2 < key.t2 + 0.25 * g.d ? 'WARN' : 'SAFE' },
      { n: 'Bolt-to-Hub Clearance', m: ((g.Dbc - g.dh) / 2).toFixed(1) + ' mm', r: '≥ ' + (1.2 * g.db).toFixed(1) + ' mm', s: (g.Dbc - g.dh) / 2 < 0.75 * g.db ? 'FAULT' : (g.Dbc - g.dh) / 2 < 1.2 * g.db ? 'WARN' : 'SAFE' },
      { n: 'Bolt Chordal Pitch', m: (g.Dbc * Math.sin(Math.PI / g.n)).toFixed(1) + ' mm', r: '≥ ' + (2.2 * g.db).toFixed(1) + ' mm', s: g.Dbc * Math.sin(Math.PI / g.n) < 1.75 * g.db ? 'FAULT' : g.Dbc * Math.sin(Math.PI / g.n) < 2.2 * g.db ? 'WARN' : 'SAFE' },
      { n: 'Bolt-to-Rim Shroud', m: ((g.Do - 2 * g.ts - g.Dbc) / 2).toFixed(1) + ' mm', r: '≥ ' + (1.15 * g.db).toFixed(1) + ' mm', s: (g.Do - 2 * g.ts - g.Dbc) / 2 < 0.7 * g.db ? 'FAULT' : (g.Do - 2 * g.ts - g.Dbc) / 2 < 1.15 * g.db ? 'WARN' : 'SAFE' },
      { n: 'DIN 6885-1 Key Match', m: key.b + '×' + key.h + ' mm', r: stdKey.b + '×' + stdKey.h + ' mm', s: key.b === stdKey.b && key.h === stdKey.h ? 'SAFE' : 'WARN' },
    ];
    const minSF = Math.min(...stresses.map(s => s.sfG));
    const gov = stresses.reduce((a, b) => b.util > a.util ? b : a, stresses[0]);
    const faults = stresses.filter(s => s.status === 'FAULT').length + geo.filter(c => c.s === 'FAULT').length;
    const warns = stresses.filter(s => s.status === 'WARN').length + geo.filter(c => c.s === 'WARN').length;
    const overall = faults > 0 ? 'FAULT' : warns > 0 ? 'WARN' : 'SAFE';
    const bSpec = DATA.ISO_BOLT_SPECS[g.db] || { headH: g.db * 0.65, nutH: g.db * 0.85, acrossFlats: g.db * 1.5 };
    const shroudExt = Math.max(bSpec.headH, bSpec.nutH) + 3;
    const volHalf = ((Math.PI / 4) * (g.dh * g.dh - g.d * g.d) * Math.max(0, g.lh - g.tf) + (Math.PI / 4) * (g.Do * g.Do - g.d * g.d) * g.tf + (Math.PI / 4) * (g.Do * g.Do - Math.pow(Math.max(g.Dbc, g.Do - 2 * g.ts), 2)) * shroudExt - g.n * (Math.PI / 4) * g.db * g.db * g.tf) * 1e-9;
    const massHalf = Math.max(0.05, volHalf * hm.density);
    const massKey = key.b * key.h * g.Lk * 1e-9 * km.density;
    const massBolt = ((Math.PI / 4) * g.db * g.db * (2 * g.tf + bSpec.nutH + 6) + (bSpec.headH + bSpec.nutH) * bSpec.acrossFlats * bSpec.acrossFlats * 0.56) * 1e-9 * 7850;
    const totalMass = massHalf * 2 + massKey * 2 + massBolt * g.n;
    const estCost = massHalf * 2 * hm.costPerKg + 24 + Math.max(2.5, massKey * 2 * km.costPerKg + 3.2) + g.n * bm.unitCostBase * Math.pow(g.db / 10, 1.65);
    const maxAllowT = tNom * Math.max(0.01, Math.min(...stresses.map(s => s.sfG / s.tSF)));
    const rec = recommend(tDes, m, mt, g.shaftSpanMm);
    return { g, pIn, pOut, rpm, omega, tNom, tDes, maxAllowT, stdKey, key, bSpec, shroudExt, stresses, geo, minSF, gov, faults, warns, overall, twistDeg, twistDegPerM, J, massHalf, massKey, massBolt, totalMass, estCost, rec, sm, km, hm, bm };
  }

  function gaugeSvg(label, val, min, max, unit, inverted) {
    const cx = 100, cy = 98, r = 68, a0 = -148, sw = 116;
    const f = powered ? Math.max(0, Math.min(1, (val - min) / Math.max(1e-6, max - min))) : 0;
    const ang = a0 + f * sw;
    const pol = (deg, rad) => ({ x: cx + rad * Math.cos(deg * Math.PI / 180), y: cy + rad * Math.sin(deg * Math.PI / 180) });
    const arc = (s1, s2) => { const p1 = pol(a0 + s1 * sw, r + 4.5), p2 = pol(a0 + s2 * sw, r + 4.5); return 'M ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) + ' A ' + (r + 4.5) + ' ' + (r + 4.5) + ' 0 0 1 ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1); };
    const cols = inverted ? ['#b91c1c','#b45309','#047857'] : ['#047857','#b45309','#b91c1c'];
    return '<div class="gauge-card"><div class="dymo" style="font-family:var(--mono);font-size:9px;color:#e3dcc7;display:inline-block;margin-bottom:4px">' + label + '</div>' +
      '<svg viewBox="0 0 200 112" style="width:100%;display:block"><rect x="3" y="2" width="194" height="108" rx="3" fill="' + (powered ? '#ebe3ca' : '#9c9788') + '" stroke="#1b1915" stroke-width="2"/>' +
      '<path d="' + arc(0, 0.35) + '" fill="none" stroke="' + cols[0] + '" stroke-width="4.2"/>' +
      '<path d="' + arc(0.35, 0.7) + '" fill="none" stroke="' + cols[1] + '" stroke-width="4.2"/>' +
      '<path d="' + arc(0.7, 1) + '" fill="none" stroke="' + cols[2] + '" stroke-width="4.2"/>' +
      '<text x="100" y="64" text-anchor="middle" fill="#2d2922" font-size="8.5" font-family="monospace" font-weight="700">' + unit.toUpperCase() + '</text>' +
      '<text x="100" y="78" text-anchor="middle" fill="#11100d" font-size="12" font-family="monospace" font-weight="800">' + (powered ? (val >= 100 ? val.toFixed(0) : val.toFixed(2)) : '0.0') + '</text>' +
      '<g transform="rotate(' + (ang + 90).toFixed(1) + ' 100 98)"><polygon points="98,106 100,30 102,106" fill="#b91c1c"/></g>' +
      '<path d="M 52 110 A 48 24 0 0 1 148 110 Z" fill="#1b1d1e"/><circle cx="100" cy="98" r="7" fill="#c4973c" stroke="#3a2d10" stroke-width="1.2"/></svg></div>';
  }

  function renderSchematics(r) {
    const g = r.g;
    const s = Math.min(350 / Math.max(g.lh * 2 + 40, 120), 175 / Math.max(g.Do, g.dh + 16));
    const cx = 230, cy = 128;
    const rs = g.d / 2 * s, rh = g.dh / 2 * s, rb = g.Dbc / 2 * s, ro = g.Do / 2 * s, ri = Math.max(rb + g.db * s * 0.6, (g.Do - 2 * g.ts) / 2 * s);
    const wt = Math.max(6, g.tf * s), wl = Math.max(wt + 10, g.lh * s), ws = Math.max(7, r.shroudExt * s), hb = Math.max(4, g.db * s);
    const col = (st) => !powered ? '#262b2e' : st === 'FAULT' ? '#7f1d1d' : st === 'WARN' ? '#78350f' : '#222d29';
    const str = (st) => !powered ? '#565f64' : st === 'FAULT' ? '#f87171' : st === 'WARN' ? '#fbbf24' : '#6ee7b7';
    el('svg-cs').innerHTML = '<svg viewBox="0 0 460 256" style="width:100%;display:block;background:#081410;border:2px solid #2b3833">' +
      '<line x1="12" y1="' + cy + '" x2="448" y2="' + cy + '" stroke="#586962" stroke-dasharray="9,4,2,4"/>' +
      '<rect x="' + (cx - wl) + '" y="' + (cy - rh) + '" width="' + wl + '" height="' + (rh * 2) + '" fill="' + col(r.stresses[3].status) + '" stroke="' + str(r.stresses[3].status) + '" stroke-width="1.3"/>' +
      '<rect x="' + cx + '" y="' + (cy - rh) + '" width="' + wl + '" height="' + (rh * 2) + '" fill="' + col(r.stresses[3].status) + '" stroke="' + str(r.stresses[3].status) + '" stroke-width="1.3"/>' +
      '<rect x="' + (cx - wt - ws) + '" y="' + (cy - ro) + '" width="' + ((wt + ws) * 2) + '" height="' + (ro - ri) + '" fill="' + col(r.stresses[4].status) + '" stroke="' + str(r.stresses[4].status) + '"/>' +
      '<rect x="' + (cx - wt - ws) + '" y="' + (cy + ri) + '" width="' + ((wt + ws) * 2) + '" height="' + (ro - ri) + '" fill="' + col(r.stresses[4].status) + '" stroke="' + str(r.stresses[4].status) + '"/>' +
      '<rect x="' + (cx - wt) + '" y="' + (cy - ro) + '" width="' + (wt * 2) + '" height="' + (ro * 2) + '" fill="' + col(r.stresses[4].status) + '" stroke="' + str(r.stresses[4].status) + '" opacity="0.9"/>' +
      '<rect x="' + (cx - wl - 26) + '" y="' + (cy - rs) + '" width="' + (wl + 24) + '" height="' + (rs * 2) + '" fill="' + col(r.stresses[0].status) + '" stroke="' + str(r.stresses[0].status) + '" stroke-width="1.4"/>' +
      '<rect x="' + (cx + 2) + '" y="' + (cy - rs) + '" width="' + (wl + 24) + '" height="' + (rs * 2) + '" fill="' + col(r.stresses[0].status) + '" stroke="' + str(r.stresses[0].status) + '" stroke-width="1.4"/>' +
      [-1, 1].map(sd => '<rect x="' + (cx - wt - 5) + '" y="' + (cy + sd * rb - hb / 2) + '" width="' + (wt * 2 + 10) + '" height="' + hb + '" fill="' + col(r.stresses[5].status) + '" stroke="' + str(r.stresses[5].status) + '"/>').join('') +
      '<text x="10" y="246" fill="#6ee7b7" font-size="8.5" font-family="monospace">Ød=' + g.d + ' · Ødh=' + g.dh + ' · ØDbc=' + g.Dbc + ' · ØDo=' + g.Do + ' · d−t₁=' + (g.d - r.key.t1).toFixed(1) + ' · d+t₂=' + (g.d + r.key.t2).toFixed(1) + '</text></svg>';

    const se = 170 / Math.max(g.Do, g.Dbc + g.db * 2.5);
    const ex = 148, ey = 128;
    const collision = r.geo.some(c => c.s === 'FAULT');
    let bolts = '';
    for (let i = 0; i < g.n; i++) {
      const a = (i * 2 * Math.PI) / g.n - Math.PI / 2 + Math.PI / g.n;
      const bx = ex + (g.Dbc / 2 * se) * Math.cos(a), by = ey + (g.Dbc / 2 * se) * Math.sin(a);
      bolts += '<circle cx="' + bx.toFixed(1) + '" cy="' + by.toFixed(1) + '" r="' + Math.max(6, r.bSpec.acrossFlats * 0.72 * se).toFixed(1) + '" fill="none" stroke="' + (collision ? '#f87171' : '#6ee7b7') + '" stroke-dasharray="2.5,2"/>';
      bolts += '<circle cx="' + bx.toFixed(1) + '" cy="' + by.toFixed(1) + '" r="' + Math.max(3.5, g.db / 2 * se).toFixed(1) + '" fill="' + col(r.stresses[5].status) + '" stroke="' + str(r.stresses[5].status) + '"/>';
    }
    el('svg-end').innerHTML = '<svg viewBox="0 0 296 256" style="width:100%;display:block;background:#081410;border:2px solid #2b3833">' +
      '<circle cx="' + ex + '" cy="' + ey + '" r="' + (g.Do / 2 * se) + '" fill="#1f2a26" stroke="' + (collision ? '#f87171' : '#8fa39a') + '" stroke-width="1.5"/>' +
      '<circle cx="' + ex + '" cy="' + ey + '" r="' + Math.max(g.dh / 2 * se + 5, (g.Do - 2 * g.ts) / 2 * se) + '" fill="#101815" stroke="#52635c"/>' +
      '<circle cx="' + ex + '" cy="' + ey + '" r="' + (g.Dbc / 2 * se) + '" fill="none" stroke="' + (collision ? '#f87171' : '#6ee7b7') + '" stroke-dasharray="5,3"/>' +
      '<circle cx="' + ex + '" cy="' + ey + '" r="' + (g.dh / 2 * se) + '" fill="#273631" stroke="#a8b5af"/>' +
      '<circle cx="' + ex + '" cy="' + ey + '" r="' + (g.d / 2 * se) + '" fill="#0c1613" stroke="#6ee7b7" stroke-width="1.4"/>' +
      '<rect x="' + (ex - r.key.b * se / 2) + '" y="' + (ey - g.d / 2 * se - r.key.t2 * se) + '" width="' + Math.max(4, r.key.b * se) + '" height="' + Math.max(4, r.key.h * se) + '" fill="#5c4616" stroke="#f3dc97"/>' +
      bolts +
      '<text x="10" y="246" fill="' + (collision ? '#f87171' : '#5cf2b9') + '" font-size="9" font-family="monospace">' + (collision ? '! COLLISION DETECTED' : '✓ ' + g.n + '×M' + g.db + ' clear inside rim') + '</text></svg>';
  }

  function renderRack() {
    const m = state.motor, g = state.geometry, mt = state.materials;
    el('lbl-mode').textContent = m.mode === 'ac3' ? '3Φ AC' : 'MECH';
    el('rack').innerHTML =
      '<div class="field"><label>Input Mode</label><select data-k="motor.mode"><option value="mech"' + (m.mode === 'mech' ? ' selected' : '') + '>Mechanical</option><option value="ac3"' + (m.mode === 'ac3' ? ' selected' : '') + '>3-Phase AC</option></select></div>' +
      (m.mode === 'mech'
        ? '<div class="field"><label>Power (' + m.powerUnit + ')</label><input type="number" step="0.5" min="0.5" data-k="motor.powerValue" value="' + m.powerValue + '"/></div>' +
          '<div class="field"><label>Speed (rpm)</label><input type="number" step="10" min="100" data-k="motor.speedRpm" value="' + m.speedRpm + '"/></div>'
        : '<div class="field"><label>Voltage V_L (V)</label><input type="number" min="50" data-k="motor.voltageV" value="' + m.voltageV + '"/></div>' +
          '<div class="field"><label>Current I_L (A)</label><input type="number" step="0.5" min="0.5" data-k="motor.currentA" value="' + m.currentA + '"/></div>' +
          '<div class="field"><label>Power Factor</label><input type="number" step="0.01" min="0.1" max="1" data-k="motor.powerFactor" value="' + m.powerFactor + '"/></div>' +
          '<div class="field"><label>Freq (Hz)</label><select data-k="motor.frequencyHz"><option value="50"' + (m.frequencyHz === 50 ? ' selected' : '') + '>50</option><option value="60"' + (m.frequencyHz === 60 ? ' selected' : '') + '>60</option></select></div>' +
          '<div class="field"><label>Poles</label><select data-k="motor.poles">' + [2,4,6,8,10,12].map(p => '<option value="' + p + '"' + (m.poles === p ? ' selected' : '') + '>' + p + '</option>').join('') + '</select></div>' +
          '<div class="field"><label>Slip (%)</label><input type="number" step="0.1" min="0" max="20" data-k="motor.slipPct" value="' + m.slipPct + '"/></div>') +
      '<div class="field"><label>Efficiency (%)</label><input type="number" step="0.5" min="10" max="100" data-k="motor.efficiencyPct" value="' + m.efficiencyPct + '"/></div>' +
      '<div class="field"><label>Service Factor K_s</label><input type="number" step="0.05" min="1" max="4" data-k="motor.serviceFactor" value="' + m.serviceFactor + '"/></div>' +
      '<div class="field"><label>Failure Criterion</label><select data-k="motor.criterion"><option value="tresca"' + (m.criterion === 'tresca' ? ' selected' : '') + '>Tresca (0.5 Sy)</option><option value="vonMises"' + (m.criterion === 'vonMises' ? ' selected' : '') + '>von Mises (0.577)</option></select></div>' +
      '<div class="field"><label>Target SF</label><input type="number" step="0.1" min="1" max="6" data-k="motor.targetSF" value="' + m.targetSF + '"/></div>' +
      '<div class="sec-title">Materials</div>' +
      '<div class="field"><label>Shaft</label><select data-k="materials.shaftId">' + DATA.SHAFT_MATERIALS.map(x => '<option value="' + x.id + '"' + (mt.shaftId === x.id ? ' selected' : '') + '>' + x.name + '</option>').join('') + '</select></div>' +
      '<div class="field"><label>Hub/Flange</label><select data-k="materials.hubId">' + DATA.HUB_MATERIALS.map(x => '<option value="' + x.id + '"' + (mt.hubId === x.id ? ' selected' : '') + '>' + x.name + '</option>').join('') + '</select></div>' +
      '<div class="field"><label>Bolt Class</label><select data-k="materials.boltId">' + DATA.BOLT_MATERIALS.map(x => '<option value="' + x.id + '"' + (mt.boltId === x.id ? ' selected' : '') + '>' + x.name + '</option>').join('') + '</select></div>' +
      '<div class="sec-title">Measured Geometry (mm)</div>' +
      [['d','Shaft Ød'],['dh','Hub Ødh'],['lh','Hub Len lh'],['Dbc','Bolt Circle Dbc'],['Do','Flange ØDo'],['tf','Web tf'],['ts','Shroud ts'],['Lk','Key Len Lk']].map(([k, lbl]) =>
        '<div class="field"><label>' + lbl + '</label><input type="number" step="0.5" min="2" data-k="geometry.' + k + '" value="' + g[k] + '"/></div>'
      ).join('') +
      '<div class="field"><label>Bolt Count n</label><select data-k="geometry.n">' + [3,4,6,8,10,12].map(c => '<option value="' + c + '"' + (g.n === c ? ' selected' : '') + '>' + c + '</option>').join('') + '</select></div>' +
      '<div class="field"><label>Bolt Size db</label><select data-k="geometry.db">' + DATA.ISO_METRIC_BOLTS.map(b => '<option value="' + b + '"' + (g.db === b ? ' selected' : '') + '>M' + b + '</option>').join('') + '</select></div>';
  }

  function drawScope(r) {
    const cvs = el('scope-canvas');
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    const w = cvs.width = cvs.parentElement.clientWidth || 720, h = cvs.height = 240;
    ctx.fillStyle = powered ? '#071610' : '#0d100f';
    ctx.fillRect(0, 0, w, h);
    const padL = 52, padR = 20, padT = 22, padB = 28, pw = w - padL - padR, ph = h - padT - padB;
    ctx.strokeStyle = 'rgba(92,242,185,0.14)';
    for (let i = 0; i <= 10; i++) { const x = padL + i / 10 * pw; ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ph); ctx.stroke(); }
    for (let j = 0; j <= 5; j++) { const y = padT + j / 5 * ph; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + pw, y); ctx.stroke(); }
    if (!powered) { ctx.fillStyle = '#5c6662'; ctx.font = '12px monospace'; ctx.textAlign = 'center'; ctx.fillText('CRT STANDBY', w / 2, h / 2); return; }
    ctx.font = '10px monospace';
    if (scopeMode === 'torque-speed') {
      const nMin = 300, nMax = Math.max(3600, r.rpm * 1.4), maxT = Math.max(r.tDes * 1.5, r.maxAllowT * 1.25, 100);
      const tx = n => padL + (n - nMin) / (nMax - nMin) * pw, ty = t => padT + ph - Math.max(0, Math.min(1, t / maxT)) * ph;
      ctx.strokeStyle = '#f87171'; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(padL, ty(r.maxAllowT)); ctx.lineTo(padL + pw, ty(r.maxAllowT)); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = '#5cf2b9'; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i <= 90; i++) { const n = nMin + i / 90 * (nMax - nMin); const t = (r.pOut * 1000) / ((2 * Math.PI * n) / 60); i ? ctx.lineTo(tx(n), ty(t)) : ctx.moveTo(tx(n), ty(t)); }
      ctx.stroke();
      ctx.fillStyle = '#5cf2b9'; ctx.beginPath(); ctx.arc(tx(r.rpm), ty(r.tNom), 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(tx(r.rpm), ty(r.tDes), 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6ee7b7'; ctx.fillText('Torque–Speed Curve · Allowable: ' + r.maxAllowT.toFixed(0) + ' N·m', padL + 6, 14);
    } else if (scopeMode === 'stress-sweep') {
      const maxU = Math.max(150, Math.max(...r.stresses.map(s => s.util)) * 1.4);
      const ty = u => padT + ph - Math.max(0, Math.min(1, u / maxU)) * ph;
      ctx.strokeStyle = '#f87171'; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(padL, ty(100)); ctx.lineTo(padL + pw, ty(100)); ctx.stroke(); ctx.setLineDash([]);
      const cols = ['#5cf2b9','#60a5fa','#c4b5fd','#fbbf24','#fb7185','#93c5fd','#f9a8d4'];
      r.stresses.forEach((s, i) => { ctx.strokeStyle = cols[i % cols.length]; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(padL, ty(0)); ctx.lineTo(padL + pw, ty(s.util * 2)); ctx.stroke(); });
      ctx.fillStyle = '#6ee7b7'; ctx.fillText('Stress Utilization Sweep (0 to 2× Td) vs. 100% Allowable', padL + 6, 14);
    } else {
      const mid = padT + ph / 2, amp = ph * 0.36;
      const phi = Math.acos(clamp(state.motor.powerFactor, 0.1, 1, 0.85));
      ['#5cf2b9','#fbbf24','#f87171'].forEach((c, p) => {
        ctx.strokeStyle = c; ctx.lineWidth = 1.8; ctx.beginPath();
        for (let i = 0; i <= 120; i++) { const f = i / 120; const y = mid - Math.sin(f * 4 * Math.PI - p * 2 * Math.PI / 3) * amp; i ? ctx.lineTo(padL + f * pw, y) : ctx.moveTo(padL + f * pw, y); }
        ctx.stroke();
        ctx.setLineDash([3, 3]); ctx.beginPath();
        for (let i = 0; i <= 120; i++) { const f = i / 120; const y = mid - Math.sin(f * 4 * Math.PI - p * 2 * Math.PI / 3 - phi) * amp * 0.7; i ? ctx.lineTo(padL + f * pw, y) : ctx.moveTo(padL + f * pw, y); }
        ctx.stroke(); ctx.setLineDash([]);
      });
      ctx.fillStyle = '#6ee7b7'; ctx.fillText('3Φ AC Waveforms · cosφ=' + state.motor.powerFactor + ' · f=' + state.motor.frequencyHz + ' Hz', padL + 6, 14);
    }
  }

  function eqPlainText(r) {
    return [
      'Torque: w=' + r.omega.toFixed(2) + ' rad/s, T_nom=' + r.tNom.toFixed(2) + ' N·m, T_d=' + r.tDes.toFixed(2) + ' N·m',
      'Shaft Torsion & Twist: tau_s=' + r.stresses[0].stress.toFixed(2) + ' MPa, theta=' + r.twistDeg.toFixed(3) + ' deg (' + r.twistDegPerM.toFixed(3) + ' deg/m)',
      'DIN 6885-1 Key: tau_k=' + r.stresses[1].stress.toFixed(2) + ' MPa, sigma_ck=' + r.stresses[2].stress.toFixed(2) + ' MPa, d-t1=' + (r.g.d - r.key.t1).toFixed(1) + ' mm, d+t2=' + (r.g.d + r.key.t2).toFixed(1) + ' mm',
      'Hub & Flange: tau_h=' + r.stresses[3].stress.toFixed(2) + ' MPa, tau_f=' + r.stresses[4].stress.toFixed(2) + ' MPa',
      'Bolts (' + r.g.n + 'xM' + r.g.db + '): tau_b=' + r.stresses[5].stress.toFixed(2) + ' MPa, sigma_cb=' + r.stresses[6].stress.toFixed(2) + ' MPa',
    ].join('\n');
  }

  function renderTabs(r) {
    const defs = [['scope','CRT Scope'],['reverse','Reverse Sizing'],['checks','Stress & Checks'],['eq','Worked Equations'],['bom','BOM & Mass'],['runs','Saved Runs (' + savedRuns.length + ')'],['meta','Group Info']];
    el('tabs').innerHTML = defs.map(([id, lbl]) => '<button type="button" class="tab ' + (activeTab === id ? 'active' : '') + '" data-tab="' + id + '">' + lbl + '</button>').join('');
    const body = el('tab-body');
    if (activeTab === 'scope') {
      body.innerHTML = '<div style="display:flex;gap:6px;margin-bottom:8px">' +
        [['torque-speed','CH1 · Torque–Speed'],['stress-sweep','CH2 · Stress Sweep'],['ac-waveforms','CH3 · 3Φ AC']].map(([id,lbl]) =>
          '<button type="button" class="btn ' + (scopeMode === id ? 'btn-brass' : '') + '" data-scope="' + id + '">' + lbl + '</button>').join('') +
        '</div><canvas id="scope-canvas" style="width:100%;height:240px;display:block;border:2px solid #2b3833;border-radius:4px"></canvas>';
      drawScope(r);
    } else if (activeTab === 'reverse') {
      const rows = [['d','Shaft Ø','mm'],['dh','Hub Ø','mm'],['lh','Hub Len','mm'],['Dbc','Bolt Circle','mm'],['Do','Flange Ø','mm'],['tf','Web tf','mm'],['ts','Shroud ts','mm'],['n','Bolt Count','pcs'],['db','Bolt Size','mm'],['Lk','Key Len','mm']];
      body.innerHTML = '<table><thead><tr><th>Parameter</th><th class="r">Measured</th><th class="r">Recommended</th><th class="r">Delta %</th><th>Verdict</th></tr></thead><tbody>' +
        rows.map(([k, lbl, u]) => { const mv = r.g[k], rv = r.rec[k], d = rv ? (mv - rv) / rv * 100 : 0; const v = Math.abs(d) <= 8 ? 'OK' : mv < rv ? 'UNDERSIZED' : 'OVERSIZED'; return '<tr><td>' + lbl + '</td><td class="r">' + mv + ' ' + u + '</td><td class="r">' + rv + ' ' + u + '</td><td class="r">' + (d >= 0 ? '+' : '') + d.toFixed(1) + '%</td><td class="' + (v === 'OK' ? 'safe' : v === 'UNDERSIZED' ? 'fault' : 'warn') + '">' + v + '</td></tr>'; }).join('') +
        '</tbody></table>';
    } else if (activeTab === 'checks') {
      body.innerHTML = '<h4 style="margin:0 0 6px;font-family:var(--mono);font-size:11px">STRESS CHECKS</h4><table><thead><tr><th>Component</th><th>Formula</th><th class="r">Stress (MPa)</th><th class="r">SF Tresca</th><th class="r">SF vM</th><th>Status</th></tr></thead><tbody>' +
        r.stresses.map(s => '<tr><td>' + s.comp + ' · ' + s.mode + '</td><td>' + s.f + '</td><td class="r">' + s.stress.toFixed(2) + '</td><td class="r">' + s.sfT.toFixed(2) + '</td><td class="r">' + s.sfV.toFixed(2) + '</td><td class="' + s.status.toLowerCase() + '">' + s.status + '</td></tr>').join('') +
        '</tbody></table><h4 style="margin:12px 0 6px;font-family:var(--mono);font-size:11px">GEOMETRY & COLLISION CHECKS</h4><table><thead><tr><th>Check</th><th class="r">Measured</th><th>Requirement</th><th>Status</th></tr></thead><tbody>' +
        r.geo.map(c => '<tr><td>' + c.n + '</td><td class="r">' + c.m + '</td><td>' + c.r + '</td><td class="' + c.s.toLowerCase() + '">' + c.s + '</td></tr>').join('') + '</tbody></table>';
    } else if (activeTab === 'eq') {
      body.innerHTML = '<div style="margin-bottom:8px"><button type="button" class="btn" id="btn-copy-eq">Copy Equations Text</button></div><div class="eq-grid">' +
        '<div class="eq-card"><b>Torque:</b> ω = ' + r.omega.toFixed(2) + ' rad/s<br/>T_nom = ' + r.tNom.toFixed(2) + ' N·m, T_d = ' + r.tDes.toFixed(2) + ' N·m</div>' +
        '<div class="eq-card"><b>Shaft Torsion & Twist:</b> τ_s = ' + r.stresses[0].stress.toFixed(2) + ' MPa<br/>θ = ' + r.twistDeg.toFixed(3) + '° (' + r.twistDegPerM.toFixed(3) + ' °/m)</div>' +
        '<div class="eq-card"><b>Key (DIN 6885-1):</b> τ_k = ' + r.stresses[1].stress.toFixed(2) + ' MPa, σ_ck = ' + r.stresses[2].stress.toFixed(2) + ' MPa<br/>Caliper: d−t₁ = ' + (r.g.d - r.key.t1).toFixed(1) + ' mm, d+t₂ = ' + (r.g.d + r.key.t2).toFixed(1) + ' mm</div>' +
        '<div class="eq-card"><b>Hub & Flange:</b> τ_h = ' + r.stresses[3].stress.toFixed(2) + ' MPa, τ_f = ' + r.stresses[4].stress.toFixed(2) + ' MPa</div>' +
        '<div class="eq-card"><b>Bolts (M' + r.g.db + '×' + r.g.n + '):</b> τ_b = ' + r.stresses[5].stress.toFixed(2) + ' MPa, σ_cb = ' + r.stresses[6].stress.toFixed(2) + ' MPa</div></div>';
      const copyBtn = el('btn-copy-eq');
      if (copyBtn) copyBtn.addEventListener('click', () => {
        if (navigator.clipboard) navigator.clipboard.writeText(eqPlainText(r)).catch(() => {});
        copyBtn.textContent = 'Copied!';
        setTimeout(() => copyBtn.textContent = 'Copy Equations Text', 1400);
      });
    } else if (activeTab === 'bom') {
      body.innerHTML = '<table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Unit Mass (kg)</th><th class="r">Total Mass (kg)</th></tr></thead><tbody>' +
        '<tr><td>Protected Flanged Half (' + r.hm.name + ')</td><td class="r">2</td><td class="r">' + r.massHalf.toFixed(3) + '</td><td class="r">' + (r.massHalf * 2).toFixed(3) + '</td></tr>' +
        '<tr><td>DIN 6885-1 Key (' + r.key.b + '×' + r.key.h + '×' + r.g.Lk + ')</td><td class="r">2</td><td class="r">' + r.massKey.toFixed(3) + '</td><td class="r">' + (r.massKey * 2).toFixed(3) + '</td></tr>' +
        '<tr><td>Hex Bolt + Nut + Washers (M' + r.g.db + ')</td><td class="r">' + r.g.n + '</td><td class="r">' + r.massBolt.toFixed(3) + '</td><td class="r">' + (r.massBolt * r.g.n).toFixed(3) + '</td></tr>' +
        '<tr><th colspan="3">Estimated Total Assembly (Est. Cost $' + r.estCost.toFixed(2) + ')</th><th class="r">' + r.totalMass.toFixed(3) + ' kg</th></tr></tbody></table>';
    } else if (activeTab === 'runs') {
      body.innerHTML = savedRuns.length === 0
        ? '<div style="color:#a1a49a;padding:12px">No saved runs yet. Click <b>Snapshot Run</b> to compare runs side by side.</div>'
        : '<table><thead><tr><th>Metric</th>' + savedRuns.map(x => '<th>' + x.label + ' <button type="button" class="btn btn-danger" style="padding:1px 5px;font-size:9px" data-del="' + x.id + '">×</button></th>').join('') + '</tr></thead><tbody>' +
          '<tr><td>Verdict</td>' + savedRuns.map(x => '<td class="' + x.summary.status.toLowerCase() + '">' + x.summary.status + '</td>').join('') + '</tr>' +
          '<tr><td>Design Torque (N·m)</td>' + savedRuns.map(x => '<td>' + x.summary.torqueDesignNm.toFixed(1) + '</td>').join('') + '</tr>' +
          '<tr><td>Geometry (d/dh/bolts)</td>' + savedRuns.map(x => '<td>' + x.geometry.d + '/' + x.geometry.dh + '/' + x.geometry.n + '×M' + x.geometry.db + '</td>').join('') + '</tr>' +
          '<tr><td>Min SF</td>' + savedRuns.map(x => '<td>' + x.summary.minSF.toFixed(2) + '</td>').join('') + '</tr>' +
          '<tr><td>Mass (kg)</td>' + savedRuns.map(x => '<td>' + x.summary.totalMassKg.toFixed(2) + '</td>').join('') + '</tr></tbody></table>';
    } else {
      const md = state.metadata;
      body.innerHTML = '<div class="eq-grid">' +
        [['university','University'],['course','Course'],['assignmentTitle','Assignment Title'],['groupNumber','Group'],['students','Students'],['instructor','Instructor'],['labDate','Lab Date'],['sampleId','Sample ID']].map(([k, lbl]) =>
          '<label style="display:flex;flex-direction:column;gap:4px"><span style="font-family:var(--mono);font-size:10px;color:#a1a49a">' + lbl + '</span><input type="text" data-k="metadata.' + k + '" value="' + String(md[k] || '').replace(/"/g,'&quot;') + '"/></label>'
        ).join('') + '</div>';
    }
  }

  function render() {
    const r = solve();
    el('cabinet').className = 'cabinet' + (powered ? '' : ' off');
    el('brk-lever').style.top = powered ? '1px' : '11px';
    el('brk-lever').style.background = powered ? 'linear-gradient(180deg,#ef4444,#991b1b)' : 'linear-gradient(180deg,#94a3b8,#475569)';
    el('brk-lever').style.borderColor = powered ? '#fca5a5' : '#cbd5e1';
    el('brk-txt').textContent = !powered ? 'ISOLATED' : r.overall === 'FAULT' ? 'OVERLOAD · ON' : 'ENERGIZED';
    el('brk-txt').style.color = !powered ? '#94a3b8' : r.overall === 'FAULT' ? '#fca5a5' : '#34d399';
    el('btn-undo').style.display = undoGeo ? 'inline-block' : 'none';
    el('print-banner').innerHTML = '<b>' + state.metadata.assignmentTitle + '</b> — ' + state.metadata.groupNumber + ' (' + state.metadata.students + ') · ' + state.metadata.labDate;
    const led = (lbl, sym, on, col) => '<div class="lamp-wrap"><div class="lamp-bezel"><div class="lamp" style="' + (on ? 'background:' + col + ';box-shadow:0 0 12px ' + col : '') + '"></div></div><span class="dymo">' + sym + ' ' + lbl + '</span></div>';
    el('leds').innerHTML = led('PWR', '●', powered, '#f59e0b') + led('SAFE', '●', powered && r.overall === 'SAFE', '#10b981') + led('WARN', '▲', powered && r.overall === 'WARN', '#f59e0b') + led('FAULT', '✖', powered && r.overall === 'FAULT', '#ef4444');
    el('gauges').innerHTML = gaugeSvg('DESIGN TORQUE', r.tDes, 0, Math.max(200, Math.ceil(r.tDes * 1.6 / 50) * 50), 'N·m', false) +
      gaugeSvg('MIN SAFETY FACTOR', Math.min(r.minSF, 6), 0, 6, 'SF', true) +
      gaugeSvg('PEAK UTILIZATION', Math.min(r.gov.util, 160), 0, 160, '% allow.', false);
    const lcd = (lbl, val, sub) => '<div class="lcd"><div class="lcd-lbl">' + lbl + '</div><div class="lcd-val">' + (powered ? val : '888.8') + '</div><div class="lcd-sub">' + sub + '</div></div>';
    el('lcds').innerHTML = lcd('P_OUT', r.pOut.toFixed(2) + ' kW', 'η=' + state.motor.efficiencyPct + '%') +
      lcd('SPEED', r.rpm.toFixed(0) + ' rpm', r.omega.toFixed(1) + ' rad/s') +
      lcd('T_NOM', r.tNom.toFixed(1) + ' N·m', 'Ks=' + state.motor.serviceFactor) +
      lcd('TWIST θ', r.twistDegPerM.toFixed(2) + ' °/m', r.twistDeg.toFixed(3) + '° total') +
      lcd('GOVERNING', r.gov.comp, r.gov.mode + ' · ' + r.overall);
    renderSchematics(r);
    renderTabs(r);
  }

  function download(txt, name, mime) {
    const b = new Blob([txt], { type: mime }), u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 500);
  }

  el('preset-select').innerHTML = DATA.PRESETS.map(p => '<option value="' + p.id + '"' + (p.id === state.presetId ? ' selected' : '') + '>[' + p.expectedTag + '] ' + p.name + '</option>').join('');
  el('preset-select').addEventListener('change', (e) => {
    const p = DATA.PRESETS.find(x => x.id === e.target.value);
    if (!p) return;
    undoGeo = null;
    state.presetId = p.id; state.motor = JSON.parse(JSON.stringify(p.motor)); state.geometry = JSON.parse(JSON.stringify(p.geometry)); state.materials = JSON.parse(JSON.stringify(p.materials));
    renderRack(); render();
  });
  el('btn-breaker').addEventListener('click', () => { powered = !powered; render(); });
  el('btn-autosize').addEventListener('click', () => { const r = solve(); undoGeo = JSON.parse(JSON.stringify(state.geometry)); state.geometry = r.rec; renderRack(); render(); });
  el('btn-undo').addEventListener('click', () => { if (!undoGeo) return; state.geometry = undoGeo; undoGeo = null; renderRack(); render(); });
  el('btn-save-run').addEventListener('click', () => {
    const r = solve();
    savedRuns.push({ id: String(Date.now()), label: 'Run #' + (savedRuns.length + 1) + ' (' + r.overall + ')', timestamp: new Date().toLocaleTimeString(), motor: JSON.parse(JSON.stringify(state.motor)), geometry: JSON.parse(JSON.stringify(r.g)), materials: JSON.parse(JSON.stringify(state.materials)), summary: { status: r.overall, torqueDesignNm: r.tDes, minSF: r.minSF, totalMassKg: r.totalMass, powerOutKw: r.pOut, speedRpm: r.rpm, torqueNomNm: r.tNom, governingComponent: r.gov.comp, estCostUsd: r.estCost, twistDegPerM: r.twistDegPerM, collisionCount: r.geo.filter(x => x.s === 'FAULT').length, shaftTauMpa: r.stresses[0].stress, keyTauMpa: r.stresses[1].stress, boltTauMpa: r.stresses[5].stress, hubTauMpa: r.stresses[3].stress, flangeTauMpa: r.stresses[4].stress } });
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(savedRuns)); } catch (e) {}
    activeTab = 'runs'; render();
  });
  el('btn-csv').addEventListener('click', () => {
    const r = solve();
    const lines = ['Section,Item,Value,Notes','Drive,P_out,' + r.pOut.toFixed(2) + ',kW','Drive,T_nom,' + r.tNom.toFixed(2) + ',N·m','Drive,T_design,' + r.tDes.toFixed(2) + ',N·m','Status,Verdict,' + r.overall + ',Min SF=' + r.minSF.toFixed(2)];
    r.stresses.forEach(s => lines.push('Stress,' + s.comp + ' ' + s.mode + ',' + s.stress.toFixed(2) + ',MPa (' + s.status + ')'));
    download(lines.join('\n'), 'coupling_report.csv', 'text/csv');
  });
  el('btn-json').addEventListener('click', () => download(JSON.stringify({ state, savedRuns }, null, 2), 'coupling_state.json', 'application/json'));
  el('btn-print').addEventListener('click', () => window.print());

  document.addEventListener('input', (e) => {
    const k = e.target.dataset && e.target.dataset.k;
    if (!k || e.target.type === 'number') return;
    const [grp, prop] = k.split('.');
    state[grp][prop] = e.target.value;
    render();
  });
  document.addEventListener('change', (e) => {
    const k = e.target.dataset && e.target.dataset.k;
    if (!k) return;
    const [grp, prop] = k.split('.');
    if (e.target.type === 'number' || ['frequencyHz','poles','n','db'].includes(prop)) {
      const n = parseFloat(e.target.value);
      if (Number.isFinite(n)) state[grp][prop] = n;
    } else {
      state[grp][prop] = e.target.value;
    }
    if (k === 'motor.mode') renderRack();
    render();
  });
  document.addEventListener('click', (e) => {
    if (e.target.dataset && e.target.dataset.tab) { activeTab = e.target.dataset.tab; renderTabs(solve()); }
    if (e.target.dataset && e.target.dataset.scope) { scopeMode = e.target.dataset.scope; drawScope(solve()); renderTabs(solve()); }
    if (e.target.dataset && e.target.dataset.del) { savedRuns = savedRuns.filter(x => x.id !== e.target.dataset.del); try { localStorage.setItem(STORAGE_KEY, JSON.stringify(savedRuns)); } catch (er) {} renderTabs(solve()); }
  });

  renderRack();
  render();
})();
</script>
</body>
</html>`;
}
