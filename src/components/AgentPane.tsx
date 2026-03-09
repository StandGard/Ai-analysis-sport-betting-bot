/**
 * BS-MASM: AgentPane Component
 * Individual agent monitoring pane with:
 *   - 16:9 video feed container with Canvas bounding box overlay
 *   - Vertical profit sparkline (left edge)
 *   - Scrolling monochrome terminal log (bottom)
 *   - Live metrics HUD (top bar)
 *   - Market line EV display
 */

import { useRef, useEffect, useCallback, memo } from 'react';
import { AgentState, AgentID, BoundingBox, AGENT_CONFIGS, LogLevel } from '../types/agent';

// ─── Sub-components ───────────────────────────────────────────────────────────

interface MetricsHUDProps {
  state: AgentState;
}

const MetricsHUD = memo(({ state }: MetricsHUDProps) => {
  const cfg = AGENT_CONFIGS[state.id];
  const { metrics, currentSignal, status } = state;

  const evColor = metrics.sessionEV >= 0 ? 'text-neon-green' : 'text-red-500';
  const evSign = metrics.sessionEV >= 0 ? '+' : '';
  const deltaColor = metrics.evDelta >= 0 ? 'text-neon-green' : 'text-red-400';

  const statusColors: Record<string, string> = {
    ACTIVE: 'text-neon-green',
    SCANNING: 'text-yellow-400',
    STANDBY: 'text-gray-500',
    ERROR: 'text-red-500',
  };

  const signalColors: Record<string, string> = {
    STRONG_BUY: 'text-neon-green bg-neon-green/10 border-neon-green/40',
    BUY: 'text-green-400 bg-green-400/10 border-green-400/30',
    NEUTRAL: 'text-gray-400 bg-gray-400/10 border-gray-400/20',
    SELL: 'text-orange-400 bg-orange-400/10 border-orange-400/30',
    STRONG_SELL: 'text-red-500 bg-red-500/10 border-red-500/40',
  };

  return (
    <div className="flex items-center justify-between px-2 py-1 border-b border-bs-border bg-bs-dim">
      {/* Agent ID + Sport */}
      <div className="flex items-center gap-2">
        <span
          className="font-mono font-bold text-sm tracking-widest"
          style={{ color: cfg.color, textShadow: `0 0 8px ${cfg.color}` }}
        >
          {state.id}
        </span>
        <span className="font-mono text-xs text-gray-600">|</span>
        <span className="font-mono text-xs text-gray-500">{state.sport}</span>
        <span className="font-mono text-xs text-gray-600">|</span>
        <span className={`font-mono text-xs font-semibold ${statusColors[status]}`}>
          {status}
          {status === 'ACTIVE' && (
            <span className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-neon-green animate-ping" />
          )}
        </span>
      </div>

      {/* Center: EV + Delta */}
      <div className="flex items-center gap-3">
        <div className="text-center">
          <div className={`font-mono text-sm font-bold ${evColor}`}>
            {evSign}${metrics.sessionEV.toFixed(2)}
          </div>
          <div className="font-mono text-[9px] text-gray-600">SESSION EV</div>
        </div>
        <div className="text-center">
          <div className={`font-mono text-xs font-bold ${deltaColor}`}>
            {metrics.evDelta >= 0 ? '▲' : '▼'} ${Math.abs(metrics.evDelta).toFixed(2)}
          </div>
          <div className="font-mono text-[9px] text-gray-600">Δ EV</div>
        </div>
        <div className="text-center">
          <div className="font-mono text-xs text-gray-300 font-bold">
            {(metrics.bestEdge >= 0 ? '+' : '')}{metrics.bestEdge.toFixed(1)}%
          </div>
          <div className="font-mono text-[9px] text-gray-600">EDGE</div>
        </div>
      </div>

      {/* Right: Signal + metrics */}
      <div className="flex items-center gap-2">
        <div className="text-right">
          <div className="font-mono text-[10px] text-gray-500">
            σ={metrics.impliedVol.toFixed(3)} T={metrics.timeToEvent.toFixed(2)}
          </div>
          <div className="font-mono text-[10px] text-gray-500">
            {metrics.fps.toFixed(0)}fps | {metrics.inferenceMs.toFixed(0)}ms | {metrics.activeTracks}trk
          </div>
        </div>
        {currentSignal && (
          <div className={`font-mono text-[10px] font-bold px-1.5 py-0.5 border rounded ${signalColors[currentSignal]}`}>
            {currentSignal}
          </div>
        )}
      </div>
    </div>
  );
});
MetricsHUD.displayName = 'MetricsHUD';

