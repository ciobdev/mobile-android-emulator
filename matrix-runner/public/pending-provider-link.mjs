const emailKey = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const allowed = new Set(['google.com','github.com']);

export function createPendingProviderLink({ now=Date.now, maxAgeMs=300000 }={}) {
  let pending=null;
  return {
    clear() { pending=null; },
    remember({providerId,email,credential}) {
      const expected=emailKey(email);
      pending=allowed.has(providerId) && credential?.providerId===providerId && expected.includes('@')
        ? {expected,credential,expiresAt:now()+maxAgeMs} : null;
      return !!pending;
    },
    consume(user) {
      if (!pending) return {state:'none'};
      if (pending.expiresAt<=now()) { pending=null; return {state:'expired'}; }
      if (!user || emailKey(user.email)!==pending.expected) { pending=null; return {state:'mismatch'}; }
      if (user.emailVerified!==true) return {state:'unverified'};
      const {credential}=pending;
      pending=null;
      if (user.providerData?.some(provider=>provider.providerId===credential.providerId)) return {state:'already-linked'};
      return {state:'ready',credential};
    },
  };
}
