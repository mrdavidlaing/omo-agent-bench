#!/usr/bin/env bun

import { parseArgs } from 'node:util';
import { loadAllTasks, loadAgentTasks, listAgents, loadAllCategoryTasks, loadCategoryTasks, listCategories } from './tasks';
import { runTaskWithModel } from './runner';
import { judgeOutput, calculateTaskScore, calculateEffectiveScore } from './judge';
import { printResults, saveResults, saveRecommendedConfig, loadResults } from './reporter';
import { FREE_MODELS, LOW_COST_MODELS, PREMIUM_MODELS, ALL_MODELS, AGENT_ROLES, CATEGORIES, DEFAULT_JUDGE, type AgentRole, type Category, type BenchmarkResult, type ModelResult, type AgentResult, type TaskResult } from './types';

function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 3) + '...';
}

function printHelp(): void {
  console.log(`
omo-agent-bench - Agent Role Benchmark for oh-my-opencode

Usage:
  bun src/index.ts run [options]     Run benchmarks
  bun src/index.ts show <file>       Display benchmark results from JSON file
  bun src/index.ts list              List available agents/tasks

Run Options:
  --all                 Run ALL models (free + low-cost + premium)
  --free                Run free models only
  --low-cost            Run low-cost paid models only
  --premium             Run premium models only
  --model <model>       Test specific model (can repeat)
  --agent <agent>       Test specific agent role (can repeat)
  --category <cat>      Test specific category v3.0 (can repeat)
  --judge <model>       Judge model to use [default: ${DEFAULT_JUDGE}]
  --save                Save results to file
  --config              Generate recommended oh-my-opencode config
  --verbose, -v         Show prompts, outputs, and detailed judge scores

Model Tiers:
  Free:      big-pickle, grok-code, minimax-m2.1-free, gpt-5-nano, glm-4.7-free
  Low-cost:  gpt-5-nano, gpt-5.1-codex-mini, claude-haiku-4-5, gemini-3-flash-preview
  Premium:   claude-opus-4-5, claude-sonnet-4-5, gemini-3-pro-preview, gpt-5.1-codex-max, gpt-5.2-codex, gpt-5.2

Examples:
  bun src/index.ts run --all              # All 15 models
  bun src/index.ts run --free             # Free models only
  bun src/index.ts run --low-cost         # Low-cost paid models
  bun src/index.ts run --premium          # Premium models
  bun src/index.ts run --model openai/gpt-5.2 --agent oracle
  bun src/index.ts run --category writing # Category benchmark (v3.0)
  bun src/index.ts run --all --save --config
  bun src/index.ts show results/benchmark-2026-01-25.json
  bun src/index.ts list
`);
}

