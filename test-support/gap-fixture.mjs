// Offline synthetic examples. No real customer, supplier or marketplace data.
export function marketReview(date = '2026-12-16') {
  const ref = (label, i) => ({ date, url: 'https://example.org/' + label + '/' + i });
  return {
    reviewedOn: date, segment: 'Small US kitchens', problem: 'Lids slide inside shallow drawers.',
    reason: 'Locking clips stay put in a shallow tray.', proofUrl: 'https://example.org/demo',
    edge: 'verified', organicPlan: 'Permission for a demonstration in the group.',
    organicUrl: 'https://example.org/rules', risk: 'clear', riskNote: 'Checked sample and documentation.',
    supply: 'ready', sku: 'A-12', variableUsd: 3,
    complaints: ['Tray shifts', 'Clips slide'].map((note, i) => ({ ...ref('pains', i), note })),
    quotes: ['10001', '60601', '90001'].map((zip, i) => ({ ...ref('quotes', i), zip, landedUsd: 7 + i, days: 6 })),
    comparisons: ['amazon', 'walmart', 'temu', 'tiktok'].map(site => ({
      date, site, url: 'https://www.' + site + '.com/fixture', match: 'different',
      note: 'Missing locking clip', priceUsd: 20, zip: '10001', days: 2
    }))
  };
}
