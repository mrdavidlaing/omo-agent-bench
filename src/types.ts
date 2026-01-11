export type AgentRole = 'sisyphus' | 'oracle' | 'librarian' | 'explore' | 'infrastructure-engineer' | 'document-writer' | 'supply-chain-engineer';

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

export interface JudgeScore {
  criterion: string;
  score: number;
  reasoning: string;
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
  'opencode/grok-code',
  'opencode/minimax-m2.1-free',
  'opencode/gpt-5-nano',
  'opencode/glm-4.7-free',
] as const;

export const LOW_COST_MODELS = [
  'openai/gpt-5-nano',
  'openai/gpt-5.1-codex-mini',
  'anthropic/claude-haiku-4-5',
  'google/gemini-3-flash-preview',
] as const;

export const PREMIUM_MODELS = [
  'anthropic/claude-opus-4-5',
  'anthropic/claude-sonnet-4-5',
  'google/gemini-3-pro-preview',
  'openai/gpt-5.1-codex-max',
  'openai/gpt-5.2-codex',
  'openai/gpt-5.2',
] as const;

export const ALL_MODELS = [...FREE_MODELS, ...LOW_COST_MODELS, ...PREMIUM_MODELS] as const;

export const AGENT_ROLES: AgentRole[] = [
  'sisyphus',
  'oracle',
  'librarian',
  'explore',
  'infrastructure-engineer',
  'document-writer',
  'supply-chain-engineer',
];

/**
 * Speed weight configuration per agent role.
 * 
 * Higher weight = speed matters more for this agent's effective score.
 * Formula: effectiveScore = qualityScore * (1 - speedPenalty * speedWeight)
 * 
 * UPDATED based on empirical benchmark analysis (2026-01-10):
 * 
 * Correlation between speed and quality:
 * - explore:      Fast (<25s) = 75% quality, Slow (>40s) = 53% quality → +22% benefit from speed
 * - infra:        Fast (<25s) = 81% quality, Slow (>40s) = 62% quality → +19% benefit from speed  
 * - supply-chain: Fast (<25s) = 79% quality, Slow (>40s) = 60% quality → +19% benefit from speed
 * - oracle:       Fast (<25s) = 81% quality, Slow (>40s) = 84% quality → -3% (slower = better)
 * - librarian:    Fast (<25s) = 68% quality, Slow (>40s) = 71% quality → -3% (slower = better)
 * - docs:         Fast (<25s) = 71% quality, Slow (>40s) = 77% quality → -6% (slower = better)
 * 
 * Weights reflect how much speed should impact final score:
 */
export const AGENT_SPEED_WEIGHTS: Record<AgentRole, number> = {
  'sisyphus': 0.10,             // Medium: Orchestration needs clarity but reasoning matters
  'explore': 0.35,              // CRITICAL: Fast responses strongly correlate with quality
  'infrastructure-engineer': 0.30, // High: Speed correlates with confident pattern-matching
  'supply-chain-engineer': 0.30,   // High: Speed correlates with confident analysis
  'oracle': 0.05,               // Low: Deeper thinking benefits reasoning tasks
  'librarian': 0.05,            // Low: Research tasks benefit from thoroughness
  'document-writer': 0.03,      // Minimal: Quality documents need time
};

/**
 * Target response times per agent (in milliseconds).
 * Based on benchmark data showing optimal speed ranges per agent type.
 * Responses at or below target get no penalty.
 */
export const AGENT_TARGET_TIMES_MS: Record<AgentRole, number> = {
  'sisyphus': 30_000,             // 30s - orchestration decisions should be quick
  'explore': 25_000,              // 25s - fast searches correlate with quality
  'infrastructure-engineer': 25_000, // 25s - confident pattern matching
  'supply-chain-engineer': 30_000,   // 30s - analysis with some depth
  'oracle': 35_000,               // 35s - reasoning benefits from time
  'librarian': 35_000,            // 35s - research needs some depth
  'document-writer': 40_000,      // 40s - docs need completeness
};

/**
 * Maximum time before full speed penalty (in milliseconds).
 * Responses taking longer than this get maximum penalty.
 */
export const AGENT_MAX_TIMES_MS: Record<AgentRole, number> = {
  'sisyphus': 90_000,             // 90s - orchestration shouldn't take too long
  'explore': 60_000,              // 60s - slow explore = likely hallucinating
  'infrastructure-engineer': 90_000,  // 90s - slow infra = overthinking
  'supply-chain-engineer': 120_000,   // 2 min - security needs some depth
  'oracle': 120_000,              // 2 min - complex reasoning allowed
  'librarian': 120_000,           // 2 min - research can take time
  'document-writer': 180_000,     // 3 min - docs need completeness
};

/**
 * Bonus threshold times per agent (in milliseconds).
 * Responses faster than this get a speed bonus (only for speed-sensitive agents).
 */
export const AGENT_BONUS_TIMES_MS: Record<AgentRole, number> = {
  'sisyphus': 20_000,             // 20s - fast orchestration decisions get bonus
  'explore': 20_000,              // 20s - very fast explore gets bonus
  'infrastructure-engineer': 20_000,  // 20s - fast infra gets bonus
  'supply-chain-engineer': 25_000,    // 25s - fast supply-chain gets bonus
  'oracle': 0,                    // No bonus - speed doesn't help reasoning
  'librarian': 0,                 // No bonus - research needs thoroughness
  'document-writer': 0,           // No bonus - docs need completeness
};

/**
 * Maximum speed bonus multiplier per agent.
 * Very fast responses get effectiveScore *= (1 + maxBonus).
 */
export const AGENT_MAX_SPEED_BONUS: Record<AgentRole, number> = {
  'sisyphus': 0.05,               // Up to +5% for fast orchestration
  'explore': 0.10,                // Up to +10% for very fast explore
  'infrastructure-engineer': 0.08,    // Up to +8% for very fast infra
  'supply-chain-engineer': 0.08,      // Up to +8% for very fast supply-chain
  'oracle': 0,                    // No bonus
  'librarian': 0,                 // No bonus
  'document-writer': 0,           // No bonus
};
