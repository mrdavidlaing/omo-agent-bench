import { describe, test, expect } from 'bun:test';
import { parseJsonEvents } from './parser';

describe('parseJsonEvents', () => {
  test('extracts text from multiple text events', () => {
    const input = `{"type": "text", "part": {"text": "Hello"}}
{"type": "text", "part": {"text": " World"}}`;
    const result = parseJsonEvents(input);
    expect(result.text).toBe("Hello World");
  });

  test('extracts tokens from step_finish event', () => {
    const input = `{"type": "text", "part": {"text": "Answer"}}
{"type": "step_finish", "part": {"cost": 0.088, "tokens": {"input": 100, "output": 50, "reasoning": 0, "cache": {"read": 1000, "write": 500}}}}`;
    const result = parseJsonEvents(input);
    expect(result.text).toBe("Answer");
    expect(result.tokens).toEqual({
      input: 100,
      output: 50,
      reasoning: 0,
      cache: { read: 1000, write: 500 }
    });
    expect(result.cost).toBe(0.088);
  });

  test('handles malformed JSON without throwing', () => {
    const input = `{"type": "text", "part": {"text": "Good"}}
{invalid json here}
{"type": "text", "part": {"text": " text"}}`;
    const result = parseJsonEvents(input);
    expect(result.text).toBe("Good text");
    expect(result.tokens).toBeUndefined();
  });

  test('returns undefined tokens if no step_finish event', () => {
    const input = `{"type": "text", "part": {"text": "Only text"}}`;
    const result = parseJsonEvents(input);
    expect(result.text).toBe("Only text");
    expect(result.tokens).toBeUndefined();
    expect(result.cost).toBeUndefined();
  });

  test('handles empty input', () => {
    const result = parseJsonEvents("");
    expect(result.text).toBe("");
    expect(result.tokens).toBeUndefined();
  });

  test('accumulates text from many events', () => {
    const input = `{"type": "text", "part": {"text": "A"}}
{"type": "text", "part": {"text": "B"}}
{"type": "text", "part": {"text": "C"}}`;
    const result = parseJsonEvents(input);
    expect(result.text).toBe("ABC");
  });
});
