/**
 * BS-MASM: useAgentStream
 * Custom React hook simulating live WebSocket data streams for each agent.
 *
 * In production, this connects to ws://localhost:8000/ws/{agentId}
 * For demo/dev, it generates realistic synthetic data mimicking:
 *   - YOLO v11 bounding box detections
 *   - Real-time EV fluctuations
 *   - Terminal log events
 *   - Profit sparkline updates
 */

import { useEffect, useRef, useCallback, useReducer } from 'react';
import {
  AgentID,
  AgentState,
  AgentMetrics,
  BoundingBox,
  MarketLine,
  TerminalLog,
  SparklinePoint,
  AGENT_CONFIGS,
  SignalType,
} from '../types/agent';
import { calculateEV, estimateImpliedVolatility } from '../utils/calculateEV';

// ─── Constants ───────────────────────────────────────────────────────────────

const MAX_LOGS = 80;
const MAX_SPARKLINE_POINTS = 120;
// Production WebSocket base URL — used when tryLiveConnection() is enabled
export const WS_BASE_URL = 'ws://localhost:8000/ws';
const SIMULATION_TICK_MS = 400;

// ─── Simulation Data Tables ───────────────────────────────────────────────────

const LOG_TEMPLATES: Record<AgentID, string[]> = {
  NERVE: [
    'SERVE velocity: {v}km/h detected — momentum shift PLAYER_A',
    'Double fault probability: {p}% — SELL signal on hold serve',
    'Backhand cross: tracking confidence {c}% — BALL ID#7',
    'Break point opportunity: EV+{ev} detected @ {odds}',
    'Momentum score: A={ma} B={mb} — δ={d} — edge forming',
    'Rally length: {r} shots — fatigue index rising PLAYER_B',
    'First serve %: {sp}% rolling avg — model updating',
    'Ace probability adjusted: {p}% — vol σ={vol}',
    'Game point: pressure index {pi} — BS signal STRONG_BUY',
    'Set completion: time_T={t} — recalibrating EVs',
  ],
  PHANTOM: [
    'Shot clock: {sc}s remaining — isolation play forming',
    'Player {id} — position delta: ({dx}, {dy}) → HOT ZONE',
    'Paint possession: {sec}s → foul prob {fp}% — EV+{ev}',
    '3PT attempt forming: shooter confidence {c}% — tracking',
    'Defensive gap: {g}ft exposed — fast break probability {p}%',
    'Box score delta: +{d} pts last 3min — momentum BUY',
    'Turnover cluster detected: {n} in 2min — opp shift',
    'Shot trajectory: arc {a}° — make probability {mp}%',
    'Lineup change detected: efficiency swing Δ{e}%',
    'Shot quality: {q}/10 — model EV update: {ev}',
  ],
  FROST: [
    'Puck velocity: {v}m/s → goal zone entry — pressure {p}%',
    'Goalie position: {gx},{gy} — gap {g}% — EV+{ev}',
    'Power play: {n}v{m} — historical rate {r}% — BUY signal',
    'Shot on goal: angle {a}° distance {d}ft — prob {p}%',
    'Zone time: {z}s sustained — momentum index {mi}',
    'Face-off win rate: {r}% rolling — adjusting priors',
    'Hit count: {h} — physicality index {pi} — vol spike',
    'Puck possession heat: zone={z} — attack pressure forming',
    'Defensive zone exit: {e}% success rate — counter risk',
    'Crease battle: {n} players — scramble probability {p}%',
  ],
  STAGE: [
    'Attack sequence: {n} passes → box entry — threat {t}%',
    'Offside trap: line at {y}m — {n} caught last 5min',
    'xG accumulation: {xg} — conversion model updating',
    'Press trigger: {p}% — pressing intensity {i}/10',
    'Shot on target: placement ({x},{y}) — GK dist {d}m',
    'Formation shift: {f1}→{f2} — space created flank {fl}',
    'Set piece: corner kick → aerial duel prob {p}%',
    'Transition speed: {v}m/s counter — {n} defenders back',
    'Ball possession: {pos}% 10min rolling — dominance index',
    'xT chain: value {xt} — dangerous entry probability {p}%',
  ],
};

// ─── Helper Utilities ─────────────────────────────────────────────────────────

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function randomInt(min: number, max: number): number {
  return Math.floor(randomBetween(min, max + 1));
}