async function runBenchmark(
  models: string[],
  agents: AgentRole[],
  judgeModel: string,
  verbose: boolean = false,
): Promise<BenchmarkResult> {
  const allTasks = await loadAllTasks();
  const results: Record<string, ModelResult> = {};
  
  console.log('\n🚀 Starting benchmark...');
  console.log(`📋 Models: ${models.join(', ')}`);
  console.log(`👥 Agents: ${agents.join(', ')}`);
  console.log(`⚖️  Judge: ${judgeModel}`);
  console.log(`🔍 Verbose: ${verbose ? 'ON' : 'OFF'}\n`);

  for (const model of models) {
    console.log(`\n${'='.repeat(50)}`);
    console.log(`🤖 Testing model: ${model}`);
    console.log('='.repeat(50));

    const agentResults: AgentResult[] = [];

    for (const agentRole of agents) {
      const agentTasks = allTasks.get(agentRole);
      if (!agentTasks) {
        console.log(`  ⚠️ No tasks found for agent: ${agentRole}`);
        continue;
      }

      console.log(`\n  📂 Agent: ${agentRole} (${agentTasks.tasks.length} tasks)`);
      
      const taskResults: TaskResult[] = [];

      for (const task of agentTasks.tasks) {
        const start = Date.now();
        
        if (verbose) {
          console.log(`\n  ┌─ TASK: ${task.id} ${'─'.repeat(30)}`);
          console.log(`  │ MODEL: ${model}`);
          console.log(`  │ PROMPT:`);
          task.prompt.split('\n').slice(0, 10).forEach(line => {
            console.log(`  │   ${truncate(line, 80)}`);
          });
          if (task.prompt.split('\n').length > 10) {
            console.log(`  │   ... (${task.prompt.split('\n').length - 10} more lines)`);
          }
        }
        
        const runResult = await runTaskWithModel(model, task);
        
        if (!runResult.success) {
          if (verbose) {
            console.log(`  │ ❌ FAILED: ${runResult.error}`);
            console.log(`  └${'─'.repeat(45)}`);
          }
          taskResults.push({
            taskId: task.id,
            modelOutput: '',
            scores: [],
            qualityScore: 0,
            speedBonus: 0,
            speedPenalty: 0,
            effectiveScore: 0,
            durationMs: runResult.durationMs,
            tokens: runResult.tokens,
            cost: runResult.cost,
          });
          continue;
        }

        if (verbose) {
          console.log(`  │ MODEL OUTPUT:`);
          runResult.output.split('\n').slice(0, 15).forEach(line => {
            console.log(`  │   ${truncate(line, 80)}`);
          });
          if (runResult.output.split('\n').length > 15) {
            console.log(`  │   ... (${runResult.output.split('\n').length - 15} more lines)`);
          }
        }

        console.log(`  ⚖️  Judging output...`);
        const judgeResult = await judgeOutput(task, runResult.output, judgeModel);
        const qualityScore = calculateTaskScore(judgeResult.scores, task.scoring);
        const taskDurationMs = Date.now() - start;
        const { effectiveScore, speedPenalty, speedBonus } = calculateEffectiveScore(qualityScore, taskDurationMs, agentRole);

        if (verbose) {
          console.log(`  │ JUDGE SCORES:`);
          judgeResult.scores.forEach(s => {
            console.log(`  │   ${s.criterion}: ${s.score}/3 - ${truncate(s.reasoning, 50)}`);
          });
          console.log(`  │ QUALITY: ${(qualityScore * 100).toFixed(1)}%`);
          if (speedBonus > 0) {
            console.log(`  │ SPEED BONUS: +${(speedBonus * 100).toFixed(1)}%`);
          }
          if (speedPenalty > 0) {
            console.log(`  │ SPEED PENALTY: -${(speedPenalty * 100).toFixed(1)}%`);
          }
          if (runResult.tokens) {
            const t = runResult.tokens;
            const totalTokens = t.input + t.output + t.reasoning;
            console.log(`  │ TOKENS: ${(totalTokens / 1000).toFixed(1)}k (in: ${(t.input / 1000).toFixed(1)}k, out: ${(t.output / 1000).toFixed(1)}k, reasoning: ${(t.reasoning / 1000).toFixed(1)}k)`);
            if (t.cache.read > 0 || t.cache.write > 0) {
              console.log(`  │ CACHE: read ${(t.cache.read / 1000).toFixed(1)}k, write ${(t.cache.write / 1000).toFixed(1)}k`);
            }
          }
          if (runResult.cost !== undefined) {
            console.log(`  │ COST: $${runResult.cost.toFixed(4)}`);
            if (qualityScore > 0 && runResult.cost > 0) {
              const costEfficiency = qualityScore / runResult.cost;
              console.log(`  │ EFFICIENCY: ${costEfficiency.toFixed(1)} quality per $`);
            }
          }
          console.log(`  └─ EFFECTIVE: ${(effectiveScore * 100).toFixed(1)}% ${'─'.repeat(22)}`);
        } else {
          const speedInfo = speedBonus > 0 
            ? `+${(speedBonus * 100).toFixed(0)}% bonus`
            : speedPenalty > 0 
              ? `-${(speedPenalty * 100).toFixed(0)}% penalty`
              : 'on target';
          console.log(`  📊 Score: ${(effectiveScore * 100).toFixed(1)}% (quality: ${(qualityScore * 100).toFixed(1)}%, speed: ${speedInfo})`);
        }

        taskResults.push({
          taskId: task.id,
          modelOutput: runResult.output,
          scores: judgeResult.scores,
          qualityScore,
          speedBonus,
          speedPenalty,
          effectiveScore,
          durationMs: taskDurationMs,
          tokens: runResult.tokens,
          cost: runResult.cost,
          costEfficiency: runResult.cost && runResult.cost > 0 ? qualityScore / runResult.cost : undefined,
          judgeTokens: judgeResult.tokens,
          judgeCost: judgeResult.cost,
        });
      }

      const avgScore = taskResults.length > 0
        ? taskResults.reduce((sum, t) => sum + t.effectiveScore, 0) / taskResults.length
        : 0;

      agentResults.push({
        agent: agentRole,
        tasks: taskResults,
        averageScore: avgScore,
      });

      console.log(`  ✅ Agent ${agentRole} average: ${(avgScore * 100).toFixed(1)}%`);
    }

    const overallScore = agentResults.length > 0
      ? agentResults.reduce((sum, a) => sum + a.averageScore, 0) / agentResults.length
      : 0;

    results[model] = {
      model,
      agents: agentResults,
      overallScore,
      timestamp: new Date().toISOString(),
    };
  }

  const recommendations = calculateRecommendations(results);

  return {
    judge: judgeModel,
    timestamp: new Date().toISOString(),
    results,
    recommendations,
  };
}

