import {
  BOLT_MATERIALS,
  HUB_MATERIALS,
  ISO_BOLT_SPECS,
  type CouplingGeometry,
  type HubMaterial,
  type MaterialSelection,
  type MotorInputs,
  type StatusLevel,
} from './data';
import { solveCoupling } from './solver';

export const METROLOGY_STORAGE_KEY = 'rfc_analyzer_metrology_v1';

export type InstrumentId = 'caliper' | 'micrometer' | 'bore-gauge' | 'rule';

export interface InstrumentSpec {
  id: InstrumentId;
  label: string;
  shortLabel: string;
  resolutionMm: number; // ± instrument resolution
}

export const INSTRUMENTS: InstrumentSpec[] = [
  { id: 'caliper', label: 'Vernier Caliper (±0.02 mm)', shortLabel: 'Caliper', resolutionMm: 0.02 },
  { id: 'micrometer', label: 'Digital Micrometer (±0.005 mm)', shortLabel: 'Micro', resolutionMm: 0.005 },
  { id: 'bore-gauge', label: 'Telescoping Bore Gauge (±0.01 mm)', shortLabel: 'Bore', resolutionMm: 0.01 },
  { id: 'rule', label: 'Steel Rule (±0.50 mm)', shortLabel: 'Rule', resolutionMm: 0.5 },
];

export type MetrologyDimKey =
  | 'd'
  | 'dh'
  | 'lh'
  | 'Dbc'
  | 'Do'
  | 'tf'
  | 'ts'
  | 'db'
  | 'Lk';

export interface MetrologyDimMeta {
  key: MetrologyDimKey;
  label: string;
  symbol: string;
  defaultInstrument: InstrumentId;
  isIntegerIso?: boolean;
}

export const METROLOGY_DIMS: MetrologyDimMeta[] = [
  { key: 'd', label: 'Shaft Diameter', symbol: 'd', defaultInstrument: 'micrometer' },
  { key: 'dh', label: 'Hub Outer Dia.', symbol: 'dh', defaultInstrument: 'caliper' },
  { key: 'lh', label: 'Hub Length (half)', symbol: 'lh', defaultInstrument: 'caliper' },
  { key: 'Dbc', label: 'Bolt Circle Dia.', symbol: 'Dbc', defaultInstrument: 'caliper' },
  { key: 'Do', label: 'Flange Outer Dia.', symbol: 'Do', defaultInstrument: 'caliper' },
  { key: 'tf', label: 'Flange Web Thick.', symbol: 'tf', defaultInstrument: 'caliper' },
  { key: 'ts', label: 'Shroud Rim Thick.', symbol: 'ts', defaultInstrument: 'caliper' },
  { key: 'db', label: 'Bolt Nominal Dia.', symbol: 'db', defaultInstrument: 'micrometer', isIntegerIso: true },
  { key: 'Lk', label: 'Key Engagement Len.', symbol: 'Lk', defaultInstrument: 'caliper' },
];

export interface TrialEntry {
  t1: string; // 0°
  t2: string; // 120°
  t3: string; // 240°
  instrument: InstrumentId;
}

export interface TrialStats {
  count: number;
  mean: number | null;
  spread: number | null;      // max - min (out-of-roundness / taper indicator)
  uncertainty: number | null; // ± sqrt((spread/2)^2 + res^2)
  resMm: number;
  status: 'EMPTY' | 'SAFE' | 'WARN' | 'FAULT';
}

export function computeTrialStats(entry: TrialEntry): TrialStats {
  const inst = INSTRUMENTS.find((i) => i.id === entry.instrument) ?? INSTRUMENTS[0];
  const vals = [entry.t1, entry.t2, entry.t3]
    .map((s) => s.trim())
    .filter((s) => s !== '')
    .map(Number)
    .filter((v) => Number.isFinite(v) && v > 0);

  if (vals.length === 0) {
    return { count: 0, mean: null, spread: null, uncertainty: null, resMm: inst.resolutionMm, status: 'EMPTY' };
  }

  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const spread = vals.length > 1 ? Math.max(...vals) - Math.min(...vals) : 0;
  const halfRange = spread / 2;
  const uncertainty = Math.sqrt(halfRange * halfRange + inst.resolutionMm * inst.resolutionMm);
  const relSpreadPct = (spread / Math.max(0.1, mean)) * 100;

  let status: TrialStats['status'] = 'SAFE';
  if (spread > 0.5 || relSpreadPct > 1.5) status = 'FAULT';
  else if (spread > 0.15 || relSpreadPct > 0.5) status = 'WARN';

  return { count: vals.length, mean, spread, uncertainty, resMm: inst.resolutionMm, status };
}