// ─── Sparkline ────────────────────────────────────────────────────────────────

interface SparklineProps {
  data: Array<{ timestamp: number; value: number }>;
  agentId: AgentID;
  width: number;
  height: number;
}

const Sparkline = memo(({ data, agentId, width, height }: SparklineProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cfg = AGENT_CONFIGS[agentId];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || data.length < 2) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    const values = data.map(d => d.value);
    const minV = Math.min(...values);
    const maxV = Math.max(...values);
    const range = maxV - minV || 1;

    const toX = (_: number, i: number) => (i / (data.length - 1)) * width;
    const toY = (v: number) => height - ((v - minV) / range) * (height - 4) - 2;

    // Zero line
    const zeroY = toY(0);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 0.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(0, zeroY);
    ctx.lineTo(width, zeroY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Gradient fill
    const lastVal = values[values.length - 1];
    const isPositive = lastVal >= 0;
    const lineColor = isPositive ? '#39FF14' : '#FF4444';

    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, isPositive ? 'rgba(57,255,20,0.3)' : 'rgba(255,68,68,0.3)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');

    // Fill path
    ctx.beginPath();
    ctx.moveTo(toX(values[0], 0), toY(values[0]));
    for (let i = 1; i < data.length; i++) {
      ctx.lineTo(toX(values[i], i), toY(values[i]));
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // Line
    ctx.beginPath();
    ctx.moveTo(toX(values[0], 0), toY(values[0]));
    for (let i = 1; i < data.length; i++) {
      ctx.lineTo(toX(values[i], i), toY(values[i]));
    }
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = lineColor;
    ctx.shadowBlur = 4;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Current value dot
    const lastX = toX(values[values.length - 1], data.length - 1);
    const lastY = toY(values[values.length - 1]);
    ctx.beginPath();
    ctx.arc(lastX, lastY, 3, 0, Math.PI * 2);
    ctx.fillStyle = lineColor;
    ctx.shadowColor = lineColor;
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;

  }, [data, agentId, width, height, cfg]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      className="block"
    />
  );
});
Sparkline.displayName = 'Sparkline';

// ─── Video Feed + Canvas Overlay ──────────────────────────────────────────────

interface VideoFeedProps {
  agentId: AgentID;
  boundingBoxes: BoundingBox[];
}

