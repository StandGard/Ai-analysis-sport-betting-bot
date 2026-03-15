#!/bin/bash
# =============================================================================
# AXIOM Multi-Agent Terminal Layout
# =============================================================================
# Creates a tmux session with a leader Claude Code agent + 4 worker agents:
#   NERVE   - Tennis & Basketball analysis
#   PHANTOM - Hockey & Soccer analysis
#   FROST   - EV calculations & odds engine
#   STAGE   - P&L tracking & dashboard output
#
# Usage:
#   ./launch_agents.sh              # launch full multi-agent session
#   ./launch_agents.sh --kill       # kill the session
#   ./launch_agents.sh --attach     # attach to existing session
# =============================================================================

SESSION="axiom"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# --- Handle flags ---
if [[ "$1" == "--kill" ]]; then
  tmux kill-session -t "$SESSION" 2>/dev/null && echo "Session '$SESSION' killed." || echo "No session found."
  exit 0
fi

if [[ "$1" == "--attach" ]]; then
  tmux attach-session -t "$SESSION"
  exit 0
fi

# --- Check dependencies ---
if ! command -v tmux &>/dev/null; then
  echo "ERROR: tmux is not installed. Install it with: sudo apt install tmux  OR  brew install tmux"
  exit 1
fi

if ! command -v claude &>/dev/null; then
  echo "ERROR: Claude Code CLI not found. Install it with: npm install -g @anthropic-ai/claude-code"
  exit 1
fi

# --- Kill existing session if running ---
tmux kill-session -t "$SESSION" 2>/dev/null

# =============================================================================
# LAYOUT (6-pane):
#
#  ┌─────────────────────┬──────────────────────┐
#  │                     │                      │
#  │   LEADER (top-left) │   NERVE (top-right)  │
#  │   Orchestrator      │   Tennis/Basketball  │
#  │                     │                      │
#  ├──────────┬──────────┼──────────┬───────────┤
#  │          │          │          │           │
#  │  PHANTOM │  FROST   │  STAGE   │  LOG FEED │
#  │ Hockey/  │  EV Calc │  P&L     │  (output) │
#  │  Soccer  │          │  Track   │           │
#  └──────────┴──────────┴──────────┴───────────┘
# =============================================================================

# Create session with first window (LEADER pane)
tmux new-session -d -s "$SESSION" -n "AXIOM" -x 220 -y 50

# --- Top row: split vertically (left=LEADER, right=NERVE) ---
tmux split-window -h -t "$SESSION:0"

# --- Bottom row: split the left pane horizontally ---
tmux select-pane -t "$SESSION:0.0"
tmux split-window -v -t "$SESSION:0.0"

# --- Split bottom-left into two (PHANTOM | FROST) ---
tmux split-window -h -t "$SESSION:0.2"

# --- Split top-right (NERVE) horizontally for STAGE below ---
tmux select-pane -t "$SESSION:0.1"
tmux split-window -v -t "$SESSION:0.1"

# --- Split bottom-right for LOG FEED ---
tmux split-window -h -t "$SESSION:0.4"

# --- Resize panes for a clean layout ---
tmux select-layout -t "$SESSION:0" tiled

# =============================================================================
# PANE ASSIGNMENTS:
#   0 = LEADER   (top-left)
#   1 = NERVE    (top-right)
#   2 = PHANTOM  (bottom-left-1)
#   3 = FROST    (bottom-left-2)
#   4 = STAGE    (bottom-right-1)
#   5 = LOG FEED (bottom-right-2)
# =============================================================================

# --- Helper: send command to pane ---
send() {
  tmux send-keys -t "$SESSION:0.$1" "$2" Enter
}

# --- Set pane titles ---
tmux select-pane -t "$SESSION:0.0" -T "LEADER"
tmux select-pane -t "$SESSION:0.1" -T "NERVE"
tmux select-pane -t "$SESSION:0.2" -T "PHANTOM"
tmux select-pane -t "$SESSION:0.3" -T "FROST"
tmux select-pane -t "$SESSION:0.4" -T "STAGE"
tmux select-pane -t "$SESSION:0.5" -T "LOG-FEED"

# --- Navigate all panes to project root ---
for i in 0 1 2 3 4 5; do
  send $i "cd $ROOT_DIR"
done

sleep 0.5

# --- Launch LEADER agent (orchestrator) ---
send 0 "echo '=== AXIOM LEADER - Orchestrator ===' && claude --dangerously-skip-permissions < agents/leader/prompt.md"

# --- Launch NERVE agent ---
send 1 "echo '=== AGENT: NERVE - Tennis/Basketball ===' && claude --dangerously-skip-permissions < agents/nerve/prompt.md"

# --- Launch PHANTOM agent ---
send 2 "echo '=== AGENT: PHANTOM - Hockey/Soccer ===' && claude --dangerously-skip-permissions < agents/phantom/prompt.md"

# --- Launch FROST agent ---
send 3 "echo '=== AGENT: FROST - EV Calculator ===' && claude --dangerously-skip-permissions < agents/frost/prompt.md"

# --- Launch STAGE agent ---
send 4 "echo '=== AGENT: STAGE - P&L Dashboard ===' && claude --dangerously-skip-permissions < agents/stage/prompt.md"

# --- LOG FEED: tail output files ---
send 5 "echo '=== AXIOM LOG FEED ===' && tail -F logs/axiom.log 2>/dev/null || (mkdir -p logs && touch logs/axiom.log && tail -F logs/axiom.log)"

# --- Focus on LEADER pane ---
tmux select-pane -t "$SESSION:0.0"

# --- Attach to session ---
echo ""
echo "  AXIOM multi-agent session started."
echo "  Layout: 1 Leader + 4 Agents + 1 Log Feed"
echo ""
echo "  Attaching... (Ctrl+B then D to detach)"
echo ""
sleep 1
tmux attach-session -t "$SESSION"
