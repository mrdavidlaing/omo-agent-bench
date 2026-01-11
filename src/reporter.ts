import { writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BenchmarkResult, AgentRole, ModelResult } from './types';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RESULTS_DIR = join(__dirname, '..', 'results');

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
    'oracle': 'oracle',
    'librarian': 'librarian',
    'explore': 'explore',
    'infrastructure-engineer': 'infra',
    'document-writer': 'docs',
    'supply-chain-engineer': 'supply',
  };

  console.log('📈 Effective Scores by Model and Agent Role (quality adjusted for speed):\n');
  
  const header = ['Model', ...agentNames.map(a => AGENT_ABBREV[a] ?? a.substring(0, 8)), 'Overall'];
  const headerLine = header.map((h, i) => h.padEnd(i === 0 ? 28 : 10)).join('');
  console.log(headerLine);
  console.log('-'.repeat(headerLine.length));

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
    console.log(row);
  }

  console.log('\n' + '='.repeat(80));
  console.log('⏱️  Average Response Times (seconds):');
  console.log('='.repeat(80) + '\n');

  const speedHeader = ['Model', ...agentNames.map(a => AGENT_ABBREV[a] ?? a.substring(0, 8)), 'Avg'];
  const speedHeaderLine = speedHeader.map((h, i) => h.padEnd(i === 0 ? 28 : 10)).join('');
  console.log(speedHeaderLine);
  console.log('-'.repeat(speedHeaderLine.length));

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
    console.log(row);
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
