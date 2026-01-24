export type AgentRole =
  | 'sisyphus'
  | 'atlas'
  | 'oracle'
  | 'librarian'
  | 'explore'
  | 'multimodal-looker'
  | 'prometheus'
  | 'metis'
  | 'momus'
  | 'sisyphus-junior';

/**
 * Category types for oh-my-opencode v3.0 category-based delegation.
 * Categories replace direct agent calls for task routing.
 */
export type Category =
  | 'visual-engineering'  // Frontend, UI/UX, styling (Gemini 3 Pro)
  | 'ultrabrain'          // Complex architecture (GPT-5.2-Codex xhigh)
  | 'artistry'            // Creative/artistic tasks (Gemini 3 Pro max)
  | 'quick'               // Trivial single-file changes (Claude Haiku 4.5)
  | 'unspecified-low'     // General low-effort tasks (Claude Sonnet 4.5)
  | 'unspecified-high'    // Complex general tasks (Claude Opus 4.5 max)
  | 'writing';            // Documentation, prose (Gemini 3 Flash)

export interface ScoringCriterion {
  name: string;
  weight: number;
  rubric: {
    0: string;
    1: string;
    2: string;
    3: string;
  };
}

export interface Task {
  id: string;
  category: string;
  prompt: string;
  expectedAnswer?: string;
  scoring: ScoringCriterion[];
}

export interface AgentTaskFile {
  agent: AgentRole;
  description: string;
  tasks: Task[];
}

/**
 * Task file format for category-based benchmarks (v3.0).
 * Uses 'category' key instead of 'agent' key.
 */
export interface CategoryTaskFile {
  category: Category;
  description: string;
  tasks: Task[];
}

export interface JudgeScore {
  criterion: string;
  score: number;
  reasoning: string;
}

export interface TokenMetrics {
  input: number;
  output: number;
  reasoning: number;
  cache: {
    read: number;
    write: number;
  };
}

export interface TaskResult {
  taskId: string;
  modelOutput: string;
  scores: JudgeScore[];
  qualityScore: number;
  speedBonus: number;
  speedPenalty: number;
  effectiveScore: number;
  durationMs: number;
  tokens?: TokenMetrics;
  cost?: number;
  tokenEfficiency?: number;
  costEfficiency?: number;
}

export interface AgentResult {
  agent: AgentRole;
  tasks: TaskResult[];
  averageScore: number;
}

export interface ModelResult {
  model: string;
  agents: AgentResult[];
  overallScore: number;
  timestamp: string;
}

export interface BenchmarkResult {
  judge: string;
  timestamp: string;
  results: Record<string, ModelResult>;
  recommendations: Record<AgentRole, string>;
}

export const FREE_MODELS = [
  'opencode/big-pickle',
  'opencode/gpt-5-nano',
] as const;

export const LOW_COST_MODELS = [
  'opencode/glm-4.7',
  'opencode/glm-4.6',
  'opencode/kimi-k2',
  'opencode/kimi-k2-thinking',
  'opencode/qwen3-coder-480b',
  'google/gemini-3-flash',
  'openai/gpt-5.1-codex-mini',
  'anthropic/claude-haiku-4-5',
  'anthropic/claude-3-5-haiku-latest',
] as const;

export const PREMIUM_MODELS = [
  'opencode/big-pickle',
  'opencode/gpt-5-nano',
  'opencode/glm-4.7',
  'opencode/glm-4.6',
  'opencode/kimi-k2',
  'opencode/kimi-k2-thinking',
  'opencode/qwen3-coder-480b',
  'google/gemini-3-flash',
  'google/gemini-3-pro',
  'openai/gpt-5.1-codex-mini',
  'openai/gpt-5',
  'openai/gpt-5-codex',
  'openai/gpt-5.1',
  'openai/gpt-5.1-codex',
  'openai/gpt-5.1-codex-max',
  'openai/gpt-5.2',
  'openai/gpt-5.2-codex',
  'anthropic/claude-3-5-haiku-latest',
  'anthropic/claude-haiku-4-5',
  'anthropic/claude-sonnet-4',
  'anthropic/claude-sonnet-4-5',
  'anthropic/claude-opus-4-5',
] as const;

export const ALL_MODELS = [...FREE_MODELS, ...LOW_COST_MODELS, ...PREMIUM_MODELS] as const;

export const DEFAULT_JUDGE = 'anthropic/claude-opus-4-5';

export const AGENT_ROLES: AgentRole[] = [
  'sisyphus',
  'atlas',
  'oracle',
  'librarian',
  'explore',
  'multimodal-looker',
  'prometheus',
  'metis',
  'momus',
  'sisyphus-junior',
];

/**
 * All v3.0 categories for category-based delegation benchmarks.
 */
export const CATEGORIES: Category[] = [
  'visual-engineering',
  'ultrabrain',
  'artistry',
  'quick',
  'unspecified-low',
  'unspecified-high',
  'writing',
];

/**
 * Speed weight configuration per agent role.
 *
 * Higher weight = speed matters more for this agent's effective score.
 * Formula: effectiveScore = qualityScore * (1 - speedPenalty * speedWeight)
 *
 * UPDATED for v3.0 agent roster (2026-01-24):
 *
 * New agents and their speed characteristics:
 * - atlas:           Master orchestrator - needs thoughtful delegation
 * - prometheus:      Strategic planning - benefits from deep thinking
 * - metis:           Plan consultation - reasoning over speed
 * - momus:           Plan validation - thoroughness critical
 * - multimodal-looker: Image/PDF analysis - processing time varies
 * - sisyphus-junior: Delegated execution - speed matters for simple tasks
 *
 * Existing agents:
 * - explore:         Fast responses strongly correlate with quality
 * - oracle:          Deeper thinking benefits reasoning tasks
 * - librarian:       Research tasks benefit from thoroughness
 *
 * Weights reflect how much speed should impact final score:
 */