/**
 * Result type for category-based benchmarks (v3.0).
 * Uses category instead of agent for task grouping.
 */
interface CategoryResult {
  category: Category;
  tasks: TaskResult[];
  averageScore: number;
}

interface CategoryModelResult {
  model: string;
  categories: CategoryResult[];
  overallScore: number;
  timestamp: string;
}

interface CategoryBenchmarkResult {
  judge: string;
  timestamp: string;
  results: Record<string, CategoryModelResult>;
}

/**
 * Run category-based benchmarks (v3.0).
 * Similar to runBenchmark but uses categories instead of agents.
 */
async function runCategoryBenchmark(
  models: string[],
  categories: Category[],
  judgeModel: string,
  verbose: boolean = false,
): Promise<CategoryBenchmarkResult> {
  const allCategoryTasks = await loadAllCategoryTasks();
  const results: Record<string, CategoryModelResult> = {};

  console.log('\n🚀 Starting category benchmark (v3.0)...');
  console.log(`📋 Models: ${models.join(', ')}`);
  console.log(`🏷️  Categories: ${categories.join(', ')}`);
  console.log(`⚖️  Judge: ${judgeModel}`);
  console.log(`🔍 Verbose: ${verbose ? 'ON' : 'OFF'}\n`);

  for (const model of models) {
    console.log(`\n${'='.repeat(50)}`);
    console.log(`🤖 Testing model: ${model}`);
    console.log('='.repeat(50));

    const categoryResults: CategoryResult[] = [];

    for (const category of categories) {
      const categoryTasks = allCategoryTasks.get(category);
      if (!categoryTasks) {
        console.log(`  ⚠️ No tasks found for category: ${category}`);
        continue;
      }

      console.log(`\n  🏷️  Category: ${category} (${categoryTasks.tasks.length} tasks)`);

      const taskResults: TaskResult[] = [];

      for (const task of categoryTasks.tasks) {
        const start = Date.now();

        if (verbose) {
          console.log(`\n  ┌─ TASK: ${task.id} ${'─'.repeat(30)}`);
          console.log(`  │ MODEL: ${model}`);
          console.log(`  │ PROMPT:`);
          task.prompt.split('\n').slice(0, 10).forEach(line => {
            console.log(`  │   ${truncate(line, 80)}`);
          });
          if (task.prompt.split('\n').length > 10) {
            console.log(`  │   ... (${task.prompt.split('\n').length - 10} more lines)`);
          }
        }

        const runResult = await runTaskWithModel(model, task);

        if (!runResult.success) {
          if (verbose) {
            console.log(`  │ ❌ FAILED: ${runResult.error}`);
            console.log(`  └${'─'.repeat(45)}`);
          }
          taskResults.push({
            taskId: task.id,
            modelOutput: '',
            scores: [],
            qualityScore: 0,
            speedBonus: 0,
            speedPenalty: 0,
            effectiveScore: 0,
            durationMs: runResult.durationMs,
            tokens: runResult.tokens,
            cost: runResult.cost,
          });
          continue;
        }

        if (verbose) {
          console.log(`  │ MODEL OUTPUT:`);
          runResult.output.split('\n').slice(0, 15).forEach(line => {
            console.log(`  │   ${truncate(line, 80)}`);
          });
          if (runResult.output.split('\n').length > 15) {
            console.log(`  │   ... (${runResult.output.split('\n').length - 15} more lines)`);
          }
        }

        console.log(`  ⚖️  Judging output...`);
        const judgeResult = await judgeOutput(task, runResult.output, judgeModel);
        const qualityScore = calculateTaskScore(judgeResult.scores, task.scoring);
        const taskDurationMs = Date.now() - start;
        const effectiveScore = qualityScore;
        const speedBonus = 0;
        const speedPenalty = 0;

        if (verbose) {
          console.log(`  │ JUDGE SCORES:`);
          judgeResult.scores.forEach(s => {
            console.log(`  │   ${s.criterion}: ${s.score}/3 - ${truncate(s.reasoning, 50)}`);
          });
          console.log(`  │ QUALITY: ${(qualityScore * 100).toFixed(1)}%`);
          if (runResult.tokens) {
            const t = runResult.tokens;
            const totalTokens = t.input + t.output + t.reasoning;
            console.log(`  │ TOKENS: ${(totalTokens / 1000).toFixed(1)}k (in: ${(t.input / 1000).toFixed(1)}k, out: ${(t.output / 1000).toFixed(1)}k, reasoning: ${(t.reasoning / 1000).toFixed(1)}k)`);
            if (t.cache.read > 0 || t.cache.write > 0) {
              console.log(`  │ CACHE: read ${(t.cache.read / 1000).toFixed(1)}k, write ${(t.cache.write / 1000).toFixed(1)}k`);
            }
          }
          if (runResult.cost !== undefined) {
            console.log(`  │ COST: $${runResult.cost.toFixed(4)}`);
            if (qualityScore > 0 && runResult.cost > 0) {
              const costEfficiency = qualityScore / runResult.cost;
              console.log(`  │ EFFICIENCY: ${costEfficiency.toFixed(1)} quality per $`);
            }
          }
          console.log(`  └─ EFFECTIVE: ${(effectiveScore * 100).toFixed(1)}% ${'─'.repeat(22)}`);
        } else {
          console.log(`  📊 Score: ${(effectiveScore * 100).toFixed(1)}%`);
        }

        taskResults.push({
          taskId: task.id,
          modelOutput: runResult.output,
          scores: judgeResult.scores,
          qualityScore,
          speedBonus,
          speedPenalty,
          effectiveScore,
          durationMs: taskDurationMs,
          tokens: runResult.tokens,
          cost: runResult.cost,
          costEfficiency: runResult.cost && runResult.cost > 0 ? qualityScore / runResult.cost : undefined,
          judgeTokens: judgeResult.tokens,
          judgeCost: judgeResult.cost,
        });
      }

      const avgScore = taskResults.length > 0
        ? taskResults.reduce((sum, t) => sum + t.effectiveScore, 0) / taskResults.length
        : 0;

      categoryResults.push({
        category,
        tasks: taskResults,
        averageScore: avgScore,
      });

      console.log(`  ✅ Category ${category} average: ${(avgScore * 100).toFixed(1)}%`);
    }

    const overallScore = categoryResults.length > 0
      ? categoryResults.reduce((sum, c) => sum + c.averageScore, 0) / categoryResults.length
      : 0;

    results[model] = {
      model,
      categories: categoryResults,
      overallScore,
      timestamp: new Date().toISOString(),
    };
  }

  return {
    judge: judgeModel,
    timestamp: new Date().toISOString(),
    results,
  };
}

