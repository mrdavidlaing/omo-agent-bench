import type { Task, JudgeScore, ScoringCriterion, AgentRole, TokenMetrics } from './types';
import { AGENT_SPEED_WEIGHTS, AGENT_TARGET_TIMES_MS, AGENT_MAX_TIMES_MS, AGENT_BONUS_TIMES_MS, AGENT_MAX_SPEED_BONUS, DEFAULT_JUDGE } from './types';
import { parseJsonEvents } from './parser';

function buildJudgePrompt(task: Task, modelOutput: string): string {
  const criteriaText = task.scoring.map((c, i) => {
    return `
Criterion ${i + 1}: ${c.name} (weight: ${c.weight})
Rubric:
  0 - ${c.rubric[0]}
  1 - ${c.rubric[1]}
  2 - ${c.rubric[2]}
  3 - ${c.rubric[3]}`;
  }).join('\n');

  return `You are an expert judge evaluating AI model outputs for software engineering tasks.

ORIGINAL TASK:
${task.prompt}

MODEL OUTPUT:
${modelOutput}

SCORING CRITERIA:
${criteriaText}

For each criterion, provide:
1. A score from 0-3 based on the rubric
2. A brief reasoning (1-2 sentences)

Respond in this exact JSON format:
{
  "scores": [
    {"criterion": "criterion_name", "score": 0-3, "reasoning": "brief explanation"},
    ...
  ]
}

Only respond with valid JSON, no other text.`;
}

interface JudgeResult {
  text: string;
  tokens?: TokenMetrics;
  cost?: number;
}

async function runJudge(model: string, prompt: string, timeoutMs = 180000): Promise<JudgeResult> {
  const proc = Bun.spawn(['opencode', 'run', '--format', 'json', '-m', model, prompt], {
    stdout: 'pipe',
    stderr: 'pipe',
  });

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      proc.kill();
      reject(new Error('Judge timeout'));
    }, timeoutMs);
  });

  const resultPromise = (async () => {
    const jsonOutput = await new Response(proc.stdout).text();
    await proc.exited;
    const parsed = parseJsonEvents(jsonOutput);
    return parsed;
  })();

  return Promise.race([resultPromise, timeoutPromise]);
}

export interface JudgeOutputResult {
  scores: JudgeScore[];
  tokens?: TokenMetrics;
  cost?: number;
}

export async function judgeOutput(
  task: Task, 
  modelOutput: string,
  judgeModel: string = DEFAULT_JUDGE
): Promise<JudgeOutputResult> {
  const prompt = buildJudgePrompt(task, modelOutput);
  
  try {
    const result = await runJudge(judgeModel, prompt);
    
    const jsonMatch = result.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error('  ⚠️ Judge did not return valid JSON');
      console.error(`  ⚠️ Raw output (first 500 chars): ${result.text.substring(0, 500)}`);
      return {
        scores: task.scoring.map(c => ({
          criterion: c.name,
          score: 0,
          reasoning: 'Judge failed to parse output',
        })),
        tokens: result.tokens,
        cost: result.cost,
      };
    }
    
    const parsed = JSON.parse(jsonMatch[0]);
    return {
      scores: parsed.scores as JudgeScore[],
      tokens: result.tokens,
      cost: result.cost,
    };
    
  } catch (error) {
    console.error(`  ⚠️ Judge error: ${(error as Error).message}`);
    return {
      scores: task.scoring.map(c => ({
        criterion: c.name,
        score: 0,
        reasoning: 'Judge execution failed',
      })),
    };
  }
}

export function calculateTaskScore(scores: JudgeScore[], criteria: ScoringCriterion[]): number {
  let totalWeight = 0;
  let weightedSum = 0;
  
  for (const criterion of criteria) {
    const score = scores.find(s => s.criterion === criterion.name);
    if (score) {
      const normalized = score.score / 3;
      weightedSum += normalized * criterion.weight;
      totalWeight += criterion.weight;
    }
  }
  
  return totalWeight > 0 ? weightedSum / totalWeight : 0;
}

export function calculateSpeedPenalty(durationMs: number, agent: AgentRole): number {
  const targetMs = AGENT_TARGET_TIMES_MS[agent];
  const maxMs = AGENT_MAX_TIMES_MS[agent];
  
  if (durationMs <= targetMs) return 0;
  if (durationMs >= maxMs) return 1;
  
  return (durationMs - targetMs) / (maxMs - targetMs);
}

export function calculateSpeedBonus(durationMs: number, agent: AgentRole): number {
  const bonusThresholdMs = AGENT_BONUS_TIMES_MS[agent];
  const maxBonus = AGENT_MAX_SPEED_BONUS[agent];
  
  if (bonusThresholdMs === 0 || maxBonus === 0) return 0;
  if (durationMs >= bonusThresholdMs) return 0;
  
  const bonusRatio = 1 - (durationMs / bonusThresholdMs);
  return bonusRatio * maxBonus;
}

export function calculateCostEfficiency(qualityScore: number, cost: number | undefined): number | undefined {
  if (cost === undefined) return undefined;
  if (cost === 0) return Infinity;
  return qualityScore / cost;
}

export function calculateEffectiveScore(
  qualityScore: number,
  durationMs: number,
  agent: AgentRole
): { effectiveScore: number; speedPenalty: number; speedBonus: number; qualityScore: number } {
  const speedPenalty = calculateSpeedPenalty(durationMs, agent);
  const speedBonus = calculateSpeedBonus(durationMs, agent);
  const speedWeight = AGENT_SPEED_WEIGHTS[agent];
  
  let effectiveScore = qualityScore * (1 - speedPenalty * speedWeight);
  effectiveScore = effectiveScore * (1 + speedBonus);
  effectiveScore = Math.min(effectiveScore, 1.0);
  
  return { effectiveScore, speedPenalty, speedBonus, qualityScore };
}
