/**
 * BS-MASM Type Definitions
 * Shared types for the 4-agent monitoring system
 */

export type AgentID = 'NERVE' | 'PHANTOM' | 'FROST' | 'STAGE';

export type SportType = 'TENNIS' | 'NBA' | 'NHL' | 'SOCCER';

export type SignalType = 'STRONG_BUY' | 'BUY' | 'NEUTRAL' | 'SELL' | 'STRONG_SELL';

export type LogLevel = 'INFO' | 'WARN' | 'ALERT' | 'CRITICAL' | 'EV_SIGNAL';

export interface BoundingBox {
  id: string;
  x: number;        // 0–1 normalized
  y: number;        // 0–1 normalized
  width: number;    // 0–1 normalized
  height: number;   // 0–1 normalized
  label: string;
  confidence: number; // 0–1
  trackId: number;
  color: string;
  velocity?: { dx: number; dy: number };
}

export interface MarketLine {
  outcome: string;
  decimalOdds: number;
  trueProbability: number;
  impliedProbability: number;
  evAdjusted: number;
  signal: SignalType;
  kellyFraction: number;
  edge: number;
}

export interface AgentMetrics {
  /** Current session EV in USD */
  sessionEV: number;
  /** EV delta from last update */
  evDelta: number;
  /** Win rate this session */
  winRate: number;
  /** Number of signals fired */
  signalCount: number;
  /** Active bounding boxes tracked */
  activeTracks: number;
  /** Model inference time ms */
  inferenceMs: number;
  /** Current implied volatility */
  impliedVol: number;
  /** Time remaining in event (0–1) */
  timeToEvent: number;
  /** Best current market edge % */
  bestEdge: number;
  /** Frames per second */
  fps: number;
}

export interface TerminalLog {
  id: string;
  timestamp: string;
  level: LogLevel;
  message: string;
  agentId: AgentID;
}

export interface SparklinePoint {
  timestamp: number;
  value: number;
}

export interface AgentState {
  id: AgentID;
  sport: SportType;
  status: 'ACTIVE' | 'SCANNING' | 'STANDBY' | 'ERROR';
  metrics: AgentMetrics;
  boundingBoxes: BoundingBox[];
  marketLines: MarketLine[];
  logs: TerminalLog[];
  sparklineData: SparklinePoint[];
  currentSignal: SignalType | null;
  lastUpdate: number;
}

export interface AgentConfig {
  id: AgentID;
  sport: SportType;
  color: string;
  accentColor: string;
  description: string;
  trackingTargets: string[];
}

export const AGENT_CONFIGS: Record<AgentID, AgentConfig> = {
  NERVE: {
    id: 'NERVE',
    sport: 'TENNIS',
    color: '#FF007A',
    accentColor: '#FF4DA6',
    description: 'Point-by-point momentum analysis',
    trackingTargets: ['PLAYER_A', 'PLAYER_B', 'BALL', 'BASELINE', 'NET'],
  },
  PHANTOM: {
    id: 'PHANTOM',
    sport: 'NBA',
    color: '#39FF14',
    accentColor: '#7FFF00',
    description: 'Shot-clock & player positioning matrix',
    trackingTargets: ['PLAYER_OFF', 'PLAYER_DEF', 'BALL', 'SHOT_CLOCK', 'PAINT_ZONE'],
  },
  FROST: {
    id: 'FROST',
    sport: 'NHL',
    color: '#00CFFF',
    accentColor: '#80E7FF',
    description: 'Puck tracking & goal-mouth pressure',
    trackingTargets: ['PUCK', 'GOALIE', 'ATTACKER', 'DEFENDER', 'CREASE'],
  },
  STAGE: {
    id: 'STAGE',
    sport: 'SOCCER',
    color: '#FFD700',
    accentColor: '#FFE55C',
    description: 'Attack flow & offside projection',
    trackingTargets: ['ATTACKER', 'MIDFIELDER', 'DEFENDER', 'BALL', 'OFFSIDE_LINE'],
  },
};
