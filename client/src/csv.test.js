import assert from 'node:assert/strict';
import test from 'node:test';
import { escapeCsvValue, generateCheckHistoryCsv } from './csv.js';

test('escapes CSV commas, quotes, and line breaks', () => {
  assert.equal(escapeCsvValue('up, operational'), '"up, operational"');
  assert.equal(escapeCsvValue('Timeout "quick"'), '"Timeout ""quick"""');
  assert.equal(escapeCsvValue('line one\nline two'), '"line one\nline two"');
  assert.equal(escapeCsvValue('plain'), 'plain');
});

test('generates only the header for empty or missing history', () => {
  const header = 'Timestamp,Status,HTTP status code,Response time (ms),Error';
  assert.equal(generateCheckHistoryCsv([]), header);
  assert.equal(generateCheckHistoryCsv(null), header);
});

test('uses blank fields for missing check values', () => {
  const csv = generateCheckHistoryCsv([{
    checkedAt: undefined,
    status: null,
    statusCode: undefined,
    responseTimeMs: null,
    error: undefined
  }]);

  assert.equal(
    csv,
    'Timestamp,Status,HTTP status code,Response time (ms),Error\r\n,,,,'
  );
});

test('generates all requested check history fields', () => {
  const csv = generateCheckHistoryCsv([{
    checkedAt: '2026-12-19T18:00:00.000Z',
    status: 'down',
    statusCode: 503,
    responseTimeMs: 240,
    error: 'Connection failed, retry'
  }]);

  assert.equal(
    csv,
    'Timestamp,Status,HTTP status code,Response time (ms),Error\r\n'
      + '2026-12-19T18:00:00.000Z,down,503,240,"Connection failed, retry"'
  );
});