// --- ISO 286-1 Verified Tolerance Bands (µm) for Ø6–180 mm ---

interface IsoBandRow {
  dMin: number;
  dMax: number;
  H7: [number, number]; // [EI, ES]
  g6: [number, number]; // [ei, es]
  h6: [number, number];
  k6: [number, number];
  m6: [number, number];
  p6: [number, number];
}

const ISO_286_TABLE: IsoBandRow[] = [
  { dMin: 6,   dMax: 10,  H7: [0, 15], g6: [-14, -5],  h6: [-9, 0],  k6: [1, 10],  m6: [6, 15],  p6: [15, 24] },
  { dMin: 10,  dMax: 18,  H7: [0, 18], g6: [-17, -6],  h6: [-11, 0], k6: [1, 12],  m6: [7, 18],  p6: [18, 29] },
  { dMin: 18,  dMax: 30,  H7: [0, 21], g6: [-20, -7],  h6: [-13, 0], k6: [2, 15],  m6: [8, 21],  p6: [22, 35] },
  { dMin: 30,  dMax: 50,  H7: [0, 25], g6: [-25, -9],  h6: [-16, 0], k6: [2, 18],  m6: [9, 25],  p6: [26, 42] },
  { dMin: 50,  dMax: 80,  H7: [0, 30], g6: [-29, -10], h6: [-19, 0], k6: [2, 21],  m6: [11, 30], p6: [32, 51] },
  { dMin: 80,  dMax: 120, H7: [0, 35], g6: [-34, -12], h6: [-22, 0], k6: [3, 25],  m6: [13, 35], p6: [37, 59] },
  { dMin: 120, dMax: 180, H7: [0, 40], g6: [-39, -14], h6: [-25, 0], k6: [3, 28],  m6: [15, 40], p6: [43, 68] },
];

export type ShaftHubFitId = 'H7/g6' | 'H7/h6' | 'H7/k6' | 'H7/m6' | 'H7/p6';

export interface ShaftHubFitOption {
  id: ShaftHubFitId;
  name: string;
  desc: string;
  shaftGrade: 'g6' | 'h6' | 'k6' | 'm6' | 'p6';
}

export const SHAFT_HUB_FITS: ShaftHubFitOption[] = [
  { id: 'H7/g6', name: 'H7/g6 · Precision Sliding', desc: 'Removable coupling hubs with easy slip assembly', shaftGrade: 'g6' },
  { id: 'H7/h6', name: 'H7/h6 · Close Locating', desc: 'Snug hand-assembly clearance fit, accurate concentricity', shaftGrade: 'h6' },
  { id: 'H7/k6', name: 'H7/k6 · Transition (Std)', desc: 'Standard keyed rigid coupling fit, minimal backlash', shaftGrade: 'k6' },
  { id: 'H7/m6', name: 'H7/m6 · Tight Transition', desc: 'Light press / heated hub fit for reversing loads', shaftGrade: 'm6' },
  { id: 'H7/p6', name: 'H7/p6 · Press Interference', desc: 'Heavy-duty interference fit for high shock torque', shaftGrade: 'p6' },
];

export interface ComputedFitLimits {
  fitId: ShaftHubFitId;
  bandLabel: string;
  holeEI: number;  // µm
  holeES: number;  // µm
  shaftei: number; // µm
  shaftes: number; // µm
  minClearanceUm: number; // negative = interference
  maxClearanceUm: number;
  classification: 'Clearance' | 'Transition' | 'Interference';
}

