import { readdir, readFile, stat } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import type { AgentTaskFile, AgentRole, CategoryTaskFile, Category } from './types';

const __dirname = dirname(fileURLToPath(import.meta.url));
const TASKS_DIR = join(__dirname, '..', 'tasks');
const CATEGORIES_DIR = join(TASKS_DIR, 'categories');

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

/**
 * Load all category-based task files from tasks/categories/ directory.
 * These are v3.0 style benchmarks using 'category' instead of 'agent' key.
 */
export async function loadAllCategoryTasks(): Promise<Map<Category, CategoryTaskFile>> {
  const tasks = new Map<Category, CategoryTaskFile>();

  // Check if categories directory exists
  try {
    await stat(CATEGORIES_DIR);
  } catch {
    // Categories directory doesn't exist yet, return empty map
    return tasks;
  }

  const files = await readdir(CATEGORIES_DIR);

  for (const file of files) {
    if (!file.endsWith('.yaml') && !file.endsWith('.yml')) continue;

    const content = await readFile(join(CATEGORIES_DIR, file), 'utf-8');
    const parsed = parseYaml(content) as CategoryTaskFile;

    // Verify this is a category file (has 'category' key, not 'agent')
    if (parsed.category) {
      tasks.set(parsed.category, parsed);
    }
  }

  return tasks;
}

export async function loadCategoryTasks(category: Category): Promise<CategoryTaskFile | null> {
  const allTasks = await loadAllCategoryTasks();
  return allTasks.get(category) ?? null;
}

export async function listCategories(): Promise<Category[]> {
  const tasks = await loadAllCategoryTasks();
  return Array.from(tasks.keys());
}