const VideoFeed = memo(({ agentId, boundingBoxes }: VideoFeedProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number>(0);
  const cfg = AGENT_CONFIGS[agentId];

  // Sport-specific background renders
  const drawSportBackground = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, w, h);

      if (agentId === 'NERVE') {
        // Tennis court lines
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1;
        // Baseline
        ctx.beginPath(); ctx.moveTo(w * 0.05, h * 0.1); ctx.lineTo(w * 0.95, h * 0.1); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w * 0.05, h * 0.9); ctx.lineTo(w * 0.95, h * 0.9); ctx.stroke();
        // Sidelines
        ctx.beginPath(); ctx.moveTo(w * 0.05, h * 0.1); ctx.lineTo(w * 0.05, h * 0.9); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w * 0.95, h * 0.1); ctx.lineTo(w * 0.95, h * 0.9); ctx.stroke();
        // Net
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(w * 0.05, h * 0.5); ctx.lineTo(w * 0.95, h * 0.5); ctx.stroke();
        // Service boxes
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.1); ctx.lineTo(w * 0.5, h * 0.9); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w * 0.05, h * 0.3); ctx.lineTo(w * 0.95, h * 0.3); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w * 0.05, h * 0.7); ctx.lineTo(w * 0.95, h * 0.7); ctx.stroke();
      } else if (agentId === 'PHANTOM') {
        // Basketball court
        ctx.strokeStyle = 'rgba(255,140,0,0.12)';
        ctx.lineWidth = 1.5;
        // Three point arc
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.92, w * 0.42, Math.PI, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.08, w * 0.42, 0, Math.PI);
        ctx.stroke();
        // Paint
        ctx.strokeStyle = 'rgba(255,140,0,0.1)';
        ctx.strokeRect(w * 0.35, h * 0.72, w * 0.3, h * 0.25);
        ctx.strokeRect(w * 0.35, h * 0.03, w * 0.3, h * 0.25);
        // Center circle
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, w * 0.08, 0, Math.PI * 2);
        ctx.stroke();
        // Half court
        ctx.strokeStyle = 'rgba(255,140,0,0.08)';
        ctx.beginPath(); ctx.moveTo(0, h * 0.5); ctx.lineTo(w, h * 0.5); ctx.stroke();
      } else if (agentId === 'FROST') {
        // Hockey rink
        ctx.strokeStyle = 'rgba(0,207,255,0.1)';
        ctx.lineWidth = 1;
        // Rink outline (rounded rect)
        const r = w * 0.08;
        ctx.beginPath();
        ctx.moveTo(r, 0); ctx.lineTo(w - r, 0);
        ctx.arcTo(w, 0, w, r, r);
        ctx.lineTo(w, h - r);
        ctx.arcTo(w, h, w - r, h, r);
        ctx.lineTo(r, h);
        ctx.arcTo(0, h, 0, h - r, r);
        ctx.lineTo(0, r);
        ctx.arcTo(0, 0, r, 0, r);
        ctx.stroke();
        // Blue lines
        ctx.strokeStyle = 'rgba(0,207,255,0.2)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, h * 0.33); ctx.lineTo(w, h * 0.33); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, h * 0.67); ctx.lineTo(w, h * 0.67); ctx.stroke();
        // Red center line
        ctx.strokeStyle = 'rgba(255,50,50,0.2)';
        ctx.beginPath(); ctx.moveTo(0, h * 0.5); ctx.lineTo(w, h * 0.5); ctx.stroke();
        // Face-off circles
        ctx.strokeStyle = 'rgba(0,207,255,0.12)';
        ctx.lineWidth = 1;
        [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]].forEach(([cx, cy]) => {
          ctx.beginPath();
          ctx.arc(w * cx, h * cy, w * 0.08, 0, Math.PI * 2);
          ctx.stroke();
        });
        // Goal creases
        ctx.strokeStyle = 'rgba(0,207,255,0.25)';
        ctx.strokeRect(w * 0.4, h * 0.02, w * 0.2, h * 0.06);
        ctx.strokeRect(w * 0.4, h * 0.92, w * 0.2, h * 0.06);
      } else {
        // Soccer pitch
        ctx.strokeStyle = 'rgba(255,215,0,0.09)';
        ctx.lineWidth = 1;
        // Pitch outline
        ctx.strokeRect(w * 0.03, h * 0.05, w * 0.94, h * 0.9);
        // Center line
        ctx.beginPath(); ctx.moveTo(w * 0.03, h * 0.5); ctx.lineTo(w * 0.97, h * 0.5); ctx.stroke();
        // Center circle
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, w * 0.1, 0, Math.PI * 2);
        ctx.stroke();
        // Penalty areas
        ctx.strokeRect(w * 0.25, h * 0.05, w * 0.5, h * 0.18);
        ctx.strokeRect(w * 0.25, h * 0.77, w * 0.5, h * 0.18);
        // Goal boxes
        ctx.strokeStyle = 'rgba(255,215,0,0.15)';
        ctx.strokeRect(w * 0.38, h * 0.05, w * 0.24, h * 0.08);
        ctx.strokeRect(w * 0.38, h * 0.87, w * 0.24, h * 0.08);
        // Goals
        ctx.strokeStyle = 'rgba(255,215,0,0.3)';
        ctx.strokeRect(w * 0.44, h * 0.01, w * 0.12, h * 0.04);
        ctx.strokeRect(w * 0.44, h * 0.95, w * 0.12, h * 0.04);
      }
    },
    [agentId]
  );

  const drawBoundingBoxes = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, boxes: BoundingBox[]) => {
      boxes.forEach(box => {
        const bx = box.x * w;
        const by = box.y * h;
        const bw = box.width * w;
        const bh = box.height * h;

        // Corner bracket style (not full rect)
        const cornerLen = Math.min(bw, bh) * 0.3;
        ctx.strokeStyle = box.color;
        ctx.lineWidth = 1.5;
        ctx.shadowColor = box.color;
        ctx.shadowBlur = 6;

        // Top-left
        ctx.beginPath();
        ctx.moveTo(bx, by + cornerLen); ctx.lineTo(bx, by); ctx.lineTo(bx + cornerLen, by);
        ctx.stroke();
        // Top-right
        ctx.beginPath();
        ctx.moveTo(bx + bw - cornerLen, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + cornerLen);
        ctx.stroke();
        // Bottom-left
        ctx.beginPath();
        ctx.moveTo(bx, by + bh - cornerLen); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + cornerLen, by + bh);
        ctx.stroke();
        // Bottom-right
        ctx.beginPath();
        ctx.moveTo(bx + bw - cornerLen, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by + bh - cornerLen);
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Label badge
        const label = `${box.label} ${(box.confidence * 100).toFixed(0)}%`;
        ctx.font = '9px JetBrains Mono, monospace';
        const textW = ctx.measureText(label).width + 6;
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(bx, by - 14, textW, 13);
        ctx.fillStyle = box.color;
        ctx.fillText(label, bx + 3, by - 3);

        // Track ID
        ctx.font = '8px monospace';
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fillText(`#${box.trackId}`, bx + bw - 18, by + bh - 3);

        // Velocity vector for ball/puck
        if (box.velocity && (box.label === 'BALL' || box.label === 'PUCK')) {
          const cx = bx + bw / 2;
          const cy = by + bh / 2;
          const vx = box.velocity.dx * w * 8;
          const vy = box.velocity.dy * h * 8;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + vx, cy + vy);
          ctx.strokeStyle = 'rgba(255,255,255,0.6)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([2, 2]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      });
    },
    []
  );

  // Scanline overlay effect
  const drawScanlines = useCallback((ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = 'rgba(0,0,0,0.03)';
    for (let y = 0; y < h; y += 3) {
      ctx.fillRect(0, y, w, 1);
    }
    // Vignette
    const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.9);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }, []);

  // Draw timestamp + inference overlay
  const drawHUD = useCallback((ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const ts = new Date().toISOString().slice(11, 23);
    ctx.font = '10px JetBrains Mono, monospace';

    // Top-right timestamp
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillText(`REC ● ${ts}`, w - 120, 14);

    // Bottom-left agent label
    ctx.fillStyle = `rgba(${cfg.color === '#FF007A' ? '255,0,122' : cfg.color === '#39FF14' ? '57,255,20' : cfg.color === '#00CFFF' ? '0,207,255' : '255,215,0'},0.7)`;
    ctx.font = 'bold 11px JetBrains Mono, monospace';
    ctx.fillText(`[${agentId}]`, 8, h - 8);

    // Top-left YOLO badge
    ctx.font = '9px monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillText('YOLOv11', 8, 14);
  }, [agentId, cfg.color]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const render = () => {
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      const dpr = window.devicePixelRatio || 1;

      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      drawSportBackground(ctx, w, h);
      drawBoundingBoxes(ctx, w, h, boundingBoxes);
      drawScanlines(ctx, w, h);
      drawHUD(ctx, w, h);

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [boundingBoxes, drawSportBackground, drawBoundingBoxes, drawScanlines, drawHUD]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full"
      style={{ imageRendering: 'pixelated' }}
    />
  );
});
VideoFeed.displayName = 'VideoFeed';

