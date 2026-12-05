/**
 * Pure recommendation helper: picks the best first-call entry from `entries`
 * for a given situation without implying safety. Can be replaced with an AI
 * endpoint later without changing Directory.jsx.
 */
export const NEED_OPTIONS = [
  { value: 'danger',       label: 'Immediate danger' },
  { value: 'medical',      label: 'Medical care' },
  { value: 'abuse',        label: 'Abuse or violence' },
  { value: 'legal',        label: 'Legal help' },
  { value: 'reproductive', label: 'Reproductive health' },
];

const NEED_RULES = {
  danger: {
    tags: ['danger', 'emergency', 'police'],
    preferredIds: ['hotline-police', 'hotline-redcross'],
    note: 'If you are in immediate danger, call 991 (Police) or 907 (Ambulance) first.',
  },
  medical: {
    tags: ['medical', 'health', 'ambulance'],
    preferredIds: ['hotline-redcross', 'hotline-msi', 'osc-gandhi'],
    note: 'Suggested first call for urgent medical care or ambulance transport:',
  },
  abuse: {
    tags: ['abuse', 'violence', 'gbv', 'support'],
    preferredIds: ['hotline-ewla', 'hotline-msi', 'hotline-police'],
    note: 'Suggested first call for abuse or violence support:',
  },
  legal: {
    tags: ['legal', 'lawyer', 'rights'],
    preferredIds: ['hotline-ewla'],
    note: 'Suggested first call for free legal advice:',
  },
  reproductive: {
    tags: ['reproductive', 'health', 'clinic'],
    preferredIds: ['hotline-msi', 'osc-gandhi'],
    note: 'Suggested first call for reproductive health care:',
  },
};

export function recommendService(need, entries = []) {
  if (!need || !entries.length) return null;
  const rule = NEED_RULES[need];
  if (!rule) return null;

  // 1. Prefer an entry whose optional `tags` match AND has a phone number
  let match = entries.find(
    e => e.phone && Array.isArray(e.tags) && e.tags.some(t => rule.tags.includes(t))
  );

  // 2. Otherwise match by preferredIds with a phone number
  if (!match) {
    for (const id of rule.preferredIds) {
      match = entries.find(e => e.id === id && e.phone);
      if (match) break;
    }
  }

  // 3. Fallback to any entry with a phone number, or first preferredId
  if (!match) {
    match = entries.find(e => e.phone) ?? entries[0];
  }

  return {
    entry: match,
    note: rule.note,
  };
}