function formatTimestamp(): string {
  const now = new Date();
  return `${now.getHours().toString().padStart(2, '0')}:${now
    .getMinutes()
    .toString()
    .padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}.${now
    .getMilliseconds()
    .toString()
    .padStart(3, '0')}`;
}

function fillTemplate(template: string): string {
  return template
    .replace(/{v}/g, randomInt(120, 230).toString())
    .replace(/{p}/g, randomInt(12, 88).toString())
    .replace(/{c}/g, randomInt(72, 98).toString())
    .replace(/{ev}/g, `+$${randomBetween(0.5, 8.5).toFixed(2)}`)
    .replace(/{odds}/g, randomBetween(1.5, 4.5).toFixed(2))
    .replace(/{ma}/g, randomInt(40, 85).toString())
    .replace(/{mb}/g, randomInt(40, 85).toString())
    .replace(/{d}/g, randomInt(1, 20).toString())
    .replace(/{r}/g, randomInt(3, 25).toString())
    .replace(/{sp}/g, randomInt(55, 78).toString())
    .replace(/{vol}/g, randomBetween(0.08, 0.35).toFixed(3))
    .replace(/{pi}/g, randomBetween(0.5, 9.8).toFixed(1))
    .replace(/{t}/g, randomBetween(0.1, 0.95).toFixed(2))
    .replace(/{sc}/g, randomInt(3, 24).toString())
    .replace(/{id}/g, `#${randomInt(1, 15)}`)
    .replace(/{dx}/g, randomInt(-5, 5).toString())
    .replace(/{dy}/g, randomInt(-5, 5).toString())
    .replace(/{sec}/g, randomInt(1, 8).toString())
    .replace(/{fp}/g, randomInt(15, 70).toString())
    .replace(/{g}/g, randomInt(1, 12).toString())
    .replace(/{n}/g, randomInt(1, 6).toString())
    .replace(/{mp}/g, randomInt(25, 75).toString())
    .replace(/{e}/g, randomBetween(-8, 12).toFixed(1))
    .replace(/{q}/g, randomInt(5, 10).toString())
    .replace(/{gx}/g, randomInt(20, 80).toString())
    .replace(/{gy}/g, randomInt(30, 70).toString())
    .replace(/{m}/g, randomInt(3, 5).toString())
    .replace(/{a}/g, randomInt(15, 75).toString())
    .replace(/{mi}/g, randomBetween(3, 9).toFixed(1))
    .replace(/{h}/g, randomInt(5, 35).toString())
    .replace(/{z}/g, randomInt(20, 55).toString())
    .replace(/{xg}/g, randomBetween(0.3, 3.2).toFixed(2))
    .replace(/{i}/g, randomInt(5, 10).toString())
    .replace(/{x}/g, randomInt(10, 90).toString())
    .replace(/{y}/g, randomInt(10, 90).toString())
    .replace(/{f1}/g, ['4-4-2', '4-3-3', '3-5-2', '4-2-3-1'][randomInt(0, 3)])
    .replace(/{f2}/g, ['4-4-2', '4-3-3', '3-5-2', '4-2-3-1'][randomInt(0, 3)])
    .replace(/{fl}/g, ['LEFT', 'RIGHT'][randomInt(0, 1)])
    .replace(/{pos}/g, randomInt(38, 72).toString())
    .replace(/{xt}/g, randomBetween(0.05, 0.45).toFixed(3))
    .replace(/{mp}/g, randomInt(25, 75).toString());
}

// ─── Bounding Box Generators ──────────────────────────────────────────────────

function generateTennisBBs(): BoundingBox[] {
  const cfg = AGENT_CONFIGS.NERVE;
  const boxes: BoundingBox[] = [];

  // Two players
  const playerAX = randomBetween(0.1, 0.4);
  const playerBX = randomBetween(0.55, 0.85);
  boxes.push(
    { id: 'p_a', x: playerAX, y: randomBetween(0.55, 0.75), width: 0.08, height: 0.18, label: 'PLAYER_A', confidence: randomBetween(0.88, 0.99), trackId: 1, color: cfg.color, velocity: { dx: randomBetween(-0.01, 0.01), dy: 0 } },
    { id: 'p_b', x: playerBX, y: randomBetween(0.2, 0.4), width: 0.08, height: 0.18, label: 'PLAYER_B', confidence: randomBetween(0.88, 0.99), trackId: 2, color: cfg.accentColor, velocity: { dx: randomBetween(-0.01, 0.01), dy: 0 } },
    { id: 'ball', x: randomBetween(0.2, 0.8), y: randomBetween(0.3, 0.7), width: 0.025, height: 0.025, label: 'BALL', confidence: randomBetween(0.75, 0.95), trackId: 3, color: '#FFFFFF', velocity: { dx: randomBetween(-0.04, 0.04), dy: randomBetween(-0.04, 0.04) } }
  );
  return boxes;
}

