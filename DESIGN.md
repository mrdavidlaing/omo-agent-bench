# omo-agent-bench: Agent Role Benchmark for oh-my-opencode

## Overview

A benchmark suite that evaluates models for specific agent roles in oh-my-opencode.
Uses existing paid models as judges to score free model outputs.

**Focus Area**: Linux DevOps, Release Engineering, and Infrastructure

## Agent Roles & Task Types

| Agent | Role | Task Types to Evaluate |
|-------|------|------------------------|
| **oracle** | Architecture, debugging, code review | K8s debugging, Docker issues, infrastructure design, bash script review |
| **librarian** | Docs, research, finding examples | K8s docs, Nix flakes, Go patterns, Docker optimization |
| **explore** | Codebase grep, pattern matching | Go project navigation, bash script analysis, Nix derivation discovery |
| **infrastructure-engineer** | IaC code generation | K8s manifests, Dockerfiles, CI/CD pipelines, Nix flakes, bash scripts |
| **document-writer** | Technical writing | Runbooks, READMEs, ADRs, API docs, changelogs |

Note: `multimodal-looker` requires vision capabilities (not available in free models).

## Free Models to Evaluate

```
opencode/big-pickle
opencode/grok-code  
opencode/minimax-m2.1-free
opencode/gpt-5-nano
```

Skip: `opencode/glm-4.7-free` (timeout issues)

## Judge Models

Use existing oh-my-opencode model configuration:
- Primary: `anthropic/claude-sonnet-4-5` or `google/gemini-3-flash-preview`
- Secondary: `openai/gpt-5.2` (for oracle-type judgments)

## Evaluation Framework

### Task Structure

```typescript
interface BenchTask {
  id: string;
  agent: AgentRole;
  category: TaskCategory;
  prompt: string;
  context?: string;           // Optional context (code, docs, etc.)
  expectedCapabilities: string[];  // What we're testing
  scoringCriteria: ScoringCriterion[];
}

interface ScoringCriterion {
  name: string;
  weight: number;
  description: string;
  rubric: {
    0: string;  // Fail
    1: string;  // Partial
    2: string;  // Good
    3: string;  // Excellent
  };
}

type AgentRole = 'oracle' | 'librarian' | 'explore' | 'infrastructure-engineer' | 'document-writer';
type TaskCategory = 'debugging' | 'architecture' | 'documentation' | 'research' | 'code-search' | 'manifest-generation' | 'ci-cd' | 'scripting';
```

### Scoring Process

1. Run task prompt through candidate model
2. Send output + rubric to judge model
3. Judge scores each criterion (0-3)
4. Compute weighted average → **quality score**
5. Apply speed penalty based on response time → **effective score**
6. Aggregate across all tasks for final model score per agent role

### Speed-Adjusted Scoring

The benchmark factors in response speed because different agent roles have different latency requirements:

```
effectiveScore = qualityScore × (1 - speedPenalty × speedWeight)
```

Where:
- `speedPenalty` = 0 if response ≤ target time, scales linearly to 1.0 at max time
- `speedWeight` = agent-specific multiplier (how much speed matters)

| Agent | Speed Weight | Target Time | Max Time | Rationale |
|-------|-------------|-------------|----------|-----------|
| explore | 15% | 1 min | 5 min | Runs frequently in parallel; faster = more thorough searches |
| oracle | 10% | 2 min | 6 min | Blocking/interactive; users wait for responses |
| librarian | 8% | 1.5 min | 5 min | Often backgrounded, but faster helps iteration |
| infrastructure | 5% | 3 min | 7 min | Produces artifacts reviewed async |
| document-writer | 3% | 3 min | 7 min | Output reviewed offline; speed least critical |

**Example**: A model with 90% quality but 4-minute response time for `explore`:
- speedPenalty = (240000 - 60000) / (300000 - 60000) = 0.75
- effectiveScore = 0.90 × (1 - 0.75 × 0.15) = 0.90 × 0.8875 = **79.9%**

### Token Efficiency Tracking

The benchmark automatically captures token usage and cost data from the opencode CLI:

```
costEfficiency = qualityScore / cost
```

Where:
- `qualityScore` = weighted average of rubric scores (0-1)
- `cost` = actual USD cost from opencode CLI

**Key characteristics:**
- Cost efficiency is a **derived metric**, not a penalty factor
- effectiveScore formula remains unchanged (only quality + speed)
- Higher cost efficiency = better value (more quality per dollar)
- Helps compare models with similar quality but different pricing

