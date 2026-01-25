import { writeFile, readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BenchmarkResult, AgentRole, ModelResult } from './types';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RESULTS_DIR = join(__dirname, '..', 'results');

const GRAY_BG = '\x1b[100m';
const RESET = '\x1b[0m';

export function printResults(results: BenchmarkResult): void {
  console.log('\n' + '='.repeat(80));
  console.log('📊 BENCHMARK RESULTS');
  console.log('='.repeat(80));
  console.log(`Judge: ${results.judge}`);
  console.log(`Timestamp: ${results.timestamp}`);
  console.log('');

  const models = Object.keys(results.results);
  const agentResults = results.results[models[0]]?.agents ?? [];
  const agentNames = agentResults.map(a => a.agent);

  const AGENT_ABBREV: Record<string, string> = {
    'sisyphus': 'sisyphus',
    'atlas': 'atlas',
    'oracle': 'oracle',
    'librarian': 'librarian',
    'explore': 'explore',
    'multimodal-looker': 'multimod',
    'prometheus': 'promethe',
    'metis': 'metis',
    'momus': 'momus',
    'sisyphus-junior': 'junior',
    'infrastructure-engineer': 'infra',
    'document-writer': 'docs',
    'supply-chain-engineer': 'supply',
  };

  console.log('📈 Effective Scores by Model and Agent Role (quality adjusted for speed):\n');
  
  const header = ['Model', ...agentNames.map(a => AGENT_ABBREV[a] ?? a.substring(0, 8)), 'Overall'];
  const headerLine = header.map((h, i) => h.padEnd(i === 0 ? 28 : 10)).join('');
  console.log(`${GRAY_BG}${headerLine}${RESET}`);
  console.log('-'.repeat(headerLine.length));

  let rowIndex = 0;
  for (const [model, modelResult] of Object.entries(results.results)) {
    const scores = modelResult.agents.map(a => 
      (a.averageScore * 100).toFixed(0) + '%'
    );
    const overall = (modelResult.overallScore * 100).toFixed(1) + '%';
    
    const row = [
      model.padEnd(28),
      ...scores.map(s => s.padEnd(10)),
      overall,
    ].join('');
    
    const bg = rowIndex % 2 === 1 ? GRAY_BG : '';
    const reset = rowIndex % 2 === 1 ? RESET : '';
    console.log(`${bg}${row}${reset}`);
    rowIndex++;
  }

  console.log('\n' + '='.repeat(80));
  console.log('⏱️  Average Response Times (seconds):');
  console.log('='.repeat(80) + '\n');

  const speedHeader = ['Model', ...agentNames.map(a => AGENT_ABBREV[a] ?? a.substring(0, 8)), 'Avg'];
  const speedHeaderLine = speedHeader.map((h, i) => h.padEnd(i === 0 ? 28 : 10)).join('');
  console.log(`${GRAY_BG}${speedHeaderLine}${RESET}`);
  console.log('-'.repeat(speedHeaderLine.length));

  rowIndex = 0;
  for (const [model, modelResult] of Object.entries(results.results)) {
    const times = modelResult.agents.map(a => {
      const avgMs = a.tasks.reduce((sum, t) => sum + t.durationMs, 0) / (a.tasks.length || 1);
      return (avgMs / 1000).toFixed(0) + 's';
    });
    const overallAvgMs = modelResult.agents.reduce((sum, a) => {
      return sum + a.tasks.reduce((s, t) => s + t.durationMs, 0) / (a.tasks.length || 1);
    }, 0) / (modelResult.agents.length || 1);
    const overallAvg = (overallAvgMs / 1000).toFixed(0) + 's';
    
    const row = [
      model.padEnd(28),
      ...times.map(s => s.padEnd(10)),
      overallAvg,
    ].join('');
    
    const bg = rowIndex % 2 === 1 ? GRAY_BG : '';
    const reset = rowIndex % 2 === 1 ? RESET : '';
    console.log(`${bg}${row}${reset}`);
    rowIndex++;
  }

  console.log('\n' + '='.repeat(80));
  console.log('💰 Token & Cost Efficiency:');
  console.log('='.repeat(80) + '\n');

  const costHeader = ['Model', ...agentNames.map(a => AGENT_ABBREV[a] ?? a.substring(0, 8)), 'Total'];
  const costHeaderLine = costHeader.map((h, i) => h.padEnd(i === 0 ? 28 : 10)).join('');
  console.log('Total Tokens (k):');
  console.log(`${GRAY_BG}${costHeaderLine}${RESET}`);
  console.log('-'.repeat(costHeaderLine.length));

  rowIndex = 0;
  for (const [model, modelResult] of Object.entries(results.results)) {
    const tokenCounts = modelResult.agents.map(a => {
      const totalTokens = a.tasks.reduce((sum, t) => {
        if (!t.tokens) return sum;
        return sum + t.tokens.input + t.tokens.output + t.tokens.reasoning;
      }, 0);
      return totalTokens > 0 ? (totalTokens / 1000).toFixed(0) + 'k' : 'N/A';
    });
    const overallTokens = modelResult.agents.reduce((sum, a) => {
      return sum + a.tasks.reduce((s, t) => {
        if (!t.tokens) return s;
        return s + t.tokens.input + t.tokens.output + t.tokens.reasoning;
      }, 0);
    }, 0);
    const overallTokensStr = overallTokens > 0 ? (overallTokens / 1000).toFixed(0) + 'k' : 'N/A';
    
    const row = [
      model.padEnd(28),
      ...tokenCounts.map(s => s.padEnd(10)),
      overallTokensStr,
    ].join('');
    
    const bg = rowIndex % 2 === 1 ? GRAY_BG : '';
    const reset = rowIndex % 2 === 1 ? RESET : '';
    console.log(`${bg}${row}${reset}`);
    rowIndex++;
  }

  console.log('\nTotal Cost ($):');
  console.log(`${GRAY_BG}${costHeaderLine}${RESET}`);
  console.log('-'.repeat(costHeaderLine.length));

  rowIndex = 0;
  for (const [model, modelResult] of Object.entries(results.results)) {
    const costs = modelResult.agents.map(a => {
      const totalCost = a.tasks.reduce((sum, t) => sum + (t.cost ?? 0), 0);
      return totalCost > 0 ? '$' + totalCost.toFixed(3) : 'N/A';
    });
    const overallCost = modelResult.agents.reduce((sum, a) => {
      return sum + a.tasks.reduce((s, t) => s + (t.cost ?? 0), 0);
    }, 0);
    const overallCostStr = overallCost > 0 ? '$' + overallCost.toFixed(3) : 'N/A';
    
    const row = [
      model.padEnd(28),
      ...costs.map(s => s.padEnd(10)),
      overallCostStr,
    ].join('');
    
    const bg = rowIndex % 2 === 1 ? GRAY_BG : '';
    const reset = rowIndex % 2 === 1 ? RESET : '';
    console.log(`${bg}${row}${reset}`);
    rowIndex++;
  }

  console.log('\nCost Efficiency (quality per $):');
  console.log(`${GRAY_BG}${costHeaderLine}${RESET}`);
  console.log('-'.repeat(costHeaderLine.length));

  rowIndex = 0;
  for (const [model, modelResult] of Object.entries(results.results)) {
    const efficiencies = modelResult.agents.map(a => {
      const totalCost = a.tasks.reduce((sum, t) => sum + (t.cost ?? 0), 0);
      const avgCostEff = totalCost > 0 ? a.averageScore / totalCost : 0;
      return avgCostEff > 0 ? avgCostEff.toFixed(1) : 'N/A';
    });
    const overallCost = modelResult.agents.reduce((sum, a) => {
      return sum + a.tasks.reduce((s, t) => s + (t.cost ?? 0), 0);
    }, 0);
    const overallEff = overallCost > 0 ? (modelResult.overallScore / overallCost).toFixed(1) : 'N/A';
    
    const row = [
      model.padEnd(28),
      ...efficiencies.map(s => s.padEnd(10)),
      overallEff,
    ].join('');
    
    const bg = rowIndex % 2 === 1 ? GRAY_BG : '';
    const reset = rowIndex % 2 === 1 ? RESET : '';
    console.log(`${bg}${row}${reset}`);
    rowIndex++;
  }

  const grandTotalCost = Object.values(results.results).reduce((sum, modelResult) => {
    return sum + modelResult.agents.reduce((s, a) => {
      return s + a.tasks.reduce((t, task) => t + (task.cost ?? 0), 0);
    }, 0);
  }, 0);

  const grandTotalJudgeCost = Object.values(results.results).reduce((sum, modelResult) => {
    return sum + modelResult.agents.reduce((s, a) => {
      return s + a.tasks.reduce((t, task) => t + (task.judgeCost ?? 0), 0);
    }, 0);
  }, 0);

  const grandTotalTokens = Object.values(results.results).reduce((sum, modelResult) => {
    return sum + modelResult.agents.reduce((s, a) => {
      return s + a.tasks.reduce((t, task) => {
        if (!task.tokens) return t;
        return t + task.tokens.input + task.tokens.output + task.tokens.reasoning;
      }, 0);
    }, 0);
  }, 0);

  const grandTotalJudgeTokens = Object.values(results.results).reduce((sum, modelResult) => {
    return sum + modelResult.agents.reduce((s, a) => {
      return s + a.tasks.reduce((t, task) => {
        if (!task.judgeTokens) return t;
        return t + task.judgeTokens.input + task.judgeTokens.output + task.judgeTokens.reasoning;
      }, 0);
    }, 0);
  }, 0);

  if (grandTotalCost > 0 || grandTotalTokens > 0 || grandTotalJudgeCost > 0 || grandTotalJudgeTokens > 0) {
    console.log('\n' + '-'.repeat(80));
    console.log('💵 BENCHMARK TOTALS:');
    if (grandTotalTokens > 0) {
      console.log(`   Model Tokens: ${(grandTotalTokens / 1000).toFixed(0)}k tokens`);
    }
    if (grandTotalCost > 0) {
      console.log(`   Model Cost: $${grandTotalCost.toFixed(3)}`);
    }
    if (grandTotalJudgeTokens > 0) {
      console.log(`   Judge Tokens: ${(grandTotalJudgeTokens / 1000).toFixed(0)}k tokens (${results.judge})`);
    }
    if (grandTotalJudgeCost > 0) {
      console.log(`   Judge Cost: $${grandTotalJudgeCost.toFixed(3)} (${results.judge})`);
    }
    const combinedCost = grandTotalCost + grandTotalJudgeCost;
    const combinedTokens = grandTotalTokens + grandTotalJudgeTokens;
    if (combinedCost > 0 || combinedTokens > 0) {
      console.log(`   ────────────────────`);
      if (combinedTokens > 0) {
        console.log(`   Total Tokens: ${(combinedTokens / 1000).toFixed(0)}k tokens`);
      }
      if (combinedCost > 0) {
        console.log(`   Total Cost: $${combinedCost.toFixed(3)}`);
      }
    }
  }

  console.log('\n' + '='.repeat(80));
  console.log('🏆 RECOMMENDATIONS (Best effective score per agent role):');
  console.log('='.repeat(80) + '\n');

  for (const [agent, model] of Object.entries(results.recommendations)) {
    const modelResult = results.results[model];
    const agentResult = modelResult?.agents.find(a => a.agent === agent);
    const avgMs = agentResult?.tasks.reduce((sum, t) => sum + t.durationMs, 0) ?? 0;
    const avgTime = agentResult ? (avgMs / agentResult.tasks.length / 1000).toFixed(0) : '?';
    const score = agentResult ? (agentResult.averageScore * 100).toFixed(0) : '?';
    console.log(`  ${agent.padEnd(25)} → ${model.padEnd(30)} (${score}% @ ${avgTime}s avg)`);
  }

  console.log('\n' + '='.repeat(80));
}