// ─── Terminal Log ─────────────────────────────────────────────────────────────

interface TerminalLogProps {
  logs: AgentState['logs'];
  agentId: AgentID;
}

const levelStyles: Record<LogLevel, string> = {
  INFO: 'text-gray-500',
  WARN: 'text-yellow-500',
  ALERT: 'text-orange-400',
  CRITICAL: 'text-red-500 font-bold',
  EV_SIGNAL: 'text-neon-green font-bold',
};

const levelPrefix: Record<LogLevel, string> = {
  INFO: '[INF]',
  WARN: '[WRN]',
  ALERT: '[ALT]',
  CRITICAL: '[CRT]',
  EV_SIGNAL: '[EV+]',
};

const TerminalLogPanel = memo(({ logs, agentId: _ }: TerminalLogProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [logs.length]);

  return (
    <div
      ref={scrollRef}
      className="font-mono text-[10px] leading-[1.4] overflow-y-auto overflow-x-hidden h-full bg-bs-black/80 px-2 py-1"
      style={{ scrollbarWidth: 'thin' }}
    >
      {logs.map(log => (
        <div key={log.id} className="flex gap-1.5 items-baseline animate-data-stream">
          <span className="text-gray-700 shrink-0 tabular-nums">{log.timestamp}</span>
          <span className={`shrink-0 ${levelStyles[log.level]}`}>{levelPrefix[log.level]}</span>
          <span className="text-gray-400 break-all">{log.message}</span>
        </div>
      ))}
    </div>
  );
});
TerminalLogPanel.displayName = 'TerminalLogPanel';

// ─── Market Lines ─────────────────────────────────────────────────────────────

interface MarketLinesProps {
  state: AgentState;
}

