import { parsePhoneNumber, getCountries, getCountryCallingCode } from './vendor/phone.mjs';

export const contactVersion = 'matrix-runner-contact-v1';
export const sources = ['search', 'github', 'recommendation', 'social', 'other'];
const countryCodes = getCountries();
const supported = new Set(countryCodes);
const firebaseSymbols = '^$*.[]{}()?"!@#%&/\\,><\':;|_~+=-';

export function validPassword(password) {
  return typeof password === 'string' && password.length >= 12 && password.length <= 128 &&
    /[a-z]/.test(password) && /[A-Z]/.test(password) && /[0-9]/.test(password) &&
    [...password].some(char => firebaseSymbols.includes(char));
}

export function countryOptions(locale) {
  const regions = new Intl.DisplayNames([locale], { type: 'region' });
  return countryCodes.map(code => ({ code, name: regions.of(code), callingCode: getCountryCallingCode(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, locale));
}

export function canonicalPhone(raw, country) {
  const input = raw.trim();
  if (!input) return { phone: '', phoneCountry: '' };
  if (!supported.has(country) || input.length > 40 || !/^\+?[0-9 .()-]+$/.test(input)) return null;
  try {
    const number = parsePhoneNumber(input, { defaultCountry: country, extract: false });
    if (number.ext || !number.isPossible() || !number.isValid() ||
        (number.country !== country && !number.getPossibleCountries().includes(country))) return null;
    return { phone: number.number, phoneCountry: country };
  } catch {
    return null;
  }
}

export function profileValues(fields, locale) {
  const givenName = String(fields.get('givenName') ?? '').trim();
  const familyName = String(fields.get('familyName') ?? '').trim();
  const source = String(fields.get('source') ?? '').trim();
  const nameOk = value => value.length > 0 && value.length <= 80 && !/[\x00-\x1F\x7F]/.test(value);
  if (!nameOk(givenName)) return { field: 'givenName' };
  if (!nameOk(familyName)) return { field: 'familyName' };
  if (source && !sources.includes(source)) return { field: 'source' };
  const phone = canonicalPhone(String(fields.get('phone') ?? ''), String(fields.get('phoneCountry') ?? ''));
  if (!phone) return { field: 'phone' };
  return { data: { givenName, familyName, source, ...phone, locale: locale === 'en' ? 'en' : 'ro' } };
}
