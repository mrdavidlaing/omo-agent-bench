# omo-agent-bench

Agent Role Benchmark suite for [oh-my-opencode](https://github.com/oh-my-opencode/oh-my-opencode) - a comprehensive tool for testing LLM model performance across different agent roles and categories.

## Overview

This benchmark suite evaluates LLM models across:
- **Agent-based tasks**: Direct agent role benchmarks (sisyphus, oracle, explore, etc.)
- **Category-based delegation** (v3.0): Tasks routed via semantic categories (writing, visual-engineering, etc.)
- **Skills benchmarks** (v3.0): Tests for skill injection effectiveness (git-master, playwright, frontend-ui-ux)

## Requirements

- [Bun](https://bun.sh) runtime
- [oh-my-opencode](https://github.com/oh-my-opencode/oh-my-opencode) CLI installed and configured

## Installation

```bash
bun install
```

## Usage

### List Available Agents and Tasks

```bash
bun src/index.ts list
```

### Run Benchmarks

```bash
# Run all models
bun src/index.ts run --all

# Run specific tier
bun src/index.ts run --free           # Free models only
bun src/index.ts run --low-cost       # Low-cost models
bun src/index.ts run --premium        # Premium models

# Run specific model
bun src/index.ts run --model openai/gpt-5.2

# Run specific agent
bun src/index.ts run --agent oracle --model openai/gpt-5.2

# Run category benchmark (v3.0)
bun src/index.ts run --category writing --model openai/gpt-5.2

# Combined options
bun src/index.ts run --all --save --config
```

### View Results

```bash
bun src/index.ts results
```

## oh-my-opencode v3.0 Compatibility

This benchmark suite is updated for **oh-my-opencode v3.0** (released 2026-01-24).

### Supported Agents

| Agent | Tasks | Description |
|-------|-------|-------------|
| `sisyphus` | 10 | Primary orchestrator - task classification and delegation |
| `atlas` | 6 | Master orchestrator - multi-agent workflow coordination |
| `oracle` | 6 | Consultation, debugging, architecture review |
| `librarian` | 7 | Documentation lookup, GitHub search, research synthesis |
| `explore` | 6 | Fast codebase grep, pattern matching |
| `multimodal-looker` | 6 | PDF/image analysis (Gemini 3 Flash) |
| `prometheus` | 6 | Strategic planning, requirement gathering |
| `metis` | 6 | Plan consultation, pre-planning analysis |
| `momus` | 6 | Plan validation, critique |
| `sisyphus-junior` | 6 | Delegated task execution |

Legacy agents (`infrastructure-engineer`, `supply-chain-engineer`) remain available for backward compatibility.

### Category-Based Benchmarks (v3.0)

Categories replace direct agent calls for task routing in v3.0:

| Category | Tasks | Model | Use Case |
|----------|-------|-------|----------|
| `visual-engineering` | 6 | Gemini 3 Pro | Frontend, UI/UX, styling |
| `writing` | 6 | Gemini 3 Flash | Documentation, prose, technical writing |

Run category benchmarks with:

```bash
bun src/index.ts run --category writing
bun src/index.ts run --category visual-engineering
```

### Skills Benchmarks (v3.0)

Skills inject specialized knowledge into delegated tasks. Located in `tasks/skills/`:

| Skill | Tasks | Purpose |
|-------|-------|---------|
| `git-master` | 4 | Git commits, rebasing, history management |
| `playwright` | 4 | Browser automation, E2E testing |
| `frontend-ui-ux` | 4 | Design principles, typography, color |

Skills are tested via category+skill combinations.

## Model Tiers

### Free Models
- `opencode/big-pickle`
- `opencode/grok-code`
- `opencode/minimax-m2.1-free`
- `opencode/gpt-5-nano`
- `opencode/glm-4.7-free`

### Low-Cost Models
- `openai/gpt-5-nano`
- `openai/gpt-5.1-codex-mini`
- `anthropic/claude-haiku-4-5`
- `google/gemini-3-flash-preview`

### Premium Models
- `anthropic/claude-opus-4-5`
- `anthropic/claude-sonnet-4-5`
- `google/gemini-3-pro-preview`
- `openai/gpt-5.1-codex-max`
- `openai/gpt-5.2-codex`
- `openai/gpt-5.2`

## Scoring

Tasks are scored using an LLM judge (default: `openai/gpt-5.2`) on multiple criteria:
- **Quality Score**: Based on task-specific rubrics (0-3 scale per criterion)
- **Speed Bonus/Penalty**: Agent-specific timing adjustments
- **Effective Score**: Final score combining quality and speed

Speed weights vary by agent type:
- `explore`: High speed weight (0.35) - fast responses correlate with quality
- `prometheus`: Minimal speed weight (0.03) - planning benefits from depth
- `sisyphus-junior`: Medium-high (0.20) - delegated tasks should be quick

## Directory Structure

```
tasks/
├── sisyphus.yaml           # Main orchestrator tasks
├── atlas.yaml              # Master orchestrator tasks (v3.0)
├── oracle.yaml             # Consultation/debugging tasks
├── librarian.yaml          # Documentation/research tasks
├── explore.yaml            # Codebase search tasks
├── prometheus.yaml         # Strategic planning tasks (v3.0)
├── metis.yaml              # Plan consultation tasks (v3.0)
├── momus.yaml              # Plan validation tasks (v3.0)
├── multimodal-looker.yaml  # Image/PDF analysis tasks (v3.0)
├── sisyphus-junior.yaml    # Delegated execution tasks (v3.0)
├── infrastructure.yaml     # IaC/K8s tasks (legacy)
├── supply-chain.yaml       # Nix/Docker tasks (legacy)
├── categories/
│   ├── writing.yaml        # Writing category tasks (v3.0)
│   └── visual-engineering.yaml  # Visual engineering tasks (v3.0)
└── skills/
    ├── git-master-skill.yaml     # Git skill tasks (v3.0)
    ├── playwright-skill.yaml     # Browser automation tasks (v3.0)
    └── frontend-ui-ux-skill.yaml # UI/UX skill tasks (v3.0)
```

## CLI Options

```
Run Options:
  --all                 Run ALL models (free + low-cost + premium)
  --free                Run free models only
  --low-cost            Run low-cost paid models only
  --premium             Run premium models only
  --model <model>       Test specific model (can repeat)
  --agent <agent>       Test specific agent role (can repeat)
  --category <cat>      Test specific category v3.0 (can repeat)
  --judge <model>       Judge model to use [default: openai/gpt-5.2]
  --save                Save results to file
  --config              Generate recommended oh-my-opencode config
  --verbose, -v         Show prompts, outputs, and detailed judge scores
```

## Token Efficiency Tracking

The benchmark suite automatically tracks token usage and cost for each model run:

### Captured Metrics

- **Token Counts**: Input, output, and reasoning tokens per task
- **Cost**: Actual USD cost from opencode CLI
- **Cost Efficiency**: Quality score per dollar (higher = better value)

### Output Format

Benchmark results include three new sections:

1. **Total Tokens (k)**: Shows token consumption per agent role
2. **Total Cost ($)**: Cumulative cost per agent role
3. **Cost Efficiency**: Quality per dollar ranking

Example output:
```
💰 Token & Cost Efficiency:

Total Tokens (k):
Model                       oracle    librarian explore    Total
opencode/big-pickle         150k      120k      80k        350k

Total Cost ($):
Model                       oracle    librarian explore    Total
opencode/big-pickle         $0.150    $0.120    $0.080     $0.350

Cost Efficiency (quality per $):
Model                       oracle    librarian explore    Overall
opencode/big-pickle         5.3       6.2       9.5        7.0
```

### JSON Output

Saved results (`results/benchmark-YYYY-MM-DD.json`) include per-task metrics:
- `tokens`: `{input, output, reasoning, cache: {read, write}}`
- `cost`: Dollar amount
- `costEfficiency`: Quality score / cost

## Version Compatibility

| Benchmark Suite | oh-my-opencode Version | Notes |
|-----------------|------------------------|-------|
| v0.1.0 | v3.0+ | Full v3.0 support (agents, categories, skills) |
| v0.0.x | v2.x | Legacy 7-agent model |

## License

MIT
