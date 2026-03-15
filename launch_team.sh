#!/bin/bash
# =============================================================================
#  AI Software Development Team — Multi-Agent Terminal Launcher
# =============================================================================
#
#  LAYOUT:
#  ┌──────────────────────────┬───────────────────────────┐
#  │  LEAD (Project Lead)     │  FRONT (Frontend Dev)     │
#  ├─────────────┬────────────┼─────────────┬─────────────┤
#  │  BACK       │  DATA      │  OPS        │  QA         │
#  │  Backend    │  Database  │  DevOps     │  Tester     │
#  └─────────────┴────────────┴─────────────┴─────────────┘
#
#  HOW TO USE:
#  1. Edit team/inbox.md with your project idea
#  2. Run: ./launch_team.sh
#  3. Each pane opens Claude Code as that agent
#  4. LEAD reads your idea and assigns tasks to the team
#  5. Each agent works independently on their part
#
#  COMMANDS:
#  ./launch_team.sh           — start the team
#  ./launch_team.sh --kill    — stop the session
#  ./launch_team.sh --attach  — re-attach if you detached
# =============================================================================

SESSION="dev-team"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# ---------- Handle flags ----------
case "$1" in
  --kill)
    tmux kill-session -t "$SESSION" 2>/dev/null && echo "Team session stopped." || echo "No session running."
    exit 0 ;;
  --attach)
    tmux attach-session -t "$SESSION" || echo "No session found. Run ./launch_team.sh to start."
    exit 0 ;;
esac

# ---------- Check requirements ----------
error=0
if ! command -v tmux &>/dev/null; then
  echo "ERROR: tmux not found."
  echo "  Install: sudo apt install tmux   (Linux)"
  echo "           brew install tmux       (Mac)"
  error=1
fi
if ! command -v claude &>/dev/null; then
  echo "ERROR: claude CLI not found."
  echo "  Install: npm install -g @anthropic-ai/claude-code"
  error=1
fi
if [ -z "$ANTHROPIC_API_KEY" ]; then
  echo "ERROR: ANTHROPIC_API_KEY is not set."
  echo "  Set it: export ANTHROPIC_API_KEY=sk-ant-..."
  error=1
fi
[ $error -eq 1 ] && exit 1

# ---------- Check inbox ----------
if grep -q "\[Write your idea here\]" "$ROOT/team/inbox.md" 2>/dev/null; then
  echo ""
  echo "  ⚠  You haven't written your project idea yet!"
  echo "  Edit team/inbox.md with your idea, then run this script again."
  echo ""
  exit 1
fi

# ---------- Kill existing session ----------
tmux kill-session -t "$SESSION" 2>/dev/null

# ---------- Init log ----------
mkdir -p "$ROOT/team/logs"
echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] Team session started" >> "$ROOT/team/logs/team.log"

# ---------- Create session (LEAD pane) ----------
tmux new-session -d -s "$SESSION" -n "DEV-TEAM" -x 220 -y 55

# ---------- Build layout ----------
# Start: 1 pane (full width)
# Split right → top-left=LEAD, top-right=FRONT
tmux split-window -h -t "$SESSION:0"

# Split bottom row from LEAD pane
tmux select-pane -t "$SESSION:0.0"
tmux split-window -v -t "$SESSION:0.0"

# Split bottom-left into BACK | DATA
tmux split-window -h -t "$SESSION:0.2"

# Split top-right (FRONT) to make bottom row on right side
tmux select-pane -t "$SESSION:0.1"
tmux split-window -v -t "$SESSION:0.1"

# Split bottom-right into OPS | QA
tmux split-window -h -t "$SESSION:0.4"

# Even out the layout
tmux select-layout -t "$SESSION:0" tiled

# ---------- Pane map ----------
# 0 = LEAD   (top-left)
# 1 = FRONT  (top-right)
# 2 = BACK   (bottom-left)
# 3 = DATA   (bottom-left-2)
# 4 = OPS    (bottom-right)
# 5 = QA     (bottom-right-2)