export function computeIsoShaftHubFit(dMm: number, fitId: ShaftHubFitId): ComputedFitLimits {
  const clamped = Math.max(6, Math.min(180, dMm));
  const row =
    ISO_286_TABLE.find((r, i) => (i === 0 ? clamped >= r.dMin && clamped <= r.dMax : clamped > r.dMin && clamped <= r.dMax)) ??
    ISO_286_TABLE[ISO_286_TABLE.length - 1];
  const opt = SHAFT_HUB_FITS.find((f) => f.id === fitId) ?? SHAFT_HUB_FITS[2];
  const [holeEI, holeES] = row.H7;
  const [shaftei, shaftes] = row[opt.shaftGrade];
  const minClearanceUm = holeEI - shaftes;
  const maxClearanceUm = holeES - shaftei;
  const classification: ComputedFitLimits['classification'] =
    minClearanceUm >= 0 ? 'Clearance' : maxClearanceUm <= 0 ? 'Interference' : 'Transition';

  return {
    fitId,
    bandLabel: `Ø${row.dMin}–${row.dMax} mm`,
    holeEI,
    holeES,
    shaftei,
    shaftes,
    minClearanceUm,
    maxClearanceUm,
    classification,
  };
}

export type KeyFitId = 'JS9/h9' | 'N9/h9' | 'D10/h9';

export interface KeyFitOption {
  id: KeyFitId;
  label: string;
  desc: string;
}

export const KEY_FITS: KeyFitOption[] = [
  { id: 'JS9/h9', label: 'JS9/h9 · Normal Key Fit', desc: 'Balanced fit for general-purpose drives' },
  { id: 'N9/h9', label: 'N9/h9 · Tight / Reversing', desc: 'Interference side-fit for shock & bidirectional torque' },
  { id: 'D10/h9', label: 'D10/h9 · Free Sliding', desc: 'Easy disassembly, non-reversing uniform loads' },
];

export interface SurfaceFinishOption {
  raUm: number;
  label: string;
  process: string;
}

export const SURFACE_FINISHES: SurfaceFinishOption[] = [
  { raUm: 0.4, label: 'Ra 0.4 µm · Ground', process: 'Fine cylindrical grinding (bearing seats)' },
  { raUm: 0.8, label: 'Ra 0.8 µm · Precision Turn', process: 'Finish turning / reamed bores (H7)' },
  { raUm: 1.6, label: 'Ra 1.6 µm · Fine Machined', process: 'Standard shaft & mating flange faces' },
  { raUm: 3.2, label: 'Ra 3.2 µm · Medium Machined', process: 'General hub OD / keyway sides' },
  { raUm: 6.3, label: 'Ra 6.3 µm · Rough / Cast-Face', process: 'Non-mating exterior / protective shroud' },
];

// --- Flange Interface Friction & Preload Slip Check ---

export interface FrictionOption {
  id: string;
  label: string;
  desc: string;
  mu: number;
}

export const FRICTION_OPTIONS: FrictionOption[] = [
  { id: 'oiled', label: 'Lightly Oiled (μ = 0.10)', desc: 'Machined steel/iron faces with residual oil film', mu: 0.10 },
  { id: 'dry', label: 'Dry Machined (μ = 0.15)', desc: 'Clean, dry turned cast iron or steel mating faces', mu: 0.15 },
  { id: 'blasted', label: 'Grit-Blasted (μ = 0.25)', desc: 'Prepared high-friction faying surfaces', mu: 0.25 },
];

export interface ClampingSlipResult {
  nBolts: number;
  boltDiaMm: number;
  stressAreaMm2: number;
  boltClassId: string;
  proofStressMpa: number;
  preloadForceN: number;
  preloadKn: number;
  totalClampKn: number;
  targetTorqueNm: number;
  frictionMu: number;
  frictionTorqueNm: number;
  slipSF: number;
  status: StatusLevel;
}