const MarketLinesPanel = memo(({ state }: MarketLinesProps) => {
  const cfg = AGENT_CONFIGS[state.id];
  return (
    <div className="flex flex-col gap-0.5 px-2 py-1 border-t border-bs-border bg-bs-dim">
      {state.marketLines.map((line, i) => {
        const evColor = line.evAdjusted >= 0 ? 'text-neon-green' : 'text-red-400';
        const edgeColor = line.edge >= 3 ? 'text-neon-green' : line.edge >= 0 ? 'text-yellow-500' : 'text-red-400';
        const signalBg =
          line.signal === 'STRONG_BUY' ? 'bg-neon-green/20 text-neon-green border-neon-green/30'
            : line.signal === 'BUY' ? 'bg-green-500/10 text-green-400 border-green-500/20'
              : 'bg-gray-700/20 text-gray-500 border-gray-700/20';
        return (
          <div key={i} className="flex items-center justify-between gap-1 text-[9px] font-mono">
            <span className="text-gray-500 truncate max-w-[90px]">{line.outcome}</span>
            <span className="text-gray-400">{line.decimalOdds.toFixed(3)}</span>
            <span style={{ color: cfg.color }}>{(line.trueProbability * 100).toFixed(1)}%</span>
            <span className={edgeColor}>{line.edge >= 0 ? '+' : ''}{line.edge.toFixed(1)}%</span>
            <span className={`font-bold ${evColor}`}>{line.evAdjusted >= 0 ? '+' : ''}${line.evAdjusted.toFixed(2)}</span>
            <span className={`px-1 border rounded ${signalBg}`}>{line.signal.replace('_', ' ')}</span>
          </div>
        );
      })}
    </div>
  );
});
MarketLinesPanel.displayName = 'MarketLinesPanel';

// ─── Main AgentPane ───────────────────────────────────────────────────────────

interface AgentPaneProps {
  state: AgentState;
}

export const AgentPane = memo(({ state }: AgentPaneProps) => {
  const cfg = AGENT_CONFIGS[state.id];

  const borderColor =
    state.currentSignal === 'STRONG_BUY'
      ? '#39FF14'
      : state.currentSignal === 'BUY'
        ? '#7FFF00'
        : cfg.color;

  const borderGlow =
    state.currentSignal === 'STRONG_BUY'
      ? '0 0 12px rgba(57,255,20,0.4), inset 0 0 20px rgba(57,255,20,0.05)'
      : `0 0 6px ${cfg.color}22, inset 0 0 15px ${cfg.color}08`;

  return (
    <div
      className="flex flex-col h-full bg-bs-panel overflow-hidden"
      style={{
        border: `1px solid ${borderColor}33`,
        boxShadow: borderGlow,
      }}
    >
      {/* Top Metrics HUD */}
      <MetricsHUD state={state} />

      {/* Main body: sparkline + video + terminal */}
      <div className="flex flex-1 overflow-hidden min-h-0">

        {/* Left: Vertical Sparkline */}
        <div
          className="flex-none flex flex-col items-center justify-between bg-bs-black border-r py-1 px-0.5"
          style={{ width: 36, borderColor: `${cfg.color}22` }}
        >
          {/* EV label rotated */}
          <div
            className="font-mono text-[8px] font-bold tracking-widest"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', color: cfg.color, opacity: 0.7 }}
          >
            EV·P&L
          </div>

          {/* Sparkline rotated 90deg */}
          <div style={{ transform: 'rotate(180deg)', width: 28 }}>
            <Sparkline
              data={state.sparklineData}
              agentId={state.id}
              width={28}
              height={80}
            />
          </div>

          {/* Kelly fraction indicator */}
          <div className="flex flex-col items-center gap-0.5">
            <div
              className="font-mono text-[7px] text-center"
              style={{ color: cfg.color, opacity: 0.6 }}
            >
              K%
            </div>
            <div
              className="font-mono text-[9px] font-bold text-center"
              style={{ color: cfg.color }}
            >
              {((state.marketLines[0]?.kellyFraction ?? 0) * 100).toFixed(0)}
            </div>
          </div>
        </div>

        {/* Center: Video + Terminal stacked */}
        <div className="flex flex-col flex-1 overflow-hidden min-w-0">

          {/* Video feed (16:9 aspect ratio container) */}
          <div
            className="relative flex-none overflow-hidden bg-bs-black"
            style={{ aspectRatio: '16/9' }}
          >
            <VideoFeed
              agentId={state.id}
              boundingBoxes={state.boundingBoxes}
            />
          </div>

          {/* Market lines */}
          <MarketLinesPanel state={state} />

          {/* Terminal log — fills remaining space */}
          <div className="flex-1 overflow-hidden min-h-0 border-t" style={{ borderColor: `${cfg.color}18` }}>
            <TerminalLogPanel logs={state.logs} agentId={state.id} />
          </div>
        </div>
      </div>
    </div>
  );
});
AgentPane.displayName = 'AgentPane';

export default AgentPane;
