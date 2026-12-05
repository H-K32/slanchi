export function normalizeCityKey(value) {
  return (value || '').trim().toLowerCase().replace(/_/g, ' ');
}

export function formatRegionName(region) {
  if (!region) return '';
  if (region === 'national') return 'National';
  return region
    .split('_')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
