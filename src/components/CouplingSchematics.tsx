import React from 'react';
import type { CouplingGeometry, StatusLevel } from '../engineering/data';
import type { AnalysisResult } from '../engineering/solver';
import type { ComputedFitLimits } from '../engineering/reverseEng';

export type CadPartId = 'shaft' | 'key' | 'hub' | 'flange' | 'bolts' | null;

function zoneFill(status: StatusLevel, powered: boolean, normalColor: string): string {
  if (!powered) return '#262b2e';
  if (status === 'FAULT') return '#7f1d1d';
  if (status === 'WARN') return '#78350f';
  return normalColor;
}

function zoneStroke(status: StatusLevel, powered: boolean, normalStroke: string): string {
  if (!powered) return '#565f64';
  if (status === 'FAULT') return '#f87171';
  if (status === 'WARN') return '#fbbf24';
  return normalStroke;
}

/** Smooth engineering FEA-style utilization colormap (0% emerald-cyan → 55% yellow → 85% orange → ≥105% crimson) */
function heatmapColor(utilizationPct: number, powered: boolean): { fill: string; stroke: string } {
  if (!powered) return { fill: '#1f2628', stroke: '#4c5659' };
  const t = Math.max(0, Math.min(1.2, utilizationPct / 100));
  const lerp = (a: number, b: number, u: number) => Math.round(a + (b - a) * u);
  let r = 16;
  let g = 185;
  let b = 129;
  if (t <= 0.45) {
    const u = t / 0.45;
    r = lerp(14, 16, u);
    g = lerp(116, 185, u);
    b = lerp(144, 129, u);
  } else if (t <= 0.78) {
    const u = (t - 0.45) / 0.33;
    r = lerp(16, 245, u);
    g = lerp(185, 196, u);
    b = lerp(129, 36, u);
  } else if (t <= 1.0) {
    const u = (t - 0.78) / 0.22;
    r = lerp(245, 249, u);
    g = lerp(196, 115, u);
    b = lerp(36, 22, u);
  } else {
    const u = Math.min(1, (t - 1.0) / 0.2);
    r = lerp(249, 239, u);
    g = lerp(115, 50, u);
    b = lerp(22, 50, u);
  }
  const sr = Math.min(255, r + 42);
  const sg = Math.min(255, g + 42);
  const sb = Math.min(255, b + 42);
  return {
    fill: `rgba(${r},${g},${b},0.62)`,
    stroke: `rgb(${sr},${sg},${sb})`,
  };
}

/**
 * Longitudinal Cross-Section (Section A-A) with opposing ISO 45° / -45° hatching,
 * properly seated male/female spigot register, chamfered shaft ends, bolt washers,
 * protective outer shroud rim, DIN 6885-1 parallel keys, clickable parts & stress heatmap.
 */
