// Unit tests for pure client utilities. Run with: npm test (Node's built-in test runner, no extra packages).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatINR, rupeesToPaise, paiseToRupees, productDisplayPrice } from './money.js';
import { validateEmail, validateMobile, validateNewPassword, validateRequired, compactErrors } from './validators.js';
import { csvCell, toCsv, rupeesCell } from './csvFormat.js';
import uuid from './uuid.js';

test('rupeesToPaise parses rupee input exactly (no floating-point drift)', () => {
  assert.equal(rupeesToPaise('240'), 24000);
  assert.equal(rupeesToPaise('240.5'), 24050);
  assert.equal(rupeesToPaise('0.29'), 29); // 0.29 * 100 = 28.999… in floating point
  assert.equal(rupeesToPaise(' 19.99 '), 1999);
  assert.equal(rupeesToPaise('1.234'), null);
  assert.equal(rupeesToPaise('-5'), null);
  assert.equal(rupeesToPaise('abc'), null);
  assert.equal(rupeesToPaise(''), null);
});

test('paise round-trip to rupee input strings', () => {
  for (const p of [0, 1, 99, 100, 24050, 999999]) assert.equal(rupeesToPaise(paiseToRupees(p)), p);
  assert.equal(paiseToRupees(null), '');
});

test('formatINR shows whole rupees without decimals and paise with two', () => {
  assert.match(formatINR(24000), /^₹240$/);
  assert.match(formatINR(24050), /^₹240\.50$/);
  assert.match(formatINR(12345678), /^₹1,23,456\.78$/); // Indian digit grouping
  assert.equal(formatINR(null), '—');
});

test('productDisplayPrice uses the lowest variant price', () => {
  assert.match(productDisplayPrice({ basePrice: 30000, variants: [] }), /₹300/);
  assert.match(productDisplayPrice({ basePrice: 30000, variants: [{ price: 18000 }, { price: 32000 }] }), /^from ₹180$/);
});

test('validators mirror the server rules', () => {
  assert.equal(validateEmail('a@b.co'), '');
  assert.notEqual(validateEmail('nope'), '');
  assert.equal(validateMobile('9876543210'), '');
  assert.notEqual(validateMobile('1234567890'), ''); // must start with 6-9
  assert.notEqual(validateMobile('98765'), '');
  assert.equal(validateNewPassword('Passw0rd'), '');
  assert.notEqual(validateNewPassword('password'), ''); // no digit
  assert.notEqual(validateNewPassword('12345678'), ''); // no letter
  assert.notEqual(validateNewPassword('Ab1'), ''); // too short
  assert.notEqual(validateRequired(' ', 'Name'), '');
  assert.deepEqual(compactErrors({ a: '', b: 'bad' }), { b: 'bad' });
});

test('CSV cells are escaped and protected against formula injection', () => {
  assert.equal(csvCell('plain'), 'plain');
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('=HYPERLINK("http://evil")'), '"\'=HYPERLINK(""http://evil"")"');
  assert.equal(csvCell('+911234'), "'+911234");
  assert.equal(csvCell(null), '');
  assert.equal(rupeesCell(24050), '240.50');
  const csv = toCsv([{ key: 'n', label: 'Name' }, { key: 'v', label: 'Amount', format: rupeesCell }], [{ n: 'Dal', v: 20000 }]);
  assert.equal(csv, 'Name,Amount\r\nDal,200.00');
});

test('uuid produces RFC 4122 v4 identifiers', () => {
  const ids = new Set(Array.from({ length: 200 }, () => uuid()));
  assert.equal(ids.size, 200);
  for (const id of ids) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
