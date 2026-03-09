/**
 * BS-MASM: Dashboard Component
 * Root dashboard — 2×2 grid of 4 concurrent agent monitoring panes.
 * Mimics high-frequency trading terminal aesthetics.
 *
 * Layout:
 *   ┌─────────────────────┬─────────────────────┐
 *   │  NERVE (Tennis)     │  PHANTOM (NBA)      │
 *   │  [sparkline][video] │  [sparkline][video] │
 *   │  [terminal log]     │  [terminal log]     │
 *   ├─────────────────────┼─────────────────────┤
 *   │  FROST (NHL)        │  STAGE (Soccer)     │
 *   │  [sparkline][video] │  [sparkline][video] │
 *   │  [terminal log]     │  [terminal log]     │
 *   └─────────────────────┴─────────────────────┘
 */

import { memo, useMemo } from 'react';
import { useAgentStream } from '../hooks/useAgentStream';
import { AgentPane } from './AgentPane';
import { AgentID } from '../types/agent';

// ─── Top Header Bar ───────────────────────────────────────────────────────────

interface HeaderBarProps {
  isConnected: boolean;
  connectionMode: 'LIVE' | 'SIMULATION';
  totalSessionEV: number;
  totalSignals: number;
}

const HeaderBar = memo(
  ({ isConnected, connectionMode, totalSessionEV, totalSignals }: HeaderBarProps) => {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 19).replace('T', ' ') + ' UTC';
    const evColor = totalSessionEV >= 0 ? 'text-neon-green' : 'text-red-400';
    const evSign = totalSessionEV >= 0 ? '+' : '';

    return (
      <header className="flex items-center justify-between px-4 py-1.5 border-b border-bs-border bg-bs-dim flex-none">
        {/* Left: Branding */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span
              className="font-mono font-bold text-sm tracking-[0.2em]"
              style={{
                color: '#FF007A',
                textShadow: '0 0 10px #FF007A, 0 0 20px #FF007A55',
              }}
            >
              BS-MASM
            </span>
            <span className="font-mono text-[9px] text-gray-600 tracking-widest">v2.1.0</span>
          </div>
          <div className="h-4 w-px bg-bs-border" />
          <div className="font-mono text-[10px] text-gray-600 tracking-wider">
            BLACK-SCHOLES MULTI-AGENT SPORTS MONITOR
          </div>
        </div>

        {/* Center: System-wide metrics */}
        <div className="flex items-center gap-5">
          <div className="text-center">
            <div className={`font-mono text-sm font-bold ${evColor}`}>
              {evSign}${totalSessionEV.toFixed(2)}
            </div>
            <div className="font-mono text-[8px] text-gray-600 tracking-wider">TOTAL SESSION EV</div>
          </div>
          <div className="h-6 w-px bg-bs-border" />
          <div className="text-center">
            <div className="font-mono text-sm font-bold text-neon-pink">{totalSignals}</div>
            <div className="font-mono text-[8px] text-gray-600 tracking-wider">EV+ SIGNALS</div>
          </div>
          <div className="h-6 w-px bg-bs-border" />
          <div className="text-center">
            <div className="font-mono text-sm font-bold text-gray-300">4/4</div>
            <div className="font-mono text-[8px] text-gray-600 tracking-wider">AGENTS ACTIVE</div>
          </div>
        </div>

        {/* Right: Status + time */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span
              className={`inline-block w-2 h-2 rounded-full ${isConnected ? 'bg-neon-green animate-pulse' : 'bg-red-500'}`}
              style={isConnected ? { boxShadow: '0 0 6px #39FF14' } : {}}
            />
            <span className={`font-mono text-[10px] ${isConnected ? 'text-neon-green' : 'text-red-500'}`}>
              {connectionMode}
            </span>
          </div>
          <div className="h-4 w-px bg-bs-border" />
          <div className="font-mono text-[10px] text-gray-500 tabular-nums">{dateStr}</div>
        </div>
      </header>
    );
  }
);
HeaderBar.displayName = 'HeaderBar';

// ─── Grid Divider Lines ───────────────────────────────────────────────────────

const GridDivider = () => (
  <div
    className="absolute inset-0 pointer-events-none"
    style={{ zIndex: 10 }}
  >
    {/* Vertical center divider */}
    <div
      className="absolute top-0 bottom-0"
      style={{
        left: '50%',
        width: 1,
        background: 'linear-gradient(to bottom, transparent, #FF007A44 20%, #FF007A44 80%, transparent)',
      }}
    />
    {/* Horizontal center divider */}
    <div
      className="absolute left-0 right-0"
      style={{
        top: '50%',
        height: 1,
        background: 'linear-gradient(to right, transparent, #FF007A44 20%, #FF007A44 80%, transparent)',
      }}
    />
    {/* Center intersection glow */}
    <div
      className="absolute w-3 h-3 rounded-full"
      style={{
        left: 'calc(50% - 6px)',
        top: 'calc(50% - 6px)',
        background: '#FF007A',
        boxShadow: '0 0 10px #FF007A, 0 0 20px #FF007A',
        opacity: 0.6,
      }}
    />
  </div>
);

// ─── Status Footer ────────────────────────────────────────────────────────────

const StatusFooter = memo(() => {
  return (
    <footer className="flex items-center justify-between px-4 py-0.5 border-t border-bs-border bg-bs-dim flex-none">
      <div className="flex items-center gap-4">
        {['NERVE', 'PHANTOM', 'FROST', 'STAGE'].map(id => (
          <div key={id} className="flex items-center gap-1">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-neon-green animate-ping" />
            <span className="font-mono text-[9px] text-gray-600">{id}</span>
          </div>
        ))}
      </div>
      <div className="font-mono text-[9px] text-gray-700 tracking-widest">
        YOLOv11 · FastAPI · WebSocket · Black-Scholes EV Engine · Kelly Criterion
      </div>
      <div className="font-mono text-[9px] text-gray-700">
        <span className="text-neon-pink">■</span> EV+ SIGNAL &nbsp;
        <span className="text-yellow-500">■</span> SCANNING &nbsp;
        <span className="text-gray-600">■</span> STANDBY
      </div>
    </footer>
  );
});
StatusFooter.displayName = 'StatusFooter';

// ─── Dashboard ────────────────────────────────────────────────────────────────

const AGENT_GRID: [AgentID, AgentID, AgentID, AgentID] = ['NERVE', 'PHANTOM', 'FROST', 'STAGE'];

export function Dashboard() {
  const { agentStates, isConnected, connectionMode } = useAgentStream(380);

  const { totalSessionEV, totalSignals } = useMemo(() => {
    const ids: AgentID[] = ['NERVE', 'PHANTOM', 'FROST', 'STAGE'];
    return {
      totalSessionEV: ids.reduce((sum, id) => sum + agentStates[id].metrics.sessionEV, 0),
      totalSignals: ids.reduce((sum, id) => sum + agentStates[id].metrics.signalCount, 0),
    };
  }, [agentStates]);

  return (
    <div className="flex flex-col h-screen w-screen bg-bs-black overflow-hidden">
      {/* Header */}
      <HeaderBar
        isConnected={isConnected}
        connectionMode={connectionMode}
        totalSessionEV={totalSessionEV}
        totalSignals={totalSignals}
      />

      {/* 2×2 Agent Grid */}
      <div className="relative flex-1 min-h-0 grid grid-cols-2 grid-rows-2 gap-px bg-bs-border">
        <GridDivider />
        {AGENT_GRID.map(agentId => (
          <AgentPane key={agentId} state={agentStates[agentId]} />
        ))}
      </div>

      {/* Footer */}
      <StatusFooter />
    </div>
  );
}

export default Dashboard;