# ---------- Name panes ----------
tmux select-pane -t "$SESSION:0.0" -T "LEAD — Project Lead"
tmux select-pane -t "$SESSION:0.1" -T "FRONT — Frontend"
tmux select-pane -t "$SESSION:0.2" -T "BACK — Backend"
tmux select-pane -t "$SESSION:0.3" -T "DATA — Database"
tmux select-pane -t "$SESSION:0.4" -T "OPS — DevOps"
tmux select-pane -t "$SESSION:0.5" -T "QA — Tester"

# ---------- Helper ----------
go() {
  # go <pane> <agent-dir>
  # cd into the agent's directory so CLAUDE.md is auto-loaded
  tmux send-keys -t "$SESSION:0.$1" "cd $ROOT/team/$2 && clear" Enter
  sleep 0.2
}

launch() {
  # launch <pane> <label> <start-prompt>
  local pane=$1
  local label=$2
  local prompt=$3
  tmux send-keys -t "$SESSION:0.$pane" \
    "echo '=== $label ===' && claude --dangerously-skip-permissions -p \"$prompt\"" \
    Enter
}

# ---------- Navigate each pane to its agent directory ----------
go 0 LEAD
go 1 FRONT
go 2 BACK
go 3 DATA
go 4 OPS
go 5 QA

sleep 0.5

# ---------- Launch Claude Code in each pane ----------
# Each pane cd's into team/<AGENT>/ which has a CLAUDE.md
# Claude Code reads CLAUDE.md automatically as the system prompt context

launch 0 "LEAD — Project Lead" \
  "Read your role in CLAUDE.md. Then read ../../team/inbox.md to understand the project. Write a plan to ../../team/plan.md, then assign tasks to each agent by writing ../../team/tasks/FRONT.md, ../../team/tasks/BACK.md, ../../team/tasks/DATA.md, ../../team/tasks/OPS.md, and ../../team/tasks/QA.md. Be extremely specific so each agent can work independently. Go."

launch 1 "FRONT — Frontend Developer" \
  "Read your role in CLAUDE.md. Wait for ../../team/tasks/FRONT.md to be created by LEAD, then build everything in that task. Report progress to ../../team/status/FRONT.md. Go."

launch 2 "BACK — Backend Developer" \
  "Read your role in CLAUDE.md. Wait for ../../team/tasks/BACK.md to be created by LEAD, then build everything in that task. Report progress to ../../team/status/BACK.md. Go."

launch 3 "DATA — Database Engineer" \
  "Read your role in CLAUDE.md. Wait for ../../team/tasks/DATA.md to be created by LEAD, then build everything in that task. Report progress to ../../team/status/DATA.md. Go."

launch 4 "OPS — DevOps Engineer" \
  "Read your role in CLAUDE.md. Wait for ../../team/tasks/OPS.md to be created by LEAD, then build everything in that task. Report progress to ../../team/status/OPS.md. Go."

launch 5 "QA — QA Engineer" \
  "Read your role in CLAUDE.md. Wait for ../../team/tasks/QA.md to be created by LEAD, then build everything in that task. Report progress to ../../team/status/QA.md. Go."

# ---------- Focus LEAD ----------
tmux select-pane -t "$SESSION:0.0"

# ---------- Attach ----------
echo ""
echo "  Dev team launched in tmux session: '$SESSION'"
echo "  6 panes: LEAD + FRONT + BACK + DATA + OPS + QA"
echo ""
echo "  Keyboard shortcuts:"
echo "  Ctrl+B then arrow keys  — move between panes"
echo "  Ctrl+B then D           — detach (team keeps running)"
echo "  Ctrl+B then Z           — zoom into one pane"
echo "  ./launch_team.sh --kill — stop everything"
echo ""
sleep 1
tmux attach-session -t "$SESSION"
