#!/usr/bin/env bun

import { loadAllTasks } from './tasks';
import { runModel } from './runner';
import { judgeOutput, calculateTaskScore } from './judge';
import { FREE_MODELS, AGENT_ROLES, type AgentRole } from './types';

const JUDGE = 'google/gemini-2.5-flash';
const VERBOSE = process.argv.includes('--verbose') || process.argv.includes('-v');

function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 3) + '...';
}

async function quickBench() {
  const allTasks = await loadAllTasks();
  
  console.log('\n🚀 QUICK BENCHMARK (1 task per agent)\n');
  console.log('Models:', FREE_MODELS.join(', '));
  console.log('Judge:', JUDGE);
  console.log('Verbose:', VERBOSE ? 'ON' : 'OFF (use --verbose or -v to see prompts/outputs)');
  console.log('');

  const results: Record<string, Record<AgentRole, { score: number; time: number; status: string }>> = {};

  for (const model of FREE_MODELS) {
    console.log(`\n${'─'.repeat(50)}`);
    console.log(`🤖 ${model}`);
    console.log('─'.repeat(50));
    
    results[model] = {} as Record<AgentRole, { score: number; time: number; status: string }>;

    for (const agent of AGENT_ROLES) {
      const taskFile = allTasks.get(agent);
      if (!taskFile || !taskFile.tasks[0]) continue;

      const task = taskFile.tasks[0];
      
      if (VERBOSE) {
        console.log(`\n  📋 Task: ${task.id}`);
        console.log(`  ┌─ PROMPT ${'─'.repeat(40)}`);
        console.log(`  │ ${task.prompt.split('\n').join('\n  │ ')}`);
        console.log(`  └${'─'.repeat(45)}`);
      } else {
        process.stdout.write(`  ${agent.padEnd(25)}`);
      }

      const prompt = `Answer directly without tools:\n\n${task.prompt}`;
      const runResult = await runModel(model, prompt, 90000);

      if (!runResult.success) {
        if (VERBOSE) {
          console.log(`  ❌ FAILED: ${runResult.error} (${(runResult.durationMs/1000).toFixed(1)}s)`);
        } else {
          console.log(`❌ ${runResult.error} (${(runResult.durationMs/1000).toFixed(1)}s)`);
        }
        results[model][agent] = { score: 0, time: runResult.durationMs, status: 'failed' };
        continue;
      }

      if (VERBOSE) {
        console.log(`  ┌─ MODEL OUTPUT ${'─'.repeat(33)}`);
        const lines = runResult.output.split('\n').slice(0, 20);
        lines.forEach(line => console.log(`  │ ${truncate(line, 100)}`));
        if (runResult.output.split('\n').length > 20) {
          console.log(`  │ ... (${runResult.output.split('\n').length - 20} more lines)`);
        }
        console.log(`  └${'─'.repeat(45)}`);
      }

      const judgeResult = await judgeOutput(task, runResult.output, JUDGE);
      const totalScore = calculateTaskScore(judgeResult.scores, task.scoring);
      
      const pct = (totalScore * 100).toFixed(0);
      const time = (runResult.durationMs / 1000).toFixed(1);
      
      if (VERBOSE) {
        console.log(`  ⚖️  JUDGE SCORES:`);
        judgeResult.scores.forEach(s => {
          console.log(`     ${s.criterion}: ${s.score}/3 - ${truncate(s.reasoning, 60)}`);
        });
        console.log(`  📊 TOTAL: ${pct}% (${time}s)`);
      } else {
        console.log(`${pct.padStart(3)}% (${time}s)`);
      }
      
      results[model][agent] = { score: totalScore, time: runResult.durationMs, status: 'ok' };
    }
  }

  console.log('\n' + '═'.repeat(80));
  console.log('📊 SUMMARY');
  console.log('═'.repeat(80));
  
  const header = ['Model', ...AGENT_ROLES.map(a => a.slice(0, 8)), 'Avg'].join(' | ');
  console.log(header);
  console.log('─'.repeat(80));

  const modelScores: Record<string, number> = {};

  for (const model of FREE_MODELS) {
    const shortModel = model.replace('opencode/', '');
    const scores = AGENT_ROLES.map(a => {
      const r = results[model]?.[a];
      return r?.status === 'ok' ? `${(r.score * 100).toFixed(0)}%` : '---';
    });
    
    const validScores = AGENT_ROLES
      .map(a => results[model]?.[a])
      .filter(r => r?.status === 'ok')
      .map(r => r!.score);
    
    const avg = validScores.length > 0 
      ? (validScores.reduce((a, b) => a + b, 0) / validScores.length * 100).toFixed(0) + '%'
      : '---';
    
    modelScores[model] = validScores.length > 0 
      ? validScores.reduce((a, b) => a + b, 0) / validScores.length
      : 0;

    console.log([shortModel.padEnd(20), ...scores.map(s => s.padStart(8)), avg.padStart(5)].join(' | '));
  }

  console.log('\n' + '═'.repeat(80));
  console.log('🏆 RECOMMENDATIONS');
  console.log('═'.repeat(80));

  for (const agent of AGENT_ROLES) {
    let best = { model: '', score: -1 };
    for (const model of FREE_MODELS) {
      const r = results[model]?.[agent];
      if (r?.status === 'ok' && r.score > best.score) {
        best = { model, score: r.score };
      }
    }
    if (best.model) {
      console.log(`  ${agent.padEnd(25)} → ${best.model} (${(best.score * 100).toFixed(0)}%)`);
    }
  }

  console.log('\n📝 Recommended oh-my-opencode.json config:');
  const config: Record<string, { model: string }> = {};
  for (const agent of AGENT_ROLES) {
    let best = { model: '', score: -1 };
    for (const model of FREE_MODELS) {
      const r = results[model]?.[agent];
      if (r?.status === 'ok' && r.score > best.score) {
        best = { model, score: r.score };
      }
    }
    if (best.model) {
      config[agent] = { model: best.model };
    }
  }
  console.log(JSON.stringify({ agents: config }, null, 2));
}

quickBench().catch(console.error);