export function computeBoltClampingAndSlip(
  geometry: CouplingGeometry,
  materials: MaterialSelection,
  torqueDesignNm: number,
  nutFactorK = 0.2,
  frictionMu = 0.15
): ClampingSlipResult {
  const boltSpec = ISO_BOLT_SPECS[geometry.db] ?? ISO_BOLT_SPECS[12];
  const boltMat = BOLT_MATERIALS.find((b) => b.id === materials.boltId) ?? BOLT_MATERIALS[2];
  const nBolts = Math.max(2, Math.round(geometry.n));

  // ISO 898-1: proof stress ≈ 0.90 × Sy, reusable target preload = 70% of proof load
  const proofStressMpa = 0.9 * boltMat.sy;
  const preloadForceN = 0.7 * proofStressMpa * boltSpec.stressArea;
  const preloadKn = preloadForceN / 1000;
  const totalClampKn = preloadKn * nBolts;
  const targetTorqueNm = nutFactorK * preloadForceN * (geometry.db / 1000);

  // Flange-face friction-grip torque capacity: T_fric = μ · n · F_i · (D_bc / 2)
  const frictionTorqueNm = frictionMu * nBolts * preloadForceN * (geometry.Dbc / 2000);
  const slipSF = frictionTorqueNm / Math.max(1e-3, torqueDesignNm);
  const status: StatusLevel = slipSF >= 1.25 ? 'SAFE' : slipSF >= 0.9 ? 'WARN' : 'FAULT';

  return {
    nBolts,
    boltDiaMm: geometry.db,
    stressAreaMm2: boltSpec.stressArea,
    boltClassId: boltMat.id,
    proofStressMpa,
    preloadForceN,
    preloadKn,
    totalClampKn,
    targetTorqueNm,
    frictionMu,
    frictionTorqueNm,
    slipSF,
    status,
  };
}

// --- Material Density / Weighed Mass Matcher ---

export type MagnetResponse = 'ferromagnetic' | 'non-magnetic' | 'unknown';

export interface MassMatchRow {
  material: HubMaterial;
  predictedHalfKg: number;
  deltaPct: number;
  magnetic: boolean;
}

export function evaluateHalfMassMatch(
  measuredHalfKg: number | null,
  theoreticalHalfKg: number,
  selectedHubId: string,
  magnet: MagnetResponse
): {
  status: 'EMPTY' | 'MATCH' | 'WARN' | 'MISMATCH';
  deltaPct: number | null;
  bestMatches: MassMatchRow[];
} {
  const selectedMat = HUB_MATERIALS.find((m) => m.id === selectedHubId) ?? HUB_MATERIALS[1];
  const baseVolumeM3 = theoreticalHalfKg / Math.max(1, selectedMat.density);

  const ranked: MassMatchRow[] = HUB_MATERIALS.map((mat) => {
    const predictedHalfKg = baseVolumeM3 * mat.density;
    const deltaPct =
      measuredHalfKg !== null && predictedHalfKg > 0
        ? ((measuredHalfKg - predictedHalfKg) / predictedHalfKg) * 100
        : 0;
    const magnetic = mat.id !== 'al6061';
    return { material: mat, predictedHalfKg, deltaPct, magnetic };
  });

  if (measuredHalfKg === null || !Number.isFinite(measuredHalfKg) || measuredHalfKg <= 0) {
    return { status: 'EMPTY', deltaPct: null, bestMatches: ranked };
  }

  // Sort closest by mass delta; lightly penalize magnet mismatch if test was specified
  ranked.sort((a, b) => {
    const penA =
      magnet === 'unknown' ? 0 : (magnet === 'ferromagnetic') === a.magnetic ? 0 : 25;
    const penB =
      magnet === 'unknown' ? 0 : (magnet === 'ferromagnetic') === b.magnetic ? 0 : 25;
    return Math.abs(a.deltaPct) + penA - (Math.abs(b.deltaPct) + penB);
  });

  const selDeltaPct =
    theoreticalHalfKg > 0 ? ((measuredHalfKg - theoreticalHalfKg) / theoreticalHalfKg) * 100 : 0;
  const absDelta = Math.abs(selDeltaPct);
  const magConflict =
    magnet !== 'unknown' &&
    (magnet === 'ferromagnetic') !== (selectedMat.id !== 'al6061');

  const status =
    absDelta <= 5 && !magConflict
      ? 'MATCH'
      : absDelta <= 10 && !magConflict
        ? 'WARN'
        : 'MISMATCH';

  return { status, deltaPct: selDeltaPct, bestMatches: ranked };
}

// --- Adaptive N-Bolt Star Tightening Sequence Generator ---