function generateNBABBs(): BoundingBox[] {
  const cfg = AGENT_CONFIGS.PHANTOM;
  const boxes: BoundingBox[] = [];
  const playerCount = randomInt(4, 8);
  for (let i = 0; i < playerCount; i++) {
    const isOffense = i < Math.floor(playerCount / 2);
    boxes.push({
      id: `nba_${i}`,
      x: randomBetween(0.05, 0.9),
      y: randomBetween(0.2, 0.85),
      width: randomBetween(0.06, 0.09),
      height: randomBetween(0.14, 0.2),
      label: isOffense ? `OFF_${i + 1}` : `DEF_${i + 1}`,
      confidence: randomBetween(0.82, 0.98),
      trackId: i + 10,
      color: isOffense ? cfg.color : cfg.accentColor,
      velocity: { dx: randomBetween(-0.02, 0.02), dy: randomBetween(-0.01, 0.01) },
    });
  }
  // Ball
  boxes.push({ id: 'nba_ball', x: randomBetween(0.1, 0.85), y: randomBetween(0.25, 0.8), width: 0.03, height: 0.03, label: 'BALL', confidence: randomBetween(0.8, 0.97), trackId: 99, color: '#FF8C00', velocity: { dx: randomBetween(-0.05, 0.05), dy: randomBetween(-0.05, 0.05) } });
  return boxes;
}

function generateNHLBBs(): BoundingBox[] {
  const cfg = AGENT_CONFIGS.FROST;
  const boxes: BoundingBox[] = [];
  const skaterCount = randomInt(4, 8);
  for (let i = 0; i < skaterCount; i++) {
    const isAttacker = i < Math.floor(skaterCount / 2);
    boxes.push({
      id: `nhl_${i}`,
      x: randomBetween(0.05, 0.9),
      y: randomBetween(0.15, 0.85),
      width: randomBetween(0.05, 0.08),
      height: randomBetween(0.1, 0.16),
      label: isAttacker ? `ATK_${i + 1}` : `DEF_${i + 1}`,
      confidence: randomBetween(0.78, 0.97),
      trackId: i + 20,
      color: isAttacker ? cfg.color : cfg.accentColor,
      velocity: { dx: randomBetween(-0.03, 0.03), dy: randomBetween(-0.02, 0.02) },
    });
  }
  // Puck
  boxes.push({ id: 'puck', x: randomBetween(0.1, 0.9), y: randomBetween(0.1, 0.9), width: 0.015, height: 0.015, label: 'PUCK', confidence: randomBetween(0.65, 0.92), trackId: 98, color: '#FFFF00', velocity: { dx: randomBetween(-0.06, 0.06), dy: randomBetween(-0.06, 0.06) } });
  return boxes;
}

function generateSoccerBBs(): BoundingBox[] {
  const cfg = AGENT_CONFIGS.STAGE;
  const boxes: BoundingBox[] = [];
  const playerCount = randomInt(8, 16);
  for (let i = 0; i < playerCount; i++) {
    const role = i < 4 ? 'ATK' : i < 8 ? 'MID' : 'DEF';
    boxes.push({
      id: `soccer_${i}`,
      x: randomBetween(0.05, 0.9),
      y: randomBetween(0.1, 0.9),
      width: randomBetween(0.04, 0.07),
      height: randomBetween(0.1, 0.15),
      label: `${role}_${i + 1}`,
      confidence: randomBetween(0.8, 0.97),
      trackId: i + 30,
      color: i < playerCount / 2 ? cfg.color : cfg.accentColor,
      velocity: { dx: randomBetween(-0.015, 0.015), dy: randomBetween(-0.01, 0.01) },
    });
  }
  // Ball
  boxes.push({ id: 'soccer_ball', x: randomBetween(0.1, 0.9), y: randomBetween(0.1, 0.9), width: 0.025, height: 0.025, label: 'BALL', confidence: randomBetween(0.82, 0.96), trackId: 97, color: '#FFFFFF', velocity: { dx: randomBetween(-0.04, 0.04), dy: randomBetween(-0.04, 0.04) } });
  return boxes;
}

