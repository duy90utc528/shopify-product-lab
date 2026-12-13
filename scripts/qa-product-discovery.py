"""Loopback smoke test: broad seed -> two explicit provider calls -> shortlist -> handoff."""
import argparse
from datetime import datetime, timezone, timedelta
from pathlib import Path
import tempfile
import json
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

p = argparse.ArgumentParser()
p.add_argument('--base',default='http://127.0.0.1:4173/')
p.add_argument('--chromium')
args = p.parse_args()
base = args.base
origin = urlsplit(base)
assert origin.scheme == 'http' and origin.hostname == '127.0.0.1' and base.endswith('/')
stamp = datetime.now(timezone.utc).isoformat()
expires = (datetime.now(timezone.utc)+timedelta(minutes=30)).isoformat()
queries = []
keyword = 'pet hair remover roller'
with tempfile.TemporaryDirectory() as data, sync_playwright() as pw:
    chromium = pw.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage'])
    context = chromium.new_context(viewport={'width':390,'height':850},accept_downloads=True)
    page = context.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base)
    page.get_by_role('link',name='Tìm sản phẩm từ một ngách',exact=True).click()
    expect(page.locator('#providers')).to_contain_text('chưa kết nối')
    page.locator('#example').click()
    expect(page.locator('#results-meta')).to_contain_text('không có volume')
    expect(page.locator('#candidates')).to_contain_text('charm',ignore_case=True)
    expect(page.locator('#candidates')).not_to_contain_text('Đạt mốc nội bộ')
    # Mock API results only. No credential, consent outside these simulated calls, or external network.
    page.route('**/api/research/capabilities',lambda r:r.fulfill(json={'dataforseo_ideas':True,'keywordtool':True,'ebay_browse':True}))
    def serve(route):
        request=route.request.post_data_json
        queries.append(request)
        provider=request['provider']
        if provider=='ebay_browse':
            route.fulfill(json={'provider':provider,'keyword':request['keyword'],'runAt':stamp,'expiresAt':expires,
              'rows':[{'itemId':'test-item-001','currency':'USD','price':28,'title':'QA EBAY item do not export','url':'https://www.ebay.com/itm/12345'}]})
        else:
            route.fulfill(json={'provider':provider,'keyword':request['keyword'],'runAt':stamp,
              'platform':'amazon' if provider=='keywordtool' else 'google','rows':[
               {'keyword':keyword,'volume':100} if provider=='dataforseo_ideas' else {'keyword':keyword},
               {'keyword':'how to clean pet hair off sofa'}]})
    page.route('**/api/research/query',serve)
    page.reload()
    expect(page.locator('#providers')).to_contain_text('đã cấu hình')
    page.locator('#seed').fill('pet hair on sofa')
    page.locator('#plan').click()
    expect(page.locator('#run')).to_be_disabled()
    assert len(queries)==0
    page.locator('#approve').check()
    page.locator('#run').click()
    expect(page.locator('#candidates')).to_contain_text('roller',ignore_case=True)
    assert len(queries)==2 and {q['provider'] for q in queries}=={'keywordtool','dataforseo_ideas'}
    assert all(q['keyword']=='pet hair on sofa' and q['acknowledgePaid'] is True for q in queries)
    card=page.locator('.disc-card').filter(has_text='roller').first
    card.get_by_role('button').click()
    expect(page.locator('#evidence')).to_be_visible()
    page.locator('#lookup').click()
    expect(page.locator('#listing')).to_contain_text('QA EBAY item do not export')
    assert len(queries)==3 and queries[-1]['provider']=='ebay_browse'
    with page.expect_download() as op:
        page.locator('#save').click()
    target=Path(data)/'discovery.json'
    op.value.save_as(target)
    dumped=target.read_text(encoding='utf-8')
    assert 'QA EBAY' not in dumped and 'www.ebay.com/itm' not in dumped
    assert json.loads(dumped)['schema']=='onelab-discovery/v1'
    page.locator('#marketing').click()
    page.wait_for_url('**/marketing-lab.html*')
    expect(page.locator('#keywords')).to_contain_text(keyword)
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert not errors,errors
    chromium.close()
print('PASS: mobile flow, exact source consent, discovery and evidence separation, eBay excluded from export, Marketing handoff')
