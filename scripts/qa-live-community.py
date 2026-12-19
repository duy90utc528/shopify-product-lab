"""Exercise a live public Stack Exchange Radar scan and a synthetic CSV handoff."""
import argparse
from datetime import date, timedelta
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright
p=argparse.ArgumentParser()
p.add_argument('--base',default='http://127.0.0.1:4173/')
p.add_argument('--chromium',required=True)
p.add_argument('--scope',choices=['home_storage','pet_hair_cleanup'],default='home_storage')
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
    pg.locator('#community-scope').select_option(a.scope)
    assert not posts
    with pg.expect_response(lambda r:r.url.endswith('/api/research/community-issues'),timeout=17000) as flow:
        pg.locator('#community-go').click()
    data=flow.value.json()
    assert flow.value.ok,(flow.value.status,data)
    assert data['provider']=='lifehacks_community' and data['geography']=='unknown'
    assert 0<data['sampled']<=50 and len(data['rows'])>=1
    assert sum(r['count'] for r in data['rows'])+data['duplicates']+sum(data['excluded'].values())==data['sampled']
    assert all(sum(r['evidence'].values())>=r['count'] for r in data['rows'])
    second_site='diy' if a.scope=='home_storage' else 'pets'
    assert data['scope']==a.scope
    assert set((x['site'],x['status']) for x in data['coverage'])=={('lifehacks','ok'),(second_site,'ok')},data['coverage']
    expect(pg.locator('#community-results article')).to_have_count(len(data['rows']))
    expect(pg.locator('#community-status')).to_contain_text('Không biết địa lý/người mua')
    expect(pg.locator('#community-results article').first).to_contain_text('Hỏi mua sản phẩm:')
    pg.locator('#community-results button').first.click()
    expect(pg.locator('#seed')).to_have_value(data['rows'][0]['seed'])
    expect(pg.locator('#request-plan')).to_be_hidden()
    pg.locator('#community-results article').first.get_by_role('button',name='Đối chiếu với Google').click()
    seed=data['rows'][0]['seed']
    expect(pg.locator('#demand-term')).to_have_value(seed)
    expect(pg.locator('#demand-context')).to_contain_text('gợi ý thô')
    expect(pg.locator('#discussion-history-scope')).to_have_value(a.scope)
    # Synthetic Google reports verify the import workflow, not real US demand.
    first=date.fromisoformat(data['runAt'][:10])-timedelta(days=58)
    trend='Week,'+seed+': (United States)\n'+'\n'.join(str(first+timedelta(days=i*7))+','+str(20 if i<4 else 40) for i in range(8))+'\n'
    pg.locator('#demand-trends').set_input_files({'name':'fixture-trends.csv','mimeType':'text/csv','buffer':trend.encode()})
    pg.locator('#demand-web').check()
    pg.locator('#demand-planner').set_input_files({'name':'fixture-planner.csv','mimeType':'text/csv','buffer':('Keyword,Avg. monthly searches\n'+seed+',1K - 10K\n').encode()})
    pg.locator('#demand-us').check()
    today=date.fromisoformat(data['runAt'][:10])
    pg.locator('#demand-start').fill(str(today-timedelta(days=365)))
    pg.locator('#demand-end').fill(str(today-timedelta(days=15)))
    pg.locator('#demand-run').click()
    expect(pg.locator('#demand-result')).to_contain_text('Có lý do để nghiên cứu tiếp')
    pg.locator('#demand-term').fill('another completely different keyword')
    expect(pg.locator('#demand-result')).to_be_empty()
    pg.locator('#demand-run').click()
    expect(pg.locator('#demand-result')).to_contain_text('Chưa đủ căn cứ từ Google')
    if data['shortlist']:
        first_form=data['shortlist'][0]
        pg.locator('#shortlist-results article').first.get_by_role('button',name='Kiểm chứng trên social').click()
        expect(pg.locator('#seed')).to_have_value(first_form['keyword'])
        site=first_form['sources'][0]['site']
        question=first_form['sources'][0]['questionId']
        expect(pg.locator('#manual-form [name=source]')).to_have_value(f'https://{site}.stackexchange.com/questions/{question}')
        expect(pg.locator('#manual-form [name=verified]')).not_to_be_checked()
    assert posts==[a.base+'api/research/community-issues'],posts
    assert pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert not errors,errors
    print(data['runAt'],data['coverage'],data['duplicates'],data['excluded'],[(r['id'],r['count'],r['evidence']) for r in data['rows']])
    print('Shortlist:',[(r['id'],r['mentions'],r['sources']) for r in data['shortlist']])