const BB_GENERATORS: Record<AgentID, () => BoundingBox[]> = {
  NERVE: generateTennisBBs,
  PHANTOM: generateNBABBs,
  FROST: generateNHLBBs,
  STAGE: generateSoccerBBs,
};

// ─── Market Line Generator ────────────────────────────────────────────────────

function generateMarketLines(agentId: AgentID, vol: number, timeT: number): MarketLine[] {
  const baseProbs = {
    NERVE: [0.52, 0.48],
    PHANTOM: [0.58, 0.42],
    FROST: [0.45, 0.55],
    STAGE: [0.50, 0.50],
  };

  const labels = {
    NERVE: ['PLAYER_A WIN', 'PLAYER_B WIN'],
    PHANTOM: ['HOME WIN', 'AWAY WIN'],
    FROST: ['HOME WIN', 'AWAY WIN'],
    STAGE: ['HOME WIN', 'DRAW/AWAY'],
  };

  return baseProbs[agentId].map((baseProb, i) => {
    const trueProb = Math.max(0.05, Math.min(0.95, baseProb + randomBetween(-0.08, 0.08)));
    const bookieMargin = randomBetween(1.03, 1.08);
    const impliedProb = trueProb * bookieMargin * randomBetween(0.9, 1.1);
    const decimalOdds = Math.max(1.01, 1 / Math.min(0.99, impliedProb));

    const ev = calculateEV({
      decimalOdds,
      trueProbability: trueProb,
      stake: 100,
      impliedVolatility: vol,
      timeToEvent: timeT,
    });

    return {
      outcome: labels[agentId][i],
      decimalOdds,
      trueProbability: trueProb,
      impliedProbability: impliedProb,
      evAdjusted: ev.adjustedEV,
      signal: ev.signal,
      kellyFraction: ev.kellyFraction,
      edge: ev.edgePercent,
    };
  });
}

// ─── State Reducer ────────────────────────────────────────────────────────────

// Reserved for future per-agent dispatch actions
// type StreamAction = { type: 'TICK'; agentId: AgentID } | { type: 'RESET'; agentId: AgentID };

function createInitialAgentState(id: AgentID): AgentState {
  const cfg = AGENT_CONFIGS[id];
  return {
    id,
    sport: cfg.sport,
    status: 'SCANNING',
    metrics: {
      sessionEV: 0,
      evDelta: 0,
      winRate: randomBetween(0.48, 0.62),
      signalCount: 0,
      activeTracks: 0,
      inferenceMs: randomBetween(12, 35),
      impliedVol: 0.15,
      timeToEvent: 0.7,
      bestEdge: 0,
      fps: randomBetween(24, 30),
    },
    boundingBoxes: BB_GENERATORS[id](),
    marketLines: generateMarketLines(id, 0.15, 0.7),
    logs: [],
    sparklineData: Array.from({ length: 40 }, (_, i) => ({
      timestamp: Date.now() - (40 - i) * SIMULATION_TICK_MS,
      value: randomBetween(-5, 15),
    })),
    currentSignal: null,
    lastUpdate: Date.now(),
  };
}

// Per-agent mutable state (not in React state for perf)
const agentEVAccumulators: Record<AgentID, number> = {
  NERVE: 0, PHANTOM: 0, FROST: 0, STAGE: 0,
};
const agentOddsHistory: Record<AgentID, number[]> = {
  NERVE: [], PHANTOM: [], FROST: [], STAGE: [],
};

