import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalPhone, countryOptions, profileValues, validPassword } from '../public/account-validation.mjs';

test('registration requires uppercase, lowercase, a digit, allowed symbol, and 12 through 128 characters', () => {
  for (const password of ['Abcd12345!ef', 'Abcd12345+ef', 'Aa1!'.padEnd(128, 'a')]) assert.equal(validPassword(password), true, password);
  for (const password of ['', 'Ab1!', 'abcd12345!ef', 'ABCD12345!EF', 'Abcdefghijk!', 'Abcd123456ef', 'Abcd12345😀ef', 'Aa1!'.padEnd(129, 'a')]) {
    assert.equal(validPassword(password), false);
  }
});

test('phone is optional and country-aware; stores canonical E.164 only', () => {
  assert.deepEqual(canonicalPhone('', ''), { phone: '', phoneCountry: '' });
  assert.deepEqual(canonicalPhone('0712 345 678', 'RO'), { phone: '+40712345678', phoneCountry: 'RO' });
  assert.deepEqual(canonicalPhone('+44 20 7946 0958', 'GB'), { phone: '+442079460958', phoneCountry: 'GB' });
  assert.equal(canonicalPhone('071234567', 'RO'), null);
  assert.equal(canonicalPhone('+44 20 7946 0958', 'RO'), null);
  assert.equal(canonicalPhone('call 0712345678', 'RO'), null);
  assert.equal(canonicalPhone('0712345678 ext 2', 'RO'), null);
  assert.equal(canonicalPhone('0712345678', ''), null);
  assert.ok(countryOptions('ro').some(v => v.code === 'RO' && v.name === 'România' && v.callingCode === '40'));
  assert.ok(countryOptions('en').some(v => v.code === 'US' && v.callingCode === '1'));
});

test('profile validation does not copy email or browser-controlled fields', () => {
  const values = new Map(Object.entries({
    givenName:'  Ștefan ', familyName:' Example ', phone:'', phoneCountry:'RO',
    source:'github', email:'should-not-be-saved', onboardingFinished:true,
  }));
  assert.deepEqual(profileValues(values, 'en'), {
    data: { givenName:'Ștefan', familyName:'Example', phone:'', phoneCountry:'', source:'github', locale:'en' },
  });
  values.set('source','unknown');
  assert.deepEqual(profileValues(values,'ro'), { field:'source' });
  values.set('givenName','\u0000');
  assert.deepEqual(profileValues(values,'ro'), { field:'givenName' });
});