export function generateStarOrder(n: number): number[] {
  const count = Math.max(3, Math.min(12, Math.round(n)));
  if (count === 3) return [0, 1, 2];
  if (count === 4) return [0, 2, 1, 3];
  if (count === 6) return [0, 3, 1, 4, 2, 5];
  if (count === 8) return [0, 4, 2, 6, 1, 5, 3, 7];
  if (count === 10) return [0, 5, 2, 7, 4, 9, 1, 6, 3, 8];
  if (count === 12) return [0, 6, 3, 9, 1, 7, 4, 10, 2, 8, 5, 11];

  // General symmetric opposing generator for any other bolt count
  const order: number[] = [];
  const used = new Set<number>();
  const half = Math.floor(count / 2);
  let cur = 0;
  for (let i = 0; i < count; i++) {
    while (used.has(cur)) cur = (cur + 1) % count;
    order.push(cur);
    used.add(cur);
    const opp = (cur + half) % count;
    if (!used.has(opp) && order.length < count) {
      order.push(opp);
      used.add(opp);
    }
    cur = (cur + Math.max(1, Math.floor(count / 4))) % count;
    if (order.length >= count) break;
  }
  return order.slice(0, count);
}

export function formatBoltClockLabel(index: number, count: number): string {
  const deg = Math.round((index * 360) / count);
  if (count === 8) {
    return ['12:00', '1:30', '3:00', '4:30', '6:00', '7:30', '9:00', '10:30'][index];
  }
  if (count === 4) {
    return ['12:00', '3:00', '6:00', '9:00'][index];
  }
  if (count === 6) {
    return ['12:00', '2:00', '4:00', '6:00', '8:00', '10:00'][index];
  }
  if (count === 12) {
    return `${index === 0 ? 12 : index}:00`;
  }
  return `${deg}°`;
}

// --- Shaft Fatigue & Cyclic Misalignment Life Check (Marin + Modified Goodman + Basquin) ---

export interface FatigueResult {
  ka: number;             // Surface finish factor from Ra
  kb: number;             // Size factor from shaft diameter d
  kc: number;             // Loading/reliability factor (combined torsion + bending)
  seMpa: number;          // Marin-modified endurance limit (MPa)
  sigmaMeanMpa: number;   // von Mises mean stress σ'_m (MPa)
  sigmaAltMpa: number;    // von Mises alternating stress σ'_a (MPa)
  bendingAltMpa: number;  // Cyclic bending from rigid angular misalignment (MPa)
  tauAltMpa: number;      // Alternating torsional shear from torque ripple (MPa)
  goodmanSF: number;      // Modified Goodman safety factor
  designCycles: number;   // Total stress cycles over requested duty hours
  estLifeCycles: number | null; // null = infinite life (>= 10^6)
  estLifeHours: number | null;
  status: StatusLevel;
}

