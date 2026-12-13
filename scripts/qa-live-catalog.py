"""Loopback browser smoke. Calls Google's public taxonomy once; no API key, eBay, or Shopify."""
import argparse
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('--base',default='http://127.0.0.1:4173/')
parser.add_argument('--chromium',required=True)
args=parser.parse_args()
assert urlsplit(args.base).scheme=='http' and urlsplit(args.base).hostname=='127.0.0.1'
with sync_playwright() as p:
    br=p.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=br.new_page(viewport={'width':390,'height':850})
    requests,errors=[],[]
    page.on('request',lambda req:requests.append(req.url) if req.method=='POST' else None)
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto(args.base+'discovery.html')
    expect(page.locator('#seed')).to_have_value('')
    expect(page.locator('#catalog-results')).to_be_hidden()
    assert not requests
    with page.expect_response(lambda r:r.url.endswith('/api/research/catalog'),timeout=20000) as call:
        page.locator('#catalog-go').click()
    result=call.value
    data=result.json()
    assert result.ok,(result.status,data)
    assert data['provider']=='google_taxonomy' and data['kind']=='category_only'
    assert len(data['rows'])>=3
    expect(page.locator('#catalog-results article')).to_have_count(len(data['rows']))
    expect(page.locator('#catalog-status')).to_contain_text('Không phải mặt hàng đang bán, volume hay doanh số')
    page.locator('#catalog-results button').first.click()
    expect(page.locator('#seed')).to_have_value(data['rows'][0]['seed'])
    expect(page.locator('#category-go')).to_be_disabled()
    assert requests==[args.base+'api/research/catalog'],requests
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    assert not errors,errors
    print('LIVE Google taxonomy:',data['version'],data['runAt'],[(x['id'],x['seed']) for x in data['rows']])
    br.close()
