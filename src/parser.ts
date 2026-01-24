import type { TokenMetrics } from './types';

export interface ParsedResult {
  text: string;
  tokens?: TokenMetrics;
  cost?: number;
}

export function parseJsonEvents(input: string): ParsedResult {
  let text = '';
  let tokens: TokenMetrics | undefined;
  let cost: number | undefined;

  if (!input.trim()) {
    return { text: '', tokens: undefined, cost: undefined };
  }

  const lines = input.split('\n');
  
  for (const line of lines) {
    if (!line.trim()) continue;
    
    try {
      const event = JSON.parse(line);
      
      if (event.type === 'text' && event.part?.text) {
        text += event.part.text;
      } else if (event.type === 'step_finish' && event.part) {
        if (event.part.tokens) {
          tokens = event.part.tokens;
        }
        if (event.part.cost !== undefined) {
          cost = event.part.cost;
        }
      }
    } catch (error) {
      console.warn(`Failed to parse JSON event: ${line.substring(0, 100)}`);
      continue;
    }
  }

  return { text, tokens, cost };
}
