"""Loopback browser smoke. Calls Google's public taxonomy once; no API key, eBay, or Shopify."""
import argparse
import time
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
    last_scan=time.monotonic()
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
    first=page.locator('#catalog-results article').first
    first.get_by_role('button',name='Đối chiếu nhu cầu Google').click()
    expect(page.locator('#demand-term')).to_have_value(data['rows'][0]['seed'])
    expect(page.locator('#demand-context')).to_contain_text(data['rows'][0]['id'])
    assert requests==[args.base+'api/research/catalog'],requests
    selected=[(data['scope'],len(data['rows']))]
    for scope,expected in [('craft_kits',{'7096','6382','502979','503758'}),('pet_accessories',{'6385','6251','6249','6252'})]:
        page.locator('#catalog-scope').select_option(scope)
        expect(page.locator('#catalog-results')).to_be_hidden()
        expect(page.locator('#catalog-ebay')).to_be_hidden()
        page.wait_for_timeout(max(0,int((last_scan+3.1-time.monotonic())*1000)))
        with page.expect_response(lambda r:r.url.endswith('/api/research/catalog'),timeout=20000) as read:
            page.locator('#catalog-go').click()
        last_scan=time.monotonic()
        fresh=read.value.json()
        assert read.value.ok,(read.value.status,fresh)
        assert fresh['scope']==scope and fresh['runAt']==data['runAt'] and fresh['version']==data['version']
        assert {row['id'] for row in fresh['rows']}==expected
        expect(page.locator('#catalog-results article')).to_have_count(len(expected))
        selected.append((scope,len(fresh['rows'])))
    page.locator('#catalog-scope').select_option('home_storage')
    expect(page.locator('#catalog-results article')).to_have_count(len(data['rows']))
    expect(page.locator('#catalog-ebay')).to_be_visible()
    assert requests==[args.base+'api/research/catalog']*3,requests
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    first.get_by_role('button',name='Tạo hồ sơ cơ hội').click()
    expect(page.locator('[data-field=title]')).to_have_value(data['rows'][0]['name'])
    expect(page.locator('#op-observations [data-key=note]')).to_have_value(
        f"Nhóm Google Merchant {data['rows'][0]['id']} · danh mục en-US, phiên bản {data['version']}. Dùng làm đầu mối để kiểm chứng sản phẩm.")
    expect(page.locator('#op-gate-title')).to_have_text('Cần nghiên cứu')
    with page.expect_response(lambda r:r.request.method=='PUT' and '/api/opportunities/' in r.url) as saved:
        page.locator('#op-save').click()
    assert saved.value.ok,saved.value.json()
    expect(page.locator('#op-list')).to_contain_text(data['rows'][0]['name'])
    page.reload()
    page.locator('#op-list button').first.click()
    expect(page.locator('[data-field=keyword]')).to_have_value(data['rows'][0]['seed'])
    expect(page.locator('#op-gate-title')).to_have_text('Cần nghiên cứu')
    assert not errors,errors
    print('LIVE Google taxonomy:',data['version'],data['runAt'],selected)
    br.close()
