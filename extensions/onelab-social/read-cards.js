// Only collect visible fields from a single confirmed card at a time.
// Store/shop blocks, footers, hidden nodes and ambiguous counters are strictly isolated.
(() => {
  const PARSER_VERSION = 'radar-cards/2.0.0';
  const shop = location.origin === 'https://shop.tiktok.com';
  const tiktok = location.origin === 'https://www.tiktok.com';
  const stats = {
    candidateLinks: 0,
    seenCards: 0,
    validIdCards: 0,
    missingFieldCards: 0,
    duplicateLinks: 0,
    hiddenSkipped: 0,
    invalidUrlSkipped: 0,
    ambiguousBoundarySkipped: 0
  };
  const dropped = [];
  const recordDrop = (reason, id) => {
    if (dropped.length < 40) dropped.push(id ? {reason, id} : {reason});
  };
  if (!shop && !tiktok) {
    recordDrop('invalid_origin');
    return {parserVersion: PARSER_VERSION, source: 'unknown', stats, dropped, rows: []};
  }
  const source = shop ? 'shop' : 'tiktok';
  const origin = shop ? 'https://shop.tiktok.com' : 'https://www.tiktok.com';
  const selector = shop ? 'a[href*="/pdp/"]' : 'a[href*="/video/"]';
  const shopPath = /^\/us\/pdp\/(?:[a-z0-9-]{1,220}\/)?(\d{10,25})\/?$/i;
  const videoPath = /^\/@([\w.-]{1,32})\/video\/(\d{10,25})\/?$/;

  const STOP_TAGS = new Set(['BODY', 'HTML', 'MAIN', 'HEADER', 'FOOTER', 'NAV', 'ASIDE', 'UL', 'OL', 'TABLE', 'TBODY']);
  const STOP_ROLES = new Set(['main', 'list', 'grid', 'complementary', 'navigation', 'contentinfo', 'banner']);
  const PROMO_TITLE = /^(?:free\s+shipping|flash\s+sale|hot\s+deal|best\s+seller|top\s+rated|sponsored|ad|advertisement|add\s+to\s+cart|buy\s+now|shop\s+now|view\s+more|see\s+more|coupon|save\s+\d+%?|\d+%\s+off|official\s+store|visit\s+store|[\d,.]+\s*[KM]?\+?\s*sold|\$[\d,.]+|[\d,.]+\+?\s*followers?)$/i;
  const NOISE_LINE = /\b(?:sold|shipping|flash\s+sale|add\s+to\s+cart|buy\s+now|followers?|visit\s+store|official\s+store|coupon|save\s+\d+%)\b/i;

  function clean(value) {
    return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  }

  function isVisible(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.getClientRects && !el.getClientRects().length) return false;
    for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
      if (cur.hidden || cur.getAttribute('aria-hidden') === 'true') return false;
      const style = getComputedStyle(cur);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    }
    return true;
  }

  function parseTarget(href) {
    try {
      const url = new URL(href, origin);
      if (url.origin !== origin || url.username || url.password || url.port) return null;
      if (shop) {
        const m = shopPath.exec(url.pathname);
        if (!m) return null;
        return {id: m[1], creator: null, url: origin + url.pathname.replace(/\/$/, '')};
      }
      const m = videoPath.exec(url.pathname);
      if (!m) return null;
      return {id: m[2], creator: m[1], url: origin + url.pathname.replace(/\/$/, '')};
    } catch {
      return null;
    }
  }

  function isStoreSubtree(el, link) {
    if (!el || el.nodeType !== 1 || el.contains(link)) return false;
    if (el.tagName === 'ASIDE' || el.tagName === 'FOOTER' || el.tagName === 'NAV' || el.tagName === 'HEADER') return true;
    const role = (el.getAttribute('role') || '').toLowerCase();
    if (STOP_ROLES.has(role)) return true;
    const marker = ((el.getAttribute('data-e2e') || '') + ' ' + (el.getAttribute('data-testid') || '') + ' ' +
      (typeof el.className === 'string' ? el.className : '')).toLowerCase();
    if (/(?:store-info|shop-info|shop-card|seller-info|seller-card|recommend|related-products|footer)/.test(marker)) return true;
    if (el.querySelector('a[href*="/store/"], a[href*="/seller/"]')) return true;
    const txt = clean(el.innerText || '');
    if (txt && txt.length < 400 && /\b(?:\d[\d,.]*[KM]?\+?\s+followers?|visit\s+store|shop\s+rating)\b/i.test(txt)) return true;
    return false;
  }

  function isStruckPrice(el) {
    for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
      if (cur.tagName === 'DEL' || cur.tagName === 'S' || cur.tagName === 'STRIKE') return true;
      const cls = ((typeof cur.className === 'string' ? cur.className : '') + ' ' + (cur.getAttribute('data-e2e') || '')).toLowerCase();
      if (/(?:original-price|list-price|strike|market-price|old-price|was-price)/.test(cls)) return true;
      const deco = getComputedStyle(cur).textDecorationLine || getComputedStyle(cur).textDecoration || '';
      if (deco.includes('line-through')) return true;
    }
    return false;
  }

  function collectTextNodes(root, link) {
    const out = [];
    const stack = [root];
    while (stack.length) {
      const node = stack.pop();
      if (!node) continue;
      if (node.nodeType === 3) {
        const val = clean(node.nodeValue);
        if (val) out.push({text: val, parent: node.parentElement});
        continue;
      }
      if (node.nodeType !== 1) continue;
      if (node.tagName === 'SCRIPT' || node.tagName === 'STYLE' || node.tagName === 'NOSCRIPT') continue;
      if (!isVisible(node)) continue;
      if (node !== root && isStoreSubtree(node, link)) continue;
      for (let i = node.childNodes.length - 1; i >= 0; i--) stack.push(node.childNodes[i]);
    }
    return out;
  }

  function goodTitle(value) {
    const t = clean(value);
    if (!t || t.length < 3 || !/[a-z]{3}/i.test(t)) return '';
    if (PROMO_TITLE.test(t)) return '';
    if (/^\$?[\d,.\s+%KM]+$/i.test(t)) return '';
    return t.slice(0, 240);
  }

  function findCard(link, id) {
    let card = link;
    for (let depth = 0; depth < 5; depth++) {
      const parent = card.parentElement;
      if (!parent || STOP_TAGS.has(parent.tagName)) break;
      const role = (parent.getAttribute('role') || '').toLowerCase();
      if (STOP_ROLES.has(role)) break;
      if ((parent.innerText || '').length > 1800) break;
      const allLinks = [...parent.querySelectorAll(selector)];
      let foreign = false;
      for (const candidate of allLinks) {
        if (!isVisible(candidate)) continue;
        const parsed = parseTarget(candidate.href);
        if (!parsed || parsed.id !== id) {
          foreign = true;
          break;
        }
      }
      if (foreign) break;
      // Do not climb out of a self-contained card element into a container that holds
      // an external aside/footer/nav or sibling card/store blocks.
      if (['ARTICLE', 'LI', 'SECTION'].includes(card.tagName)) {
        const hasExternalLandmark = [...parent.children].some(child => child !== card && isStoreSubtree(child, link));
        if (hasExternalLandmark) break;
      }
      card = parent;
      if (card.tagName === 'ARTICLE' || card.tagName === 'LI') break;
      if (!shop && card.querySelector('[data-e2e="search-card-desc"],[data-e2e="video-desc"]')) break;
    }
    return card;
  }

  function extractShopTitle(card, link, id, textNodes) {
    // 1. Visible text on product links with this exact ID
    for (const a of card.querySelectorAll(selector)) {
      if (!isVisible(a)) continue;
      const parsed = parseTarget(a.href);
      if (!parsed || parsed.id !== id) continue;
      const fromText = goodTitle(a.innerText);
      if (fromText && !NOISE_LINE.test(fromText)) return fromText;
      const fromAttr = goodTitle(a.getAttribute('title') || a.getAttribute('aria-label'));
      if (fromAttr && !NOISE_LINE.test(fromAttr)) return fromAttr;
    }
    // 2. Explicit title / heading inside card
    for (const heading of card.querySelectorAll('h1,h2,h3,h4,[data-e2e*="title" i],[class*="product-title" i]')) {
      if (!isVisible(heading) || isStoreSubtree(heading, link)) continue;
      const candidate = goodTitle(heading.innerText);
      if (candidate && !NOISE_LINE.test(candidate)) return candidate;
    }
    // 3. Longest clean visible text line inside card
    const lines = textNodes.map(n => n.text).filter(s => !NOISE_LINE.test(s) && goodTitle(s))
      .sort((a, b) => b.length - a.length);
    if (lines.length) return goodTitle(lines[0]);
    // 4. Non-promotional image alt as last resort
    for (const img of card.querySelectorAll('img[alt]')) {
      if (!isVisible(img) || isStoreSubtree(img, link)) continue;
      const candidate = goodTitle(img.alt);
      if (candidate && !NOISE_LINE.test(candidate)) return candidate;
    }
    return '';
  }

  function extractShopPrice(textNodes) {
    const active = [];
    const struck = [];
    for (const {text, parent} of textNodes) {
      const matches = [...text.matchAll(/(from\s+)?\$([\d,]+\.\d{2})(?=\s|$|[^\d])/gi)];
      if (!matches.length) continue;
      const isOld = isStruckPrice(parent);
      for (const m of matches) {
        const value = Number(m[2].replaceAll(',', ''));
        if (!Number.isFinite(value) || value <= 0 || value > 100000) continue;
        const entry = {value, role: m[1] ? 'from' : 'offer'};
        if (isOld) struck.push(entry);
        else active.push(entry);
      }
    }
    const uniqueActive = [];
    for (const item of active) {
      if (!uniqueActive.some(existing => existing.value === item.value && existing.role === item.role)) {
        uniqueActive.push(item);
      }
    }
    if (uniqueActive.length === 1) {
      return {price: uniqueActive[0].value, currency: 'USD', priceRole: uniqueActive[0].role};
    }
    if (uniqueActive.length > 1) {
      return {price: null, currency: 'USD', priceRole: 'ambiguous'};
    }
    return {price: null, currency: null, priceRole: null};
  }

  function extractShopSold(textNodes) {
    const matches = [];
    for (const {text} of textNodes) {
      for (const m of text.matchAll(/\b([\d,.]+[KM]?\+?)\s+sold\b/gi)) {
        matches.push(m[1].toUpperCase());
      }
    }
    if (matches.length === 0) {
      return {counter: null, missingReason: 'missing_counter'};
    }
    if (matches.length > 1) {
      return {counter: null, missingReason: 'ambiguous_counter'};
    }
    return {counter: matches[0], missingReason: null};
  }

  function extractVideoCreator(card, link, urlCreator) {
    const authorNodes = card.querySelectorAll(
      '[data-e2e="search-card-user-unique-id"],[data-e2e="video-author-uniqueid"],a[href^="/@"]'
    );
    for (const node of authorNodes) {
      if (!isVisible(node) || isStoreSubtree(node, link)) continue;
      if (node.tagName === 'A' && node.getAttribute('href')?.includes('/video/')) continue;
      const raw = clean(node.innerText || node.getAttribute('href') || '').replace(/^\/?@/, '').split(/[/?#]/)[0];
      if (/^[\w.-]{1,32}$/.test(raw)) {
        if (raw.toLowerCase() !== urlCreator.toLowerCase()) return {creator: null, mismatch: true};
        return {creator: urlCreator, mismatch: false};
      }
    }
    return {creator: urlCreator, mismatch: false};
  }

  function extractVideoViews(card, link) {
    const viewSelectors = '[data-e2e="video-views"],[data-e2e="search-card-video-views"],[aria-label*="view" i]';
    const found = [];
    for (const node of card.querySelectorAll(viewSelectors)) {
      if (!isVisible(node) || isStoreSubtree(node, link)) continue;
      const e2e = (node.getAttribute('data-e2e') || '').toLowerCase();
      if (/(?:like|comment|share|bookmark|favorite)/.test(e2e)) continue;
      const raw = clean(node.innerText || node.getAttribute('aria-label') || '');
      const m = /\b([\d,.]+[KM]?\+?)(?:\s*views?)?\b/i.exec(raw);
      if (m) found.push(m[1].toUpperCase());
    }
    if (!found.length) {
      for (const {text, parent} of collectTextNodes(card, link)) {
        const e2e = (parent?.getAttribute?.('data-e2e') || '').toLowerCase();
        if (/(?:like|comment|share|bookmark|favorite)/.test(e2e)) continue;
        const m = /\b([\d,.]+[KM]?\+?)\s+views\b/i.exec(text);
        if (m) found.push(m[1].toUpperCase());
      }
    }
    const unique = [...new Set(found)];
    if (!unique.length) return {counter: null, missingReason: 'missing_views'};
    if (unique.length > 1) return {counter: null, missingReason: 'ambiguous_counter'};
    return {counter: unique[0], missingReason: null};
  }

  const rows = new Map();
  const links = [...document.querySelectorAll(selector)];
  stats.candidateLinks = links.length;

  for (const link of links) {
    if (!isVisible(link)) {
      stats.hiddenSkipped++;
      continue;
    }
    const parsed = parseTarget(link.href);
    if (!parsed) {
      stats.invalidUrlSkipped++;
      recordDrop('missing_or_invalid_id');
      continue;
    }
    if (rows.has(parsed.id)) {
      stats.duplicateLinks++;
      continue;
    }
    stats.seenCards++;
    const card = findCard(link, parsed.id);
    if (!card) {
      stats.ambiguousBoundarySkipped++;
      recordDrop('ambiguous_boundary', parsed.id);
      continue;
    }
    const textNodes = collectTextNodes(card, link);

    if (shop) {
      const title = extractShopTitle(card, link, parsed.id, textNodes);
      if (!title) {
        stats.missingFieldCards++;
        recordDrop('missing_title', parsed.id);
        continue;
      }
      const {price, currency, priceRole} = extractShopPrice(textNodes);
      const {counter, missingReason} = extractShopSold(textNodes);
      if (missingReason) stats.missingFieldCards++;
      stats.validIdCards++;
      rows.set(parsed.id, {
        id: parsed.id,
        url: parsed.url,
        title,
        subject: 'listing',
        price,
        currency,
        priceRole,
        counter,
        missingReason
      });
    } else {
      const creatorCheck = extractVideoCreator(card, link, parsed.creator);
      if (creatorCheck.mismatch || !creatorCheck.creator) {
        stats.ambiguousBoundarySkipped++;
        recordDrop('creator_mismatch', parsed.id);
        continue;
      }
      const desc = card.querySelector('[data-e2e="search-card-desc"],[data-e2e="video-desc"]');
      const descText = desc && isVisible(desc) ? goodTitle(desc.innerText) : '';
      const linkText = goodTitle(link.innerText || link.getAttribute('title') || link.getAttribute('aria-label'));
      const lineFallback = textNodes.map(n => n.text).filter(s => !NOISE_LINE.test(s) && goodTitle(s))
        .sort((a, b) => b.length - a.length)[0] || '';
      const title = descText || linkText || goodTitle(lineFallback);
      if (!title) {
        stats.missingFieldCards++;
        recordDrop('missing_title', parsed.id);
        continue;
      }
      const {counter, missingReason} = extractVideoViews(card, link);
      if (missingReason) stats.missingFieldCards++;
      stats.validIdCards++;
      rows.set(parsed.id, {
        id: parsed.id,
        url: parsed.url,
        creator: creatorCheck.creator,
        title,
        subject: 'video',
        price: null,
        currency: null,
        priceRole: null,
        counter,
        missingReason
      });
    }
    if (rows.size >= 24) break;
  }

  return {
    parserVersion: PARSER_VERSION,
    source,
    stats,
    dropped,
    rows: [...rows.values()]
  };
})()
