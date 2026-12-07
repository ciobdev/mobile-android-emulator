import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestOAuthName, linkedGitHubId, passwordsMatch } from '../public/account-oauth.mjs';

test('Google structured profile takes precedence over flattened display name', () => {
  const user = { providerData: [{ providerId: 'google.com', displayName: 'Valentino Robert Ciobanu' }] };
  assert.deepEqual(suggestOAuthName(user, { providerId: 'google.com', profile: {
    given_name: 'Valentino Robert', family_name: 'Ciobanu',
  }}), { givenName: 'Valentino Robert', familyName: 'Ciobanu' });
});

test('GitHub uses only a supplied human name and never the login, handle or email', () => {
  const user = { displayName: 'do-not-guess', providerData: [{ providerId: 'github.com', uid: '123' }] };
  assert.deepEqual(suggestOAuthName(user, { providerId: 'github.com', profile: { login: 'do-not-use' }}), {});
  assert.deepEqual(suggestOAuthName(user, { providerId: 'github.com', profile: { name: 'Ana Maria Ionescu' }}),
    { givenName: 'Ana', familyName: 'Maria Ionescu' });
  assert.equal(linkedGitHubId(user), '123');
});

test('registration requires exact nonempty password confirmation', () => {
  assert.equal(passwordsMatch('Strong12!Word', 'Strong12!Word'), true);
  assert.equal(passwordsMatch('Strong12!Word', 'strong12!Word'), false);
  assert.equal(passwordsMatch('Strong12!Word', ''), false);
  assert.equal(passwordsMatch('', ''), false);
});
