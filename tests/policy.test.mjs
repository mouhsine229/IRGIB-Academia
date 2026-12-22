import test from 'node:test';
import assert from 'node:assert/strict';
import { effectiveDeadline, acceptsAnswer, scoreOnTwenty } from '../src/lib/policy.mjs';

test('deadline is based on server start plus duration and is capped by session close', () => {
  assert.equal(effectiveDeadline('2026-01-01T10:00:00Z', 60, '2026-01-01T12:00:00Z').toISOString(), '2026-01-01T11:00:00.000Z');
  assert.equal(effectiveDeadline('2026-01-01T10:30:00Z', 60, '2026-01-01T11:00:00Z').toISOString(), '2026-01-01T11:00:00.000Z');
});
test('answers after either deadline are rejected', () => {
  assert.equal(acceptsAnswer('2026-01-01T10:59:59Z', '2026-01-01T11:00:00Z', '2026-01-01T12:00:00Z'), true);
  assert.equal(acceptsAnswer('2026-01-01T11:00:01Z', '2026-01-01T11:00:00Z', '2026-01-01T12:00:00Z'), false);
  assert.equal(acceptsAnswer('2026-01-01T12:00:01Z', '2026-01-01T13:00:00Z', '2026-01-01T12:00:00Z'), false);
});
test('score uses server-side correct choices and normalizes to 20', () => {
  const questions = [{id:'a',correctAnswer:1,points:2},{id:'b',correctAnswer:0,points:1}];
  assert.equal(scoreOnTwenty([{questionId:'a',choice:1},{questionId:'b',choice:2}], questions), 13.33);
  assert.equal(scoreOnTwenty([], []), 0);
});