export const AGENT_SPEED_WEIGHTS: Record<AgentRole, number> = {
  'sisyphus': 0.10,             // Medium: Orchestration needs clarity but reasoning matters
  'atlas': 0.08,                // Low-Medium: Master orchestration needs thoughtful delegation
  'oracle': 0.05,               // Low: Deeper thinking benefits reasoning tasks
  'librarian': 0.05,            // Low: Research tasks benefit from thoroughness
  'explore': 0.35,              // CRITICAL: Fast responses strongly correlate with quality
  'multimodal-looker': 0.10,    // Medium: Image/PDF processing time varies by complexity
  'prometheus': 0.03,           // Minimal: Strategic planning benefits from thoroughness
  'metis': 0.05,                // Low: Plan consultation needs thoughtful analysis
  'momus': 0.05,                // Low: Plan validation needs thorough review
  'sisyphus-junior': 0.20,      // High: Delegated execution - speed matters for simpler tasks
};

/**
 * Target response times per agent (in milliseconds).
 * Based on benchmark data showing optimal speed ranges per agent type.
 * Responses at or below target get no penalty.
 *
 * UPDATED for v3.0 agent roster (2026-01-24).
 */
export const AGENT_TARGET_TIMES_MS: Record<AgentRole, number> = {
  'sisyphus': 30_000,             // 30s - orchestration decisions should be quick
  'atlas': 35_000,                // 35s - master orchestration needs some deliberation
  'oracle': 35_000,               // 35s - reasoning benefits from time
  'librarian': 35_000,            // 35s - research needs some depth
  'explore': 25_000,              // 25s - fast searches correlate with quality
  'multimodal-looker': 45_000,    // 45s - image/PDF analysis takes time
  'prometheus': 60_000,           // 60s - strategic planning needs depth
  'metis': 40_000,                // 40s - plan consultation needs thought
  'momus': 40_000,                // 40s - plan validation needs thoroughness
  'sisyphus-junior': 25_000,      // 25s - delegated execution should be quick
};

/**
 * Maximum time before full speed penalty (in milliseconds).
 * Responses taking longer than this get maximum penalty.
 *
 * UPDATED for v3.0 agent roster (2026-01-24).
 */
export const AGENT_MAX_TIMES_MS: Record<AgentRole, number> = {
  'sisyphus': 90_000,             // 90s - orchestration shouldn't take too long
  'atlas': 120_000,               // 2 min - master orchestration can take time
  'oracle': 120_000,              // 2 min - complex reasoning allowed
  'librarian': 120_000,           // 2 min - research can take time
  'explore': 60_000,              // 60s - slow explore = likely hallucinating
  'multimodal-looker': 180_000,   // 3 min - complex documents/images need time
  'prometheus': 180_000,          // 3 min - strategic planning needs depth
  'metis': 120_000,               // 2 min - plan consultation
  'momus': 120_000,               // 2 min - plan validation
  'sisyphus-junior': 90_000,      // 90s - delegated tasks shouldn't take too long
};

/**
 * Bonus threshold times per agent (in milliseconds).
 * Responses faster than this get a speed bonus (only for speed-sensitive agents).
 *
 * UPDATED for v3.0 agent roster (2026-01-24).
 */
export const AGENT_BONUS_TIMES_MS: Record<AgentRole, number> = {
  'sisyphus': 20_000,             // 20s - fast orchestration decisions get bonus
  'atlas': 25_000,                // 25s - fast master orchestration gets bonus
  'oracle': 0,                    // No bonus - speed doesn't help reasoning
  'librarian': 0,                 // No bonus - research needs thoroughness
  'explore': 20_000,              // 20s - very fast explore gets bonus
  'multimodal-looker': 0,         // No bonus - analysis quality over speed
  'prometheus': 0,                // No bonus - planning needs depth
  'metis': 0,                     // No bonus - consultation needs thought
  'momus': 0,                     // No bonus - validation needs thoroughness
  'sisyphus-junior': 20_000,      // 20s - fast delegated execution gets bonus
};

/**
 * Maximum speed bonus multiplier per agent.
 * Very fast responses get effectiveScore *= (1 + maxBonus).
 *
 * UPDATED for v3.0 agent roster (2026-01-24).
 */
export const AGENT_MAX_SPEED_BONUS: Record<AgentRole, number> = {
  'sisyphus': 0.05,               // Up to +5% for fast orchestration
  'atlas': 0.05,                  // Up to +5% for fast master orchestration
  'oracle': 0,                    // No bonus
  'librarian': 0,                 // No bonus
  'explore': 0.10,                // Up to +10% for very fast explore
  'multimodal-looker': 0,         // No bonus - analysis quality over speed
  'prometheus': 0,                // No bonus - planning needs depth
  'metis': 0,                     // No bonus - consultation needs thought
  'momus': 0,                     // No bonus - validation needs thoroughness
  'sisyphus-junior': 0.08,        // Up to +8% for fast delegated execution
};