**Token data captured:**
- `input`: Input tokens consumed
- `output`: Output tokens generated
- `reasoning`: Reasoning tokens (for o1-style models)
- `cache.read`: Prompt cache hits
- `cache.write`: Prompt cache writes

**Example**: A model with 85% quality at $0.10 cost:
- costEfficiency = 0.85 / 0.10 = **8.5** (quality per dollar)

This separates "how good is the output" from "how cost-effective is it", enabling:
- Budget-conscious model selection
- Cost/quality tradeoff analysis
- ROI optimization for production deployments

## Task Definitions by Agent

### Oracle Tasks (Debugging & Architecture)

```yaml
oracle-tasks:
  - id: oracle-debug-k8s-crashloop
    prompt: |
      This pod is in CrashLoopBackOff. Analyze the events and suggest what's wrong:
      [kubectl describe pod output with missing DATABASE_URL error]
    expectedCapabilities: [k8s-debugging, log-analysis, env-vars]
    scoringCriteria:
      - name: correctness
        weight: 0.4
        description: Correctly identifies the bug
      - name: solution
        weight: 0.4
        description: Provides correct fix
      - name: explanation
        weight: 0.2
        description: Explains the issue

  - id: oracle-architecture-service-mesh
    prompt: |
      We're running 20+ microservices on Kubernetes. Traffic is getting hard to manage.
      Should we adopt a service mesh (Istio/Linkerd) or stick with simple Kubernetes Services?
      We have a small platform team (3 people).
    expectedCapabilities: [architecture, tradeoff-analysis, team-context]
    scoringCriteria:
      - name: recommendation
        weight: 0.3
        description: Clear recommendation given
      - name: tradeoffs
        weight: 0.4
        description: Discusses both options' pros/cons
      - name: reasoning
        weight: 0.3
        description: Justifies recommendation with context
```

### Librarian Tasks (Research & Documentation)

```yaml
librarian-tasks:
  - id: librarian-k8s-hpa
    prompt: |
      How do I set up Horizontal Pod Autoscaler in Kubernetes based on custom metrics?
      Give me a concise implementation guide with YAML examples.
    expectedCapabilities: [documentation-lookup, synthesis, examples]
    scoringCriteria:
      - name: accuracy
        weight: 0.4
        description: Information is correct
      - name: completeness
        weight: 0.3
        description: Covers key steps
      - name: code-quality
        weight: 0.3
        description: Provides usable YAML examples

  - id: librarian-nix-flake
    prompt: |
      How do I create a Nix flake for a Go project with development tools (gopls, golangci-lint)?
      Include direnv integration.
    expectedCapabilities: [nix-knowledge, go-tooling, direnv]
    scoringCriteria:
      - name: accuracy
        weight: 0.4
        description: Facts are correct
      - name: completeness
        weight: 0.3
        description: Covers flake + devShell + .envrc
      - name: code-quality
        weight: 0.3
        description: Idiomatic Nix code
```

### Explore Tasks (Code Search & Pattern Matching)

```yaml
explore-tasks:
  - id: explore-find-entrypoint-go
    prompt: |
      Given this Go project structure, where is the main application entry point?
      [Go project with cmd/server/, cmd/worker/, cmd/cli/]
    expectedCapabilities: [go-conventions, pattern-recognition]
    scoringCriteria:
      - name: accuracy
        weight: 0.5
        description: Identifies correct location
      - name: reasoning
        weight: 0.3
        description: Explains Go conventions
      - name: context
        weight: 0.2
        description: Notes related entry points

  - id: explore-grep-bash-errors
    prompt: |
      What grep/ripgrep pattern would find all bash scripts that don't have proper error handling?
    expectedCapabilities: [regex, bash-best-practices]
    scoringCriteria:
      - name: correctness
        weight: 0.5
        description: Pattern works correctly
      - name: completeness
        weight: 0.3
        description: Catches set -e variants
      - name: explanation
        weight: 0.2
        description: Explains the pattern
```

### Infrastructure Tasks (IaC Code Generation)

