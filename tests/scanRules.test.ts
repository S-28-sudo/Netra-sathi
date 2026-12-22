import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCurrencyProbabilities,
  matchCurrencyOcrFallback,
  extractMedicineHints,
  parseExpiryDate,
  validatePhoneNumber,
  canAddTrustedContact,
  parseVoiceCommand,
  formatEmergencySms,
  splitReadableLines,
  PRACTICE_MEDICINE_SAMPLE_TEXT,
} from '../src/lib/scanRules.ts';

test('currency gate accepts clear ₹100 classification', () => {
  const res = evaluateCurrencyProbabilities([0.01, 0.01, 0.02, 0.93, 0.01, 0.01, 0.01]);
  assert.equal(res.accepted, true);
  assert.equal(res.denomination, '100');
  assert.equal(res.reason, 'accepted');
});

test('currency gate rejects low confidence below 0.90', () => {
  const res = evaluateCurrencyProbabilities([0.02, 0.02, 0.02, 0.85, 0.05, 0.02, 0.02]);
  assert.equal(res.accepted, false);
  assert.equal(res.denomination, null);
  assert.equal(res.reason, 'low_confidence');
});

test('currency gate rejects tight margin below 0.20', () => {
  const res = evaluateCurrencyProbabilities([0.0, 0.0, 0.0, 0.90, 0.72, 0.0, 0.0]);
  assert.equal(res.accepted, false);
  assert.equal(res.reason, 'low_margin');
});

test('currency gate rejects OTHER class (index 6) even at 0.99', () => {
  const res = evaluateCurrencyProbabilities([0.002, 0.002, 0.002, 0.001, 0.001, 0.002, 0.99]);
  assert.equal(res.accepted, false);
  assert.equal(res.denomination, 'other');
  assert.equal(res.reason, 'classified_other');
});

test('OCR currency fallback requires digits, words, and Reserve Bank marker', () => {
  const ok = matchCurrencyOcrFallback('RESERVE BANK OF INDIA ₹500 FIVE HUNDRED RUPEES');
  assert.equal(ok.matched, true);
  assert.equal(ok.denomination, '500');

  const noBank = matchCurrencyOcrFallback('₹100 ONE HUNDRED RUPEES');
  assert.equal(noBank.matched, false);
  assert.equal(noBank.reason, 'missing_bank_marker');

  const digitsOnly = matchCurrencyOcrFallback('RESERVE BANK OF INDIA 200');
  assert.equal(digitsOnly.matched, false);
  assert.equal(digitsOnly.reason, 'no_match');
});

test('medicine hint extraction finds strength and expired date warning', () => {
  const ref = new Date(Date.UTC(2026, 11, 22));
  const hints = extractMedicineHints(PRACTICE_MEDICINE_SAMPLE_TEXT, ref);
  assert.deepEqual(hints.strengths, ['500 mg']);
  assert.equal(hints.possibleExpiry, '03/2024');
  assert.equal(hints.expiryIsPast, true);
  assert.equal(hints.confirmationRequired, true);
});

test('parseExpiryDate handles MM/YYYY and MON YYYY', () => {
  const p1 = parseExpiryDate('05/2028');
  assert.ok(p1);
  assert.equal(p1.getUTCFullYear(), 2028);
  assert.equal(p1.getUTCMonth(), 4);

  const p2 = parseExpiryDate('Aug 2027');
  assert.ok(p2);
  assert.equal(p2.getUTCFullYear(), 2027);
  assert.equal(p2.getUTCMonth(), 7);
});

test('phone validation and trusted contacts enforce limits', () => {
  assert.equal(validatePhoneNumber('+91 98765-43210').valid, true);
  assert.equal(validatePhoneNumber('12345').valid, false);

  const existing = [
    { id: '1', name: 'A', phone: '9876543210', relation: 'Family' },
    { id: '2', name: 'B', phone: '9876543211', relation: 'Neighbor' },
  ];
  assert.equal(canAddTrustedContact(existing, '9876543210').error, 'duplicate');
  assert.equal(canAddTrustedContact(existing, '9876543212').ok, true);
  assert.equal(
    canAddTrustedContact([...existing, { id: '3', name: 'C', phone: '9876543212', relation: 'Clinic' }], '9876543213').error,
    'limit'
  );
});

test('voice command parser matches fixed multilingual vocabulary and rejects unknown phrases', () => {
  assert.deepEqual(parseVoiceCommand('open emergency'), { type: 'navigate', tab: 'emergency' });
  assert.deepEqual(parseVoiceCommand('मदद'), { type: 'navigate', tab: 'emergency' });
  assert.deepEqual(parseVoiceCommand('medicine label'), { type: 'read_mode', mode: 'medicine' });
  assert.deepEqual(parseVoiceCommand('ପଢ଼ନ୍ତୁ'), { type: 'navigate', tab: 'read' });
  assert.equal(parseVoiceCommand('buy groceries tomorrow').type, 'unknown');
});

test('formatEmergencySms labels demo messages and splitReadableLines trims blank lines', () => {
  assert.match(formatEmergencySms('Asha', null, true), /\[DEMO - NOT SENT\]/);
  assert.deepEqual(splitReadableLines('  Hello  \n\n  World \r\n'), ['Hello', 'World']);
});
