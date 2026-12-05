const KEYWORD_GROUPS = [
  {
    needs: ['danger', 'abuse'],
    en: ['hit', 'beat', 'rape', 'assault', 'threat', 'kill', 'afraid', 'scared', 'follow', 'locked'],
    am: ['ድብደባ', 'ማስፈራራት', 'ጥቃት', 'አስገድዶ መድፈር', 'ድረሱልኝ', 'አደጋ'],
  },
  {
    needs: ['medical'],
    en: ['hurt', 'bleeding', 'injured', 'hospital', 'pain'],
    am: ['ህክምና', 'ሆስፒታል', 'ደም'],
  },
  {
    needs: ['legal'],
    en: ['lawyer', 'court', 'divorce', 'custody'],
    am: ['ጠበቃ', 'ህግ'],
  },
  {
    needs: ['reproductive'],
    en: ['pregnant', 'pregnancy', 'period', 'contraception'],
    am: ['እርግዝና', 'ፅንስ'],
  },
];

export function matchNeed(text) {
  const raw = (text || '').trim();
  if (!raw) return [];
  const lower = raw.toLowerCase();
  const matched = new Set();

  for (const group of KEYWORD_GROUPS) {
    const hitEn = group.en.some(kw => lower.includes(kw));
    const hitAm = group.am.some(kw => raw.includes(kw));
    if (hitEn || hitAm) {
      for (const n of group.needs) matched.add(n);
    }
  }

  return Array.from(matched);
}