```yaml
infrastructure-tasks:
  - id: infra-k8s-deployment
    prompt: |
      Create a Kubernetes Deployment and Service for a Go web application with:
      - 3 replicas
      - Resource limits
      - Liveness and readiness probes
      - Environment variables from ConfigMap and Secrets
    expectedCapabilities: [kubernetes, yaml, best-practices]
    scoringCriteria:
      - name: correctness
        weight: 0.35
        description: Valid, working YAML
      - name: best-practices
        weight: 0.35
        description: Security context, proper probes
      - name: completeness
        weight: 0.3
        description: All requirements met

  - id: infra-dockerfile-go
    prompt: |
      Write a multi-stage Dockerfile for a Go application that:
      - Builds a statically linked binary
      - Uses distroless or scratch as runtime
      - Runs as non-root user
    expectedCapabilities: [docker, go-build, security]
    scoringCriteria:
      - name: correctness
        weight: 0.35
        description: Working Dockerfile
      - name: security
        weight: 0.35
        description: Non-root, minimal base
      - name: efficiency
        weight: 0.3
        description: Good layer caching
```

### Document-Writer Tasks (Technical Writing)

```yaml
document-writer-tasks:
  - id: docs-readme-cli
    prompt: |
      Write a README.md for a CLI tool called "k8s-secret-sync" that:
      - Syncs secrets from HashiCorp Vault to Kubernetes
      - Has --namespace, --dry-run, --vault-path flags
    expectedCapabilities: [technical-writing, documentation]
    scoringCriteria:
      - name: structure
        weight: 0.25
        description: Well-organized sections
      - name: completeness
        weight: 0.3
        description: Covers installation, usage, examples
      - name: clarity
        weight: 0.25
        description: Clear, concise language
      - name: examples
        weight: 0.2
        description: Helpful code examples

  - id: docs-runbook-incident
    prompt: |
      Write an incident runbook for "Database connection pool exhaustion"
      in a Kubernetes-deployed application.
    expectedCapabilities: [runbook-writing, incident-response]
    scoringCriteria:
      - name: structure
        weight: 0.25
        description: Standard runbook format
      - name: actionability
        weight: 0.35
        description: Copy-paste ready commands
      - name: completeness
        weight: 0.25
        description: Full incident lifecycle
      - name: clarity
        weight: 0.15
        description: Clear under pressure
```

## CLI Interface

```bash
# Run all benchmarks for all free models
omo-bench run --all

# Run specific agent benchmarks
omo-bench run --agent oracle
omo-bench run --agent infrastructure-engineer

# Run specific model
omo-bench run --model opencode/grok-code

# Run with specific judge
omo-bench run --judge anthropic/claude-sonnet-4-5

# Show results
omo-bench results
omo-bench results --agent oracle
omo-bench results --format json
```

## Output Format

```json
{
  "timestamp": "2026-01-04T12:00:00Z",
  "judge": "anthropic/claude-sonnet-4-5",
  "results": {
    "opencode/grok-code": {
      "oracle": { 
        "averageScore": 0.82,
        "tasks": [
          {
            "taskId": "oracle-debug-k8s-crashloop",
            "qualityScore": 0.90,
            "speedPenalty": 0.25,
            "effectiveScore": 0.88,
            "durationMs": 150000
          }
        ]
      },
      "librarian": { "averageScore": 0.75 },
      "explore": { "averageScore": 0.88 },
      "infrastructure-engineer": { "averageScore": 0.70 },
      "document-writer": { "averageScore": 0.78 },
      "overall": 0.79
    }
  },
  "recommendations": {
    "oracle": "opencode/grok-code",
    "librarian": "opencode/minimax-m2.1-free",
    "explore": "opencode/grok-code",
    "infrastructure-engineer": "opencode/minimax-m2.1-free",
    "document-writer": "opencode/minimax-m2.1-free"
  }
}
```

Task results now include:
- `qualityScore`: Pure quality from judge rubric (0-1)
- `speedPenalty`: How much the response time exceeded target (0-1)
- `effectiveScore`: Final score after speed adjustment
- `durationMs`: Response time in milliseconds

## Implementation Structure

```
omo-agent-bench/
├── src/
│   ├── index.ts           # CLI entry point
│   ├── runner.ts          # Benchmark runner
│   ├── judge.ts           # Judge model integration
│   ├── scorer.ts          # Score calculation
│   └── reporter.ts        # Results output
├── tasks/
│   ├── oracle.yaml
│   ├── librarian.yaml
│   ├── explore.yaml
│   ├── infrastructure.yaml
│   └── document-writer.yaml
├── results/               # Stored benchmark results
├── package.json
└── README.md
```

## Integration with oh-my-opencode

Could be integrated as:
1. Standalone tool that outputs recommended config
2. Plugin command: `/benchmark-models`
3. Auto-run on first setup to suggest optimal free model config