export function CouplingCrossSectionSvg({
  geometry,
  res,
  powered = true,
  printMode = false,
  fit,
  surfaceRaUm,
  heatmapMode = false,
  selectedPart = null,
  onSelectPart,
}: {
  geometry: CouplingGeometry;
  res: AnalysisResult;
  powered?: boolean;
  printMode?: boolean;
  fit?: ComputedFitLimits;
  surfaceRaUm?: number;
  heatmapMode?: boolean;
  selectedPart?: CadPartId;
  onSelectPart?: (part: CadPartId) => void;
}) {
  const { d, dh, lh, Dbc, Do, tf, ts, db } = geometry;
  const { activeKey, shroudExtMm, spigotDiaMm, spigotDepthMm, boltSpec } = res;
  const interactive = !printMode && typeof onSelectPart === 'function';
  const togglePart = (part: CadPartId) => {
    if (!interactive || !onSelectPart) return;
    onSelectPart(selectedPart === part ? null : part);
  };

  const maxHalfAxial = Math.max(lh + 22, tf + shroudExtMm + 22);
  const totalAxial = maxHalfAxial * 2 + 8;
  const maxDia = Math.max(Do, dh + 16, Dbc + 2 * db + 10);

  const scaleX = 360 / totalAxial;
  const scaleY = 172 / maxDia;
  const s = Math.min(scaleX, scaleY);

  const cx = 240;
  const cy = 136;

  const rShaft = (d / 2) * s;
  const rHub = (dh / 2) * s;
  const rBolt = (Dbc / 2) * s;
  const rOut = (Do / 2) * s;
  const rInnerShroud = Math.max(rBolt + (db / 2) * s + 1.5, ((Do - 2 * ts) / 2) * s);
  const rSpigot = Math.max(rShaft + 1, Math.min(Math.max(rShaft + 3, (spigotDiaMm / 2) * s), rHub - 2));

  const wTf = Math.max(6, tf * s);
  const wLh = Math.max(wTf + 10, lh * s);
  const wShaftExt = Math.max(22, 26 * s);
  const wShroud = Math.max(8, shroudExtMm * s);
  const wSpigot = Math.max(3, Math.min(wTf * 0.45, spigotDepthMm * s));
  const hBolt = Math.max(4, db * s);
  const hKey = Math.max(3, activeKey.h * s);
  const t1Px = Math.min(hKey * 0.72, Math.max(1.5, activeKey.t1 * s));
  const wLk = Math.min(wLh - 4, Math.max(8, geometry.Lk * s));
  const headPx = Math.max(4, boltSpec.headH * s);
  const nutPx = Math.max(5, boltSpec.nutH * s);
  const washerPx = Math.max(1.8, Math.min(3.2, db * 0.16 * s));

  const bg = printMode ? '#ffffff' : '#081410';
  const gridColor = printMode ? '#e2e8f0' : '#102920';
  const dimColor = printMode ? '#334155' : '#6ee7b7';
  const txtColor = printMode ? '#0f172a' : '#d9d4c2';
  const centerLineColor = printMode ? '#64748b' : '#586962';

  const hubUtil = Math.max(res.hubStress.utilizationPct, res.flangeStress.utilizationPct, res.boltCrushStress.utilizationPct);
  const keyUtil = Math.max(res.keyShearStress.utilizationPct, res.keyCrushStress.utilizationPct);
  const useHeat = heatmapMode && !printMode;

  const shaftCol = printMode
    ? '#cbd5e1'
    : useHeat
      ? heatmapColor(res.shaftStress.utilizationPct, powered).fill
      : zoneFill(res.shaftStress.status, powered, '#293b35');
  const shaftStr = printMode
    ? '#1e293b'
    : selectedPart === 'shaft'
      ? '#ffffff'
      : useHeat
        ? heatmapColor(res.shaftStress.utilizationPct, powered).stroke
        : zoneStroke(res.shaftStress.status, powered, '#6ee7b7');

  const hubStatus: StatusLevel =
    res.hubStress.status === 'FAULT' || res.flangeStress.status === 'FAULT' || res.boltCrushStress.status === 'FAULT'
      ? 'FAULT'
      : res.hubStress.status === 'WARN' || res.flangeStress.status === 'WARN' || res.boltCrushStress.status === 'WARN'
        ? 'WARN'
        : 'SAFE';
  const hubColL = printMode
    ? '#e2e8f0'
    : useHeat
      ? heatmapColor(res.hubStress.utilizationPct, powered).fill
      : zoneFill(hubStatus, powered, '#222d29');
  const hubColR = printMode
    ? '#dde5ee'
    : useHeat
      ? heatmapColor(hubUtil, powered).fill
      : zoneFill(hubStatus, powered, '#1c2623');
  const hubStr = printMode
    ? '#0f172a'
    : selectedPart === 'hub'
      ? '#ffffff'
      : useHeat
        ? heatmapColor(hubUtil, powered).stroke
        : zoneStroke(hubStatus, powered, '#a8b5af');

  const flangeHeat = heatmapColor(Math.max(res.flangeStress.utilizationPct, res.boltCrushStress.utilizationPct), powered);
  const flangeStr = printMode
    ? '#0f172a'
    : selectedPart === 'flange'
      ? '#ffffff'
      : useHeat
        ? flangeHeat.stroke
        : zoneStroke(res.flangeStress.status, powered, '#6ee7b7');

  const keyStatus: StatusLevel =
    res.keyShearStress.status === 'FAULT' || res.keyCrushStress.status === 'FAULT'
      ? 'FAULT'
      : res.keyShearStress.status === 'WARN' || res.keyCrushStress.status === 'WARN'
        ? 'WARN'
        : 'SAFE';
  const keyCol = printMode
    ? '#fef3c7'
    : useHeat
      ? heatmapColor(keyUtil, powered).fill
      : zoneFill(keyStatus, powered, '#5c4616');
  const keyStr = printMode
    ? '#92400e'
    : selectedPart === 'key'
      ? '#ffffff'
      : useHeat
        ? heatmapColor(keyUtil, powered).stroke
        : zoneStroke(keyStatus, powered, '#f3dc97');

  const boltCol = printMode
    ? '#94a3b8'
    : useHeat
      ? heatmapColor(res.boltShearStress.utilizationPct, powered).fill
      : zoneFill(res.boltShearStress.status, powered, '#485450');
  const boltStr = printMode
    ? '#0f172a'
    : selectedPart === 'bolts'
      ? '#ffffff'
      : useHeat
        ? heatmapColor(res.boltShearStress.utilizationPct, powered).stroke
        : zoneStroke(res.boltShearStress.status, powered, '#e5e7eb');

  const partProps = (part: Exclude<CadPartId, null>, label: string) =>
    interactive
      ? {
          role: 'button' as const,
          tabIndex: 0,
          'aria-label': `Inspect ${label}`,
          style: { cursor: 'pointer' },
          onClick: () => togglePart(part),
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              togglePart(part);
            }
          },
        }
      : {};

  const hatchL = printMode ? 'hatch-print-l' : 'hatch-scada-l';
  const hatchR = printMode ? 'hatch-print-r' : 'hatch-scada-r';
  const markerId = printMode ? 'dim-arr-cs-p' : 'dim-arr-cs';

  // Left flange half has female spigot pocket from cx - wSpigot to cx
  const leftUpper = [
    `M ${cx - wLh} ${cy - rShaft}`,
    `L ${cx - wLh} ${cy - rHub}`,
    `L ${cx - wTf} ${cy - rHub}`,
    `L ${cx - wTf} ${cy - rInnerShroud}`,
    `L ${cx - wTf - wShroud} ${cy - rInnerShroud}`,
    `L ${cx - wTf - wShroud} ${cy - rOut}`,
    `L ${cx} ${cy - rOut}`,
    `L ${cx} ${cy - rSpigot}`,
    `L ${cx - wSpigot} ${cy - rSpigot}`,
    `L ${cx - wSpigot} ${cy - rShaft}`,
    'Z',
  ].join(' ');

  const leftLower = [
    `M ${cx - wLh} ${cy + rShaft}`,
    `L ${cx - wLh} ${cy + rHub}`,
    `L ${cx - wTf} ${cy + rHub}`,
    `L ${cx - wTf} ${cy + rInnerShroud}`,
    `L ${cx - wTf - wShroud} ${cy + rInnerShroud}`,
    `L ${cx - wTf - wShroud} ${cy + rOut}`,
    `L ${cx} ${cy + rOut}`,
    `L ${cx} ${cy + rSpigot}`,
    `L ${cx - wSpigot} ${cy + rSpigot}`,
    `L ${cx - wSpigot} ${cy + rShaft}`,
    'Z',
  ].join(' ');

  // Right flange half carries matching male spigot projection seating inside cx - wSpigot
  const rightUpper = [
    `M ${cx + wLh} ${cy - rShaft}`,
    `L ${cx + wLh} ${cy - rHub}`,
    `L ${cx + wTf} ${cy - rHub}`,
    `L ${cx + wTf} ${cy - rInnerShroud}`,
    `L ${cx + wTf + wShroud} ${cy - rInnerShroud}`,
    `L ${cx + wTf + wShroud} ${cy - rOut}`,
    `L ${cx} ${cy - rOut}`,
    `L ${cx} ${cy - rSpigot}`,
    `L ${cx - wSpigot + 0.8} ${cy - rSpigot}`,
    `L ${cx - wSpigot + 0.8} ${cy - rShaft}`,
    'Z',
  ].join(' ');

  const rightLower = [
    `M ${cx + wLh} ${cy + rShaft}`,
    `L ${cx + wLh} ${cy + rHub}`,
    `L ${cx + wTf} ${cy + rHub}`,
    `L ${cx + wTf} ${cy + rInnerShroud}`,
    `L ${cx + wTf + wShroud} ${cy + rInnerShroud}`,
    `L ${cx + wTf + wShroud} ${cy + rOut}`,
    `L ${cx} ${cy + rOut}`,
    `L ${cx} ${cy + rSpigot}`,
    `L ${cx - wSpigot + 0.8} ${cy + rSpigot}`,
    `L ${cx - wSpigot + 0.8} ${cy + rShaft}`,
    'Z',
  ].join(' ');

  const shaftGapHalf = 1.6;
  const shaftLeftEnd = cx - wSpigot - shaftGapHalf;
  const shaftRightStart = cx - wSpigot + 2.2;

  return (
    <svg
      viewBox="0 0 480 272"
      className="w-full h-auto block rounded-[2px]"
      style={{ backgroundColor: bg, border: printMode ? '1px solid #94a3b8' : '2px solid #2b3833' }}
      aria-label="Longitudinal cross-section schematic of protected rigid flanged shaft coupling"
    >
      <defs>
        <pattern id={hatchL} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="7" stroke={printMode ? '#475569' : '#64748b'} strokeWidth="0.9" strokeOpacity={printMode ? 0.38 : 0.48} />
        </pattern>
        <pattern id={hatchR} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <line x1="0" y1="0" x2="0" y2="7" stroke={printMode ? '#334155' : '#94a3b8'} strokeWidth="0.9" strokeOpacity={printMode ? 0.35 : 0.42} />
        </pattern>
        <marker id={markerId} viewBox="0 0 8 8" refX="4" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 1 2 L 6 4 L 1 6 z" fill={dimColor} />
        </marker>
        <linearGradient id="stress-heat-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0e7490" />
          <stop offset="38%" stopColor="#10b981" />
          <stop offset="68%" stopColor="#f5c424" />
          <stop offset="86%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#ef3232" />
        </linearGradient>
      </defs>

      {/* Blueprint / phosphor grid */}
      {Array.from({ length: 16 }).map((_, i) => (
        <line key={`vx-${i}`} x1={i * 32} y1={0} x2={i * 32} y2={272} stroke={gridColor} strokeWidth="0.6" />
      ))}
      {Array.from({ length: 9 }).map((_, i) => (
        <line key={`hy-${i}`} x1={0} y1={i * 32} x2={480} y2={i * 32} stroke={gridColor} strokeWidth="0.6" />
      ))}

      {/* Title block */}
      <text x="12" y="18" fill={txtColor} fontSize="10" fontFamily="var(--font-mono)" fontWeight="700">
        SECTION A-A · PROTECTED RIGID FLANGE
      </text>
      <text x="468" y="18" textAnchor="end" fill={dimColor} fontSize="9" fontFamily="var(--font-mono)">
        {`Scale 1:${(1 / Math.max(0.2, s)).toFixed(1)} · ISO Spigot`}
      </text>

      {/* Axis centerline */}
      <line x1="14" y1={cy} x2="466" y2={cy} stroke={centerLineColor} strokeWidth="1" strokeDasharray="10,4,2,4" />

      {/* Left & Right Flange Halves (clickable Hub assembly) */}
      <g {...partProps('hub', 'Hub & Flange')}>
        <path d={leftUpper} fill={hubColL} stroke={hubStr} strokeWidth={selectedPart === 'hub' ? 2.4 : 1.4} />
        <path d={leftUpper} fill={`url(#${hatchL})`} />
        <path d={leftLower} fill={hubColL} stroke={hubStr} strokeWidth={selectedPart === 'hub' ? 2.4 : 1.4} />
        <path d={leftLower} fill={`url(#${hatchL})`} />
        <path d={rightUpper} fill={hubColR} stroke={hubStr} strokeWidth={selectedPart === 'hub' ? 2.4 : 1.4} />
        <path d={rightUpper} fill={`url(#${hatchR})`} />
        <path d={rightLower} fill={hubColR} stroke={hubStr} strokeWidth={selectedPart === 'hub' ? 2.4 : 1.4} />
        <path d={rightLower} fill={`url(#${hatchR})`} />
      </g>

      {/* Flange Root Web Shear Plane Zones (clickable Flange Web) */}
      <g {...partProps('flange', 'Flange Web Shear & Bearing')}>
        <rect
          x={cx - wTf}
          y={cy - rOut + 1}
          width={wTf * 2}
          height={Math.max(4, rOut - rHub - 1)}
          fill={useHeat || selectedPart === 'flange' ? flangeHeat.fill : 'transparent'}
          stroke={selectedPart === 'flange' ? flangeStr : useHeat ? flangeStr : 'transparent'}
          strokeWidth={selectedPart === 'flange' ? 1.8 : 0.7}
          strokeDasharray={selectedPart === 'flange' ? '3,2' : undefined}
        />
        <rect
          x={cx - wTf}
          y={cy + rHub}
          width={wTf * 2}
          height={Math.max(4, rOut - rHub - 1)}
          fill={useHeat || selectedPart === 'flange' ? flangeHeat.fill : 'transparent'}
          stroke={selectedPart === 'flange' ? flangeStr : useHeat ? flangeStr : 'transparent'}
          strokeWidth={selectedPart === 'flange' ? 1.8 : 0.7}
          strokeDasharray={selectedPart === 'flange' ? '3,2' : undefined}
        />
      </g>

      {/* Mating flange parting line */}
      <line x1={cx} y1={cy - rOut} x2={cx} y2={cy + rOut} stroke={printMode ? '#0f172a' : '#e2e8f0'} strokeWidth="0.8" opacity="0.55" />

      {/* Left & Right Shafts (clickable Shaft) */}
      <g {...partProps('shaft', 'Shaft')}>
        <rect
          x={cx - wLh - wShaftExt}
          y={cy - rShaft}
          width={Math.max(12, shaftLeftEnd - (cx - wLh - wShaftExt))}
          height={rShaft * 2}
          fill={shaftCol}
          stroke={shaftStr}
          strokeWidth={selectedPart === 'shaft' ? 2.4 : 1.4}
        />
        <rect
          x={shaftRightStart}
          y={cy - rShaft}
          width={Math.max(12, cx + wLh + wShaftExt - shaftRightStart)}
          height={rShaft * 2}
          fill={shaftCol}
          stroke={shaftStr}
          strokeWidth={selectedPart === 'shaft' ? 2.4 : 1.4}
        />
      </g>

      {/* Subtle shaft rotation direction arrows when energized & running */}
      {powered && (
        <g opacity="0.88" stroke={dimColor} strokeWidth="1.25" fill="none">
          <path
            className={!printMode ? 'shaft-spin-arrow' : undefined}
            style={!printMode ? { animationDuration: `${Math.max(0.32, Math.min(1.4, 900 / Math.max(150, res.speedRpm))).toFixed(2)}s` } : undefined}
            d={`M ${cx - wLh - wShaftExt + 8} ${cy - rShaft - 9} Q ${cx - wLh - wShaftExt + 14} ${cy - rShaft - 16} ${cx - wLh - wShaftExt + 20} ${cy - rShaft - 9}`}
          />
          <path
            className={!printMode ? 'shaft-spin-arrow' : undefined}
            style={!printMode ? { animationDuration: `${Math.max(0.32, Math.min(1.4, 900 / Math.max(150, res.speedRpm))).toFixed(2)}s` } : undefined}
            d={`M ${cx + wLh + wShaftExt - 20} ${cy - rShaft - 9} Q ${cx + wLh + wShaftExt - 14} ${cy - rShaft - 16} ${cx + wLh + wShaftExt - 8} ${cy - rShaft - 9}`}
          />
        </g>
      )}
      <text x={cx - wLh - wShaftExt + 5} y={cy + 3.5} fill={txtColor} fontSize="8" fontFamily="var(--font-mono)" pointerEvents="none">
        MOTOR
      </text>
      <text x={cx + wLh + wShaftExt - 4} y={cy + 3.5} textAnchor="end" fill={txtColor} fontSize="8" fontFamily="var(--font-mono)" pointerEvents="none">
        LOAD
      </text>

      {/* DIN 6885-1 Parallel Keys (Left & Right, clickable Key) */}
      <g {...partProps('key', 'DIN 6885-1 Parallel Key')}>
        <rect
          x={Math.max(cx - wLh + 2, shaftLeftEnd - 2 - wLk)}
          y={cy - rShaft - (hKey - t1Px)}
          width={Math.min(wLk, Math.max(6, shaftLeftEnd - (cx - wLh) - 2))}
          height={hKey}
          fill={keyCol}
          stroke={keyStr}
          strokeWidth={selectedPart === 'key' ? 2.2 : 1.2}
        />
        <rect
          x={shaftRightStart + 2}
          y={cy - rShaft - (hKey - t1Px)}
          width={Math.min(wLk, Math.max(6, cx + wLh - shaftRightStart - 4))}
          height={hKey}
          fill={keyCol}
          stroke={keyStr}
          strokeWidth={selectedPart === 'key' ? 2.2 : 1.2}
        />
      </g>

      {/* Top & Bottom Coupling Bolts + Washers + Hex Heads + Nuts (clickable Bolts) */}
      <g {...partProps('bolts', 'Coupling Bolts')}>
      {[-1, 1].map((side) => {
        const by = cy + side * rBolt;
        return (
          <g key={side}>
            <line
              x1={cx - wTf - headPx - washerPx - 6}
              y1={by}
              x2={cx + wTf + nutPx + washerPx + 6}
              y2={by}
              stroke={dimColor}
              strokeWidth="0.6"
              strokeDasharray="4,2"
              opacity="0.7"
            />
            {/* Shank */}
            <rect
              x={cx - wTf}
              y={by - hBolt / 2}
              width={wTf * 2}
              height={hBolt}
              fill={boltCol}
              stroke={boltStr}
              strokeWidth={selectedPart === 'bolts' ? 2.1 : 1.1}
            />
            {/* Washers */}
            <rect
              x={cx - wTf - washerPx}
              y={by - hBolt * 1.05}
              width={washerPx}
              height={hBolt * 2.1}
              fill="#cbd5e1"
              stroke="#0f172a"
              strokeWidth="0.5"
            />
            <rect
              x={cx + wTf}
              y={by - hBolt * 1.05}
              width={washerPx}
              height={hBolt * 2.1}
              fill="#cbd5e1"
              stroke="#0f172a"
              strokeWidth="0.5"
            />
            {/* Hex Head (left) */}
            <rect
              x={cx - wTf - washerPx - headPx}
              y={by - hBolt * 0.85}
              width={headPx}
              height={hBolt * 1.7}
              rx="1"
              fill={boltCol}
              stroke={boltStr}
              strokeWidth={selectedPart === 'bolts' ? 2.1 : 1.1}
            />
            {/* Hex Nut (right) */}
            <rect
              x={cx + wTf + washerPx}
              y={by - hBolt * 0.85}
              width={nutPx}
              height={hBolt * 1.7}
              rx="1"
              fill={boltCol}
              stroke={boltStr}
              strokeWidth={selectedPart === 'bolts' ? 2.1 : 1.1}
            />
          </g>
        );
      })}
      </g>

      {/* Outer Flange Dia (Do) dimension line on right */}
      <line x1={cx + wLh + wShaftExt + 16} y1={cy - rOut} x2={cx + wLh + wShaftExt + 16} y2={cy + rOut} stroke={dimColor} strokeWidth="0.9" markerStart={`url(#${markerId})`} markerEnd={`url(#${markerId})`} />
      <line x1={cx + wTf + wShroud} y1={cy - rOut} x2={cx + wLh + wShaftExt + 20} y2={cy - rOut} stroke={dimColor} strokeWidth="0.5" strokeDasharray="2,2" />
      <line x1={cx + wTf + wShroud} y1={cy + rOut} x2={cx + wLh + wShaftExt + 20} y2={cy + rOut} stroke={dimColor} strokeWidth="0.5" strokeDasharray="2,2" />
      <text x={cx + wLh + wShaftExt + 22} y={cy + 3} fill={dimColor} fontSize="8.5" fontFamily="var(--font-mono)" fontWeight="600">
        {`Ø${Do}`}
      </text>

      {/* Shaft Dia (d) dimension on left */}
      <line x1={cx - wLh - wShaftExt - 14} y1={cy - rShaft} x2={cx - wLh - wShaftExt - 14} y2={cy + rShaft} stroke={dimColor} strokeWidth="0.9" markerStart={`url(#${markerId})`} markerEnd={`url(#${markerId})`} />
      <text x={cx - wLh - wShaftExt - 18} y={cy + 3} textAnchor="end" fill={dimColor} fontSize="8.5" fontFamily="var(--font-mono)" fontWeight="600">
        {`Ø${d}`}
      </text>

      {/* Bottom dimension summary strip */}
      <line x1={cx - wLh} y1={240} x2={cx} y2={240} stroke={dimColor} strokeWidth="0.9" markerStart={`url(#${markerId})`} markerEnd={`url(#${markerId})`} />
      <line x1={cx - wLh} y1={cy + rHub} x2={cx - wLh} y2={244} stroke={dimColor} strokeWidth="0.4" strokeDasharray="2,2" />
      <text x={cx - wLh / 2} y={251} textAnchor="middle" fill={dimColor} fontSize="8.5" fontFamily="var(--font-mono)">
        {`lh=${lh}`}
      </text>
      <line x1={cx} y1={240} x2={cx + wTf} y2={240} stroke={dimColor} strokeWidth="0.9" />
      <text x={cx + wTf + 18} y={251} textAnchor="middle" fill={dimColor} fontSize="8.5" fontFamily="var(--font-mono)">
        {`tf=${tf}`}
      </text>

      <text x="12" y="264" fill={txtColor} fontSize="8" fontFamily="var(--font-mono)">
        {`dh=${dh} · Dbc=${Dbc} · ts=${ts} · d−t₁=${(d - activeKey.t1).toFixed(1)} · d+t₂=${(d + activeKey.t2).toFixed(1)} mm`}
      </text>

      {/* GD&T Feature Control Frames & ISO Fit Callout */}
      <g fontFamily="var(--font-mono)" fontSize="7.4">
        {/* Datum A triangle & frame on left shaft axis */}
        <line x1="28" y1={cy} x2="28" y2={cy + 20} stroke={dimColor} strokeWidth="0.9" />
        <polygon points={`24,${cy} 32,${cy} 28,${cy + 5}`} fill={dimColor} />
        <rect x="20" y={cy + 20} width="16" height="12" fill={bg} stroke={dimColor} strokeWidth="0.9" />
        <text x="28" y={cy + 28.5} textAnchor="middle" fill={dimColor} fontWeight="700">A</text>

        {/* Perpendicularity frame on flange mating face */}
        <line x1={cx} y1={cy - rOut} x2={cx + 28} y2="36" stroke={dimColor} strokeWidth="0.7" />
        <rect x={cx + 28} y="27" width="66" height="13" fill={bg} stroke={dimColor} strokeWidth="0.85" />
        <line x1={cx + 42} y1="27" x2={cx + 42} y2="40" stroke={dimColor} strokeWidth="0.7" />
        <line x1={cx + 76} y1="27" x2={cx + 76} y2="40" stroke={dimColor} strokeWidth="0.7" />
        <text x={cx + 35} y="36" textAnchor="middle" fill={dimColor}>⊥</text>
        <text x={cx + 59} y="36" textAnchor="middle" fill={txtColor}>0.02</text>
        <text x={cx + 85} y="36" textAnchor="middle" fill={dimColor} fontWeight="700">A</text>

        {/* Circular runout frame for pilot spigot */}
        <line x1={cx - wSpigot} y1={cy - rSpigot} x2="48" y2="36" stroke={dimColor} strokeWidth="0.7" />
        <rect x="12" y="27" width="66" height="13" fill={bg} stroke={dimColor} strokeWidth="0.85" />
        <line x1="26" y1="27" x2="26" y2="40" stroke={dimColor} strokeWidth="0.7" />
        <line x1="60" y1="27" x2="60" y2="40" stroke={dimColor} strokeWidth="0.7" />
        <text x="19" y="36" textAnchor="middle" fill={dimColor}>↗</text>
        <text x="43" y="36" textAnchor="middle" fill={txtColor}>0.03</text>
        <text x="69" y="36" textAnchor="middle" fill={dimColor} fontWeight="700">A</text>

        {/* Shaft-hub ISO fit & Ra finish tag */}
        {fit && (
          <text x="12" y="51" fill={printMode ? '#0f172a' : '#f3dc97'} fontSize="7.4" fontWeight="700">
            {`Fit: Ø${d} ${fit.fitId} (${fit.minClearanceUm >= 0 ? '+' : ''}${fit.minClearanceUm}/${fit.maxClearanceUm >= 0 ? '+' : ''}${fit.maxClearanceUm} µm)${surfaceRaUm ? ` · Ra ${surfaceRaUm}` : ''}`}
          </text>
        )}
      </g>

      {useHeat && (
        <g fontFamily="var(--font-mono)" fontSize="6.6">
          <rect x="358" y="29" width="110" height="8" rx="1" fill="url(#stress-heat-grad)" stroke="#334155" strokeWidth="0.7" />
          <text x="358" y="45" fill="#7dffb0">0%</text>
          <text x="413" y="45" textAnchor="middle" fill="#f5c424">75%</text>
          <text x="468" y="45" textAnchor="end" fill="#f87171">100%+ UTIL</text>
        </g>
      )}

      {res.overallStatus === 'FAULT' && powered && (
        <text x="468" y="264" textAnchor="end" fill="#f87171" fontSize="8.5" fontFamily="var(--font-mono)" fontWeight="700">
          ! OVERLOAD / CHECK RED ZONES
        </text>
      )}
    </svg>
  );
}

