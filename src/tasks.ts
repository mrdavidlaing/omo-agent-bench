import { readdir, readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import type { AgentTaskFile, AgentRole } from './types';

const __dirname = dirname(fileURLToPath(import.meta.url));
const TASKS_DIR = join(__dirname, '..', 'tasks');

export async function loadAllTasks(): Promise<Map<AgentRole, AgentTaskFile>> {
  const tasks = new Map<AgentRole, AgentTaskFile>();
  const files = await readdir(TASKS_DIR);
  
  for (const file of files) {
    if (!file.endsWith('.yaml') && !file.endsWith('.yml')) continue;
    
    const content = await readFile(join(TASKS_DIR, file), 'utf-8');
    const parsed = parseYaml(content) as AgentTaskFile;
    tasks.set(parsed.agent, parsed);
  }
  
  return tasks;
}

export async function loadAgentTasks(agent: AgentRole): Promise<AgentTaskFile | null> {
  const allTasks = await loadAllTasks();
  return allTasks.get(agent) ?? null;
}

export async function listAgents(): Promise<AgentRole[]> {
  const tasks = await loadAllTasks();
  return Array.from(tasks.keys());
}
