const namePart = value => typeof value === 'string'
  ? value.trim().replace(/\s+/gu, ' ').slice(0, 100)
  : '';

export function suggestOAuthName(user, info) {
  const providers = Array.isArray(user?.providerData) ? user.providerData : [];
  const providerId = info?.providerId;
  const google = providers.find(p => p.providerId === 'google.com');
  const github = providers.find(p => p.providerId === 'github.com');
  const selected = providers.find(p => p.providerId === providerId) ?? google ?? github;
  if (!selected || !['google.com', 'github.com'].includes(selected.providerId)) return {};
  const raw = selected.providerId === providerId ? info?.profile : null;
  if (selected.providerId === 'google.com') {
    const givenName = namePart(raw?.given_name);
    const familyName = namePart(raw?.family_name);
    if (givenName || familyName) return { givenName, familyName };
  }
  const displayName = namePart(raw?.name) || namePart(selected.displayName);
  if (!displayName) return {};
  const [givenName, ...last] = displayName.split(' ');
  return { givenName, familyName: last.join(' ') };
}

export function linkedGitHubId(user) {
  return user?.providerData?.find(p => p.providerId === 'github.com')?.uid ?? null;
}

export const passwordsMatch = (password, confirmation) => typeof password === 'string'
  && password.length > 0 && password === confirmation;
