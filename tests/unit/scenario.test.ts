import { describe, it, expect } from 'vitest';
import { validateScenario, loadScenario } from '../../src/sim/scenario';
import { baseScenario, contact } from './fixtures';

describe('scenario validation', () => {
  it('accepts a valid scenario', () => {
    const sc = baseScenario({ contacts: [contact()] });
    expect(validateScenario(sc)).toEqual([]);
    expect(() => loadScenario(sc)).not.toThrow();
  });

  it('rejects a non-object', () => {
    expect(validateScenario(null).length).toBeGreaterThan(0);
    expect(validateScenario(42).length).toBeGreaterThan(0);
  });

  it('flags a missing title', () => {
    const sc = baseScenario();
    delete (sc as unknown as Record<string, unknown>).title;
    expect(validateScenario(sc)).toContain('title is required');
  });

  it('flags an invalid difficulty', () => {
    const sc = { ...baseScenario(), difficulty: 'EXPERT' };
    expect(validateScenario(sc)).toContain('difficulty invalid');
  });

  it('flags an empty objectives list', () => {
    const sc = baseScenario({ objectives: [] });
    expect(validateScenario(sc)).toContain('objectives must be a non-empty array');
  });

  it('flags an invalid contact allegiance', () => {
    const bad = contact({ allegiance: 'ENEMY' as unknown as 'HOSTILE' });
    const sc = baseScenario({ contacts: [bad] });
    expect(validateScenario(sc)).toContain('contacts[0].allegiance invalid');
  });

  it('loadScenario throws on invalid input', () => {
    expect(() => loadScenario({})).toThrow(/Invalid scenario/);
  });
});
