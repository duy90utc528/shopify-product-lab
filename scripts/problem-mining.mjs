// Build search terms from public observations. No catalogue, SKU, or brand seeds.
const noise = new Set(`able about absolutely actually advice after again almost already also always another anyone anything
anyway area areas around away back because been before being best better both bought cannot cant come
could currently days definitely didn different does doesnt doing done dont during each else enough even
ever every everything exactly feel finally find fine first from getting give goes going guys hate hates
have having help here hour hours ideas into issue issues just keep keeps kind know last lately like
little live long looking lots made make makes many matter maybe month months more mostly much need never
next night often only other outside over past people person place please pretty probably problem problems
product putting quite really reason recommendations refuse refuses right said same seem seems should
since some someone something sometimes sort started still struggle struggles such suggest suggestions
sure surely take tell than thanks that their them then there these they thing things think this those
though thought through time times tips today told tried trying turn until used using usually very want
wanted well were what when where which while will wish with without wondering working worry worst would
year years your yourself`.split(/\s+/));
const normalize = s => s.toLowerCase().replace(/’/g, "'").replace(/n't\b/g, ' not').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const stem = w => w.replace(/ies$/, 'y').replace(/(?:ing|ed|s)$/, '');
const terms = s => normalize(s).split(' ').filter(w => w.length >= 4 && w.length < 20 && !noise.has(w));
const complaints = /\b(?:hate[sd]?|dislike[sd]?|avoid(?:ing)?|refus\w+|struggl\w+|frustrat\w+|tired of|sick of|annoy\w+|fed up with|impossible|ruined|not (?:like|stand|stay|want|work|fit|keep)|trouble with|hard to|difficult|keeps? (?:falling|slipping|breaking|coming|getting)|cannot|mess|problem|leak\w*|pain)\b/g;
const question = /\b(?:need|anyone|how|advice|looking for|help|wish|suggestions?|recommend\w*|solution|what|tips|ideas)\b/;
function observations(row, banned) {
  const s = normalize(row.title + ' ' + row.text);
  const failure = [...s.matchAll(complaints)];
  const query = question.test(s);
  if (!query && !failure.length) return [];
  const unique = new Map();
  for (const word of terms(s)) {
    const key = stem(word);
    if (key.length < 3 || banned.has(key)) continue;
    if (!unique.has(key)) unique.set(key, { word, url: row.url, query, pain: false, direct: false });
    const t = unique.get(key);
    for (const match of failure) {
      const tail = s.slice(match.index + match[0].length).trim().split(' ');
      const lead = s.slice(0, match.index).trim().split(' ');
      if (tail.slice(0, 6).includes(word) || lead.slice(-4).includes(word)) t.pain = true;
      if (tail[0] === word || (['the','my','our','his','her','their','any'].includes(tail[0]) && tail[1] === word)) t.direct = true;
    }
  }
  return [...unique.values()];
}

export function mineContexts(topic, rows) {
  const banned = new Set(terms(topic).map(stem));
  const groups = new Map();
  for (const row of rows) {
    if (row.kind !== 'discussion') continue;
    for (const observation of observations(row, banned)) {
      const key = stem(observation.word);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(observation);
    }
  }
  const all = [];
  for (const [key, items] of groups) {
    const urls = [...new Set(items.map(t => t.url))];
    if (urls.length < 2) continue;
    const tally = prop => new Set(items.filter(t => t[prop]).map(t => t.url)).size;
    const pain = tally('pain'), direct = tally('direct'), asking = tally('query');
    if (!pain && asking < 2) continue;
    const counts = new Map();
    for (const t of items) counts.set(t.word, (counts.get(t.word) || 0) + 1);
    const word = [...counts.keys()].sort((a,b) => counts.get(b) - counts.get(a) || a.localeCompare(b))[0];
    // Preference for a repeated target of dissatisfaction over a popular noun.
    const priority = 9 * Math.min(direct, 3) + 3 * Math.min(pain, 4) + Math.min(asking, 4) + Math.min(urls.length, 6);
    all.push({ key, word, urls, direct, pain, asking, priority });
  }
  return all.sort((a,b) => b.priority - a.priority || b.direct - a.direct || a.key.localeCompare(b.key)).slice(0, 8);
}

// Name the thing people report avoiding, rather than assuming they want more
// of a frequently mentioned product. Only local words and URLs leave the miner.
export function alternativeTest(groups, rows) {
  const refusal = /\b(?:hate[sd]?|refus\w*|cannot stand|not (?:wear|tolerate|like|let)|no way)\b/;
  const audience = /^(?:bab(?:ies|y)|child(?:ren)?|teen\w*|toddlers?|parents?|people|kids?|newborns?|adults?|humans?|peers?|families|family|mom|moms|dads?|women|friends?|passengers?|persons?|strangers?|dogs?|cats?|pets?|neighbors?|partners?)$/;
  for (const group of groups) {
    if (audience.test(group.word)) continue;
    const urls = [];
    for (const r of rows) {
      if (!group.urls.includes(r.url)) continue;
      const tokens = normalize(r.title + ' ' + r.text).split(' ');
      if (tokens.some((word, i) => stem(word) === group.key &&
        refusal.test(tokens.slice(Math.max(0, i - 6), i).join(' ')))) urls.push(r.url);
    }
    if (urls.length >= 2 && group.pain >= 2) return { avoid: group.word, urls };
  }
  return null;
}