export function generateConfig(recommendations: Record<AgentRole, string>): string {
  const config = {
    "$schema": "https://raw.githubusercontent.com/code-yeongyu/oh-my-opencode/master/assets/oh-my-opencode.schema.json",
    "google_auth": false,
    "agents": {} as Record<string, { model: string }>,
  };

  for (const [agent, model] of Object.entries(recommendations)) {
    config.agents[agent] = { model };
  }

  return JSON.stringify(config, null, 2);
}

export async function saveResults(results: BenchmarkResult): Promise<string> {
  const filename = `benchmark-${new Date().toISOString().split('T')[0]}.json`;
  const filepath = join(RESULTS_DIR, filename);
  
  await writeFile(filepath, JSON.stringify(results, null, 2));
  console.log(`\n💾 Results saved to: ${filepath}`);
  
  return filepath;
}

export async function saveRecommendedConfig(recommendations: Record<AgentRole, string>): Promise<string> {
  const config = generateConfig(recommendations);
  const filepath = join(RESULTS_DIR, 'recommended-config.json');
  
  await writeFile(filepath, config);
  console.log(`📝 Recommended config saved to: ${filepath}`);
  
  return filepath;
}

export async function loadResults(filepath: string): Promise<BenchmarkResult> {
  const content = await readFile(filepath, 'utf-8');
  return JSON.parse(content) as BenchmarkResult;
}