/**
 * Print category benchmark results.
 */
function printCategoryResults(results: CategoryBenchmarkResult): void {
  console.log('\n' + '='.repeat(60));
  console.log('📊 CATEGORY BENCHMARK RESULTS (v3.0)');
  console.log('='.repeat(60));

  for (const [model, modelResult] of Object.entries(results.results)) {
    console.log(`\n🤖 ${model}: ${(modelResult.overallScore * 100).toFixed(1)}%`);
    for (const catResult of modelResult.categories) {
      console.log(`   🏷️  ${catResult.category}: ${(catResult.averageScore * 100).toFixed(1)}%`);
    }
  }

  console.log('\n' + '='.repeat(60));
}

function calculateRecommendations(
  results: Record<string, ModelResult>
): Record<AgentRole, string> {
  const recommendations: Record<AgentRole, string> = {} as Record<AgentRole, string>;
  
  for (const agent of AGENT_ROLES) {
    let bestModel = '';
    let bestScore = -1;

    for (const [model, modelResult] of Object.entries(results)) {
      const agentResult = modelResult.agents.find(a => a.agent === agent);
      if (agentResult && agentResult.averageScore > bestScore) {
        bestScore = agentResult.averageScore;
        bestModel = model;
      }
    }

    if (bestModel) {
      recommendations[agent] = bestModel;
    }
  }

  return recommendations;
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    options: {
      all: { type: 'boolean', default: false },
      free: { type: 'boolean', default: false },
      'low-cost': { type: 'boolean', default: false },
      premium: { type: 'boolean', default: false },
      model: { type: 'string', multiple: true, default: [] },
      agent: { type: 'string', multiple: true, default: [] },
      category: { type: 'string', multiple: true, default: [] },
      judge: { type: 'string', default: DEFAULT_JUDGE },
      save: { type: 'boolean', default: false },
      config: { type: 'boolean', default: false },
      verbose: { type: 'boolean', short: 'v', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
    allowPositionals: true,
  });

  const command = positionals[0];

  if (values.help || (!command && positionals.length === 0)) {
    printHelp();
    return;
  }

  if (command === 'list') {
    const agents = await listAgents();
    console.log('\n📋 Available Agents:');
    for (const agent of agents) {
      const tasks = await loadAgentTasks(agent);
      console.log(`  - ${agent} (${tasks?.tasks.length ?? 0} tasks)`);
    }

    // List category-based tasks (v3.0)
    const categories = await listCategories();
    if (categories.length > 0) {
      console.log('\n🏷️  Available Categories (v3.0):');
      for (const category of categories) {
        const tasks = await loadCategoryTasks(category);
        console.log(`  - ${category} (${tasks?.tasks.length ?? 0} tasks)`);
      }
    }

    console.log('\n🤖 Free Models:');
    for (const model of FREE_MODELS) {
      console.log(`  - ${model}`);
    }
    console.log('\n💰 Low-Cost Models:');
    for (const model of LOW_COST_MODELS) {
      console.log(`  - ${model}`);
    }
    console.log('\n💎 Premium Models:');
    for (const model of PREMIUM_MODELS) {
      console.log(`  - ${model}`);
    }
    return;
  }

  if (command === 'show') {
    const filepath = positionals[1];
    if (!filepath) {
      console.error('❌ Error: Please provide a path to the results JSON file');
      console.log('\nUsage:');
      console.log('  bun src/index.ts show <filepath>');
      console.log('\nExample:');
      console.log('  bun src/index.ts show results/benchmark-2026-01-25.json');
      process.exit(1);
    }

    try {
      const results = await loadResults(filepath);
      printResults(results);
    } catch (error) {
      if (error instanceof Error) {
        console.error(`❌ Error loading results: ${error.message}`);
      } else {
        console.error('❌ Error loading results:', error);
      }
      process.exit(1);
    }

    return;
  }

  if (command === 'run') {
    let models: string[];
    if (values.model?.length) {
      models = values.model;
    } else if (values.all) {
      models = [...ALL_MODELS];
    } else if (values.premium) {
      models = [...PREMIUM_MODELS];
    } else if (values['low-cost']) {
      models = [...LOW_COST_MODELS];
    } else if (values.free) {
      models = [...FREE_MODELS];
    } else {
      models = [...FREE_MODELS];
    }

    // Check if running category-based benchmark (v3.0)
    if (values.category?.length) {
      const categories = values.category as Category[];
      const categoryResults = await runCategoryBenchmark(models, categories, values.judge!, values.verbose);
      printCategoryResults(categoryResults);
      // Note: Category results don't support --save or --config yet
      return;
    }

    const agents = values.agent?.length
      ? values.agent as AgentRole[]
      : AGENT_ROLES;

    const results = await runBenchmark(models, agents, values.judge!, values.verbose);

    printResults(results);

    if (values.save) {
      await saveResults(results);
    }

    if (values.config) {
      await saveRecommendedConfig(results.recommendations);
    }

    return;
  }

  printHelp();
}

main().catch(console.error);
