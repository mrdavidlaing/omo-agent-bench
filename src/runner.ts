import type { Task, TokenMetrics } from './types';

export interface RunResult {
  output: string;
  durationMs: number;
  success: boolean;
  error?: string;
  tokens?: TokenMetrics;
  cost?: number;
}

export async function runModel(model: string, prompt: string, timeoutMs = 300000): Promise<RunResult> {
  const start = Date.now();
  
  try {
    const proc = Bun.spawn(['opencode', 'run', '-m', model, prompt], {
      stdout: 'pipe',
      stderr: 'pipe',
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        proc.kill();
        reject(new Error('Timeout'));
      }, timeoutMs);
    });

    const resultPromise = (async () => {
      const output = await new Response(proc.stdout).text();
      const stderr = await new Response(proc.stderr).text();
      const exitCode = await proc.exited;
      if (exitCode !== 0) {
        throw new Error(`Exit code ${exitCode}: ${stderr}`);
      }
      if (!output.trim() && stderr) {
        console.error(`  ⚠️ Empty stdout, stderr: ${stderr.substring(0, 200)}`);
      }
      return output.trim();
    })();

    const output = await Promise.race([resultPromise, timeoutPromise]);
    
    return {
      output,
      durationMs: Date.now() - start,
      success: true,
    };
  } catch (error) {
    const err = error as Error;
    return {
      output: '',
      durationMs: Date.now() - start,
      success: false,
      error: err.message,
    };
  }
}

export async function runTaskWithModel(model: string, task: Task): Promise<RunResult> {
  console.log(`  📝 Running task: ${task.id}`);
  
  const wrappedPrompt = `Answer this question directly without using any tools. Provide a complete answer in your response.

${task.prompt}`;
  
  const result = await runModel(model, wrappedPrompt);
  
  if (result.success) {
    console.log(`  ✅ Completed in ${result.durationMs}ms`);
  } else {
    console.log(`  ❌ Failed: ${result.error}`);
  }
  
  return result;
}
