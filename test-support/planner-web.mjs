// Synthetic data for validation tests. Tests using this session must not query Google.
export const plannerWebCookie = 'SID=synthetic-ads-session-only';
export const plannerWebToken = 'synthetic-xsrf-test-only';

export function plannerWebFixture(location = '2840') {
  const filters = [['keyword_seed', '6', 'old seed'], ['language', '3', '1000'],
    ['locations', '3', location], ['network', '3', '1']].map(([name, slot, value]) =>
    ({ '1': name, '4': [{ [slot]: value }] }));
  const parts = ['TABLE', 'TABLE_CHART'].map(mode => JSON.stringify({
    '1': { '5': mode }, '2': { '1': ['text', 'search_volume', 'competition', 'search_volume_trends'], '2': filters }
  }));
  const form = new URLSearchParams({ hl: 'en', __lu: '123456789', __u: '2345678910', __c: '3456789101',
    'f.sid': 'mock-session-id', ps: 'aw', __ar: JSON.stringify({ '2': parts }),
    activityContext: 'SplashView.SearchSubmittedSmall', requestPriority: 'HIGH_LATENCY_SENSITIVE',
    activityType: 'PLACE_CHANGE', activityId: 'mock-activity', uniqueFingerprint: 'mock-fingerprint',
    previousPlace: '/aw/keywordplanner/home', activityName: 'SplashView.SearchSubmittedSmall',
    destinationPlace: '/aw/keywordplanner/ideas/new' });
  const url = 'https://ads.google.com/ga/_/AwKeywordPlanner/_/rpc/BatchService/Batch?' +
    'authuser=0&xt=awn&acx-v-bv=mock-build&acx-v-clt=1&rpcTrackingId=mock-rpc-id&f.sid=mock-session-id';
  return JSON.stringify({ url, form: form.toString(), cookie: plannerWebCookie,
    xsrf: plannerWebToken, buildVersion: 'mock-build' });
}
