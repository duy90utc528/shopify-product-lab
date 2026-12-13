"""Private loopback browser acceptance: no seed, no upstream calls, explicit consent."""
import argparse
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

cli = argparse.ArgumentParser()
cli.add_argument('--base', default='http://127.0.0.1:4173/')
cli.add_argument('--chromium')
args = cli.parse_args()
assert urlsplit(args.base).hostname == '127.0.0.1' and args.base.endswith('/')
captures=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':390,'height':850})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(args.base+'discovery.html')
    expect(page.locator('#radar-status')).to_contain_text('chưa kết nối')
    expect(page.locator('#radar-go')).to_be_disabled()
    page.route('**/api/research/capabilities',lambda r:r.fulfill(json={'fastmoss_radar':True}))
    page.route('**/api/research/query',lambda r:captures.append(('unexpected',r.request.url)) or r.abort())
    def radar(route):
        body=route.request.post_data_json
        captures.append(body)
        route.fulfill(json={'provider':'fastmoss_radar','market':'US','feed':body['feed'],'date':'2026-12-09',
            'windowDays':3 if body['feed']=='new' else 1,'expiresAt':(datetime.now(timezone.utc)+timedelta(minutes=5)).isoformat(),
            'rows':[{'id':'1732296548196717129','title':'Beginner needlepoint bag charm kit','units':17,'gmv':219.5,'price':16.24}]})
    page.route('**/api/research/radar',radar)
    page.reload()
    page.locator('#radar-title').click()
    expect(page.locator('#radar-status')).to_contain_text('đã cấu hình')
    expect(page.locator('#seed')).to_have_value('')
    expect(page.locator('#radar-go')).to_be_disabled()
    assert not captures
    page.locator('#radar-consent').check()
    page.locator('#radar-feed').select_option('top')
    expect(page.locator('#radar-go')).to_be_disabled()
    page.locator('#radar-feed').select_option('new')
    page.locator('#radar-consent').check()
    page.locator('#radar-go').click()
    expect(page.locator('#radar-result')).to_contain_text('kỳ 3 ngày')
    expect(page.locator('#radar-result')).to_contain_text('GMV')
    page.get_by_role('button',name='Dò loại sản phẩm').click()
    expect(page.locator('#seed')).to_have_value('needlepoint bag charm kit')
    assert captures==[{'feed':'new','acknowledgePaid':True}],captures
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    assert not errors,errors
    browser.close()
print('PASS: seed-free Radar UI, authorized one-call path with fake vendor, scoped period, no follow-on provider call')
