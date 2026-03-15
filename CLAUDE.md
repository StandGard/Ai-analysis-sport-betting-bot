# AI Software Development Team

A multi-agent Claude Code setup where a team of AI developers with specific
roles collaborate to build any software project you describe.

## The Team

| Agent     | Role                  | Responsibility                                    |
|-----------|-----------------------|---------------------------------------------------|
| **LEAD**  | Project Lead          | Reads your idea, plans the project, assigns tasks |
| **FRONT** | Frontend Developer    | Builds UI, components, pages (React / HTML / CSS) |
| **BACK**  | Backend Developer     | Builds APIs, business logic, auth (FastAPI / Node)|
| **DATA**  | Database Engineer     | Designs schema, migrations, ORM models            |
| **OPS**   | DevOps Engineer       | Docker, Makefile, CI/CD, README, env setup        |
| **QA**    | QA Engineer           | Writes tests, finds bugs, validates functionality  |

## How to Start a Project

### 1. Write your idea
```bash
# Edit this file with your project description
nano team/inbox.md
```

### 2. Launch the team
```bash
chmod +x launch_team.sh
./launch_team.sh
```

### 3. Watch it work
- LEAD reads your idea → writes `team/plan.md` → assigns tasks to each agent
- Each agent works in their own terminal pane simultaneously
- Code is written directly into your project folder

## File Structure

```
team/
  inbox.md          ← YOU write your project idea here
  plan.md           ← LEAD writes the project plan here
  tasks/
    FRONT.md        ← LEAD assigns frontend tasks here
    BACK.md         ← LEAD assigns backend tasks here
    DATA.md         ← LEAD assigns database tasks here
    OPS.md          ← LEAD assigns devops tasks here
    QA.md           ← LEAD assigns QA tasks here
  status/
    FRONT.md        ← FRONT reports progress here
    BACK.md         ← BACK reports progress here
    DATA.md         ← DATA reports progress here
    OPS.md          ← OPS reports progress here
    QA.md           ← QA reports progress here
  logs/
    team.log        ← All agents log activity here
  LEAD/CLAUDE.md    ← LEAD agent role definition
  FRONT/CLAUDE.md   ← FRONT agent role definition
  BACK/CLAUDE.md    ← BACK agent role definition
  DATA/CLAUDE.md    ← DATA agent role definition
  OPS/CLAUDE.md     ← OPS agent role definition
  QA/CLAUDE.md      ← QA agent role definition
```

## Commands

```bash
./launch_team.sh           # start the team
./launch_team.sh --kill    # stop everything
./launch_team.sh --attach  # re-attach after detaching
```

## tmux Shortcuts (once inside)

| Keys              | Action                        |
|-------------------|-------------------------------|
| `Ctrl+B` + arrows | Move between panes            |
| `Ctrl+B` + `D`    | Detach (team keeps running)   |
| `Ctrl+B` + `Z`    | Zoom into / out of one pane   |
| `Ctrl+B` + `[`    | Scroll mode (q to exit)       |

## Requirements

- **tmux** — `sudo apt install tmux` or `brew install tmux`
- **Claude Code CLI** — `npm install -g @anthropic-ai/claude-code`
- **API key** — `export ANTHROPIC_API_KEY=sk-ant-...`