export function computeFatigueAndMisalignment(params: {
  dMm: number;
  shaftSpanMm: number;
  speedRpm: number;
  torqueNomNm: number;
  shaftSyMpa: number;
  shaftSutMpa: number;
  surfaceRaUm: number;
  torqueRipplePct: number;
  misalignmentDeg: number;
  dutyHours: number;
}): FatigueResult {
  const d = Math.max(6, params.dMm);
  const L = Math.max(80, params.shaftSpanMm);
  const rpm = Math.max(1, params.speedRpm);
  const sut = Math.max(200, params.shaftSutMpa);
  const ripple = Math.max(0, Math.min(100, params.torqueRipplePct)) / 100;
  const alphaRad = (Math.max(0, Math.min(2.0, params.misalignmentDeg)) * Math.PI) / 180;
  const dutyHrs = Math.max(100, params.dutyHours);

  // Unmodified endurance limit Se' ≈ 0.5 Sut (capped at 700 MPa for steel)
  const sePrime = Math.min(700, 0.5 * sut);
  // Surface finish factor ka linked to active machined Ra (µm)
  const ka =
    params.surfaceRaUm <= 0.4
      ? 0.92
      : params.surfaceRaUm <= 0.8
        ? 0.86
        : params.surfaceRaUm <= 1.6
          ? 0.78
          : params.surfaceRaUm <= 3.2
            ? 0.69
            : 0.58;
  // Shigley size factor kb
  const kb = d <= 51 ? Math.min(1.0, 1.24 * Math.pow(d, -0.107)) : 1.51 * Math.pow(d, -0.157);
  // Reliability (99%) * combined load factor
  const kc = 0.814;
  const seMpa = Math.max(20, ka * kb * kc * sePrime);

  // Keyway fatigue stress concentration factors (DIN 6885-1 sled-runner / end-milled)
  const kfBend = 2.0;
  const kfsTors = 1.6;

  // Mean & alternating torsional shear stress (nominal torque + ripple)
  const tNomNmm = Math.max(0, params.torqueNomNm) * 1000;
  const tauMean = (16 * tNomNmm) / (Math.PI * Math.pow(d, 3));
  const tauAlt = tauMean * ripple;

  // Cyclic bending stress induced by rigid coupling angular misalignment α over shaft span
  // σ_b ≈ E * (d / 2) * tan(α) / (L / 2) = E * d * tan(α) / L
  const E_MPA = 205000;
  const bendingAlt = (E_MPA * d * Math.tan(alphaRad)) / L;

  // Equivalent von Mises mean & alternating stresses (with fatigue notch factors)
  const sigmaMeanMpa = Math.sqrt(3) * kfsTors * tauMean;
  const sigmaAltMpa = Math.sqrt(
    Math.pow(kfBend * bendingAlt, 2) + 3 * Math.pow(kfsTors * tauAlt, 2)
  );

  const invGoodman = sigmaAltMpa / seMpa + sigmaMeanMpa / sut;
  const goodmanSF = invGoodman > 1e-6 ? 1 / invGoodman : 99;
  const designCycles = rpm * 60 * dutyHrs;

  // Equivalent completely-reversed stress σ_rev = σ_a / (1 - σ_m / Sut)
  const denom = Math.max(0.05, 1 - sigmaMeanMpa / sut);
  const sigmaRev = sigmaAltMpa / denom;
  let estLifeCycles: number | null = null;
  let estLifeHours: number | null = null;

  if (sigmaRev > seMpa && sigmaRev > 0) {
    // Basquin S-N curve between (10^3, 0.9*Sut) and (10^6, Se)
    const fSut = 0.9 * sut;
    const b = -Math.log10(Math.max(1.05, fSut / seMpa)) / 3;
    const a = (fSut * fSut) / seMpa;
    const nCycles = Math.pow(Math.max(1e-3, sigmaRev / a), 1 / b);
    estLifeCycles = Math.max(1, Math.min(1e9, nCycles));
    estLifeHours = estLifeCycles / (rpm * 60);
  }

  const status: StatusLevel =
    goodmanSF >= 1.5 ? 'SAFE' : goodmanSF >= 1.0 ? 'WARN' : 'FAULT';

  return {
    ka,
    kb,
    kc,
    seMpa,
    sigmaMeanMpa,
    sigmaAltMpa,
    bendingAltMpa: bendingAlt,
    tauAltMpa: tauAlt,
    goodmanSF,
    designCycles,
    estLifeCycles,
    estLifeHours,
    status,
  };
}

// --- Full Persisted Metrology & Fit State ---

export interface MetrologyState {
  trials: Record<MetrologyDimKey, TrialEntry>;
  shaftHubFitId: ShaftHubFitId;
  keyFitId: KeyFitId;
  surfaceRaUm: number;
  frictionMu: number;
  measuredHalfMassKg: string;
  magnetResponse: MagnetResponse;
  visualNotes: string;
  torqueRipplePct: number;
  misalignmentDeg: number;
  dutyHours: number;
}

export function createEmptyMetrologyState(geometry?: CouplingGeometry): MetrologyState {
  const trials = {} as Record<MetrologyDimKey, TrialEntry>;
  for (const meta of METROLOGY_DIMS) {
    const seed = geometry ? String(geometry[meta.key]) : '';
    trials[meta.key] = {
      t1: seed,
      t2: '',
      t3: '',
      instrument: meta.defaultInstrument,
    };
  }
  return {
    trials,
    shaftHubFitId: 'H7/k6',
    keyFitId: 'JS9/h9',
    surfaceRaUm: 1.6,
    frictionMu: 0.15,
    measuredHalfMassKg: '',
    magnetResponse: 'ferromagnetic',
    visualNotes: '',
    torqueRipplePct: 12,
    misalignmentDeg: 0.04,
    dutyHours: 10000,
  };
}