/** End View showing bolt circle Dbc, protective shroud rim, keyway, wrench clearance circles & collision highlights */
export function CouplingEndViewSvg({
  geometry,
  res,
  powered = true,
  printMode = false,
  keyFitId,
  heatmapMode = false,
  selectedPart = null,
  onSelectPart,
}: {
  geometry: CouplingGeometry;
  res: AnalysisResult;
  powered?: boolean;
  printMode?: boolean;
  keyFitId?: string;
  heatmapMode?: boolean;
  selectedPart?: CadPartId;
  onSelectPart?: (part: CadPartId) => void;
}) {
  const { d, dh, Dbc, Do, ts, n, db } = geometry;
  const { activeKey, boltSpec } = res;
  const interactive = !printMode && typeof onSelectPart === 'function';
  const useHeat = heatmapMode && !printMode;
  const togglePart = (part: CadPartId) => {
    if (!interactive || !onSelectPart) return;
    onSelectPart(selectedPart === part ? null : part);
  };
  const partProps = (part: Exclude<CadPartId, null>, label: string) =>
    interactive
      ? {
          role: 'button' as const,
          tabIndex: 0,
          'aria-label': `Inspect ${label}`,
          style: { cursor: 'pointer' },
          onClick: (e: React.MouseEvent) => {
            e.stopPropagation();
            togglePart(part);
          },
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              togglePart(part);
            }
          },
        }
      : {};

  const s = 176 / Math.max(Do, Dbc + 2.6 * db, dh + 16);
  const cx = 148;
  const cy = 138;

  const rOut = (Do / 2) * s;
  const rShroudIn = Math.max((dh / 2) * s + 6, ((Do - 2 * ts) / 2) * s);
  const rBolt = (Dbc / 2) * s;
  const rHub = (dh / 2) * s;
  const rShaft = (d / 2) * s;
  const rBoltHole = Math.max(3.5, (db / 2) * s);
  const rWrench = Math.max(6, (boltSpec.acrossFlats * 0.72) * s);

  const bg = printMode ? '#ffffff' : '#081410';
  const gridColor = printMode ? '#e2e8f0' : '#102920';
  const txtColor = printMode ? '#0f172a' : '#d9d4c2';
  const dimColor = printMode ? '#334155' : '#6ee7b7';

  const hasHubCollision = res.geometryChecks.find((g) => g.id === 'bolt-hub')?.status === 'FAULT';
  const hasPitchCollision = res.geometryChecks.find((g) => g.id === 'bolt-pitch')?.status === 'FAULT';
  const hasShroudCollision = res.geometryChecks.find((g) => g.id === 'bolt-shroud')?.status === 'FAULT';
  const hasAnyCollision = hasHubCollision || hasPitchCollision || hasShroudCollision;

  const hubStatus: StatusLevel =
    res.hubStress.status === 'FAULT' || res.flangeStress.status === 'FAULT'
      ? 'FAULT'
      : res.hubStress.status === 'WARN' || res.flangeStress.status === 'WARN'
        ? 'WARN'
        : 'SAFE';
  const flangeUtil = Math.max(res.flangeStress.utilizationPct, res.boltCrushStress.utilizationPct);
  const keyUtil = Math.max(res.keyShearStress.utilizationPct, res.keyCrushStress.utilizationPct);

  return (
    <svg
      viewBox="0 0 296 272"
      className="w-full h-auto block rounded-[2px]"
      style={{ backgroundColor: bg, border: printMode ? '1px solid #94a3b8' : '2px solid #2b3833' }}
      aria-label="Bolt-circle end view schematic with clearance circles and keyway"
    >
      {Array.from({ length: 10 }).map((_, i) => (
        <line key={`vx-${i}`} x1={i * 32} y1={0} x2={i * 32} y2={272} stroke={gridColor} strokeWidth="0.6" />
      ))}
      {Array.from({ length: 9 }).map((_, i) => (
        <line key={`hy-${i}`} x1={0} y1={i * 32} x2={296} y2={i * 32} stroke={gridColor} strokeWidth="0.6" />
      ))}

      <text x="10" y="18" fill={txtColor} fontSize="10" fontFamily="var(--font-mono)" fontWeight="700">
        END VIEW · BOLT CIRCLE
      </text>
      <text x="286" y="18" textAnchor="end" fill={dimColor} fontSize="9" fontFamily="var(--font-mono)">
        {`${n}×M${db}`}
      </text>

      <line x1={cx - rOut - 14} y1={cy} x2={cx + rOut + 14} y2={cy} stroke={printMode ? '#94a3b8' : '#4a5a54'} strokeWidth="0.8" strokeDasharray="8,3,2,3" />
      <line x1={cx} y1={cy - rOut - 14} x2={cx} y2={cy + rOut + 14} stroke={printMode ? '#94a3b8' : '#4a5a54'} strokeWidth="0.8" strokeDasharray="8,3,2,3" />

      {/* Outer Flange & Protective Rim Shroud (clickable Flange) */}
      <g {...partProps('flange', 'Flange Web & Bearing')}>
        <circle
          cx={cx}
          cy={cy}
          r={rOut}
          fill={
            printMode
              ? '#e2e8f0'
              : useHeat
                ? heatmapColor(flangeUtil, powered).fill
                : zoneFill(hubStatus, powered, '#1f2a26')
          }
          stroke={
            printMode
              ? '#0f172a'
              : selectedPart === 'flange'
                ? '#ffffff'
                : hasShroudCollision
                  ? '#f87171'
                  : useHeat
                    ? heatmapColor(flangeUtil, powered).stroke
                    : zoneStroke(hubStatus, powered, '#8fa39a')
          }
          strokeWidth={selectedPart === 'flange' || hasShroudCollision ? 2.4 : 1.6}
        />
        <circle
          cx={cx}
          cy={cy}
          r={rShroudIn}
          fill={
            printMode
              ? '#f8fafc'
              : useHeat
                ? heatmapColor(flangeUtil * 0.9, powered).fill
                : '#101815'
          }
          stroke={printMode ? '#475569' : hasShroudCollision ? '#f87171' : '#52635c'}
          strokeWidth="1.2"
          strokeDasharray={hasShroudCollision ? '4,2' : undefined}
        />
      </g>

      {/* Bolt Pitch Circle (Dbc) */}
      <circle
        cx={cx}
        cy={cy}
        r={rBolt}
        fill="none"
        stroke={hasAnyCollision ? '#f87171' : dimColor}
        strokeWidth="1"
        strokeDasharray="6,3"
        pointerEvents="none"
      />

      {/* Hub outer cylinder (clickable Hub) */}
      <circle
        cx={cx}
        cy={cy}
        r={rHub}
        fill={
          printMode
            ? '#cbd5e1'
            : useHeat
              ? heatmapColor(res.hubStress.utilizationPct, powered).fill
              : zoneFill(hubStatus, powered, '#273631')
        }
        stroke={
          printMode
            ? '#0f172a'
            : selectedPart === 'hub'
              ? '#ffffff'
              : hasHubCollision
                ? '#f87171'
                : useHeat
                  ? heatmapColor(res.hubStress.utilizationPct, powered).stroke
                  : zoneStroke(hubStatus, powered, '#a8b5af')
        }
        strokeWidth={selectedPart === 'hub' || hasHubCollision ? 2.4 : 1.4}
        {...partProps('hub', 'Hub')}
      />

      {/* Bore / Shaft (clickable Shaft) */}
      <circle
        cx={cx}
        cy={cy}
        r={rShaft}
        fill={
          printMode
            ? '#ffffff'
            : useHeat
              ? heatmapColor(res.shaftStress.utilizationPct, powered).fill
              : zoneFill(res.shaftStress.status, powered, '#0c1613')
        }
        stroke={
          printMode
            ? '#0f172a'
            : selectedPart === 'shaft'
              ? '#ffffff'
              : useHeat
                ? heatmapColor(res.shaftStress.utilizationPct, powered).stroke
                : zoneStroke(res.shaftStress.status, powered, '#6ee7b7')
        }
        strokeWidth={selectedPart === 'shaft' ? 2.4 : 1.5}
        {...partProps('shaft', 'Shaft')}
      />

      {/* Keyway at 12 o'clock (clickable Key) */}
      <rect
        x={cx - (activeKey.b * s) / 2}
        y={cy - rShaft - Math.max(2, activeKey.t2 * s)}
        width={Math.max(4, activeKey.b * s)}
        height={Math.max(4, activeKey.h * s)}
        fill={
          printMode
            ? '#fef3c7'
            : useHeat
              ? heatmapColor(keyUtil, powered).fill
              : zoneFill(res.keyShearStress.status, powered, '#5c4616')
        }
        stroke={
          printMode
            ? '#b45309'
            : selectedPart === 'key'
              ? '#ffffff'
              : useHeat
                ? heatmapColor(keyUtil, powered).stroke
                : zoneStroke(res.keyShearStress.status, powered, '#f3dc97')
        }
        strokeWidth={selectedPart === 'key' ? 2.2 : 1.2}
        {...partProps('key', 'DIN 6885-1 Key')}
      />

      {/* Bolts & Hex Socket Clearance Rings (clickable Bolts) */}
      <g {...partProps('bolts', 'Coupling Bolts')}>
      {Array.from({ length: n }).map((_, i) => {
        const ang = (i * 2 * Math.PI) / n - Math.PI / 2 + Math.PI / n;
        const bx = cx + rBolt * Math.cos(ang);
        const by = cy + rBolt * Math.sin(ang);

        const hexPts = Array.from({ length: 6 })
          .map((__, k) => {
            const ha = (k * Math.PI) / 3 + ang;
            return `${(bx + rBoltHole * 1.25 * Math.cos(ha)).toFixed(1)},${(by + rBoltHole * 1.25 * Math.sin(ha)).toFixed(1)}`;
          })
          .join(' ');

        return (
          <g key={i}>
            <circle
              cx={bx}
              cy={by}
              r={rWrench}
              fill={hasAnyCollision ? 'rgba(239,68,68,0.18)' : 'rgba(110,231,183,0.06)'}
              stroke={hasAnyCollision ? '#f87171' : dimColor}
              strokeWidth="0.9"
              strokeDasharray="2.5,2"
            />
            <polygon
              points={hexPts}
              fill={
                printMode
                  ? '#64748b'
                  : useHeat
                    ? heatmapColor(res.boltShearStress.utilizationPct, powered).fill
                    : zoneFill(res.boltShearStress.status, powered, '#4a5752')
              }
              stroke={
                printMode
                  ? '#0f172a'
                  : selectedPart === 'bolts'
                    ? '#ffffff'
                    : useHeat
                      ? heatmapColor(res.boltShearStress.utilizationPct, powered).stroke
                      : zoneStroke(res.boltShearStress.status, powered, '#e5e7eb')
              }
              strokeWidth={selectedPart === 'bolts' ? 2.1 : 1.1}
            />
            <circle cx={bx} cy={by} r={rBoltHole * 0.55} fill={printMode ? '#e2e8f0' : '#0f1714'} opacity="0.55" />
          </g>
        );
      })}
      </g>

      {/* Bolt-circle true position GD&T control frame & keyway fit */}
      <g fontFamily="var(--font-mono)" fontSize="7.2">
        <rect x="10" y="26" width="76" height="13" fill={bg} stroke={dimColor} strokeWidth="0.85" />
        <line x1="24" y1="26" x2="24" y2="39" stroke={dimColor} strokeWidth="0.7" />
        <line x1="68" y1="26" x2="68" y2="39" stroke={dimColor} strokeWidth="0.7" />
        <text x="17" y="35" textAnchor="middle" fill={dimColor}>⌖</text>
        <text x="46" y="35" textAnchor="middle" fill={txtColor}>Ø0.10</text>
        <text x="77" y="35" textAnchor="middle" fill={dimColor} fontWeight="700">A</text>
        {keyFitId && (
          <text x="286" y="35" textAnchor="end" fill={printMode ? '#0f172a' : '#f3dc97'} fontSize="7.2" fontWeight="700">
            {`Key ${keyFitId}`}
          </text>
        )}
      </g>

      <text x="10" y="252" fill={dimColor} fontSize="8.2" fontFamily="var(--font-mono)">
        {`Dbc=${Dbc} · Do=${Do} · Pitch=${(Dbc * Math.sin(Math.PI / n)).toFixed(1)} mm`}
      </text>
      <text
        x="10"
        y="264"
        fill={hasAnyCollision ? '#f87171' : printMode ? '#047857' : '#5cf2b9'}
        fontSize="8.2"
        fontFamily="var(--font-mono)"
        fontWeight="700"
      >
        {hasAnyCollision ? '! CLEARANCE COLLISION DETECTED' : '✓ Dashed rings: wrench clearance'}
      </text>
    </svg>
  );
}
