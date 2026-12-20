import React, { useEffect, useRef, useState } from 'react';
import type { MotorInputs } from '../engineering/data';
import type { AnalysisResult } from '../engineering/solver';

export type ScopeMode = 'torque-speed' | 'stress-sweep' | 'ac-waveforms';

export function Oscilloscope({
  motor,
  res,
  powered,
}: {
  motor: MotorInputs;
  res: AnalysisResult;
  powered: boolean;
}) {
  const [mode, setMode] = useState<ScopeMode>('torque-speed');
  const [hoverX, setHoverX] = useState<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(300, Math.floor(rect.width));
      const h = Math.max(220, Math.floor(rect.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Vintage P31 green phosphor CRT background with subtle radial bloom
      if (powered) {
        const bgGrad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.65);
        bgGrad.addColorStop(0, '#0c241b');
        bgGrad.addColorStop(0.75, '#071610');
        bgGrad.addColorStop(1, '#040d0a');
        ctx.fillStyle = bgGrad;
      } else {
        ctx.fillStyle = '#0d100f';
      }
      ctx.fillRect(0, 0, w, h);

      const padL = 58;
      const padR = 24;
      const padT = 28;
      const padB = 36;
      const pw = w - padL - padR;
      const ph = h - padT - padB;

      // Etched CRT reticle grid + center axis sub-ticks
      ctx.strokeStyle = powered ? 'rgba(92, 242, 185, 0.14)' : 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      const cols = 10;
      const rows = 6;
      for (let i = 0; i <= cols; i++) {
        const x = padL + (i / cols) * pw;
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + ph);
        ctx.stroke();
      }
      for (let j = 0; j <= rows; j++) {
        const y = padT + (j / rows) * ph;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + pw, y);
        ctx.stroke();
      }
      // Subtle center sub-tick cross
      if (powered) {
        ctx.strokeStyle = 'rgba(92, 242, 185, 0.25)';
        const midX = padL + pw / 2;
        const midY = padT + ph / 2;
        for (let i = 1; i < cols * 5; i++) {
          const tx = padL + (i / (cols * 5)) * pw;
          ctx.beginPath();
          ctx.moveTo(tx, midY - 3);
          ctx.lineTo(tx, midY + 3);
          ctx.stroke();
        }
        for (let j = 1; j < rows * 5; j++) {
          const ty = padT + (j / (rows * 5)) * ph;
          ctx.beginPath();
          ctx.moveTo(midX - 3, ty);
          ctx.lineTo(midX + 3, ty);
          ctx.stroke();
        }
      }

      ctx.strokeStyle = powered ? '#295746' : '#252b29';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(padL, padT, pw, ph);

      if (!powered) {
        ctx.fillStyle = '#5c6662';
        ctx.font = '600 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('CRT STANDBY · ENERGIZE MAIN BREAKER (I · ON)', w / 2, h / 2);
        return;
      }

      ctx.font = '10px "JetBrains Mono", monospace';

      if (mode === 'torque-speed') {
        const nMin = 300;
        const nMax = Math.max(3600, Math.ceil((res.speedRpm * 1.45) / 500) * 500);
        const maxT = Math.max(res.torqueDesignNm * 1.5, res.maxAllowableTorqueNm * 1.25, 100);

        const toX = (nVal: number) => padL + ((nVal - nMin) / (nMax - nMin)) * pw;
        const toY = (tVal: number) => padT + ph - Math.max(0, Math.min(1, tVal / maxT)) * ph;

        const yAllow = toY(res.maxAllowableTorqueNm);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
        ctx.fillRect(padL, padT, pw, Math.max(0, yAllow - padT));

        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(padL, yAllow);
        ctx.lineTo(padL + pw, yAllow);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#fca5a5';
        ctx.textAlign = 'left';
        ctx.fillText(`Allowable Limit (SF=${motor.targetSF.toFixed(1)}): ${res.maxAllowableTorqueNm.toFixed(0)} N·m`, padL + 6, Math.max(padT + 12, yAllow - 5));

        // Constant Power Hyperbola (phosphor green glow)
        ctx.save();
        ctx.strokeStyle = '#5cf2b9';
        ctx.lineWidth = 2.2;
        ctx.shadowColor = 'rgba(92, 242, 185, 0.65)';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const nVal = nMin + (i / 100) * (nMax - nMin);
          const tVal = (res.powerOutKw * 1000) / ((2 * Math.PI * nVal) / 60);
          const x = toX(nVal);
          const y = toY(tVal);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();

        // Design Torque Curve (amber)
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const nVal = nMin + (i / 100) * (nMax - nMin);
          const tVal = ((res.powerOutKw * 1000) / ((2 * Math.PI * nVal) / 60)) * motor.serviceFactor;
          const x = toX(nVal);
          const y = toY(tVal);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        const opX = toX(Math.max(nMin, Math.min(nMax, res.speedRpm)));
        const opYNom = toY(res.torqueNomNm);
        const opYDes = toY(res.torqueDesignNm);

        ctx.strokeStyle = 'rgba(233,228,211,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(opX, padT);
        ctx.lineTo(opX, padT + ph);
        ctx.stroke();

        ctx.fillStyle = '#5cf2b9';
        ctx.beginPath();
        ctx.arc(opX, opYNom, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = res.overallStatus === 'FAULT' ? '#ef4444' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(opX, opYDes, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#82bda6';
        ctx.textAlign = 'center';
        for (let i = 0; i <= 5; i++) {
          const nVal = nMin + (i / 5) * (nMax - nMin);
          ctx.fillText(`${nVal.toFixed(0)}`, padL + (i / 5) * pw, h - 15);
        }
        ctx.fillText('Shaft Speed N (rpm)', padL + pw / 2, h - 3);
        ctx.textAlign = 'right';
        for (let j = 0; j <= 4; j++) {
          const tVal = (j / 4) * maxT;
          ctx.fillText(`${tVal.toFixed(0)}`, padL - 7, padT + ph - (j / 4) * ph + 3);
        }
        ctx.textAlign = 'left';
        ctx.fillStyle = '#5cf2b9';
        ctx.fillText(`CH1 T_nom (${res.torqueNomNm.toFixed(1)} N·m)`, padL + 8, 17);
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(`CH2 T_design=Ks·T_nom (${res.torqueDesignNm.toFixed(1)} N·m)`, padL + 195, 17);

        if (hoverX !== null && hoverX >= padL && hoverX <= padL + pw) {
          const frac = (hoverX - padL) / pw;
          const probeN = nMin + frac * (nMax - nMin);
          const probeT = (res.powerOutKw * 1000) / ((2 * Math.PI * probeN) / 60);
          ctx.strokeStyle = 'rgba(243,220,151,0.55)';
          ctx.beginPath();
          ctx.moveTo(hoverX, padT);
          ctx.lineTo(hoverX, padT + ph);
          ctx.stroke();
          const label = `N=${probeN.toFixed(0)} rpm · Tnom=${probeT.toFixed(1)} N·m`;
          const bx = Math.min(padL + pw - 198, hoverX + 8);
          ctx.fillStyle = 'rgba(6, 19, 15, 0.94)';
          ctx.fillRect(bx, padT + 8, 192, 20);
          ctx.strokeStyle = '#d4a64a';
          ctx.strokeRect(bx, padT + 8, 192, 20);
          ctx.fillStyle = '#f3dc97';
          ctx.fillText(label, bx + 6, padT + 22);
        }
      } else if (mode === 'stress-sweep') {
        const maxPct = Math.max(150, Math.ceil((res.peakUtilizationPct * 1.45) / 50) * 50);
        const series = [
          { name: 'Shaft τ', pct: res.shaftStress.utilizationPct, color: '#5cf2b9' },
          { name: 'Key τ', pct: res.keyShearStress.utilizationPct, color: '#60a5fa' },
          { name: 'Key σc', pct: res.keyCrushStress.utilizationPct, color: '#c4b5fd' },
          { name: 'Hub/Flg', pct: Math.max(res.hubStress.utilizationPct, res.flangeStress.utilizationPct), color: '#fbbf24' },
          { name: 'Bolts τ', pct: res.boltShearStress.utilizationPct, color: '#fb7185' },
        ];

        const toX = (m: number) => padL + (m / 2.0) * pw;
        const toY = (pct: number) => padT + ph - Math.max(0, Math.min(1, pct / maxPct)) * ph;

        const y100 = toY(100);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.13)';
        ctx.fillRect(padL, padT, pw, Math.max(0, y100 - padT));
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(padL, y100);
        ctx.lineTo(padL + pw, y100);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#fca5a5';
        ctx.textAlign = 'left';
        ctx.fillText('100% Allowable Design Limit (target SF)', padL + 6, Math.max(padT + 12, y100 - 4));

        const x1 = toX(1.0);
        ctx.strokeStyle = 'rgba(233,228,211,0.4)';
        ctx.beginPath();
        ctx.moveTo(x1, padT);
        ctx.lineTo(x1, padT + ph);
        ctx.stroke();
        ctx.fillStyle = '#e9e4d3';
        ctx.textAlign = 'center';
        ctx.fillText('1.0× Td (Design)', x1, padT + 12);

        const legendStep = Math.min(112, pw / series.length);
        series.forEach((s, idx) => {
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(toX(0), toY(0));
          ctx.lineTo(toX(2.0), toY(s.pct * 2.0));
          ctx.stroke();

          ctx.fillStyle = s.color;
          ctx.textAlign = 'left';
          ctx.fillText(
            pw < 420 ? `${s.name.split(' ')[0]} ${s.pct.toFixed(0)}%` : `${s.name}: ${s.pct.toFixed(0)}%`,
            padL + 4 + idx * legendStep,
            17
          );
        });

        ctx.fillStyle = '#82bda6';
        ctx.textAlign = 'center';
        for (let i = 0; i <= 4; i++) {
          const mult = i * 0.5;
          ctx.fillText(`${mult.toFixed(1)}×`, padL + (i / 4) * pw, h - 15);
        }
        ctx.fillText('Torque Load Multiplier (× Design Torque Td)', padL + pw / 2, h - 3);
        ctx.textAlign = 'right';
        for (let j = 0; j <= 4; j++) {
          const val = (j / 4) * maxPct;
          ctx.fillText(`${val.toFixed(0)}%`, padL - 6, padT + ph - (j / 4) * ph + 3);
        }
      } else {
        const phiLag = Math.acos(Math.max(0.1, Math.min(1, motor.powerFactor)));
        const midY = padT + ph / 2;
        const ampV = ph * 0.36;
        const ampI = ph * 0.25;
        const cycles = 2.0;

        ctx.strokeStyle = 'rgba(233, 228, 211, 0.3)';
        ctx.beginPath();
        ctx.moveTo(padL, midY);
        ctx.lineTo(padL + pw, midY);
        ctx.stroke();

        const phaseColors = ['#5cf2b9', '#fbbf24', '#f87171'];
        const phaseLabels = ['L1 Va/Ia', 'L2 Vb/Ib', 'L3 Vc/Ic'];

        for (let p = 0; p < 3; p++) {
          const shift = (p * 2 * Math.PI) / 3;
          ctx.save();
          ctx.strokeStyle = phaseColors[p];
          ctx.lineWidth = 2;
          ctx.shadowColor = phaseColors[p];
          ctx.shadowBlur = 4;
          ctx.beginPath();
          for (let i = 0; i <= 140; i++) {
            const frac = i / 140;
            const x = padL + frac * pw;
            const ang = frac * cycles * 2 * Math.PI - shift - phaseRef.current;
            const y = midY - Math.sin(ang) * ampV;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = phaseColors[p];
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          for (let i = 0; i <= 140; i++) {
            const frac = i / 140;
            const x = padL + frac * pw;
            const ang = frac * cycles * 2 * Math.PI - shift - phiLag - phaseRef.current;
            const y = midY - Math.sin(ang) * ampI;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = phaseColors[p];
          ctx.textAlign = 'left';
          const phaseGap = pw < 480 ? 52 : 84;
          ctx.fillText(pw < 480 ? phaseLabels[p].split(' ')[0] : phaseLabels[p], padL + 6 + p * phaseGap, 17);
        }

        ctx.fillStyle = '#d9d4c2';
        ctx.textAlign = 'right';
        ctx.fillText(
          pw < 560
            ? `${motor.frequencyHz}Hz · cosφ=${motor.powerFactor.toFixed(2)}`
            : `f=${motor.frequencyHz} Hz · cosφ=${motor.powerFactor.toFixed(2)} · lag=${((phiLag * 180) / Math.PI).toFixed(1)}° · V_L=${motor.voltageV}V · I_L=${motor.currentA}A`,
          padL + pw,
          17
        );
        ctx.textAlign = 'center';
        ctx.fillStyle = '#82bda6';
        const periodMs = (1000 / Math.max(1, motor.frequencyHz)) * cycles;
        for (let i = 0; i <= 4; i++) {
          ctx.fillText(`${((i / 4) * periodMs).toFixed(1)} ms`, padL + (i / 4) * pw, h - 15);
        }
        ctx.fillText('Time Base (Solid = Line Voltage, Dashed = Lagging Phase Current)', padL + pw / 2, h - 3);
      }

      if (mode === 'ac-waveforms' && powered) {
        phaseRef.current += 0.032;
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, [mode, motor, res, powered, hoverX]);

  const tabs: { id: ScopeMode; label: string }[] = [
    { id: 'torque-speed', label: 'CH1 · Torque–Speed' },
    { id: 'stress-sweep', label: 'CH2 · Stress Sweep' },
    { id: 'ac-waveforms', label: 'CH3 · 3Φ AC Waves' },
  ];

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMode(t.id)}
              className={`px-3 py-1.5 text-[11px] font-mono rounded-[2px] whitespace-nowrap transition-colors cursor-pointer border ${
                mode === t.id
                  ? 'bg-[#d4a64a]/20 text-[#f3dc97] border-[#d4a64a] shadow-inner font-bold'
                  : 'bg-[#14181b] text-[#9fa59b] hover:text-[#e9e4d3] border-[#3a4146]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <span className="font-mono text-[10.5px] text-[#a1a49a]">
          {mode === 'torque-speed'
            ? 'Hover CRT trace to probe (N, Tnom)'
            : mode === 'stress-sweep'
              ? 'Peak component crosses 100% at max allowable torque'
              : `Live ${motor.frequencyHz} Hz sweep (${motor.poles}-pole motor)`}
        </span>
      </div>

      <div className="crt-bezel w-full h-[272px] rounded-[6px] overflow-hidden p-1">
        <canvas
          ref={canvasRef}
          className="w-full h-full block cursor-crosshair rounded-[4px]"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            setHoverX(e.clientX - rect.left);
          }}
          onMouseLeave={() => setHoverX(null)}
        />
      </div>
    </div>
  );
}