export function loadMetrologyState(geometry: CouplingGeometry): MetrologyState {
  const fallback = createEmptyMetrologyState(geometry);
  try {
    const raw = localStorage.getItem(METROLOGY_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<MetrologyState>;
    const trials = { ...fallback.trials };
    if (parsed.trials && typeof parsed.trials === 'object') {
      for (const meta of METROLOGY_DIMS) {
        const entry = parsed.trials[meta.key];
        if (entry && typeof entry === 'object') {
          trials[meta.key] = {
            t1: typeof entry.t1 === 'string' ? entry.t1 : '',
            t2: typeof entry.t2 === 'string' ? entry.t2 : '',
            t3: typeof entry.t3 === 'string' ? entry.t3 : '',
            instrument:
              INSTRUMENTS.some((i) => i.id === entry.instrument)
                ? entry.instrument
                : meta.defaultInstrument,
          };
        }
      }
    }
    return {
      trials,
      shaftHubFitId: SHAFT_HUB_FITS.some((f) => f.id === parsed.shaftHubFitId)
        ? (parsed.shaftHubFitId as ShaftHubFitId)
        : fallback.shaftHubFitId,
      keyFitId: KEY_FITS.some((k) => k.id === parsed.keyFitId)
        ? (parsed.keyFitId as KeyFitId)
        : fallback.keyFitId,
      surfaceRaUm:
        typeof parsed.surfaceRaUm === 'number' && parsed.surfaceRaUm > 0
          ? parsed.surfaceRaUm
          : fallback.surfaceRaUm,
      frictionMu:
        typeof parsed.frictionMu === 'number' && parsed.frictionMu > 0
          ? parsed.frictionMu
          : fallback.frictionMu,
      measuredHalfMassKg:
        typeof parsed.measuredHalfMassKg === 'string' ? parsed.measuredHalfMassKg : '',
      magnetResponse:
        parsed.magnetResponse === 'non-magnetic' || parsed.magnetResponse === 'unknown'
          ? parsed.magnetResponse
          : 'ferromagnetic',
      visualNotes: typeof parsed.visualNotes === 'string' ? parsed.visualNotes : '',
      torqueRipplePct:
        typeof parsed.torqueRipplePct === 'number' && parsed.torqueRipplePct >= 0
          ? parsed.torqueRipplePct
          : fallback.torqueRipplePct,
      misalignmentDeg:
        typeof parsed.misalignmentDeg === 'number' && parsed.misalignmentDeg >= 0
          ? parsed.misalignmentDeg
          : fallback.misalignmentDeg,
      dutyHours:
        typeof parsed.dutyHours === 'number' && parsed.dutyHours >= 100
          ? parsed.dutyHours
          : fallback.dutyHours,
    };
  } catch {
    return fallback;
  }
}

// --- Measurement Uncertainty Propagation (Worst-Case ±δ Tolerance Band on Safety Factors) ---

export interface UncertaintyRow {
  id: string;
  component: string;
  mode: string;
  sfLow: number;
  sfNom: number;
  sfHigh: number;
  bandPct: number; // ±((sfHigh - sfLow) / (2 * sfNom)) * 100
  targetSF: number;
  status: StatusLevel;
}

export interface UncertaintyBandResult {
  rows: UncertaintyRow[];
  minSFLow: number;
  minSFNom: number;
  minSFHigh: number;
  worstSpreadPct: number;
  topContributor: { symbol: string; deltaMm: number; sfDropPct: number };
  usingNominalCount: number;
  status: StatusLevel;
}

/**
 * Propagates each caliper/micrometer uncertainty ±δ from metrology.trials onto the active geometry
 * via conservative corner (worst-case) evaluation: shrinking load-bearing dims for SF_low and
 * expanding them for SF_high. Falls back to instrument resolution when a dim has < 2 readings.
 */
export function computeUncertaintySFBand(
  motor: MotorInputs,
  geometry: CouplingGeometry,
  materials: MaterialSelection,
  metrology: MetrologyState
): UncertaintyBandResult {
  const nomRes = solveCoupling(motor, geometry, materials);
  const deltas: Record<MetrologyDimKey, number> = {
    d: 0.02,
    dh: 0.02,
    lh: 0.02,
    Dbc: 0.02,
    Do: 0.02,
    tf: 0.02,
    ts: 0.02,
    db: 0.005,
    Lk: 0.02,
  };
  let usingNominalCount = 0;

  for (const meta of METROLOGY_DIMS) {
    const stats = computeTrialStats(metrology.trials[meta.key]);
    if (stats.count >= 2 && stats.uncertainty !== null) {
      deltas[meta.key] = stats.uncertainty;
    } else {
      deltas[meta.key] = stats.resMm;
      usingNominalCount += 1;
    }
  }

  // All 7 stress formulas decrease as load-bearing dimensions increase (d, dh, Dbc, tf, db, Lk)
  const lowGeom: CouplingGeometry = {
    ...geometry,
    d: Math.max(6, geometry.d - deltas.d),
    dh: Math.max(8, geometry.dh - deltas.dh),
    lh: Math.max(8, geometry.lh - deltas.lh),
    Dbc: Math.max(12, geometry.Dbc - deltas.Dbc),
    Do: Math.max(16, geometry.Do - deltas.Do),
    tf: Math.max(3, geometry.tf - deltas.tf),
    ts: Math.max(2, geometry.ts - deltas.ts),
    db: Math.max(4, geometry.db - deltas.db),
    Lk: Math.max(4, geometry.Lk - deltas.Lk),
  };

  const highGeom: CouplingGeometry = {
    ...geometry,
    d: geometry.d + deltas.d,
    dh: geometry.dh + deltas.dh,
    lh: geometry.lh + deltas.lh,
    Dbc: geometry.Dbc + deltas.Dbc,
    Do: geometry.Do + deltas.Do,
    tf: geometry.tf + deltas.tf,
    ts: geometry.ts + deltas.ts,
    db: geometry.db + deltas.db,
    Lk: geometry.Lk + deltas.Lk,
  };

  const lowRes = solveCoupling(motor, lowGeom, materials);
  const highRes = solveCoupling(motor, highGeom, materials);

  const rows: UncertaintyRow[] = nomRes.stresses.map((sNom, idx) => {
    const sLow = lowRes.stresses[idx];
    const sHigh = highRes.stresses[idx];
    const sfLow = Math.min(sLow.sfGoverning, sNom.sfGoverning, sHigh.sfGoverning);
    const sfHigh = Math.max(sLow.sfGoverning, sNom.sfGoverning, sHigh.sfGoverning);
    const bandPct =
      sNom.sfGoverning > 0
        ? ((sfHigh - sfLow) / (2 * sNom.sfGoverning)) * 100
        : 0;
    const status: StatusLevel =
      sfLow < 1.2
        ? 'FAULT'
        : sfLow < sNom.targetSF
          ? 'WARN'
          : 'SAFE';
    return {
      id: sNom.id,
      component: sNom.component,
      mode: sNom.mode,
      sfLow,
      sfNom: sNom.sfGoverning,
      sfHigh,
      bandPct,
      targetSF: sNom.targetSF,
      status,
    };
  });

  // Identify single dominant measurement uncertainty contributor on minSF
  let topContributor = { symbol: 'd', deltaMm: deltas.d, sfDropPct: 0 };
  const sensitivityKeys: MetrologyDimKey[] = ['d', 'dh', 'Dbc', 'tf', 'db', 'Lk'];
  for (const key of sensitivityKeys) {
    const perturbed: CouplingGeometry = {
      ...geometry,
      [key]: Math.max(key === 'db' ? 4 : 6, geometry[key] - deltas[key]),
    };
    const pRes = solveCoupling(motor, perturbed, materials);
    const dropPct =
      nomRes.minSF > 0 ? Math.max(0, ((nomRes.minSF - pRes.minSF) / nomRes.minSF) * 100) : 0;
    if (dropPct > topContributor.sfDropPct) {
      topContributor = { symbol: key, deltaMm: deltas[key], sfDropPct: dropPct };
    }
  }

  const minSFLow = Math.min(...rows.map((r) => r.sfLow));
  const minSFHigh = Math.min(...rows.map((r) => r.sfHigh));
  const worstSpreadPct = Math.max(...rows.map((r) => r.bandPct));
  const status: StatusLevel = rows.some((r) => r.status === 'FAULT')
    ? 'FAULT'
    : rows.some((r) => r.status === 'WARN')
      ? 'WARN'
      : 'SAFE';

  return {
    rows,
    minSFLow,
    minSFNom: nomRes.minSF,
    minSFHigh,
    worstSpreadPct,
    topContributor,
    usingNominalCount,
    status,
  };
}

