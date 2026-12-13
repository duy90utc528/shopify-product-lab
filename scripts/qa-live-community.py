"""One loopback browser check using public Lifehacks API, no outreach, other APIs or emulated response."""
import argparse
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright
p=argparse.ArgumentParser()
p.add_argument('--base',default='http://127.0.0.1:4173/')
p.add_argument('--chromium',required=True)
a=p.parse_args()
assert urlsplit(a.base).scheme=='http' and urlsplit(a.base).hostname=='127.0.0.1'
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox','--disable-dev-shm-usage'])
    pg=br.new_page(viewport={'width':390,'height':850})
    errors,posts=[],[]
    pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.on('request',lambda req:posts.append(req.url) if req.method=='POST' else None)
    pg.goto(a.base+'discovery.html')
    expect(pg.locator('#seed')).to_have_value('')
    assert not posts
    with pg.expect_response(lambda r:r.url.endswith('/api/research/community-issues'),timeout=17000) as flow:
        pg.locator('#community-go').click()
    data=flow.value.json()
    assert flow.value.ok,(flow.value.status,data)
    assert data['provider']=='lifehacks_community' and data['geography']=='unknown'
    assert 0<data['sampled']<=50 and len(data['rows'])>=1
    assert sum(r['count'] for r in data['rows'])+data['duplicates']+sum(data['excluded'].values())==data['sampled']
    assert all(sum(r['evidence'].values())>=r['count'] for r in data['rows'])
    assert set((x['site'],x['status']) for x in data['coverage'])=={('lifehacks','ok'),('diy','ok')},data['coverage']
    expect(pg.locator('#community-results article')).to_have_count(len(data['rows']))
    expect(pg.locator('#community-status')).to_contain_text('Không biết địa lý/người mua')
    expect(pg.locator('#community-results article').first).to_contain_text('Hỏi mua sản phẩm:')
    pg.locator('#community-results button').first.click()
    expect(pg.locator('#seed')).to_have_value(data['rows'][0]['seed'])
    expect(pg.locator('#request-plan')).to_be_hidden()
    assert posts==[a.base+'api/research/community-issues'],posts
    assert pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert not errors,errors
    print(data['runAt'],data['coverage'],data['duplicates'],data['excluded'],[(r['id'],r['count'],r['evidence']) for r in data['rows']])
