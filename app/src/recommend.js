import { CITIES } from './data/cities.js';
import { matchNeed } from './recommendKeywords.js';
import { formatRegionName, normalizeCityKey } from './utils/regions.js';

export const NEED_OPTIONS = [
  { value: 'danger',       label: 'Immediate danger' },
  { value: 'medical',      label: 'Medical care' },
  { value: 'abuse',        label: 'Abuse or violence' },
  { value: 'legal',        label: 'Legal help' },
  { value: 'reproductive', label: 'Reproductive health' },
];

const VALID_NEEDS = new Set(NEED_OPTIONS.map(o => o.value));

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = d => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function findCityCoords(cityOrRegion) {
  const key = normalizeCityKey(cityOrRegion);
  if (!key) return null;
  return CITIES.find(c => normalizeCityKey(c.name) === key) ?? null;
}

function buildNearestCities(selectedCity, entries) {
  const origin = findCityCoords(selectedCity);
  if (!origin) return [];

  const countsByRegion = new Map();
  for (const e of entries) {
    if (e.region && normalizeCityKey(e.region) !== 'national') {
      countsByRegion.set(e.region, (countsByRegion.get(e.region) ?? 0) + 1);
    }
  }

  const list = [];
  for (const [region, count] of countsByRegion.entries()) {
    if (normalizeCityKey(region) === normalizeCityKey(selectedCity)) continue;
    const coords = findCityCoords(region);
    if (!coords) continue;
    list.push({
      region,
      name: coords.name,
      distanceKm: Math.round(haversineKm(origin.lat, origin.lng, coords.lat, coords.lng)),
      count,
    });
  }

  list.sort((a, b) => a.distanceKm - b.distanceKm);
  return list.slice(0, 3);
}

function scoreEntry(entry, needs, selectedKey, nearestRegionKey) {
  const tags = Array.isArray(entry.tags) ? entry.tags : [];
  const tagHits = needs.filter(n => tags.includes(n)).length;
  if (tagHits === 0) return -1;

  let score = tagHits * 10;
  if (entry.phone) score += 20;
  const entryKey = normalizeCityKey(entry.region);
  if (selectedKey && entryKey === selectedKey) score += 15;
  else if (nearestRegionKey && entryKey === nearestRegionKey) score += 8;
  else if (entryKey === 'national') score += 5;

  return score;
}

function reasonFor(entry, needs, selectedKey) {
  const matchedTags = (entry.tags ?? []).filter(t => needs.includes(t));
  const area = normalizeCityKey(entry.region) === 'national' ? 'national line' : formatRegionName(entry.region);
  const tagText = matchedTags.length ? matchedTags.join(' & ') : 'support';
  if (selectedKey && normalizeCityKey(entry.region) === selectedKey) {
    return `Local ${tagText} support in ${area}.`;
  }
  if (normalizeCityKey(entry.region) === 'national') {
    return `24/7 or national ${tagText} hotline.`;
  }
  return `Nearest ${tagText} centre in ${area}.`;
}

/**
 * Local offline recommendation engine. Swappable for a server AI endpoint later.
 * Never says or implies the user is safe.
 */
export function recommend(needOrText, entries = [], selectedCity = '') {
  const trimmed = (needOrText || '').trim();
  const needs = VALID_NEEDS.has(trimmed) ? [trimmed] : matchNeed(trimmed);
  const urgent = needs.includes('danger') || needs.includes('abuse');

  const selectedKey = normalizeCityKey(selectedCity);
  const hasLocal = selectedKey
    ? entries.some(e => normalizeCityKey(e.region) !== 'national' && normalizeCityKey(e.region) === selectedKey)
    : true;

  const nearest = selectedKey && !hasLocal ? buildNearestCities(selectedCity, entries) : [];
  const nearestRegionKey = nearest[0] ? normalizeCityKey(nearest[0].region) : '';

  if (needs.length === 0) {
    const mainPhones = ['991', '907'];
    const fallbackEntries = mainPhones
      .map(p => entries.find(e => e.phone === p))
      .filter(Boolean);
    const picks = fallbackEntries.map(entry => ({
      entry,
      reason: entry.phone === '991' ? 'Emergency police line.' : 'Emergency ambulance line.',
    }));
    return {
      urgent: false,
      needs: [],
      picks,
      nearest,
      fallbackMessage: "I couldn't tell what you need. Here are the main numbers",
    };
  }

  const scored = entries
    .map(entry => ({ entry, score: scoreEntry(entry, needs, selectedKey, nearestRegionKey) }))
    .filter(x => x.score >= 0)
    .sort((a, b) => b.score - a.score);

  const picks = scored.slice(0, 4).map(({ entry }) => ({
    entry,
    reason: reasonFor(entry, needs, selectedKey),
  }));

  return {
    urgent,
    needs,
    picks,
    nearest,
    fallbackMessage: null,
  };
}
