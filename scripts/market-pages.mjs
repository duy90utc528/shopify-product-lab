// Parse limited public observations captured by the search bridge. Do not
// fetch supplied URLs, keep page bodies, or infer checkout/variant verification.
import Opportunity from '../opportunity-core.js';
import { canonical } from './market-discovery.mjs';

const number = '(\\d{1,4}(?:\\.\\d{1,2})?)';
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
function curve(url, text, query) {
  if (!query || new URL(url).pathname !== '/keywords/us/' + query.toLowerCase().replace(/[^a-z0-9]+/g,'-')) return;
  const values = [];
  let start, previous;
  for (const [,m,y,n] of text.matchAll(/\b([A-Z][a-z]{2}) (20\d\d) · (\d{1,3}(?:,\d{3})*|\d+) estimated searches\b/g)) {
    const month = months.indexOf(m);
    const index = Number(y)*12 + month;
    if (month < 0 || (previous != null && index !== previous+1)) return;
    start ||= y + '-' + String(month+1).padStart(2,'0');
    previous = index;
    values.push(Number(n.replaceAll(',','')));
  }
  if (values.length >= 2 && values.length <= 60) return { query, geo:'US', metric:'searches', start, values, url };
}

export function publicPages(pages, query) {
  if (!Array.isArray(pages) || pages.length > 24) throw Error('invalid_public_pages');
  const series = [], suppliers = [], offers = [];
  let skipped = 0;
  for (const page of pages) {
    const url = Opportunity.reference(page?.url);
    if (!url || typeof page.text !== 'string' || page.text.length > 20000) { skipped++; continue; }
    const {hostname,pathname} = new URL(url);
    const {day,title} = page;
    const text = page.text.replace(/\s+/g,' ');
    if (hostname === 'www.kwstrends.com') {
      const result = curve(url,text,query);
      if (result) { series.push(result); continue; }
    } else if (hostname === 'www.loyalbondpet.com' && pathname.startsWith('/products/')) {
      const id = text.match(/1688: detail\.1688\.com\/offer\/(\d+)\.html/)?.[1];
      const moq = text.match(/MOQ (\d+) pc\b/)?.[1];
      const shipping = text.match(new RegExp('¥' + number + ' domestic shipping'))?.[1];
      const prices = text.match(/Purchase price (.{1,180}?) \+ ¥/)?.[1];
      const pairs = prices && [...prices.matchAll(new RegExp('(?:^| / )([A-Z0-9]+) ¥' + number + '(?= / |$)','g'))];
      if (id && pairs?.length) {
        for (const [,variant,price] of pairs) suppliers.push({site:'ali1688', day, title, variant,
          sourceUrl:url, url:'https://detail.1688.com/offer/' + id + '.html',
          moq:Number(moq) || null, priceCny:Number(price), domesticCny:shipping ? Number(shipping) : null});
        continue;
      }
    } else if (hostname === 'www.taouq.com' && /^\/id-[\w-]+$/.test(pathname) && /下单商城\s*淘宝/.test(text)) {
      const price = text.match(new RegExp('在售价格\\s*' + number + '(?![\\d.])'))?.[1];
      const promo = text.match(new RegExp('券后价格\\s*' + number + '(?![\\d.])'))?.[1];
      if (price) {
        suppliers.push({site:'taobao', day, title, sourceUrl:url, priceCny:Number(price), promoCny:Number(promo) || null});
        continue;
      }
    } else if (canonical(url)?.source === 'tiktokShop' && pathname.startsWith('/us/pdp/')) {
      const match = text.trim().match(/^(?:-\d+%)?\$(\d+\.\d\d)(?:\$\d+\.\d\d)? \$(\d+\.\d\d) shipping on this order$/i);
      if (match) {
        offers.push({url, day, title, units:page.units, priceUsd:Number(match[1]), shippingUsd:Number(match[2])});
        continue;
      }
    }
    skipped++;
  }
  return { series, offers, suppliers, skipped };
}
