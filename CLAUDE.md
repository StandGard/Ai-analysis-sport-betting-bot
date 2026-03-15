# AXIOM — Multi-Agent Sports Betting AI

## Project Structure
```
agents/
  leader/     ← Orchestrator (coordinates all agents)
  nerve/      ← Tennis & Basketball analysis
  phantom/    ← Hockey & Soccer analysis
  frost/      ← EV calculations & Kelly criterion
  stage/      ← P&L tracking & terminal dashboard
dashboard/    ← Shared state output
logs/         ← Shared log feed (axiom.log)
```

## Launching the Multi-Agent System
```bash
chmod +x launch_agents.sh
./launch_agents.sh          # start all agents in tmux
./launch_agents.sh --kill   # stop everything
./launch_agents.sh --attach # re-attach if detached
```

## How It Works

### The Leader-Worker Pattern
1. `launch_agents.sh` opens a **tmux session** with 6 panes
2. Each pane runs a separate `claude` CLI instance with `--dangerously-skip-permissions`
3. The **LEADER** agent orchestrates the workers by writing to `agents/<name>/task.json`
4. Workers read their tasks, process them, and write results to `agents/<name>/output.json`
5. **FROST** reads from NERVE + PHANTOM outputs to calculate EV
6. **STAGE** reads from FROST to render the live P&L dashboard

### Shared State (File-Based Communication)
| File                         | Written By | Read By             |
|------------------------------|------------|---------------------|
| `agents/<name>/task.json`    | LEADER     | Each agent          |
| `agents/<name>/output.json`  | Each agent | LEADER, FROST, STAGE|
| `agents/frost/output.json`   | FROST      | STAGE, LEADER       |
| `dashboard/state.json`       | STAGE      | Dashboard UI        |
| `logs/axiom.log`             | All agents | LOG FEED pane       |

## Agent Roles
| Agent   | Sport Focus          | Output                  |
|---------|----------------------|-------------------------|
| NERVE   | Tennis, Basketball   | Live betting signals    |
| PHANTOM | Hockey, Soccer       | Live betting signals    |
| FROST   | All sports           | EV-ranked opportunities |
| STAGE   | All sports           | P&L dashboard render    |

## Requirements
- `tmux` — terminal multiplexer (`sudo apt install tmux` or `brew install tmux`)
- `claude` — Claude Code CLI (`npm install -g @anthropic-ai/claude-code`)
- `ANTHROPIC_API_KEY` set in your environment