function tickAgent(prev: AgentState): AgentState {
  const id = prev.id;
  const now = Date.now();

  // Time progression
  const newTimeT = Math.max(0.01, prev.metrics.timeToEvent - randomBetween(0, 0.01));

  // Odds drift
  const latestOdds = prev.marketLines[0]?.decimalOdds ?? 2.0;
  const newOdds = Math.max(1.01, latestOdds + randomBetween(-0.05, 0.05));
  agentOddsHistory[id].push(newOdds);
  if (agentOddsHistory[id].length > 50) agentOddsHistory[id].shift();

  // Implied volatility from odds history
  const impliedVol = estimateImpliedVolatility(agentOddsHistory[id]);
  const safeVol = Math.max(0.05, Math.min(0.6, isNaN(impliedVol) ? 0.15 : impliedVol));

  // Recalculate market lines
  const newLines = generateMarketLines(id, safeVol, newTimeT);
  const bestLine = newLines.reduce((best, l) => l.evAdjusted > best.evAdjusted ? l : best, newLines[0]);

  // EV accumulation
  const evTick = randomBetween(-0.8, 2.5);
  agentEVAccumulators[id] += evTick;

  // Determine status + signal
  let status: AgentState['status'] = 'ACTIVE';
  let currentSignal: SignalType | null = null;
  if (bestLine && bestLine.edge > 5) {
    currentSignal = bestLine.signal;
    status = 'ACTIVE';
  } else if (Math.random() < 0.05) {
    status = 'SCANNING';
  }

  // New log entry
  const templates = LOG_TEMPLATES[id];
  const template = templates[randomInt(0, templates.length - 1)];
  const level =
    currentSignal === 'STRONG_BUY' ? 'EV_SIGNAL'
      : currentSignal === 'BUY' ? 'ALERT'
        : Math.random() < 0.05 ? 'WARN'
          : 'INFO';

  const newLog: TerminalLog = {
    id: uid(),
    timestamp: formatTimestamp(),
    level,
    message: fillTemplate(template),
    agentId: id,
  };

  const newLogs = [newLog, ...prev.logs].slice(0, MAX_LOGS);

  // Update sparkline
  const newSparkPoint: SparklinePoint = {
    timestamp: now,
    value: agentEVAccumulators[id],
  };
  const newSparkline = [...prev.sparklineData, newSparkPoint].slice(-MAX_SPARKLINE_POINTS);

  // Update metrics
  const newMetrics: AgentMetrics = {
    sessionEV: agentEVAccumulators[id],
    evDelta: evTick,
    winRate: Math.max(0.3, Math.min(0.8, prev.metrics.winRate + randomBetween(-0.005, 0.005))),
    signalCount: prev.metrics.signalCount + (currentSignal ? 1 : 0),
    activeTracks: BB_GENERATORS[id]().length,
    inferenceMs: Math.max(8, randomBetween(10, 45)),
    impliedVol: safeVol,
    timeToEvent: newTimeT,
    bestEdge: bestLine?.edge ?? 0,
    fps: randomBetween(24, 31),
  };

  return {
    ...prev,
    status,
    metrics: newMetrics,
    boundingBoxes: BB_GENERATORS[id](),
    marketLines: newLines,
    logs: newLogs,
    sparklineData: newSparkline,
    currentSignal,
    lastUpdate: now,
  };
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export interface UseAgentStreamReturn {
  agentStates: Record<AgentID, AgentState>;
  isConnected: boolean;
  connectionMode: 'LIVE' | 'SIMULATION';
}

const AGENT_IDS: AgentID[] = ['NERVE', 'PHANTOM', 'FROST', 'STAGE'];

function initAllAgents(): Record<AgentID, AgentState> {
  return Object.fromEntries(
    AGENT_IDS.map(id => [id, createInitialAgentState(id)])
  ) as Record<AgentID, AgentState>;
}

type AllAgentsState = Record<AgentID, AgentState>;

function allAgentsReducer(
  state: AllAgentsState,
  _action: { type: 'TICK' }
): AllAgentsState {
  return Object.fromEntries(
    AGENT_IDS.map(id => [id, tickAgent(state[id])])
  ) as AllAgentsState;
}

export function useAgentStream(tickIntervalMs = SIMULATION_TICK_MS): UseAgentStreamReturn {
  const [agentStates, dispatch] = useReducer(allAgentsReducer, undefined, initAllAgents);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const isLiveRef = useRef(false);

  const startSimulation = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      dispatch({ type: 'TICK' });
    }, tickIntervalMs);
  }, [tickIntervalMs]);

  // Attempt live WS connection; fall back to simulation
  useEffect(() => {
    // Production: call tryLiveConnection() instead of startSimulation()
    // const tryLiveConnection = () => { ... connect to WS_BASE_URL ... };

    // In dev/demo mode always use simulation
    startSimulation();

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [startSimulation]);

  return {
    agentStates,
    isConnected: true,
    connectionMode: isLiveRef.current ? 'LIVE' : 'SIMULATION',
  };
}
