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
        if body['feed'] in ('videos','product_videos','creators'):
            if body['feed']=='creators' and captures.count(body)>1:
                retry = (datetime.now(timezone.utc)+timedelta(minutes=1)).isoformat(timespec='milliseconds').replace('+00:00','Z')
                return route.fulfill(status=429,json={'error':'rate_limited','provider':'fastmoss_radar',
                    'limit':'upstream','retryAt':retry,'retryAfterSeconds':60})
            if body.get('productId')=='1732296548196717130':
                return route.fulfill(status=429,json={'error':'provider_quota'})
            rows = [{'id':'123456789','creator':'Creator fixture','region':'CA'}] if body['feed']=='creators' else [
                {'id':'7517469614079610142','title':'Video fixture','url':'https://www.tiktok.com/@demo/video/7517469614079610142',
                 'creatorId':'123456789','ad':False,'views':20,'comments':1,'productIds':['1732296548196717129']}]
            now = datetime.now(timezone.utc)
            return route.fulfill(json={'provider':'fastmoss_radar','market':'US','feed':body['feed'],
                'keyword':body.get('keyword'),'productId':body.get('productId'),
                'rows':[] if body.get('keyword')=='cable storage pouch' else rows,
                'windowDays':None if body['feed']=='creators' else 30,'runAt':now.isoformat(),
                'expiresAt':(now+timedelta(minutes=5)).isoformat(),'skipped':0})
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
    page.get_by_role('button',name='Xem video hoặc creator').click()
    expect(page.locator('#radar-social-input')).to_have_value('1732296548196717129')
    expect(page.locator('#radar-social-confirm')).not_to_be_checked()
    page.locator('#radar-social-go').click()
    assert len(captures)==1
    page.locator('#radar-social-confirm').check()
    page.locator('#radar-social-go').click()
    expect(page.locator('#radar-social-results')).to_contain_text('Video fixture')
    page.locator('#radar-social-feed').select_option('creators')
    expect(page.locator('#radar-social-confirm')).not_to_be_checked()
    page.locator('#radar-social-confirm').check()
    page.locator('#radar-social-go').click()
    expect(page.locator('#radar-social-results')).to_contain_text('Creator fixture')
    expect(page.locator('#radar-social-scope')).to_contain_text('Chưa có kỳ dữ liệu')
    comparison = page.locator('#radar-listing-session')
    expect(comparison).to_contain_text('listing 1732296548196717129')
    expect(comparison).to_contain_text('1 mã creator khớp giữa hai trang FastMoss')
    page.locator('#radar-listing-videos').click()
    expect(page.locator('#radar-social-results')).to_contain_text('Video fixture')
    page.locator('#radar-listing-creators').click()
    expect(page.locator('#radar-social-results')).to_contain_text('Creator fixture')
    assert len(captures)==3
    page.locator('#radar-social-confirm').check()
    page.locator('#radar-social-go').click()
    expect(page.locator('#radar-social-status')).to_contain_text('FastMoss yêu cầu chờ')
    page.locator('#radar-listing-videos').click()
    expect(page.locator('#radar-social-results')).to_contain_text('Video fixture')
    expect(comparison).to_contain_text('1 mã creator khớp')
    assert len(captures)==4
    page.locator('#radar-social-feed').select_option('videos')
    page.locator('#radar-social-input').fill('needlepoint bag charm kit')
    page.locator('#radar-social-confirm').check()
    page.locator('#radar-social-go').click()
    expect(page.locator('#radar-social-results')).to_contain_text('Video fixture')
    expect(page.locator('#radar-social-scope')).to_contain_text('30 ngày theo yêu cầu tra')
    expect(page.locator('#radar-social-scope')).to_contain_text('needlepoint bag charm kit')
    expect(page.locator('#radar-social-results')).to_contain_text('Chưa biết vùng')
    page.locator('#radar-social-feed').select_option('creators')
    page.locator('#radar-social-input').fill('1732296548196717130')
    expect(comparison).to_be_hidden()
    page.locator('#radar-social-confirm').check()
    page.locator('#radar-social-go').click()
    expect(page.locator('#radar-social-status')).to_contain_text('Nguồn báo hết quota')
    expect(page.locator('#radar-social-scope')).to_contain_text('needlepoint bag charm kit')
    expect(page.locator('#radar-social-results')).to_contain_text('Video fixture')
    expect(page.locator('#radar-result')).to_contain_text('Beginner needlepoint bag charm kit')
    page.locator('#radar-social-input').fill('1732296548196717129')
    expect(comparison).to_contain_text('1 mã creator khớp')
    assert len(captures)==6
    page.locator('#radar-social-feed').select_option('videos')
    page.locator('#radar-social-input').fill('cable storage pouch')
    page.locator('#radar-social-confirm').check()
    page.locator('#radar-social-go').click()
    expect(page.locator('#radar-social-status')).to_contain_text('FastMoss không trả mục phù hợp')
    expect(page.locator('#radar-social-scope')).to_contain_text('cable storage pouch')
    expect(page.locator('#radar-social-results li')).to_have_count(0)
    assert captures[1:]==[
        {'feed':'product_videos','productId':'1732296548196717129','acknowledgePaid':True},
        {'feed':'creators','productId':'1732296548196717129','acknowledgePaid':True},
        {'feed':'creators','productId':'1732296548196717129','acknowledgePaid':True},
        {'feed':'videos','keyword':'needlepoint bag charm kit','acknowledgePaid':True},
        {'feed':'creators','productId':'1732296548196717130','acknowledgePaid':True},
        {'feed':'videos','keyword':'cable storage pouch','acknowledgePaid':True},
    ]
    prior_calls = len(captures)
    page.locator('#radar-social-confirm').check()
    page.locator('#seed').fill('cable storage pouch organizer')
    page.locator('#disc-social-lead').click()
    page.locator('#disc-variants summary').click()
    page.locator('#disc-variant-name').fill('small hard shell cable organizer pouch')
    page.locator('#disc-variant-submit').click()
    search_links=page.locator('#disc-social-search-links a')
    page.locator('#disc-social-search summary').click()
    expect(search_links).to_have_count(5)
    expect(page.locator('#disc-social-search-keyword')).to_have_text('small hard shell cable organizer pouch')
    expect(search_links.filter(has_text='Instagram Reels')).to_have_attribute('href',
        'https://www.google.com/search?q=site%3Ainstagram.com%2Freel%2F+small+hard+shell+cable+organizer+pouch')
    assert len(captures)==prior_calls
    page.locator('#disc-fastmoss-search').click()
    expect(page.locator('#radar-social-feed')).to_have_value('videos')
    expect(page.locator('#radar-social-input')).to_have_value('small hard shell cable organizer pouch')
    expect(page.locator('#radar-social-confirm')).not_to_be_checked()
    page.locator('#radar-social-go').click()
    assert len(captures)==prior_calls
    page.locator('#radar-social-confirm').check()
    page.locator('#radar-social-go').click()
    expect(page.locator('#radar-social-scope')).to_contain_text('small hard shell cable organizer pouch')
    assert captures[prior_calls:]==[{'feed':'videos','keyword':'small hard shell cable organizer pouch','acknowledgePaid':True}]
    page.locator('#candidates [data-candidate="cable-storage-pouch-organizer"]').click()
    expect(page.locator('#picked')).to_contain_text('cable storage pouch organizer')
    page.locator('#radar-social-record').click()
    expect(page.locator('#picked')).to_contain_text('small hard shell cable organizer pouch')
    form=page.locator('#manual-form')
    expect(form.locator('[name=searchQuery]')).to_have_value('small hard shell cable organizer pouch')
    expect(form.locator('[name=source]')).to_have_value('')
    expect(form.locator('[name=buyerSignal]')).to_have_value('')
    expect(form.locator('[name=verified]')).not_to_be_checked()
    expect(page.locator('#manual-records > li')).to_have_count(0)
    assert len(captures)==prior_calls+1
    page.get_by_role('button',name='Chuẩn bị tra listing 1732296548196717129').click()
    expect(page.locator('#radar-social-feed')).to_have_value('product_videos')
    expect(page.locator('#radar-social-input')).to_have_value('1732296548196717129')
    expect(page.locator('#radar-social-confirm')).not_to_be_checked()
    assert len(captures)==prior_calls+1
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    page.reload()
    page.locator('#radar-title').click()
    page.locator('#radar-social summary').click()
    page.locator('#radar-social-feed').select_option('product_videos')
    page.locator('#radar-social-input').fill('1732296548196717129')
    expect(comparison).to_be_hidden()
    assert len(captures)==prior_calls+1
    assert not errors,errors
    browser.close()
print('PASS: Radar UI, explicit consent per mock rankings, product videos, creators and keyword video search')
