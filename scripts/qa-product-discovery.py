"""Loopback smoke test: broad seed -> two explicit provider calls -> shortlist -> handoff."""
import argparse
from datetime import datetime, timezone, timedelta
from pathlib import Path
import tempfile
import json
import csv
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
tab_snapshot = "JSON.parse(sessionStorage.getItem('onelab.discovery-session.tab.v1')).entries[0].snapshot"
queries = []
keyword = 'pet hair remover roller'
planner_volume = 140
with tempfile.TemporaryDirectory() as data, sync_playwright() as pw:
    chromium = pw.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage'])
    context = chromium.new_context(viewport={'width':390,'height':850},accept_downloads=True)
    page = context.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    home=context.new_page()
    home.on('pageerror',lambda e:errors.append(str(e)))
    quick_calls=[]
    reload_methods=[]
    quick_config={'state':'missing','ready':False,'health':'unverified'}
    verified_at=datetime.now(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z')
    def quick_headers():
        headers={'x-onelab-planner-config':quick_config['state'],'x-onelab-planner-status':quick_config['health']}
        if quick_config['health'] in ('accepted','rejected'):
            headers['x-onelab-planner-checked-at']=verified_at
        return headers
    def home_caps(route):
        route.fulfill(json={'google_planner_web':quick_config['ready']},headers=quick_headers())
    def home_reload(route):
        reload_methods.append(route.request.method)
        home_caps(route)
    def home_query(route):
        body=route.request.post_data_json
        quick_calls.append(body)
        if body['keyword']=='declined keyword':
            quick_config['health']='rejected'
            route.fulfill(status=502,json={'error':'provider_auth_failed'},headers=quick_headers())
            return
        quick_config['health']='accepted'
        prior=(datetime.now(timezone.utc).date().replace(day=1)-timedelta(days=1)).isoformat()[:7]
        if body['keyword']=='empty keyword':
            route.fulfill(json={'kind':'google_ads_web_ideas','market':'US','language':'en','network':'GOOGLE_SEARCH',
                'keyword':body['keyword'],'period':None,'rows':[]},headers=quick_headers())
            return
        observed=4 if sum(r['keyword']==body['keyword'] for r in quick_calls)>1 else 0
        earlier_month=(datetime.strptime(prior+'-01','%Y-%m-%d').date()-timedelta(days=1)).isoformat()[:7]
        prior_only=[{'month':earlier_month,'volume':5}] if observed else []
        route.fulfill(json={'kind':'google_ads_web_ideas','market':'US','language':'en','network':'GOOGLE_SEARCH',
            'keyword':body['keyword'],'period':[earlier_month if observed else prior,prior],'rows':[
                {'keyword':body['keyword'],'monthlyVolume':0,'competitionCode':1,'monthly':[*prior_only,{'month':prior,'volume':observed}]},
                {'keyword':'bathroom towel bar','monthlyVolume':None,'competitionCode':None,
                 'monthly':[{'month':prior,'volume':8+observed}]}]},headers=quick_headers())
    home.route('**/api/research/capabilities',home_caps)
    home.route('**/_local/planner/reload',home_reload)
    home.route('**/api/research/query',home_query)
    home.goto(base)
    expect(home.locator('#home-planner-status')).to_contain_text('Chưa có phiên Google Ads')
    expect(home.locator('#home-planner-run')).to_be_disabled()
    assert quick_calls==[]
    quick_config['state']='wrong_scope'
    home.locator('#home-planner-check').click()
    expect(home.locator('#home-planner-status')).to_contain_text('Hoa Kỳ, tiếng Anh và Google Search')
    expect(home.locator('#home-planner-run')).to_be_disabled()
    quick_config.update({'state':'loaded','ready':True})
    home.locator('#home-planner-check').click()
    expect(home.locator('#home-planner-status')).to_contain_text('Tra một từ khóa để xác nhận')
    home.locator('#home-planner-seed').fill('pet@private.example')
    home.locator('#home-planner-run').click()
    expect(home.locator('#home-planner-message')).to_contain_text('Nhập một cụm từ tiếng Anh')
    assert quick_calls==[]
    home.locator('#home-planner-seed').fill('small door towel rack')
    home.locator('#home-planner-run').click()
    home_result=home.locator('#home-planner-result')
    expect(home_result).to_contain_text('Cụm trùng khớp · 0/tháng')
    expect(home_result).to_contain_text('bathroom towel bar · Chưa có volume')
    checked_text=verified_at[11:19]+' UTC ngày '+verified_at[:10]
    expect(home.locator('#home-planner-status')).to_contain_text(checked_text)
    connection=context.new_page()
    connection.on('pageerror',lambda e:errors.append(str(e)))
    connection.route('**/api/research/capabilities',home_caps)
    connection.goto(base+'keyword-lab.html#source=google_planner_web')
    expect(connection.locator('#kw-cap')).to_contain_text(checked_text)
    quick_config['health']='unverified'
    connection.evaluate("""() => {
        Object.defineProperty(document,'hidden',{configurable:true,value:false});
        document.dispatchEvent(new Event('visibilitychange'));
    }""")
    expect(connection.locator('#kw-cap')).to_contain_text('chờ lượt tra xác nhận')
    expect(connection.locator('#kw-cap')).not_to_contain_text(checked_text)
    quick_config['health']='accepted'
    connection.goto(base+'discovery.html')
    expect(connection.locator('#providers')).to_contain_text(checked_text)
    connection.close()
    assert len(quick_calls)==1
    assert home.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    home.locator('#home-planner-seed').fill('renters towel rail')
    home.locator('#home-planner-run').click()
    expect(home_result.locator('h3')).to_contain_text('renters towel rail')
    recent=home.locator('#home-planner-report')
    expect(recent.locator('option')).to_have_count(2)
    recent.select_option('1')
    expect(home_result.locator('h3')).to_contain_text('small door towel rack')
    home.reload()
    expect(recent).to_have_value('1')
    expect(home.locator('#home-planner-seed')).to_have_value('small door towel rack')
    expect(home_result.locator('h3')).to_contain_text('small door towel rack')
    expect(home.locator('#home-planner-run')).to_be_enabled()
    home.locator('#home-planner-seed').fill('empty keyword')
    home.locator('#home-planner-run').click()
    expect(home.locator('#home-planner-message')).to_contain_text('không trả dòng gợi ý')
    expect(home.locator('#home-planner-recovery-context')).to_contain_text('“empty keyword” chưa có báo cáo mới')
    expect(home.locator('#home-planner-recovery-context')).to_contain_text('Đang hiển thị báo cáo đã đọc cho “small door towel rack”')
    expect(recent.locator('option')).to_have_count(2)
    expect(home_result.locator('h3')).to_contain_text('small door towel rack')
    relayed=[]
    def deny_unexpected_query(route):
        relayed.append(route.request.url)
        route.abort()
    context.route('**/api/research/query',deny_unexpected_query)
    with home.expect_popup() as opened:
        home_result.get_by_role('button',name='Mở kết quả trong Keyword Lab').click()
    workbench=opened.value
    workbench.on('pageerror',lambda e:errors.append(str(e)))
    expect(workbench.locator('#kw-notice')).to_contain_text('Đã mở kết quả Google Ads từ trang chính')
    expect(workbench.locator('#kw-table')).to_contain_text('small door towel rack')
    assert workbench.evaluate("window.opener===null && sessionStorage.getItem('onelab.planner-keywords-handoff.v1')===null")
    assert workbench.evaluate("sessionStorage.getItem(OpportunityCore.plannerRecentTabKey)===null")
    workbench.close()
    with home.expect_popup() as opened:
        home_result.get_by_role('button',name='Sàng lọc trong Discovery').click()
    started=opened.value
    started.on('pageerror',lambda e:errors.append(str(e)))
    expect(started.locator('#candidates')).to_contain_text('towel bar')
    assert relayed==[] and [r['keyword'] for r in quick_calls]==['small door towel rack','renters towel rail','empty keyword']
    started.close()
    context.unroute('**/api/research/query',deny_unexpected_query)
    compare_recent=home_result.get_by_role('button',name='So với lượt tra trước')
    expect(compare_recent).to_be_hidden()
    home.locator('#home-planner-seed').fill('small door towel rack')
    home.locator('#home-planner-run').click()
    expect(compare_recent).to_be_visible()
    expect(recent.locator('option')).to_have_count(3)
    context.route('**/api/research/query',deny_unexpected_query)
    with home.expect_popup() as opened:
        compare_recent.click()
    comparison=opened.value
    comparison.on('pageerror',lambda e:errors.append(str(e)))
    expect(comparison.locator('#kw-month-comparison')).to_have_attribute('open','')
    expect(comparison.locator('#kw-month-scope')).to_contain_text('1/1 tháng có số')
    expect(comparison.locator('#kw-month-table tbody td')).to_have_text(['0','4','+4'])
    expect(comparison.locator('#kw-picked')).to_contain_text('2 keyword')
    with comparison.expect_download() as downloaded:
        comparison.locator('#kw-month-export').click()
    csv_path=Path(data)/'planner-comparison.csv'
    downloaded.value.save_as(csv_path)
    with csv_path.open(encoding='utf-8-sig',newline='') as report_file:
        compared_row,=list(csv.DictReader(report_file))
    assert compared_row['estimated_searches_a']=='0' and compared_row['difference_b_minus_a']=='4'
    assert compared_row['keyword_a']==compared_row['keyword_b']=='small door towel rack'
    assert compared_row['provider_b']=='google_planner_web' and compared_row['report_id_a']!=compared_row['report_id_b']
    assert comparison.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert comparison.evaluate("window.opener===null && sessionStorage.getItem(OpportunityCore.plannerRecentTabKey)===null")
    assert relayed==[] and len(quick_calls)==4
    earlier=comparison.locator('#kw-month-left').input_value()
    later=comparison.locator('#kw-month-right').input_value()
    comparison.locator('#kw-month-left').select_option(later)
    expect(comparison.locator('#kw-month-table tbody td')).to_have_text(['4','0','-4'])
    comparison.locator('#kw-tab-keep').check()
    expect(comparison.locator('#kw-tab-status')).to_contain_text('Đã giữ 2 báo cáo')
    comparison.reload()
    comparison.locator('#kw-tab-restore').click()
    expect(comparison.locator('#kw-month-comparison')).to_have_attribute('open','')
    expect(comparison.locator('#kw-month-left')).to_have_value(later)
    expect(comparison.locator('#kw-month-right')).to_have_value(earlier)
    expect(comparison.locator('#kw-month-table tbody td')).to_have_text(['4','0','-4'])
    assert relayed==[] and len(quick_calls)==4
    comparison.close()
    home.locator('#home-planner-terms > summary').click()
    home.locator('#home-planner-term').select_option('1')
    with home.expect_popup() as opened:
        compare_recent.click()
    suggestion_comparison=opened.value
    expect(suggestion_comparison.locator('#kw-month-name-left')).to_have_text('bathroom towel bar')
    expect(suggestion_comparison.locator('#kw-month-name-right')).to_have_text('bathroom towel bar')
    expect(suggestion_comparison.locator('#kw-month-table tbody td')).to_have_text(['8','12','+4'])
    suggestion_comparison.close()
    with home.expect_download() as downloaded:
        home_result.get_by_role('button',name='Tải báo cáo CSV',exact=True).click()
    report_path=Path(data)/'planner-live-report.csv'
    downloaded.value.save_as(report_path)
    with report_path.open(encoding='utf-8-sig',newline='') as report_file:
        live_exact,live_suggestion=csv.DictReader(report_file)
    assert live_exact['avg_monthly_searches']=='0' and live_exact['competition_code']=='1'
    assert live_suggestion['avg_monthly_searches']==live_suggestion['competition_code']==''
    assert live_exact['capture_origin']==live_suggestion['capture_origin']=='live_https'
    assert relayed==[] and len(quick_calls)==4
    home_result.get_by_role('button',name='Lưu vào thư viện').click()
    expect(home.locator('#home-planner-library-status')).to_contain_text('Đã lưu báo cáo vào thư viện')
    recent.select_option('2')
    expect(home_result.locator('h3')).to_contain_text('small door towel rack')
    home_result.get_by_role('button',name='Lưu vào thư viện').click()
    expect(home.locator('#home-planner-library-status')).to_contain_text('Đã lưu báo cáo vào thư viện')
    recent.select_option('0')
    context.unroute('**/api/research/query',deny_unexpected_query)
    home.locator('#home-planner-seed').fill('declined keyword')
    home.locator('#home-planner-run').click()
    expect(home.locator('#home-planner-status')).to_contain_text('Google đã từ chối phiên')
    expect(home.locator('#home-planner-status')).to_contain_text(checked_text)
    expect(home.locator('#home-planner-run')).to_be_disabled()
    expect(home_result).to_contain_text('small door towel rack')
    home.reload()
    expect(home.locator('#home-planner-run')).to_be_disabled()
    expect(home_result.locator('h3')).to_contain_text('small door towel rack')
    home.locator('#home-planner-reload').click()
    expect(home.locator('#home-planner-message')).to_contain_text('Tệp vừa nạp vẫn là phiên bị Google từ chối')
    expect(home.locator('#home-planner-run')).to_be_disabled()
    assert reload_methods==['POST'] and len(quick_calls)==5
    context.route('**/api/research/query',deny_unexpected_query)
    import_form=home.locator('#home-planner-import')
    home.locator('#home-planner-batch > summary').click()
    source_date=datetime.now(timezone.utc).date()-timedelta(days=10)
    axis_date=source_date.replace(day=1)-timedelta(days=1)
    reading=source_date.isoformat()
    query='compact pantry shelf'
    import_form.locator('#home-planner-import-seed').fill(query)
    import_form.locator('#home-planner-import-date').fill(reading)
    import_form.locator('#home-planner-import-scope').check()
    file_input=import_form.locator('#home-planner-file')
    file_input.set_input_files({'name':'wrong.txt','mimeType':'text/plain','buffer':b'curl https://example.invalid/'})
    import_form.locator('#home-planner-import-run').click()
    expect(import_form.locator('#home-planner-import-message')).to_contain_text('Dùng nội dung trong tab Response')
    expect(home_result.locator('h3')).to_contain_text('small door towel rack')
    preceding_axis=axis_date.replace(day=1)-timedelta(days=1)
    axis=[{'2':{'1':month.year,'2':month.month}} for month in [preceding_axis,axis_date]]
    status={'3':{'1':0}}
    other='adjustable pantry shelf'
    question='how to install a pantry shelf'
    result_rows=[{'1':query,'1000':0,'1021':[0,None]},{'1':'narrow pantry shelf'},{'1':question}]
    result_rows += [{'1':'pantry shelf size '+str(i)} for i in range(1,7)]
    result_rows.append({'1':other,'1000':24,'1021':[None,0]})
    table={'1':status,'2':{'1':result_rows},'3':{'2':axis}}
    chart={'1':{'3':{'1':14}}}
    exported=")]}'\n"+json.dumps({'2':[json.dumps(table),json.dumps(chart)]})
    paste_input=import_form.locator('#home-planner-response')
    paste_input.fill(exported)
    expect(file_input).to_have_value('')
    import_form.locator('#home-planner-import-run').click()
    expect(home_result).to_contain_text('Cụm trùng khớp · 0/tháng')
    expect(home_result).to_contain_text(reading+' UTC')
    expect(home_result).to_contain_text('Phạm vi do người nhập báo cáo Batch xác nhận')
    expect(home.locator('#home-planner-result-title')).to_be_focused()
    expect(paste_input).to_have_value('')
    assert not home.evaluate("(raw) => sessionStorage.getItem(OpportunityCore.plannerRecentTabKey).includes(raw)",exported)
    expect(home.locator('#home-planner-run')).to_be_disabled()
    assert relayed==[] and len(quick_calls)==5
    with home.expect_download() as downloaded:
        home_result.get_by_role('button',name='Tải báo cáo CSV',exact=True).click()
    batch_path=Path(data)/'planner-batch-report.csv'
    downloaded.value.save_as(batch_path)
    with batch_path.open(encoding='utf-8-sig',newline='') as report_file:
        rows=list(csv.DictReader(report_file))
    assert len(rows)==10 and all(row['query']==query for row in rows)
    assert all(row['capture_origin']=='batch_response' and row['read_date_utc']==reading for row in rows)
    assert all((row['market'],row['language'],row['network'])==('US','en','GOOGLE_SEARCH') for row in rows)
    first_month='searches_'+preceding_axis.strftime('%Y-%m')
    second_month='searches_'+axis_date.strftime('%Y-%m')
    assert (rows[0]['keyword'],rows[0]['match'],rows[0][first_month],rows[0][second_month])==(query,'exact','0','')
    assert (rows[-1]['keyword'],rows[-1]['match'],rows[-1][first_month],rows[-1][second_month])==(other,'suggestion','','0')
    assert rows[1]['avg_monthly_searches']==rows[1][first_month]==rows[1][second_month]==''
    assert relayed==[] and len(quick_calls)==5
    term_panel=home.locator('#home-planner-terms')
    term_panel.locator('summary').click()
    term_picker=term_panel.locator('#home-planner-term')
    expect(term_picker.locator('option')).to_have_count(10)
    expect(term_panel.locator('tbody td')).to_have_text(['0','—'])
    filter_terms=term_panel.locator('#home-planner-term-filter')
    term_panel.locator('#home-planner-term-sort').select_option('volume')
    assert term_picker.locator('option').evaluate_all('options => options.map(option => option.value)')==['9','0','1','2','3','4','5','6','7','8']
    expect(term_picker).to_have_value('0')
    filter_terms.fill('missing fixture term')
    expect(term_picker).to_be_disabled()
    expect(term_panel.locator('#home-planner-term-count')).to_have_text('Không có cụm khớp bộ lọc.')
    expect(term_panel.get_by_role('button',name='Mở hồ sơ nháp cho cụm đã chọn')).to_be_disabled()
    expect(term_panel.locator('#home-planner-term-detail')).to_be_hidden()
    filter_terms.fill('SHELF adjustable')
    expect(term_panel.locator('#home-planner-term-count')).to_have_text('1/10 cụm khớp bộ lọc.')
    expect(term_picker).to_have_value('9')
    expect(term_picker.locator('option')).to_have_count(1)
    filter_terms.fill('')
    expect(term_picker.locator('option')).to_have_count(10)
    expect(term_picker).to_have_value('9')
    assert len(quick_calls)==5 and relayed==[]
    expect(term_panel.locator('#home-planner-term-detail')).to_contain_text('24/tháng')
    expect(term_panel.locator('tbody td')).to_have_text(['—','0'])
    with home.expect_popup() as selected:
        home_result.get_by_role('button',name='Mở kết quả trong Keyword Lab').click()
    focused_lab=selected.value
    expect(focused_lab.locator('#kw-seed')).to_have_value(query)
    checked=focused_lab.get_by_role('checkbox',name='Chọn '+other,exact=True)
    expect(checked).to_be_checked()
    expect(checked).to_be_focused()
    expect(focused_lab.locator('#kw-picked')).to_contain_text('1 keyword')
    with focused_lab.expect_popup() as selected:
        focused_lab.locator('#kw-discovery').click()
    relayed_discovery=selected.value
    expect(relayed_discovery.locator('#picked')).to_contain_text(other)
    expect(relayed_discovery.locator('#discovery-keyword-rows')).to_contain_text('Mức volume 24/tháng')
    relayed_discovery.close()
    focused_lab.close()
    with home.expect_popup() as selected:
        home_result.get_by_role('button',name='Sàng lọc trong Discovery').click()
    focused_discovery=selected.value
    expect(focused_discovery.locator('#seed')).to_have_value(query)
    expect(focused_discovery.locator('#discovery-evidence-title')).to_be_focused()
    expect(focused_discovery.locator('#discovery-keyword-details')).to_have_attribute('open','')
    expect(focused_discovery.locator('#picked')).to_contain_text(other)
    assert focused_discovery.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    focused_discovery.close()
    term_panel.get_by_role('button',name='Đánh dấu cụm đang xem',exact=True).click()
    filter_terms.fill('compact')
    expect(term_picker).to_have_value('0')
    term_panel.get_by_role('button',name='Đánh dấu các cụm đang hiện',exact=True).click()
    expect(term_panel.locator('#home-planner-mark-count')).to_have_text('Đã đánh dấu 2 cụm.')
    with home.expect_popup() as selected:
        home_result.get_by_role('button',name='Mở 2 cụm đã đánh dấu trong Keyword Lab',exact=True).click()
    marked_lab=selected.value
    expect(marked_lab.locator('#kw-picked')).to_contain_text('2 keyword')
    expect(marked_lab.get_by_role('checkbox',name='Chọn '+query,exact=True)).to_be_checked()
    expect(marked_lab.get_by_role('checkbox',name='Chọn '+other,exact=True)).to_be_checked()
    expect(marked_lab.get_by_role('checkbox',name='Chọn '+question,exact=True)).not_to_be_checked()
    marked_lab.close()
    filter_terms.fill('how to install')
    term_panel.get_by_role('button',name='Đánh dấu cụm đang xem',exact=True).click()
    with home.expect_popup() as selected:
        home_result.get_by_role('button',name='Sàng lọc 3 cụm đã đánh dấu trong Discovery',exact=True).click()
    marked_discovery=selected.value
    expect(marked_discovery.locator('#notice')).to_contain_text('Đã sàng lọc 3 cụm đã đánh dấu')
    expect(marked_discovery.locator('#runs summary')).to_be_visible()
    marked_discovery.locator('#runs summary').click()
    expect(marked_discovery.locator('#runs')).to_contain_text('3 dòng')
    outcome=marked_discovery.locator('#disc-planner-outcomes')
    expect(outcome).to_have_attribute('open','')
    expect(outcome.locator('#disc-planner-outcome-count')).to_have_text('2/3 cụm dẫn đến ứng viên')
    expect(outcome.locator('li')).to_have_count(3)
    expect(outcome).not_to_contain_text('narrow pantry shelf')
    expect(outcome.locator('li').filter(has_text=question)).to_contain_text('chưa phải tên mặt hàng')
    outcome.get_by_role('button',name='Kiểm chứng ứng viên từ '+other,exact=True).click()
    expect(marked_discovery.locator('#discovery-evidence-title')).to_be_focused()
    expect(marked_discovery.locator('#discovery-keyword-rows')).to_contain_text(other)
    outcome.get_by_role('button',name='Chuẩn bị lượt tra cho '+question,exact=True).click()
    expect(marked_discovery.locator('#seed')).to_have_value(question)
    expect(outcome.locator('li')).to_have_count(3)
    assert relayed==[] and len(quick_calls)==5
    marked_discovery.close()
    term_panel.get_by_role('button',name='Bỏ hết đánh dấu',exact=True).click()
    expect(term_panel.locator('#home-planner-mark-count')).to_be_hidden()
    filter_terms.fill('')
    term_picker.select_option('2')
    with home.expect_popup() as selected:
        home_result.get_by_role('button',name='Sàng lọc trong Discovery').click()
    rejected_focus=selected.value
    expect(rejected_focus.locator('#notice')).to_contain_text('Chưa có ứng viên từ cụm “'+question+'”')
    expect(rejected_focus.locator('#rejected-groups [data-kind="problem"]')).to_have_attribute('open','')
    expect(rejected_focus.locator('#evidence')).to_be_hidden()
    rejected_focus.close()
    term_picker.select_option('9')
    assert relayed==[] and len(quick_calls)==5
    with home.expect_popup() as selected:
        term_panel.get_by_role('button',name='Mở hồ sơ nháp cho cụm đã chọn').click()
    related=selected.value
    expect(related.locator('[data-field="keyword"]')).to_have_value(other)
    expect(related.locator('#op-planner-evidence')).to_contain_text('Gợi ý liên quan đến “'+query+'”')
    expect(related.locator('#op-planner-evidence')).to_contain_text('Phạm vi do người nhập báo cáo Batch xác nhận')
    expect(related.locator('#op-planner-saved-find')).to_be_hidden()
    related.locator('#op-save').click()
    related.wait_for_url(base+'opportunity.html#case=*')
    related_url=related.url
    related.close()
    recent.select_option('1')
    recent.select_option('0')
    expect(term_panel).to_have_attribute('open','')
    expect(term_picker).to_have_value('9')
    assert home.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    home.reload()
    expect(recent.locator('option').first).to_contain_text(reading+' UTC · Batch Response')
    with home.expect_popup() as drafted:
        home_result.get_by_role('button',name='Mở hồ sơ nháp cho cụm trùng khớp').click()
    attached=drafted.value
    expect(attached.locator('[data-field="keyword"]')).to_have_value(query)
    expect(attached.locator('#op-planner-evidence')).to_contain_text(reading)
    expect(attached.locator('#op-planner-evidence')).to_contain_text('Phạm vi do người nhập báo cáo Batch xác nhận')
    attached.close()
    with home.expect_popup() as opened:
        home_result.get_by_role('button',name='Mở kết quả trong Keyword Lab').click()
    imported_lab=opened.value
    expect(imported_lab.locator('#kw-context')).to_contain_text(reading)
    expect(imported_lab.locator('#kw-table')).to_contain_text(query)
    imported_lab.close()
    home_result.get_by_role('button',name='Lưu vào thư viện').click()
    expect(home.locator('#home-planner-library-status')).to_contain_text('Đã lưu báo cáo vào thư viện')
    related=context.new_page()
    related.on('pageerror',lambda e:errors.append(str(e)))
    related.goto(related_url)
    related.locator('#op-planner-saved-find').click()
    expect(related.locator('#op-planner-saved-status')).to_contain_text('1 báo cáo khớp')
    with related.expect_popup() as reopened:
        related.locator('#op-planner-saved-list a').click()
    matched_lab=reopened.value
    matched_lab.on('pageerror',lambda e:errors.append(str(e)))
    expect(matched_lab.locator('#kw-notice')).to_contain_text('Đã mở báo cáo từ thư viện')
    expect(matched_lab.locator('#kw-context')).to_contain_text(query)
    expect(matched_lab.get_by_role('row').filter(has_text=other).get_by_role('checkbox')).to_be_checked()
    expect(matched_lab.locator('#kw-picked')).to_contain_text('1 keyword')
    matched_lab.close()
    new_tab=context.new_page()
    new_tab.on('pageerror',lambda e:errors.append(str(e)))
    new_tab.goto(base)
    expect(new_tab.locator('#home-planner-recent')).to_be_hidden()
    expect(new_tab.locator('#home-planner-reload')).to_be_hidden()
    new_tab.locator('#home-planner-library > summary').click()
    saved_menu=new_tab.locator('#home-planner-saved-report')
    expect(saved_menu.locator('option')).to_have_count(3)
    with new_tab.expect_download() as transferred:
        new_tab.locator('#home-planner-library-export').click()
    transfer_file=Path(data)/'planner-library.json'
    transferred.value.save_as(transfer_file)
    transfer=json.loads(transfer_file.read_text(encoding='utf-8'))
    assert transfer['schema']=='onelab-planner-library/v1' and len(transfer['reports'])==3
    assert all(set(report)=={'capture','receivedAt'} for report in transfer['reports'])
    batch_id=saved_menu.locator('option').filter(has_text=query).get_attribute('value')
    saved_discovery=context.new_page()
    saved_discovery.on('pageerror',lambda e:errors.append(str(e)))
    report_requests=[]
    saved_discovery.on('request',lambda req:report_requests.append((req.method,urlsplit(req.url).path))
                       if '/api/planner-reports' in req.url else None)
    saved_discovery.goto(base+'discovery.html')
    saved_discovery.locator('#example').click()
    expect(saved_discovery.locator('#results-meta')).to_contain_text('Hồ sơ quan sát thử')
    assert not report_requests
    saved_discovery.locator('#disc-planner-library > summary').click()
    discovery_menu=saved_discovery.locator('#disc-planner-library-report')
    expect(discovery_menu.locator('option')).to_have_count(4)
    expect(discovery_menu.locator('option').filter(has_text=query)).to_contain_text(reading+' UTC · Batch Response')
    discovery_menu.select_option(batch_id)
    use_saved=saved_discovery.locator('#disc-planner-library-apply')
    library_status=saved_discovery.locator('#disc-planner-library-status')
    saved_discovery.once('dialog',lambda dialog:dialog.dismiss())
    use_saved.click()
    expect(library_status).to_contain_text('Đã giữ phiên Discovery đang xem')
    expect(saved_discovery.locator('#results-meta')).to_contain_text('Hồ sơ quan sát thử')
    saved_discovery.once('dialog',lambda dialog:dialog.accept())
    use_saved.click()
    expect(saved_discovery.locator('#seed')).to_have_value(query)
    expect(saved_discovery.locator('#notice')).to_contain_text('báo cáo đã lưu ngày '+reading)
    expect(saved_discovery.locator('#discovery-results-title')).to_be_focused()
    with saved_discovery.expect_download() as saved_evidence:
        saved_discovery.locator('#save').click()
    discovery_file=Path(data)/'discovery-from-planner-library.json'
    saved_evidence.value.save_as(str(discovery_file))
    saved_report=json.loads(discovery_file.read_text(encoding='utf-8'))['reports'][0]
    assert saved_report['runAt']==reading and saved_report['period']==[preceding_axis.strftime('%Y-%m'),axis_date.strftime('%Y-%m')]
    assert saved_report['rows'][-1]['monthly'][-1]['volume']==0
    assert saved_discovery.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    saved_menu.select_option(batch_id)
    new_tab.locator('#home-planner-library-compare > summary').click()
    expect(new_tab.locator('#home-planner-library-compare-empty')).to_be_visible()
    sample_pair=saved_menu.locator('option').filter(has_text='small door towel rack')
    pair_ids=[sample_pair.nth(i).get_attribute('value') for i in range(2)]
    pair_ids.sort(key=lambda id:new_tab.request.get(base+'api/planner-reports/'+id).json()['receivedAt'])
    review_discovery=context.new_page()
    review_discovery.set_viewport_size({'width':320,'height':840})
    review_discovery.on('pageerror',lambda e:errors.append(str(e)))
    review_discovery.goto(base+'discovery.html')
    review_discovery.locator('#disc-planner-library > summary').click()
    review_menu=review_discovery.locator('#disc-planner-library-report')
    review_start=review_discovery.locator('#disc-planner-library-apply')
    review_menu.select_option(pair_ids[0])
    review_start.click()
    expect(review_discovery.locator('#seed')).to_have_value('small door towel rack')
    review_discovery.locator('#candidates .disc-card').first.get_by_role('button',name='Chọn để kiểm chứng').click()
    review_discovery.locator('#manual-panel > details > summary').click()
    proof=review_discovery.locator('#manual-form')
    proof.locator('[name=date]').fill(stamp[:10])
    proof.locator('[name=startDate]').fill(stamp[:10])
    proof.locator('[name=source]').fill('https://market.example/completed/towel')
    proof.locator('[name=units]').fill('2')
    proof.locator('[name=verified]').check()
    proof.locator('button[type=submit]').click()
    expect(review_discovery.locator('#manual-records')).to_contain_text('Đang dùng để đánh giá')
    snapshot="sessionStorage.getItem('onelab.discovery-session.tab.v1')"
    initial_snapshot=review_discovery.evaluate(snapshot)
    review_menu.select_option(pair_ids[1])
    review_start.click()
    preview=review_discovery.get_by_role('dialog',name='Đối chiếu trước khi thay báo cáo')
    expect(preview).to_be_visible()
    expect(preview.get_by_role('heading',level=2)).to_be_focused()
    impact_table=preview.get_by_role('table',name='Ứng viên thay đổi sau khi sàng lọc')
    changed_candidate=impact_table.get_by_role('row').filter(has_text='towel bar')
    expect(changed_candidate).to_contain_text('Dữ kiện thay đổi')
    expect(changed_candidate.locator('td').first).to_contain_text('Hạng ')
    expect(changed_candidate.locator('td').last).to_contain_text('/100')
    month_diff=preview.locator('#disc-planner-review-term-data tbody td')
    expect(month_diff).to_have_text(['0','4','+4'])
    preview.get_by_label('Cụm từ đối chiếu').select_option(label='bathroom towel bar')
    expect(month_diff).to_have_text(['8','12','+4'])
    assert preview.evaluate("node => node.scrollWidth <= node.clientWidth")
    review_discovery.keyboard.press('Escape')
    expect(preview).to_be_hidden()
    assert review_discovery.evaluate(snapshot)==initial_snapshot
    review_start.click()
    expect(month_diff).to_have_text(['0','4','+4'])
    preview.get_by_role('button',name='Áp dụng báo cáo đã chọn').click()
    expect(preview).to_be_hidden()
    expect(review_discovery.locator('#discovery-results-title')).to_be_focused()
    before=json.loads(initial_snapshot)['entries'][0]['snapshot']
    after=review_discovery.evaluate(tab_snapshot)
    assert after['reports'][0]['rows'][0]['monthly'][-1]['volume']==4
    assert after['manual']==before['manual'] and after['selected']==before['selected']
    review_start.click()
    expect(review_discovery.locator('#disc-planner-library-status')).to_contain_text('Discovery đang dùng báo cáo này')
    expect(preview).to_be_hidden()
    proof.locator('[name=date]').fill(stamp[:10])
    proof.locator('[name=startDate]').fill(stamp[:10])
    proof.locator('[name=source]').fill('https://market.example/completed/second-towel')
    proof.locator('[name=units]').fill('3')
    proof.locator('[name=verified]').check()
    proof.locator('button[type=submit]').click()
    updated_manual=review_discovery.evaluate(tab_snapshot)['manual']
    assert len(updated_manual)==len(before['manual'])+1
    review_discovery.reload()
    expect(review_discovery.locator('#results-meta')).to_contain_text('Đã mở từ tab')
    undo_report=review_discovery.get_by_role('button',name='Hoàn tác đổi báo cáo',exact=True)
    expect(undo_report).to_be_visible()
    undo_report.click()
    expect(undo_report).to_have_count(0)
    expect(review_discovery.locator('#discovery-results-title')).to_be_focused()
    expect(review_discovery.locator('#notice')).to_contain_text('Đã khôi phục báo cáo Keyword Planner')
    undone=review_discovery.evaluate(tab_snapshot)
    assert undone['reports']==before['reports'] and undone['selected']==before['selected']
    assert undone['manual']==updated_manual
    review_discovery.reload()
    expect(review_discovery.locator('#results-meta')).to_contain_text('Đã mở từ tab')
    expect(undo_report).to_have_count(0)
    review_discovery.locator('#disc-planner-library > summary').click()
    review_menu.select_option(pair_ids[1])
    review_start.click()
    expect(preview).to_be_visible()
    expect(month_diff).to_have_text(['0','4','+4'])
    preview.get_by_role('button',name='Giữ báo cáo đang dùng').click()
    review_discovery.close()
    saved_menu.select_option(sample_pair.first.get_attribute('value'))
    peer_menu=new_tab.locator('#home-planner-compare-report')
    expect(peer_menu.locator('option')).to_have_count(2)
    peer_menu.select_option(peer_menu.locator('option').last.get_attribute('value'))
    new_tab.locator('#home-planner-library-compare-run').click()
    compare_saved=new_tab.locator('#home-planner-library-comparison')
    expect(compare_saved.locator('tbody td')).to_have_text(['0','4','+4'])
    expect(new_tab.locator('#home-planner-comparison-title')).to_be_focused()
    expect(compare_saved).to_contain_text('1/1 tháng có số ở cả hai báo cáo')
    expect(compare_saved).to_contain_text('Chỉ có số ở B: 1 tháng')
    months_scope=compare_saved.get_by_label('Phạm vi tháng')
    months_scope.select_option('all')
    expect(compare_saved.locator('tbody td')).to_have_text(['—','5','—','0','4','+4'])
    with new_tab.expect_download() as all_months:
        compare_saved.get_by_role('button',name='Tải CSV đối chiếu',exact=True).click()
    all_path=Path(data)/'planner-compare-all-months.csv'
    all_months.value.save_as(all_path)
    with all_path.open(encoding='utf-8-sig',newline='') as report_file:
        only_b,common_month=list(csv.DictReader(report_file))
    assert [only_b['estimated_searches_a'],only_b['estimated_searches_b'],only_b['difference_b_minus_a']]==['','5','']
    assert [common_month['estimated_searches_a'],common_month['estimated_searches_b'],common_month['difference_b_minus_a']]==['0','4','4']
    assert [common_month['report_id_a'],common_month['report_id_b']]==pair_ids
    assert common_month['capture_origin_a']==common_month['capture_origin_b']=='live_https'
    months_scope.select_option('paired')
    expect(compare_saved.locator('tbody td')).to_have_text(['0','4','+4'])
    with new_tab.expect_download() as paired_months:
        compare_saved.get_by_role('button',name='Tải CSV đối chiếu',exact=True).click()
    paired_path=Path(data)/'planner-compare-paired-months.csv'
    paired_months.value.save_as(paired_path)
    with paired_path.open(encoding='utf-8-sig',newline='') as report_file:
        assert list(csv.DictReader(report_file))==[common_month]
    months_scope.select_option('common')
    expect(new_tab.locator('#home-planner-recent')).to_be_hidden()
    compare_term=new_tab.locator('#home-planner-compare-term')
    expect(compare_term).to_have_value('0')
    expect(compare_term.locator('option')).to_have_text(['small door towel rack','bathroom towel bar'])
    compare_term.select_option(label='bathroom towel bar')
    expect(compare_saved.locator('caption')).to_contain_text('bathroom towel bar')
    expect(compare_saved.locator('tbody td')).to_have_text(['8','12','+4'])
    assert new_tab.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    with new_tab.expect_popup() as sent_to_discovery:
        compare_saved.get_by_role('button',name='Sàng lọc cụm này từ báo cáo B',exact=True).click()
    compared_discovery=sent_to_discovery.value
    compared_discovery.on('pageerror',lambda e:errors.append(str(e)))
    expect(compared_discovery.locator('#notice')).to_contain_text('bathroom towel bar')
    expect(compared_discovery.locator('#seed')).to_have_value('small door towel rack')
    with compared_discovery.expect_download() as compared_export:
        compared_discovery.locator('#save').click()
    compared_path=Path(data)/'planner-compared-discovery.json'
    compared_export.value.save_as(compared_path)
    compared_report=json.loads(compared_path.read_text(encoding='utf-8'))['reports'][0]
    assert [row['keyword'] for row in compared_report['rows']]==['bathroom towel bar']
    assert compared_report['rows'][0]['monthly'][-1]['volume']==12
    assert compared_report['runAt']==common_month['read_date_utc_b']
    compared_discovery.close()
    with new_tab.expect_popup() as opened:
        compare_saved.get_by_role('link',name='Mở bảng trong Keyword Lab').click()
    saved_lab=opened.value
    saved_lab.on('pageerror',lambda e:errors.append(str(e)))
    expect(saved_lab.locator('#kw-month-name-left')).to_have_text('bathroom towel bar')
    expect(saved_lab.locator('#kw-month-name-right')).to_have_text('bathroom towel bar')
    expect(saved_lab.locator('#kw-month-table tbody td')).to_have_text(['8','12','+4'])
    saved_pair_url=saved_lab.url
    assert 'plannerA=' in saved_pair_url and 'plannerB=' in saved_pair_url
    saved_lab.reload()
    expect(saved_lab.locator('#kw-month-comparison > summary')).to_be_focused()
    expect(saved_lab.locator('#kw-month-table tbody td')).to_have_text(['8','12','+4'])
    assert saved_lab.url==saved_pair_url
    with saved_lab.expect_download() as downloaded:
        saved_lab.locator('#kw-month-export').click()
    suggestion_csv=Path(data)/'planner-suggestion.csv'
    downloaded.value.save_as(suggestion_csv)
    with suggestion_csv.open(encoding='utf-8-sig',newline='') as report_file:
        compared_suggestion,=list(csv.DictReader(report_file))
    assert compared_suggestion['keyword_a']==compared_suggestion['keyword_b']=='bathroom towel bar'
    assert compared_suggestion['query_a']==compared_suggestion['query_b']=='small door towel rack'
    assert compared_suggestion['estimated_searches_a']=='8' and compared_suggestion['estimated_searches_b']=='12'
    assert [compared_suggestion['report_id_a'],compared_suggestion['report_id_b']]==pair_ids
    with saved_lab.expect_download() as downloaded_session:
        saved_lab.locator('#kw-session-save').click()
    pair_session=Path(data)/'planner-pair-session.json'
    downloaded_session.value.save_as(pair_session)
    saved_session=json.loads(pair_session.read_text(encoding='utf-8'))
    assert {report['reportId'] for report in saved_session['reports']}==set(pair_ids)
    assert [saved_session['view']['monthComparison'][side]['reportId'] for side in ('left','right')]==pair_ids
    saved_lab.close()
    unavailable_pair=context.new_page()
    unavailable_pair.goto(saved_pair_url.replace(saved_pair_url.split('plannerB=')[1].split('&')[0],'a'*64))
    expect(unavailable_pair.locator('#kw-notice')).to_contain_text('Ít nhất một báo cáo đã bị xóa hoặc không có')
    expect(unavailable_pair.locator('#kw-month-comparison')).to_be_hidden()
    unavailable_pair.close()
    saved_menu.select_option(batch_id)
    expect(compare_saved).to_be_hidden()
    new_tab.locator('#home-planner-library-open').click()
    expect(new_tab.locator('#home-planner-result')).to_contain_text('Cụm trùng khớp · 0/tháng')
    expect(new_tab.locator('#home-planner-result')).to_contain_text(reading+' UTC')
    expect(new_tab.locator('#home-planner-result-title')).to_be_focused()
    new_tab.locator('#home-planner-clear').click()
    expect(new_tab.locator('#home-planner-result')).to_be_hidden()
    expect(saved_menu.locator('option')).to_have_count(3)
    new_tab.locator('#home-planner-library-delete').click()
    new_tab.locator('#modal').get_by_role('button',name='Xóa báo cáo',exact=True).click()
    expect(new_tab.locator('#home-planner-library-status')).to_contain_text('Đã xóa báo cáo khỏi thư viện')
    expect(saved_menu.locator('option')).to_have_count(2)
    use_saved.click()
    expect(library_status).to_contain_text('không còn trong thư viện')
    expect(discovery_menu.locator('option')).to_have_count(3)
    expect(saved_discovery.locator('#seed')).to_have_value(query)
    expect(saved_discovery.locator('#results')).to_be_visible()
    assert report_requests==[('GET','/api/planner-reports')]+[('GET','/api/planner-reports/'+batch_id)]*3
    saved_discovery.close()
    related.locator('#op-planner-saved-find').click()
    expect(related.locator('#op-planner-saved-status')).to_contain_text('Chưa tìm thấy báo cáo khớp')
    expect(related.locator('#op-planner-evidence')).to_contain_text(other)
    new_tab.locator('#home-planner-library-file').set_input_files(str(transfer_file))
    confirm_import=new_tab.locator('#modal')
    expect(confirm_import).to_contain_text('Tệp chứa 3 báo cáo')
    confirm_import.get_by_role('button',name='Nhập báo cáo',exact=True).click()
    expect(new_tab.locator('#home-planner-library-status')).to_contain_text('Đã nhập 1 báo cáo. Số dòng trùng 2.')
    expect(saved_menu.locator('option')).to_have_count(3)
    related.locator('#op-planner-saved-find').click()
    expect(related.locator('#op-planner-saved-status')).to_contain_text('1 báo cáo khớp')
    related.close()
    expect(home_result).to_contain_text(query)
    assert new_tab.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    new_tab.close()
    assert relayed==[] and len(quick_calls)==5

    lookup=context.new_page()
    lookup.set_viewport_size({'width':320,'height':840})
    lookup.on('pageerror',lambda e:errors.append(str(e)))
    lookup.route('**/api/research/query',deny_unexpected_query)
    lookup.goto(base)
    expect(lookup.locator('#home-planner-run')).to_be_disabled()
    lookup.locator('#home-planner-seed').fill('Adjustáble Pantry Shelf')
    lookup.locator('#home-planner-find-saved').click()
    filter_box=lookup.locator('#home-planner-library-query')
    found=lookup.locator('#home-planner-saved-report')
    expect(filter_box).to_have_value(other)
    expect(filter_box).to_be_focused()
    expect(found.locator('option')).to_have_count(1)
    expect(found).to_have_value(batch_id)
    expect(lookup.locator('#home-planner-library-match')).to_contain_text(other)
    expect(lookup.locator('#home-planner-library-period')).to_contain_text(
        'Kỳ dữ liệu '+preceding_axis.strftime('%Y-%m')+' – '+axis_date.strftime('%Y-%m'))
    lookup.locator('#home-planner-library-open').click()
    expect(lookup.locator('#home-planner-result-title')).to_contain_text(query)
    expect(lookup.locator('#home-planner-term')).to_have_value('9')
    expect(lookup.locator('#home-planner-term')).to_be_focused()
    expect(lookup.locator('#home-planner-term-detail')).to_contain_text('24/tháng')
    filter_box.fill('adjustable pantry')
    expect(lookup.locator('#home-planner-library-match')).to_contain_text(other)
    keyword_link=lookup.get_by_role('link',name='Mở trong Keyword Lab',exact=True)
    expect(keyword_link).to_have_attribute('href','./keyword-lab.html#savedPlanner='+batch_id+'&keyword=adjustable+pantry+shelf')
    with lookup.expect_popup() as opened_keyword_report:
        keyword_link.click()
    saved_keywords=opened_keyword_report.value
    saved_keywords.on('pageerror',lambda e:errors.append(str(e)))
    expect(saved_keywords.locator('#kw-results-title')).to_be_focused()
    expect(saved_keywords.get_by_role('checkbox',name='Chọn '+other,exact=True)).to_be_checked()
    expect(saved_keywords.locator('#kw-picked')).to_contain_text('1 keyword đã chọn')
    saved_keywords.reload()
    expect(saved_keywords.get_by_role('checkbox',name='Chọn '+other,exact=True)).to_be_checked()
    saved_keywords.close()
    direct_link=lookup.get_by_role('link',name='Mở trong Discovery',exact=True)
    expect(direct_link).to_have_attribute('href','./discovery.html#plannerSaved='+batch_id+'&keyword=adjustable+pantry+shelf')
    with lookup.expect_popup() as opened_from_library:
        direct_link.click()
    library_discovery=opened_from_library.value
    library_discovery.on('pageerror',lambda e:errors.append(str(e)))
    expect(library_discovery.locator('#notice')).to_contain_text(other)
    expect(library_discovery.locator('#discovery-evidence-title')).to_be_focused()
    expect(library_discovery.locator('#discovery-keyword-rows')).to_contain_text(other)
    assert library_discovery.evaluate('location.hash === "" && window.opener === null')
    opened_report=library_discovery.evaluate(tab_snapshot)['reports'][0]
    assert opened_report['runAt']==reading
    assert len(opened_report['rows'])==len(lookup.request.get(base+'api/planner-reports/'+batch_id).json()['capture']['report']['rows'])
    library_discovery.goto(base+'discovery.html#plannerSaved='+'a'*64)
    library_discovery.reload()
    expect(library_discovery.locator('#notice')).to_contain_text('không còn trong thư viện của workspace này')
    library_discovery.close()
    lookup.locator('#home-planner-library-open').click()
    expect(lookup.locator('#home-planner-term')).to_have_value('9')
    expect(lookup.locator('#home-planner-term')).to_be_focused()
    filter_box.fill('báthroom   tówel   bár')
    expect(found.locator('option')).to_have_count(2)
    expect(lookup.locator('#home-planner-library-count')).to_have_text('2 / 3 báo cáo khớp')
    lookup.locator('#home-planner-library-compare > summary').click()
    expect(lookup.locator('#home-planner-compare-report option')).to_have_count(2)
    lookup.locator('#home-planner-compare-report').select_option(index=1)
    lookup.locator('#home-planner-library-compare-run').click()
    expect(lookup.locator('#home-planner-comparison-caption')).to_contain_text('bathroom towel bar')
    expect(lookup.locator('#home-planner-library-comparison tbody td')).to_have_text(['8','12','+4'])
    filter_box.fill('no matching report')
    expect(lookup.locator('#home-planner-library-empty')).to_have_text('Không tìm thấy báo cáo khớp từ khóa.')
    expect(found).to_be_hidden()
    expect(lookup.locator('#home-planner-library-export')).to_be_enabled()
    expect(lookup.locator('#home-planner-result-title')).to_contain_text(query)
    lookup.locator('#home-planner-library-clear-query').click()
    expect(filter_box).to_be_focused()
    expect(found.locator('option')).to_have_count(3)
    assert relayed==[] and lookup.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    lookup.close()

    quick_config['health']='unverified'
    home.locator('#home-planner-reload').click()
    expect(home.locator('#home-planner-message')).to_contain_text('Đã nạp lại tệp phiên')
    expect(home.locator('#home-planner-run')).to_be_enabled()
    expect(home.locator('#home-planner-status')).not_to_contain_text(checked_text)
    expect(home_result).to_contain_text(query)
    assert reload_methods==['POST','POST'] and relayed==[] and len(quick_calls)==5
    context.unroute('**/api/research/query',deny_unexpected_query)
    lookup_errors=[]
    simulated_error={}
    def fail_home_lookup(route):
        lookup_errors.append(route.request.post_data_json['keyword'])
        route.fulfill(status=simulated_error['status'],json={'error':simulated_error['code']})
    home.route('**/api/research/query',fail_home_lookup)
    for status,code,message in [
        (429,'provider_quota','Google đã giới hạn lượt tra'),
        (504,'provider_timeout','Google chưa trả kết quả trong thời gian chờ'),
        (502,'provider_unavailable','Keyword Planner tạm thời không khả dụng'),
    ]:
        simulated_error.update(status=status,code=code)
        home.locator('#home-planner-seed').fill('related product terms')
        home.locator('#home-planner-run').click()
        expect(home.locator('#home-planner-message')).to_contain_text(message)
        expect(home.locator('#home-planner-run')).to_be_enabled()
        expect(home_result.locator('h3')).to_contain_text(query)
    assert lookup_errors==['related product terms']*3
    home.locator('#home-planner-seed').fill('bathroom towel bar')
    home.locator('#home-planner-run').click()
    expect(home.locator('#home-planner-recovery-context')).to_contain_text('“bathroom towel bar” chưa có báo cáo mới')
    home.locator('#home-planner-seed').fill('related product terms')
    home.locator('#home-planner-find-failed').click()
    expect(home.locator('#home-planner-library-query')).to_have_value('bathroom towel bar')
    expect(home.locator('#home-planner-saved-report option')).to_have_count(2)
    assert lookup_errors==['related product terms']*3+['bathroom towel bar']
    home.unroute('**/api/research/query',fail_home_lookup)
    delayed_calls=[]
    def limit_home_lookup(route):
        delayed_calls.append(route.request.post_data_json['keyword'])
        route.fulfill(status=429,json={'error':'rate_limited','limit':'cooldown','retryAfterSeconds':2})
    home.route('**/api/research/query',limit_home_lookup)
    home.locator('#home-planner-run').click()
    expect(home.locator('#home-planner-wait')).to_contain_text('Có thể tra lại sau')
    expect(home.locator('#home-planner-run')).to_be_disabled()
    home.locator('#home-planner-query').dispatch_event('submit')
    expect(home_result.locator('h3')).to_contain_text(query)
    expect(home.locator('#home-planner-run')).to_be_enabled(timeout=5000)
    expect(home.locator('#home-planner-wait')).to_be_hidden()
    assert delayed_calls==['related product terms']
    home.unroute('**/api/research/query',limit_home_lookup)
    upstream_until=(datetime.now(timezone.utc)+timedelta(seconds=3)).isoformat(timespec='milliseconds').replace('+00:00','Z')
    def pause_for_google(route):
        delayed_calls.append(route.request.post_data_json['keyword'])
        route.fulfill(status=429,json={'error':'provider_quota'},headers={'Retry-After':'3',
            'x-onelab-planner-retry-limit':'upstream','x-onelab-planner-retry-after':'3',
            'x-onelab-planner-retry-at':upstream_until})
    home.route('**/api/research/query',pause_for_google,times=1)
    home.locator('#home-planner-run').click()
    expect(home.locator('#home-planner-wait')).to_contain_text('Google yêu cầu chờ')
    expect(home.locator('#home-planner-run')).to_be_disabled()
    home.locator('#home-planner-query').dispatch_event('submit')
    expect(home.locator('#home-planner-run')).to_be_enabled(timeout=8500)
    assert delayed_calls==['related product terms']*2
    home.locator('#home-planner-clear').click()
    expect(home.locator('#home-planner-message')).to_contain_text('Đã xóa lịch sử')
    expect(home.locator('#home-planner-recovery')).to_be_hidden()
    expect(home_result).to_be_hidden()
    home.reload()
    expect(home.locator('#home-planner-recent')).to_be_hidden()
    assert len(quick_calls)==5
    home.close()
    page.goto(base)
    page.get_by_role('link',name='Tìm sản phẩm từ một ngách',exact=True).click()
    expect(page.locator('#providers')).to_contain_text('chưa kết nối')
    page.locator('#example').click()
    expect(page.locator('#results-meta')).to_contain_text('không có volume')
    expect(page.locator('#candidates')).to_contain_text('charm',ignore_case=True)
    expect(page.locator('#candidates')).not_to_contain_text('Đạt mốc nội bộ')
    choices=page.locator('#candidates input[data-compare]')
    expect(choices).to_have_count(4)
    for index in (1,0,2):
        choices.nth(index).check()
    expect(choices.nth(3)).to_be_disabled()
    page.locator('#candidates .disc-card').nth(1).get_by_role('link',name='Mở bảng').click()
    compare=page.locator('#discovery-comparison-table')
    expect(compare).to_be_visible()
    expect(compare.locator('thead th').nth(1)).to_have_text(page.locator('#candidates h3').nth(1).inner_text())
    expect(compare.get_by_text('Chưa có volume áp dụng',exact=True)).to_have_count(3)
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    compare.get_by_role('button',name='Kiểm chứng '+page.locator('#candidates h3').nth(1).inner_text()).click()
    expect(page.locator('#discovery-evidence-title')).to_be_focused()
    expect(page.locator('#picked')).to_contain_text(page.locator('#candidates h3').nth(1).inner_text())
    choices.nth(2).uncheck()
    expect(choices.nth(3)).to_be_enabled()
    # Mock API results only. No credential, consent outside these simulated calls, or external network.
    capabilities={'google_planner_web':False,'dataforseo_ideas':True,'keywordtool':True,'ebay_browse':True}
    planner_headers={}
    page.route('**/api/research/capabilities',lambda r:r.fulfill(json=capabilities,headers=planner_headers))
    def serve(route):
        request=route.request.post_data_json
        queries.append(request)
        provider=request['provider']
        if provider=='ebay_browse':
            route.fulfill(json={'provider':provider,'keyword':request['keyword'],'runAt':stamp,'expiresAt':expires,
              'rows':[{'itemId':'test-item-001','currency':'USD','price':28,'title':'QA EBAY item do not export','url':'https://www.ebay.com/itm/12345'}]})
        elif provider=='google_planner_web':
            previous=datetime.now(timezone.utc).date().replace(day=1)-timedelta(days=1)
            prior=previous.isoformat()[:7]
            earliest=(previous.replace(day=1)-timedelta(days=1)).isoformat()[:7]
            pet_search=request['keyword']=='pet hair on sofa'
            ideas=([{'keyword':keyword,'monthlyVolume':planner_volume,'competitionCode':2,
                'monthly':[{'month':earliest,'volume':0 if planner_volume==140 else 4},{'month':prior,'volume':None}]}]
                if pet_search else [
                {'keyword':'small door towel rack','monthlyVolume':0,'competitionCode':1},
                {'keyword':'bathroom towel bar','monthlyVolume':None,'competitionCode':None}])
            route.fulfill(json={'kind':'google_ads_web_ideas','market':'US','language':'en','network':'GOOGLE_SEARCH',
                'keyword':request['keyword'],'exactInPage':False,'period':[earliest if pet_search else prior,prior],
                'rows':ideas})
        else:
            route.fulfill(json={'provider':provider,'keyword':request['keyword'],'runAt':stamp,
              'platform':'amazon' if provider=='keywordtool' else 'google','rows':[
               {'keyword':keyword,'volume':100} if provider=='dataforseo_ideas' else {'keyword':keyword},
               {'keyword':'how to clean pet hair off sofa'}]})
    page.route('**/api/research/query',serve)
    page.reload()
    expect(page.locator('#providers')).to_contain_text('đã cấu hình')
    expect(page.locator('#results-meta')).to_contain_text('Đã mở từ tab')
    expect(page.locator('#discovery-comparison-count')).to_have_text('2/3 đã chọn')
    expect(choices.nth(1)).to_be_checked()
    expect(choices.nth(0)).to_be_checked()
    page.locator('#seed').fill('pet hair on sofa')
    page.locator('#plan').click()
    expect(page.locator('#run')).to_be_disabled()
    assert len(queries)==0
    page.locator('#approve').check()
    page.once('dialog',lambda dialog:dialog.accept())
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
    page.locator('#manual-panel summary').click()
    form=page.locator('#manual-form')
    form.locator('[name=date]').fill(stamp[:10])
    form.locator('[name=startDate]').fill(stamp[:10])
    form.locator('[name=source]').fill('https://market.example/sold/roller?tracking=test')
    form.locator('[name=units]').fill('3')
    form.locator('[name=verified]').check()
    form.locator('button[type=submit]').click()
    expect(page.locator('#manual-records')).to_contain_text('Đang dùng để đánh giá')
    with page.expect_download() as op:
        page.locator('#save').click()
    target=Path(data)/'discovery.json'
    op.value.save_as(target)
    dumped=target.read_text(encoding='utf-8')
    assert 'QA EBAY' not in dumped and 'www.ebay.com/itm' not in dumped
    bundle=json.loads(dumped)
    assert bundle['schema']=='onelab-discovery/v1'
    assert bundle['manual'][0]['source']=='https://market.example/sold/roller'
    page.reload()
    expect(page.locator('#results-meta')).to_contain_text('Đã mở từ tab')
    expect(page.locator('#picked')).to_contain_text('roller')
    expect(page.locator('#listing')).not_to_contain_text('QA EBAY')
    expect(page.locator('#manual-records a')).to_have_attribute('href','https://market.example/sold/roller')
    assert len(queries)==3
    page.once('dialog',lambda dialog:dialog.accept())
    page.locator('#restore-file').set_input_files(target)
    expect(page.locator('#results-meta')).to_contain_text('Đã mở từ JSON')
    expect(page.locator('#seed')).to_have_value('pet hair on sofa')
    expect(page.locator('#picked')).to_contain_text('roller')
    expect(page.locator('#listing')).not_to_contain_text('QA EBAY')
    expect(page.locator('#manual-records a')).to_have_attribute('href','https://market.example/sold/roller')
    page.locator('#restore-file').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{}'})
    expect(page.locator('#notice')).to_contain_text('không đúng định dạng')
    expect(page.locator('#picked')).to_contain_text('roller')
    assert len(queries)==3
    # Reuse a read for the same seed without repeating the request or replacing the saved evidence.
    page.locator('#demand-crosscheck > summary').click()
    page.locator('#demand-term').fill('pet hair on sofa')
    expect(page.locator('#demand-planner-status-link')).to_have_attribute('href','./keyword-lab.html#source=google_planner_web&seed=pet%20hair%20on%20sofa')
    page.locator('#demand-planner-web').click()
    expect(page.locator('#demand-planner-rows')).to_contain_text('140/tháng')
    page.locator('#demand-planner-use').click()
    expect(page.locator('#notice')).to_contain_text('Đã sàng lọc từ kết quả Keyword Planner')
    expect(page.locator('#picked')).to_contain_text('roller')
    page.locator('#discovery-keyword-details > summary').click()
    expect(page.locator('#discovery-keyword-rows')).to_contain_text('Mức volume 140/tháng')
    monthly=page.locator('#discovery-keyword-rows .disc-keyword-months')
    monthly.locator('summary').click()
    expect(monthly.locator('dd').first).to_have_text('0')
    expect(monthly.locator('dd').last).to_have_text('Chưa có số')
    expect(page.locator('#discovery-search-score')).to_contain_text('12/25 điểm')
    expect(page.locator('#discovery-search-summary')).to_contain_text('Thiếu số liệu tháng')
    page.locator('#discovery-trend-details > summary').click()
    trend_rows=page.locator('.disc-trend-table tbody tr')
    expect(trend_rows).to_have_count(6)
    expect(trend_rows.nth(4).locator('td')).to_have_text('0')
    expect(trend_rows.nth(5).locator('td')).to_have_text('Chưa có số')
    expect(page.locator('.disc-trend-means')).to_have_count(0)
    expect(page.locator('#manual-records')).to_contain_text('Đang dùng để đánh giá')
    assert len(queries)==4 and queries[-1]=={'provider':'google_planner_web','keyword':'pet hair on sofa'}
    with page.expect_download() as combined:
        page.locator('#save').click()
    combined_path=Path(data)/'combined.json'
    combined.value.save_as(combined_path)
    combined_bundle=json.loads(combined_path.read_text(encoding='utf-8'))
    assert {r['provider'] for r in combined_bundle['reports']}=={'dataforseo_ideas','keywordtool','google_planner_web'}
    assert len(combined_bundle['manual'])==1
    assert not combined_bundle['result']['candidates'][0]['signals']['emerging']

    conflict_bundle=json.loads(combined_path.read_text(encoding='utf-8'))
    previous=datetime.now(timezone.utc).date().replace(day=1)-timedelta(days=1)
    months=[]
    for _ in range(6):
        months.insert(0,previous.isoformat()[:7])
        previous=previous.replace(day=1)-timedelta(days=1)
    for report in conflict_bundle['reports']:
        if report['provider'] not in ('dataforseo_ideas','google_planner_web'):
            continue
        planner=report['provider']=='google_planner_web'
        if planner:
            report['period']=[months[0],months[-1]]
        volumes=[20,20,20,30,35,40] if planner else [80,80,80,40,40,40]
        report['rows'][0]['monthly']=[{'month':month,'volume':volume} for month,volume in zip(months,volumes)]
    audit=context.new_page()
    audit.on('pageerror',lambda e:errors.append(str(e)))
    audit.set_viewport_size({'width':320,'height':840})
    audit.goto(base+'discovery.html')
    audit.locator('#restore-file').set_input_files({'name':'divergent-discovery.json','mimeType':'application/json',
                                                     'buffer':json.dumps(conflict_bundle).encode('utf-8')})
    expect(audit.locator('#discovery-search-summary')).to_contain_text('tín hiệu khác nhau')
    expect(audit.locator('#discovery-search-score')).to_contain_text('12/25 điểm')
    audit.locator('#discovery-trend-details > summary').click()
    series=audit.locator('#discovery-trend-reading')
    expect(series.locator('option')).to_have_count(2)
    series.focus()
    for source,expected in [('Keyword Planner',['20 lượt/tháng','35 lượt/tháng']),('DataForSEO',['80 lượt/tháng','40 lượt/tháng'])]:
        series.select_option(series.locator('option').filter(has_text=source).get_attribute('value'))
        expect(audit.locator('.disc-trend-means dd')).to_have_text(expected)
        expect(series).to_be_focused()
    assert audit.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    audit.close()

    find_saved=page.locator('#discovery-find-opportunity')
    matches=page.locator('#discovery-match-results')
    find_saved.click()
    expect(page.locator('#discovery-match-status')).to_contain_text('0 hồ sơ')
    assert len(queries)==4
    before=page.request.get(base+'api/opportunities').json()['cases']
    with context.expect_page() as opened:
        page.locator('#discovery-draft').click()
    dossier=opened.value
    dossier.on('pageerror',lambda e:errors.append(str(e)))
    expect(dossier.locator('[data-field="title"]')).to_have_value('pet hair roller')
    expect(dossier.locator('[data-field="keyword"]')).to_have_value(keyword)
    expect(dossier.locator('#op-discovery-context')).to_contain_text('pet hair on sofa')
    dossier.locator('#op-discovery-evidence > details > summary').click()
    expect(dossier.locator('#op-discovery-rows li')).to_have_count(3)
    expect(dossier.locator('#op-discovery-rows')).to_contain_text('Mức volume 140/tháng')
    first_months=dossier.locator('#op-discovery-rows details')
    first_months.locator('summary').click()
    expect(first_months.locator('dd').first).to_have_text('0')
    expect(first_months.locator('dd').last).to_have_text('Chưa có số')
    expect(dossier.locator('#op-observations select')).to_have_value('signal')
    expect(dossier.locator('#op-observations [data-key="url"]')).to_have_value('https://market.example/sold/roller')
    expect(dossier.locator('#op-gate-title')).to_have_text('Cần nghiên cứu')
    expect(page.locator('#picked')).to_contain_text('roller')
    assert len(queries)==4
    assert page.request.get(base+'api/opportunities').json()['cases']==before
    assert dossier.evaluate("window.opener===null && sessionStorage.getItem('onelab.discovery-opportunity-handoff.v1')===null")
    dossier.locator('[data-field="keyword"]').fill('pet hair tool for renters')
    expect(dossier.locator('#op-discovery-keyword-note')).to_contain_text(keyword)
    viewed=datetime.now(timezone.utc).date()-timedelta(days=3)
    initial_listing={'title':'Fixture roller pack','variant':'Two rollers','pack':'2','priceUsd':'24',
        'url':'https://www.target.com/p/-/A-12345670','date':viewed.isoformat()}
    dossier.locator('#op-retail-add').click()
    listing=dossier.locator('#op-retail-comparisons > details')
    for field,value in initial_listing.items():
        listing.locator(f'[data-key="{field}"]').fill(value)
    listing.locator('[data-key="availability"]').select_option('in_stock')
    dossier.locator('#op-save').click()
    expect(dossier.locator('#op-workspace')).to_be_visible()
    dossier.reload()
    expect(dossier.locator('#op-discovery-context')).to_contain_text('pet hair on sofa')
    expect(dossier.locator('[data-field="keyword"]')).to_have_value('pet hair tool for renters')
    assert dossier.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    case_data=dossier.request.get(base+'api/opportunities/'+dossier.url.split('#case=')[-1]).json()['data']
    assert {r['provider'] for r in case_data['discoveryEvidence']['rows']}=={'dataforseo_ideas','keywordtool','google_planner_web'}
    assert case_data['discoveryEvidence']['focus']==keyword and case_data['price'] is None
    assert 'QA EBAY' not in json.dumps(case_data)
    find_saved.click()
    expect(matches).to_contain_text('Đang theo dõi')
    expect(matches).to_contain_text('pet hair on sofa')
    expect(matches).to_contain_text('pet hair tool for renters')
    with context.expect_page() as reopened:
        matches.get_by_role('link',name='pet hair roller').click()
    saved_dossier=reopened.value
    expect(saved_dossier.locator('[data-field="keyword"]')).to_have_value('pet hair tool for renters')
    saved_dossier.close()
    dossier.locator('#op-archive').click()
    expect(dossier.locator('#op-archived')).to_be_visible()
    find_saved.click()
    expect(matches).to_contain_text('Lưu trữ')
    expect(matches.get_by_role('button',name='So với báo cáo mới',exact=False)).to_have_count(0)
    dossier.locator('#op-restore').click()
    expect(dossier.locator('#op-workspace')).to_be_visible()
    assert len(queries)==4
    page.locator('#disc-workspace-save').click()
    expect(page.locator('#disc-workspace-save-status')).to_have_text('Đã lưu phiên vào thư viện.')
    discovery_library_url=base+'api/discovery-workspaces'
    archived_source=next(r for r in page.request.get(discovery_library_url).json()['workspaces'] if r['topic']=='pet hair on sofa')
    planner_volume=175
    page.reload()
    expect(page.locator('#results-meta')).to_contain_text('Đã mở từ tab')
    page.locator('#demand-crosscheck > summary').click()
    page.locator('#demand-term').fill('pet hair on sofa')
    page.locator('#demand-planner-web').click()
    expect(page.locator('#demand-planner-rows')).to_contain_text('175/tháng')
    page.locator('#demand-planner-use').click()
    page.locator('#disc-workspace-save').click()
    expect(page.locator('#disc-workspace-save-status')).to_have_text('Đã lưu phiên vào thư viện.')
    archived_sku_source=next(row for row in page.request.get(discovery_library_url).json()['workspaces'] if row['id']!=archived_source['id'] and row['topic']=='pet hair on sofa')
    find_saved.click()
    with context.expect_page() as preview:
        matches.get_by_role('button',name='So với báo cáo mới',exact=False).click()
    update=preview.value
    update.on('pageerror',lambda e:errors.append(str(e)))
    target=update.locator('#op-discovery-update')
    expect(target).to_contain_text('140/tháng')
    expect(target).to_contain_text('175/tháng')
    replacement_source=target.get_by_role('link',name='Mở phiên Discovery gốc tại ngày',exact=False)
    assert 'workspace='+archived_sku_source['id'] in replacement_source.get_attribute('href')
    expect(update.locator('#op-discovery-update-title')).to_be_focused()
    update_diff=update.locator('#op-discovery-update-summary')
    expect(update_diff).to_contain_text('1 dòng thay đổi')
    expect(update_diff).to_contain_text('Chênh cùng kỳ · +35/tháng')
    month_diff=update.locator('#op-discovery-update-months')
    month_diff.locator('summary').click()
    expect(month_diff.locator('tbody tr').first.locator('td')).to_have_text(['0','4','+4'])
    expect(month_diff.locator('tbody tr').last.locator('td')).to_have_text(['—','—','—'])
    assert update.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert update.evaluate("window.opener===null && sessionStorage.getItem('onelab.discovery-opportunity-handoff.v1')===null")
    same_case=base+'api/opportunities/'+dossier.url.split('#case=')[-1]
    update.locator('#op-discovery-apply').click()
    expect(update.locator('#op-status')).to_contain_text('bấm Lưu hồ sơ')
    assert page.request.get(same_case).json()['data']==case_data
    update.locator('#op-save').click()
    expect(update.locator('#op-workspace')).to_be_visible()
    update.reload()
    expect(update.locator('#op-discovery-draft-source-link')).to_be_visible()
    assert 'workspace='+archived_sku_source['id'] in update.locator('#op-discovery-draft-source-link').get_attribute('href')
    case_revision=page.request.get(same_case).json()['revision']
    linked_current_url=update.url+f'&discoveryRevision={case_revision}&discoverySource={archived_sku_source["id"]}&discovery=current'
    linked_current=context.new_page()
    linked_current.goto(linked_current_url)
    expect(linked_current.locator('#op-discovery-heading')).to_be_focused()
    expect(linked_current.locator('#op-discovery-draft-source-link')).to_have_attribute('href',
        update.locator('#op-discovery-draft-source-link').get_attribute('href'))
    linked_current.close()
    expect(update.locator('[data-field="keyword"]')).to_have_value('pet hair tool for renters')
    expect(update.locator('#op-observations [data-key="url"]')).to_have_value('https://market.example/sold/roller')
    update.locator('#op-discovery-history > summary').click()
    expect(update.locator('#op-discovery-history-rows')).to_contain_text('140/tháng')
    old_months=update.locator('#op-discovery-history-rows details')
    old_months.locator('summary').click()
    expect(old_months.locator('dd').first).to_have_text('0')
    history_row=update.locator('#op-discovery-history-rows')
    compare_history=history_row.get_by_role('button',name='với bản đang lưu')
    compare_history.click()
    archived_diff=history_row.locator('.op-discovery-history-compare')
    expect(archived_diff.locator('h4').first).to_be_focused()
    expect(archived_diff).to_contain_text('Chênh cùng kỳ · +35/tháng')
    archived_diff.get_by_text('So theo tháng',exact=False).click()
    expect(archived_diff.locator('tbody tr').first.locator('td')).to_have_text(['0','4','+4'])
    compare_history.click()
    expect(archived_diff).to_be_hidden()
    history_row.get_by_role('button',name='Tìm phiên Discovery cho bản').click()
    expect(history_row.get_by_role('status')).to_contain_text('1 phiên khớp dữ kiện của bản')
    history_link=history_row.get_by_role('link',name='Mở phiên lưu lúc')
    assert 'workspace='+archived_source['id'] in history_link.get_attribute('href')
    assert 'asOf='+case_data['discoveryEvidence']['asOf'] in history_link.get_attribute('href')
    with update.expect_popup() as historical:
        history_link.click()
    original_evidence=historical.value
    expect(original_evidence.locator('#disc-historical-title')).to_be_focused()
    expect(original_evidence.locator('#disc-historical-status')).to_contain_text(case_data['discoveryEvidence']['asOf'])
    expect(original_evidence.locator('#disc-historical-content')).to_contain_text('140/tháng')
    expect(original_evidence.locator('#manual-panel')).to_be_hidden()
    original_evidence.reload()
    expect(original_evidence.locator('#disc-historical-content')).to_contain_text('140/tháng')
    assert 'asOf=' not in original_evidence.locator('#disc-historical-current').get_attribute('href')
    original_evidence.close()
    assert page.request.delete(discovery_library_url+'/'+archived_source['id'],headers={'Origin':base.rstrip('/')}).ok
    history_row.get_by_role('button',name='Tìm phiên Discovery cho bản').click()
    expect(history_row.get_by_role('status')).to_contain_text('Chưa tìm thấy phiên khớp')
    expect(update.locator('#op-discovery-evidence')).to_contain_text('175/tháng')
    assert update.url==dossier.url
    dossier.close()
    dossier=update
    assert len(queries)==5
    sku=context.new_page()
    sku.on('pageerror',lambda e:errors.append(str(e)))
    sku.goto(base+dossier.locator('#op-workspace').get_attribute('href').removeprefix('./'))
    sku.get_by_role('button',name='Xem trước SKU',exact=True).click()
    expect(sku.locator('#editor [name="query"]')).to_have_value('pet hair tool for renters')
    expect(sku.locator('#editor')).to_contain_text('1 đầu mối sẽ vào nhật ký')
    expect(sku.locator('#editor .sku-discovery')).to_have_count(1)
    sku.locator('#editor .sku-discovery > summary').click()
    expect(sku.locator('#editor .sku-discovery')).to_contain_text('175 lượt tìm ước tính / tháng')
    sku.locator('#editor .sku-retail > summary').click()
    expect(sku.locator('#editor .sku-retail')).to_contain_text('$12.00 / món')
    expect(sku.locator('#editor .sku-retail')).to_contain_text(viewed.isoformat())
    sku.locator('#editor [name="sku"]').fill('QA-DISCOVERY')
    sku.get_by_role('button',name='Tạo SKU ứng viên').click()
    expect(sku.locator('#sync')).to_contain_text('Đã lưu')
    expect(sku.locator('#content')).to_contain_text('Đầu mối từ hồ sơ')
    dossier.locator('#op-marketing').click()
    expect(dossier.locator('#opportunity-context')).to_contain_text('pet hair roller')
    expect(dossier.locator('#source1')).to_contain_text('pet hair tool for renters')
    dossier.locator('#steps [data-id="0"]').click()
    expect(dossier.locator('#keywords .queryRow.picked')).to_contain_text('pet hair tool for renters')
    expect(dossier.locator('#keywords .queryRow.picked')).not_to_contain_text('Volume 175')
    expect(dossier.locator('#keywords .queryRow').filter(has_text='google_planner_web')).to_contain_text('Volume 175')
    workspace_before=sku.request.get(base+'api/workspace').json()
    product_before=next(p for p in workspace_before['state']['products'] if p['sku']=='QA-DISCOVERY')
    assert any(row['provider']=='google_planner_web' and row['volume']==175
        for row in product_before['opportunityDiscovery']['evidence']['rows'])
    original=sku.request.get(same_case).json()
    sku.get_by_role('button',name='Menu',exact=True).click()
    sku.get_by_role('button',name='Bàn điều hành',exact=True).click()
    source_card=sku.locator('.board-case').filter(has_text='QA-DISCOVERY')
    expect(source_card).to_be_visible()
    expect(source_card.get_by_role('button',name='Đối chiếu Discovery')).to_have_count(0)
    retail_action=source_card.get_by_role('button',name='Đối chiếu giá chào bán',exact=True)
    expect(retail_action).to_have_count(0)
    planner_row=next(row for row in original['data']['discoveryEvidence']['rows'] if row['provider']=='google_planner_web')
    planner_row['volume']=185
    original['data']['retailComparisons'].append({**original['data']['retailComparisons'][0],'priceUsd':20,
        'date':(viewed+timedelta(days=1)).isoformat()})
    revised=sku.request.put(same_case,headers={'Origin':base.rstrip('/')},
        data={'revision':original['revision'],'data':original['data']})
    assert revised.ok
    sku.get_by_role('button',name='Làm mới',exact=True).click()
    expect(source_card).to_contain_text('Báo cáo Discovery đã thay đổi')
    expect(source_card).to_contain_text('Ghi nhận giá chào bán đã thay đổi')
    research=sku.locator('#board-operations')
    research.get_by_role('button',name='Nghiên cứu · 1',exact=True).click()
    research_task=research.locator('.board-task').filter(has_text='QA-DISCOVERY')
    expect(research_task).to_contain_text('Báo cáo Discovery đã thay đổi')
    expect(research_task).to_contain_text('Ghi nhận giá chào bán đã thay đổi')
    research_task.get_by_role('button',name='Đối chiếu Discovery',exact=True).click()
    expect(sku.locator('#editor .sku-discovery')).to_have_count(2)
    before_report,after_report=sku.locator('#editor .sku-discovery').all()
    before_report.locator(':scope > summary').click()
    after_report.locator(':scope > summary').click()
    expect(before_report).to_contain_text('175 lượt tìm ước tính / tháng')
    expect(after_report).to_contain_text('185 lượt tìm ước tính / tháng')
    sku_diff=sku.locator('#editor .sku-discovery-diff')
    expect(sku_diff).to_contain_text('1 dòng thay đổi')
    expect(sku_diff).to_contain_text('Chênh cùng kỳ · +10/tháng')
    sku_diff.locator('summary').click()
    expect(sku_diff.locator('tbody tr').first.locator('td').nth(3)).to_have_text('0')
    expect(sku_diff.locator('tbody tr').last.locator('td').nth(3)).to_have_text('—')
    still_saved=next(p for p in sku.request.get(base+'api/workspace').json()['state']['products'] if p['sku']=='QA-DISCOVERY')
    assert still_saved['opportunityDiscovery']==product_before['opportunityDiscovery']
    newer_case=revised.json()
    newer_case['data']['problem']='Owners need a reusable tool to clear pet hair from sofa seams.'
    changed_during_review=sku.request.put(same_case,headers={'Origin':base.rstrip('/')},
        data={'revision':newer_case['revision'],'data':newer_case['data']})
    assert changed_during_review.ok
    sku.get_by_role('button',name='Lưu ghi nhận',exact=True).click()
    refreshed_review=sku.locator('#editor .intake-summary [role="status"]')
    expect(refreshed_review).to_be_focused()
    expect(refreshed_review).to_contain_text('Hồ sơ đã có bản mới')
    expect(sku.locator('#editor')).to_contain_text('Hồ sơ gốc · Bản '+str(changed_during_review.json()['revision']))
    still_saved=next(p for p in sku.request.get(base+'api/workspace').json()['state']['products'] if p['sku']=='QA-DISCOVERY')
    assert still_saved['opportunityDiscovery']==product_before['opportunityDiscovery']
    sku.get_by_role('button',name='Lưu ghi nhận',exact=True).click()
    expect(sku.locator('#modal')).to_be_hidden()
    expect(sku.locator('#sync')).to_contain_text('Đã lưu')
    sku.reload()
    active_discovery=sku.locator('#content .sku-discovery').first
    active_discovery.locator(':scope > summary').click()
    expect(active_discovery).to_contain_text('185 lượt tìm ước tính / tháng')
    sku_history=sku.locator('#content .sku-discovery-history')
    sku_history.locator(':scope > summary').click()
    expect(sku_history.locator(':scope > summary')).to_have_text('Lịch sử Discovery trên SKU · 1 bản')
    sku_history.locator('.sku-discovery > summary').click()
    expect(sku_history.locator('.sku-discovery')).to_contain_text('175 lượt tìm ước tính / tháng')
    sku_history.get_by_text('So với báo cáo đang dùng',exact=True).click()
    expect(sku_history.locator('.sku-discovery-diff')).to_contain_text('Chênh cùng kỳ · +10/tháng')
    saved_discovery=next(p for p in sku.request.get(base+'api/workspace').json()['state']['products'] if p['sku']=='QA-DISCOVERY')['opportunityDiscovery']
    assert len(saved_discovery['history'])==1 and saved_discovery['history'][0]['evidence']==product_before['opportunityDiscovery']['evidence']
    assert saved_discovery['history'][0]['revision']==product_before['opportunityDiscovery']['revision']
    sku_history.get_by_role('button',name='Tìm phiên nguồn của bản',exact=False).click()
    expect(sku.locator('#sku-discovery-source-status')).to_contain_text('1 phiên khớp báo cáo trên SKU')
    expect(sku.locator('#sku-discovery-source-links')).to_contain_text('Nguồn đã xác minh trong hồ sơ cơ hội')
    sku_source_link=sku.locator('#sku-discovery-source-links a')
    assert 'workspace='+archived_sku_source['id'] in sku_source_link.get_attribute('href')
    with sku.expect_popup() as old_sku_evidence:
        sku_source_link.click()
    old_sku_source=old_sku_evidence.value
    expect(old_sku_source.locator('#disc-historical-content')).to_contain_text('175/tháng')
    expect(old_sku_source.locator('#disc-historical-status')).to_contain_text(saved_discovery['history'][0]['evidence']['asOf'])
    old_sku_source.close()
    sku.locator('#editor').get_by_role('button',name='Đóng',exact=True).click()
    sku_source_delete=page.locator('#disc-workspace-library > summary')
    if page.locator('#disc-workspace-library').get_attribute('open') is None:
        sku_source_delete.click()
    page.locator('#disc-workspace-choice').select_option(archived_sku_source['id'])
    page.get_by_role('button',name='Xem hồ sơ liên kết',exact=True).click()
    source_usage=page.locator('#disc-workspace-usage-results')
    expect(source_usage).to_contain_text('0 bản hiện tại · 1 bản lịch sử')
    expect(source_usage).to_be_focused()
    dependent_case=source_usage.get_by_role('link',name='pet hair roller',exact=True)
    assert 'discoveryRevision=' in dependent_case.get_attribute('href')
    with page.expect_popup() as linked_history:
        dependent_case.click()
    dependent_history=linked_history.value
    expect(dependent_history.locator('#op-discovery-history')).to_have_attribute('open','')
    expect(dependent_history.locator('#op-discovery-history-rows h4').first).to_be_focused()
    expect(dependent_history.locator('#op-discovery-history-rows')).to_contain_text('175/tháng')
    historical_url=dependent_history.url
    dependent_history.reload()
    expect(dependent_history.locator('#op-discovery-history-rows h4').first).to_be_focused()
    assert dependent_history.url==historical_url
    dependent_history.close()
    moved_to_history=context.new_page()
    moved_to_history.goto(linked_current_url)
    expect(moved_to_history.locator('#op-discovery-history-rows h4').first).to_be_focused()
    moved_to_history.close()
    deletion_warnings=[]
    def dismiss_source_deletion(dialog):
        deletion_warnings.append(dialog.message)
        dialog.dismiss()
    page.once('dialog',dismiss_source_deletion)
    page.locator('#disc-workspace-delete').click()
    expect(page.locator('#disc-workspace-delete')).to_be_enabled()
    assert len(deletion_warnings)==1 and '0 bản hồ sơ hiện tại và 1 bản lịch sử' in deletion_warnings[0]
    assert page.request.get(discovery_library_url+'/'+archived_sku_source['id']).ok
    page.once('dialog',lambda dialog:dialog.accept())
    page.locator('#disc-workspace-delete').click()
    expect(page.locator('#disc-workspace-status')).to_have_text('Đã xóa bản lưu khỏi thư viện.')
    sku.get_by_role('button',name='Menu',exact=True).click()
    sku.get_by_role('button',name='Bàn điều hành',exact=True).click()
    expect(source_card.get_by_role('button',name='Đối chiếu Discovery')).to_have_count(0)
    expect(retail_action).to_be_visible()
    assert sku.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    retail_action.click()
    expect(sku.locator('#editor .sku-retail').first).to_contain_text('$24.00 / gói')
    expect(sku.locator('#editor .sku-retail').last).to_contain_text('Giá gói thấp hơn $4.00')
    pending=next(p for p in sku.request.get(base+'api/workspace').json()['state']['products'] if p['sku']=='QA-DISCOVERY')
    assert pending['opportunityRetail']==product_before['opportunityRetail']
    sku.get_by_role('button',name='Lưu ghi nhận',exact=True).click()
    expect(sku.locator('#modal')).to_be_hidden()
    expect(sku.locator('#sync')).to_contain_text('Đã lưu')
    sku.reload()
    sku.locator('#content .sku-retail > summary').click()
    expect(sku.locator('#content .sku-retail')).to_contain_text('$10.00 / món')
    workspace_after=sku.request.get(base+'api/workspace').json()
    product_after=next(p for p in workspace_after['state']['products'] if p['sku']=='QA-DISCOVERY')
    assert product_after['opportunity']==product_before['opportunity'] and product_after['checks']==product_before['checks']
    assert product_after['costs']==product_before['costs'] and product_after['opportunityRetail']['rows'][0]['priceUsd']==20
    sku.get_by_role('button',name='Menu',exact=True).click()
    sku.get_by_role('button',name='Bàn điều hành',exact=True).click()
    expect(sku.locator('#board-case-status')).to_contain_text('Đã đọc lúc')
    expect(source_card.get_by_role('button',name='Đối chiếu Discovery')).to_have_count(0)
    expect(retail_action).to_have_count(0)
    previous=changed_during_review.json()
    previous['data']['retailComparisons']=[]
    removed=sku.request.put(same_case,headers={'Origin':base.rstrip('/')},
        data={'revision':previous['revision'],'data':previous['data']})
    assert removed.ok
    sku.get_by_role('button',name='Làm mới',exact=True).click()
    expect(source_card).to_contain_text('Hồ sơ gốc đã bỏ giá chào bán')
    retail_action.click()
    expect(sku.locator('#editor .sku-retail')).to_have_count(1)
    sku.get_by_role('button',name='Lưu ghi nhận',exact=True).click()
    expect(sku.locator('#modal')).to_be_hidden()
    expect(sku.locator('#sync')).to_contain_text('Đã lưu')
    cleared=next(p for p in sku.request.get(base+'api/workspace').json()['state']['products'] if p['sku']=='QA-DISCOVERY')
    assert cleared['opportunityRetail']=={'revision':removed.json()['revision'],'rows':[]}
    page.locator('#marketing').click()
    page.wait_for_url('**/marketing-lab.html*')
    expect(page.locator('#keywords')).to_contain_text(keyword)
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    capabilities.update({'google_planner_web':True,'dataforseo_ideas':False,'keywordtool':False})
    page.goto(base+'discovery.html')
    expect(page.locator('#providers')).to_contain_text('Keyword Planner · Google US · đã cấu hình')
    page.locator('#seed').fill('slim towel rack')
    page.locator('#plan').click()
    expect(page.locator('#plan-rows')).to_contain_text('1 lượt đọc Keyword Planner')
    expect(page.locator('#run')).to_be_disabled()
    assert len(queries)==5
    page.locator('#approve').check()
    page.once('dialog',lambda dialog:dialog.accept())
    page.locator('#run').click()
    expect(page.locator('#candidates')).to_contain_text('towel bar')
    expect(matches).to_be_hidden()
    assert len(queries)==6 and queries[-1]=={'provider':'google_planner_web','keyword':'slim towel rack'}
    page.locator('#candidates .disc-card').filter(has_text='towel bar').get_by_role('checkbox').check()
    rack=page.locator('#candidates .disc-card').filter(has_text='door towel rack')
    rack.get_by_role('checkbox').check()
    rack.get_by_role('link',name='Mở bảng').click()
    search=compare.get_by_role('row').filter(has_text='Nhu cầu tìm kiếm')
    expect(search).to_contain_text('Chưa có volume áp dụng')
    expect(search).to_contain_text('0/tháng')
    expect(search).to_contain_text('Keyword Planner')
    assert len(queries)==6
    page.locator('#demand-crosscheck > summary').click()
    term=page.locator('#demand-term')
    term.fill('slim towel rack')
    page.locator('#demand-planner-web').click()
    expect(page.locator('#demand-planner-web-result')).to_contain_text('Chưa thấy đúng cụm')
    expect(page.locator('#demand-planner-draft')).to_be_disabled()
    expect(page.locator('#demand-planner-rows')).to_contain_text('0/tháng')
    expect(page.locator('#demand-planner-rows')).to_contain_text('Chưa có volume')
    page.get_by_role('radio',name='small door towel rack',exact=False).check()
    with context.expect_page() as opened:
        page.locator('#demand-planner-draft').click()
    draft=opened.value
    draft.on('pageerror',lambda e:errors.append(str(e)))
    expect(draft.locator('[data-field="title"]')).to_have_value('small door towel rack')
    expect(draft.locator('[data-field="keyword"]')).to_have_value('small door towel rack')
    expect(draft.locator('#op-planner-evidence')).to_contain_text('Gợi ý liên quan đến “slim towel rack”')
    expect(draft.locator('#op-planner-evidence')).to_contain_text('0 lượt tìm ước tính')
    expect(draft.locator('#op-planner-evidence')).to_contain_text('Hoa Kỳ · tiếng Anh · Google Search')
    expect(page.locator('#demand-planner-rows')).to_be_visible()
    assert draft.evaluate("window.opener===null && sessionStorage.getItem('onelab.planner-idea-handoff.v1')===null")
    assert len(queries)==7 and queries[-1]=={'provider':'google_planner_web','keyword':'slim towel rack'}
    draft.locator('#op-save').click()
    expect(draft.locator('#op-workspace')).to_be_visible()
    draft.reload()
    expect(draft.locator('#op-planner-evidence')).to_contain_text('Gợi ý liên quan đến “slim towel rack”')
    expect(draft.locator('#op-gate-title')).to_have_text('Cần nghiên cứu')
    expect(draft.locator('#op-observations > div')).to_have_count(0)
    draft.locator('[data-field="keyword"]').fill('bathroom rack for tenants')
    expect(draft.locator('#op-planner-evidence')).to_contain_text('Từ khóa hiện tại của hồ sơ đã khác')
    with draft.expect_download() as op:
        draft.locator('#op-export').click()
    brief=Path(data)/'brief.json'
    op.value.save_as(brief)
    evidence=json.loads(brief.read_text(encoding='utf-8'))['plannerEvidence']
    assert evidence['query']=='slim towel rack' and evidence['keyword']=='small door towel rack'
    assert evidence['monthlyVolume']==0 and evidence['readOn']==stamp[:10] and len(evidence['period'])==2
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert draft.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    draft.locator('#op-planner-remove').click()
    expect(draft.locator('#op-planner-evidence')).to_be_hidden()
    draft.locator('#op-save').click()
    expect(draft.locator('#op-status')).to_contain_text('Đã lưu bản 2')
    draft.reload()
    expect(draft.locator('#op-planner-evidence')).to_be_hidden()
    term.fill('different keyword')
    expect(page.locator('#demand-planner-ideas')).to_be_hidden()
    planner_headers.update({'x-onelab-planner-config':'loaded','x-onelab-planner-status':'rejected'})
    page.bring_to_front()
    page.reload()
    expect(page.locator('#providers')).to_contain_text('Google đã từ chối phiên')
    page.locator('#seed').fill('slim towel rack')
    page.locator('#plan').click()
    expect(page.locator('#policy-google_planner_web')).to_be_disabled()
    planner_headers['x-onelab-planner-status']='unverified'
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    expect(page.locator('#providers')).not_to_contain_text('Google đã từ chối phiên')
    expect(page.locator('#request-plan')).to_be_hidden()
    page.locator('#plan').click()
    expect(page.locator('#policy-google_planner_web')).to_be_enabled()
    page.goto(base+'discovery.html#seed=different%20seed')
    page.reload()
    expect(page.locator('#seed')).to_have_value('different seed')
    expect(page.locator('#results')).to_be_hidden()
    expect(page.locator('#disc-tab-status')).to_contain_text('bản lưu của một ngách khác')
    page.locator('#disc-tab-open').click()
    expect(page.locator('#seed')).to_have_value('slim towel rack')
    expect(page.locator('#results-meta')).to_contain_text('Đã mở từ tab')
    if page.locator('#disc-tab-history option').count()>1:
        page.once('dialog',lambda dialog:dialog.accept())
    page.locator('#disc-tab-clear').click()
    expect(page.locator('#results')).to_be_visible()
    expect(page.locator('#disc-tab-keep')).not_to_be_checked()
    page.reload()
    expect(page.locator('#results')).to_be_hidden()
    expect(page.locator('#disc-tab-open')).to_be_hidden()
    expect(page.locator('#disc-tab-keep')).not_to_be_checked()
    prior=(datetime.now(timezone.utc).date().replace(day=1)-timedelta(days=1)).isoformat()[:7]
    page.evaluate("""period => OneLabDiscovery.usePlannerReport({
      kind:'google_ads_web_ideas',market:'US',network:'GOOGLE_SEARCH',language:'en',
      keyword:'pet hair on sofa',period:[period,period],captureOrigin:'batch_response',
      rows:[
       {keyword:'how to remove pet hair',monthlyVolume:100,competitionCode:1},
       {keyword:'kitchen spice rack',monthlyVolume:90,competitionCode:1},
       {keyword:'ChomChom pet hair roller',monthlyVolume:80,competitionCode:1}
      ]
    },new Date().toISOString().slice(0,10))""",prior)
    expect(page.locator('#candidates')).to_contain_text('Chưa có cụm từ đủ rõ')
    expect(page.locator('#rejected')).to_have_attribute('open','')
    questions=page.locator('#rejected-groups details[data-kind="problem"]')
    expect(questions).to_contain_text('Phạm vi do người nhập báo cáo Batch xác nhận')
    questions.get_by_role('button',name='Chuẩn bị lượt tra cho how to remove pet hair').click()
    expect(page.locator('#seed')).to_have_value('how to remove pet hair')
    expect(page.locator('#discovery-plan-title')).to_be_focused()
    expect(page.locator('#plan-rows')).to_contain_text('how to remove pet hair')
    expect(page.locator('#approve')).not_to_be_checked()
    expect(page.locator('#run')).to_be_disabled()
    expect(page.locator('#results-meta')).to_contain_text('pet hair on sofa')
    expect(page.locator('#rejected-groups details[data-kind="brand"] button')).to_have_count(0)
    page.locator('#seed').fill('pet hair on sofa')
    page.locator('#planner-inbox-title').click()
    page.locator('#planner-batch').fill('washable pet hair roller\nreusable pet hair roller\npet hair brush for sofa\nkitchen spice rack')
    page.locator('#planner-batch-file').set_input_files({
        'name':'Keyword Stats.csv','mimeType':'text/csv',
        'buffer':(b'Keyword,Avg. monthly searches\nwashable pet hair roller,100-1K\nreusable pet hair roller,0\n'
                  b'pet hair scraper for couch,900\nkitchen spice rack,1.4\n')
    })
    expect(page.locator('#planner-batch-result')).to_contain_text('Không có đúng cụm trong tệp')
    expect(page.locator('#planner-batch-discover')).to_be_disabled()
    page.locator('#planner-batch-us').check()
    today=datetime.now(timezone.utc).date()
    page.locator('#planner-batch-from').fill((today-timedelta(days=365)).isoformat())
    page.locator('#planner-batch-to').fill((today-timedelta(days=1)).isoformat())
    page.locator('#planner-batch-discover').click()
    expect(page.locator('#discovery-results-title')).to_be_focused()
    expect(page.locator('#candidates .disc-card')).to_have_count(1)
    page.locator('#candidates button[data-candidate]').click()
    page.locator('#discovery-keyword-details summary').click()
    expect(page.locator('#discovery-keyword-rows')).to_contain_text('Google US do người nhập xác nhận')
    expect(page.locator('#discovery-keyword-rows')).to_contain_text('lượt tìm/tháng (khoảng)')
    expect(page.locator('#discovery-keyword-rows')).to_contain_text('0/tháng')
    expect(page.locator('#discovery-keyword-rows')).not_to_contain_text('scraper')
    with page.expect_popup() as csv_popup:
        page.locator('#discovery-draft').click()
    csv_case=csv_popup.value
    csv_case.on('pageerror',lambda e:errors.append(str(e)))
    expect(csv_case.locator('#op-discovery-rows')).to_contain_text('lượt tìm/tháng (khoảng)')
    expect(csv_case.locator('#op-discovery-rows')).to_contain_text('Google US do người nhập xác nhận')
    csv_case.locator('#op-save').click()
    csv_case.wait_for_url(base+'opportunity.html#case=*')
    csv_id=csv_case.url.split('#case=')[-1]
    csv_evidence=csv_case.request.get(base+'api/opportunities/'+csv_id).json()['data']['discoveryEvidence']
    assert {row['provider'] for row in csv_evidence['rows']}=={'planner_csv'}
    assert any(row.get('volumeRange')=={'lower':100,'upper':1000} for row in csv_evidence['rows'])
    assert any(row['volume']==0 for row in csv_evidence['rows'])
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert len(queries)==7

    waiting=context.new_page()
    waiting.on('pageerror',lambda e:errors.append(str(e)))
    wait_calls=[]
    def wait_headers(seconds):
        return {'x-onelab-planner-retry-limit':'cooldown','x-onelab-planner-retry-after':str(seconds)}
    def wait_capabilities(route):
        route.fulfill(json={'google_planner_web':True,'keywordtool':True},headers=wait_headers(10))
    def wait_queries(route):
        payload=route.request.post_data_json
        wait_calls.append(payload)
        seed=payload['keyword']
        if payload['provider']=='keywordtool':
            route.fulfill(json={'provider':'keywordtool','keyword':seed,'runAt':stamp,'platform':'amazon',
                'rows':[{'keyword':'small door towel rack'}]})
            return
        if len(wait_calls)==2:
            route.fulfill(json={'kind':'google_ads_web_ideas','market':'US','language':'en','network':'GOOGLE_SEARCH',
                'keyword':seed,'period':None,'rows':[{'keyword':'small door towel rack','monthlyVolume':0,'competitionCode':None}]},
                headers=wait_headers(3))
            return
        route.fulfill(status=429,json={'error':'rate_limited','limit':'cooldown','retryAfterSeconds':3})
    waiting.route('**/api/research/capabilities',wait_capabilities)
    waiting.route('**/api/research/query',wait_queries)
    waiting.goto(base+'discovery.html')
    expect(waiting.locator('#providers')).to_contain_text('Keyword Planner · Google US · đã cấu hình')
    waiting.locator('#seed').fill('slim towel rack')
    waiting.locator('#plan').click()
    approve=waiting.locator('#approve')
    send=waiting.locator('#run')
    planner_policy=waiting.locator('#policy-google_planner_web')
    paid_policy=waiting.locator('#policy-keywordtool')
    plan_wait=waiting.locator('#discovery-plan-planner-wait')
    approve.check()
    expect(plan_wait).to_contain_text('Có thể tra lại sau')
    expect(send).to_be_disabled()
    expect(planner_policy).to_be_checked()
    expect(paid_policy).to_be_checked()
    send.dispatch_event('click')
    assert wait_calls==[]

    planner_policy.uncheck()
    expect(approve).not_to_be_checked()
    approve.check()
    send.click()
    expect(waiting.locator('#results')).to_be_visible()
    assert wait_calls==[{'provider':'keywordtool','keyword':'slim towel rack','platform':'amazon',
        'suggestionKind':'suggestions','acknowledgePaid':True}]

    planner_policy.check()
    approve.check()
    waiting.locator('#demand-crosscheck > summary').click()
    warning=waiting.locator('#demand-planner-wait')
    direct_search=waiting.locator('#demand-planner-web')
    waiting.locator('#demand-term').fill('slim towel rack')
    expect(direct_search).to_be_enabled(timeout=13000)
    direct_search.click()
    ideas=waiting.locator('#demand-planner-rows')
    expect(ideas).to_contain_text('0/tháng')
    expect(warning).to_contain_text('Có thể tra lại sau')
    expect(plan_wait).to_contain_text('Có thể tra lại sau')
    expect(send).to_be_disabled()
    expect(approve).to_be_checked()
    expect(send).to_be_enabled(timeout=5500)
    assert len(wait_calls)==2

    direct_search.click()
    expect(direct_search).to_be_disabled()
    expect(warning).to_contain_text('Có thể tra lại sau')
    expect(ideas).to_contain_text('0/tháng')
    expect(waiting.locator('#demand-planner-web-result')).to_contain_text('Hoa Kỳ')
    expect(send).to_be_disabled()
    assert [call['provider'] for call in wait_calls]==['keywordtool','google_planner_web','google_planner_web']
    waiting.close()

    continuity=context.new_page()
    continuity.on('pageerror',lambda e:errors.append(str(e)))
    continuity_calls=[]
    phase='initial'
    continuity.route('**/api/research/capabilities',lambda route:route.fulfill(json={'google_planner_web':True,'keywordtool':True}))
    def serve_continuity(route):
        body=route.request.post_data_json
        provider,seed=body['provider'],body['keyword']
        continuity_calls.append((phase,provider,seed))
        if phase=='failed' or (phase=='refresh' and provider=='google_planner_web'):
            route.fulfill(status=502,json={'error':'provider_unavailable'})
            return
        if provider=='google_planner_web':
            route.fulfill(json={'kind':'google_ads_web_ideas','market':'US','language':'en','network':'GOOGLE_SEARCH',
                'keyword':seed,'period':None,'rows':[
                    {'keyword':'small door towel rack','monthlyVolume':55 if phase=='retry' else 40,'competitionCode':None},
                    {'keyword':'bathroom towel bar','monthlyVolume':0,'competitionCode':None},
                ]})
            return
        phrase='small door towel rack' if phase=='initial' else 'wall mounted towel hook'
        route.fulfill(json={'provider':'keywordtool','keyword':seed,'runAt':stamp,'platform':'amazon','rows':[{'keyword':phrase}]})
    continuity.route('**/api/research/query',serve_continuity)
    continuity.goto(base+'discovery.html')
    expect(continuity.locator('#providers')).to_contain_text('Keyword Planner · Google US · đã cấu hình')
    def run_continuity(seed,confirm_change=False):
        continuity.locator('#seed').fill(seed)
        continuity.locator('#plan').click()
        continuity.locator('#approve').check()
        if confirm_change:
            continuity.once('dialog',lambda dialog:dialog.accept())
        continuity.locator('#run').click()
    run_continuity('slim towel rack')
    expect(continuity.locator('#results')).to_be_visible()
    cards=continuity.locator('#candidates .disc-card')
    preserved_card=cards.filter(has_text='door towel rack')
    preserved_card.get_by_role('button',name='Chọn để kiểm chứng').click()
    preserved_card.get_by_role('checkbox').check()
    cards.filter(has_text='towel bar').get_by_role('checkbox').check()
    continuity.locator('#manual-panel summary').click()
    evidence_form=continuity.locator('#manual-form')
    evidence_form.locator('[name=date]').fill(stamp[:10])
    evidence_form.locator('[name=startDate]').fill(stamp[:10])
    evidence_form.locator('[name=source]').fill('https://market.example/sold/towel-rack')
    evidence_form.locator('[name=units]').fill('3')
    evidence_form.locator('[name=verified]').check()
    evidence_form.locator('button[type=submit]').click()
    expect(continuity.locator('#manual-count')).to_contain_text('1 ghi nhận')

    phase='refresh'
    run_continuity('SLIM TOWEL RACK',True)
    attempted=continuity.locator('#discovery-attempt')
    expect(attempted).to_contain_text('Đang dùng báo cáo đã đọc trước đó')
    expect(continuity.locator('#notice')).to_contain_text('1 báo cáo mới')
    expect(continuity.locator('#runs')).to_contain_text('Báo cáo đã đọc trước đó')
    expect(continuity.locator('#picked')).to_contain_text('door towel rack')
    expect(continuity.locator('#manual-count')).to_contain_text('1 ghi nhận')
    expect(continuity.locator('#discovery-comparison-count')).to_have_text('2/3 đã chọn')
    saved_continuity=continuity.evaluate(tab_snapshot)
    assert saved_continuity['topic']=='slim towel rack'
    assert saved_continuity['reports'][0]['rows'][0]['monthlyVolume']==40
    assert saved_continuity['reports'][1]['rows'][0]['keyword']=='wall mounted towel hook'
    assert len(saved_continuity['manual'])==1

    retry=continuity.locator('#discovery-retry')
    retry.click()
    expect(continuity.locator('#discovery-plan-title')).to_be_focused()
    expect(continuity.locator('#seed')).to_have_value('SLIM TOWEL RACK')
    expect(continuity.locator('#policy-google_planner_web')).to_be_checked()
    expect(continuity.locator('#policy-keywordtool')).to_have_count(0)
    expect(continuity.locator('#approve')).not_to_be_checked()
    expect(continuity.locator('#run')).to_be_disabled()
    continuity.locator('#run').dispatch_event('click')
    assert len(continuity_calls)==4
    phase='retry'
    continuity.locator('#approve').check()
    continuity.once('dialog',lambda dialog:dialog.accept())
    continuity.locator('#run').click()
    expect(attempted).to_be_hidden()
    expect(continuity.locator('#notice')).to_contain_text('1 báo cáo mới')
    assert continuity_calls[-1]==('retry','google_planner_web','SLIM TOWEL RACK')
    assert len(continuity_calls)==5
    saved_continuity=continuity.evaluate(tab_snapshot)
    assert saved_continuity['reports'][0]['rows'][0]['monthlyVolume']==55
    assert saved_continuity['reports'][1]['rows'][0]['keyword']=='wall mounted towel hook'
    assert len(saved_continuity['manual'])==1

    phase='failed'
    run_continuity('desk cable storage',True)
    expect(attempted).to_contain_text('desk cable storage')
    expect(continuity.locator('#discovery-attempt-errors li')).to_have_count(2)
    expect(continuity.locator('#notice')).to_contain_text('Phiên đang xem vẫn dùng được')
    expect(continuity.locator('#results-meta')).to_contain_text('slim towel rack')
    expect(continuity.locator('#picked')).to_contain_text('door towel rack')
    expect(continuity.locator('#manual-count')).to_contain_text('1 ghi nhận')
    assert continuity.evaluate(tab_snapshot)==saved_continuity
    assert len(continuity_calls)==7
    retry.click()
    expect(continuity.locator('#seed')).to_have_value('desk cable storage')
    expect(continuity.locator('#policy-google_planner_web')).to_be_checked()
    expect(continuity.locator('#policy-keywordtool')).to_be_checked()
    expect(continuity.locator('#policy-dataforseo_ideas')).to_have_count(0)
    expect(continuity.locator('#plan-rows')).to_contain_text('1 lượt trả phí/credit')
    expect(continuity.locator('#approve')).not_to_be_checked()
    assert len(continuity_calls)==7
    continuity.locator('#policy-keywordtool').uncheck()
    continuity.locator('#approve').check()
    continuity.once('dialog',lambda dialog:dialog.accept())
    continuity.locator('#run').click()
    expect(continuity.locator('#discovery-attempt-errors li').filter(has_text='KeywordTool.io')).to_contain_text('Chưa tra lại')
    expect(continuity.locator('#discovery-attempt-errors li')).to_have_count(2)
    assert continuity_calls[-1]==('failed','google_planner_web','desk cable storage')
    assert len(continuity_calls)==8
    continuity.reload()
    expect(continuity.locator('#results-meta')).to_contain_text('Đã mở từ tab')
    expect(continuity.locator('#discovery-comparison-count')).to_have_text('2/3 đã chọn')
    expect(continuity.locator('#manual-count')).to_contain_text('1 ghi nhận')
    continuity.close()

    large=context.new_page()
    large.set_viewport_size({'width':320,'height':840})
    large.on('pageerror',lambda e:errors.append(str(e)))
    large_calls=[]
    def block_large_query(route):
        large_calls.append(route.request.url)
        route.abort()
    large.route('**/api/research/query',block_large_query)
    large.goto(base+'discovery.html')
    nouns='bag basket bin box brush clip cover cube cup dispenser divider guard hanger holder hook insert lamp mat mount organizer pad plate pouch rack separator shelf stand tool tote tray'.split()
    large_workspace={'schema':'onelab-discovery/v1','mode':'live','market':'US','topic':'kitchen cabinet storage',
                     'reports':[{'provider':'dataforseo_ideas','platform':'google','market':'US','runAt':stamp[:10],
                                 'rows':[{'keyword':'kitchen cabinet '+noun,'volume':40} for noun in nouns]+
                                        [{'keyword':'buy kitchen cabinet tray','volume':40}]}],
                     'manual':[{'market':'US','candidateId':'kitchen-cabinet-rack','kind':'sold','source':'https://market.example/sold/cabinet-rack',
                                'startDate':stamp[:10],'date':stamp[:10],'units':3,'verified':True}]}
    large.locator('#restore-file').set_input_files({'name':'large-discovery.json','mimeType':'application/json',
                                                     'buffer':json.dumps(large_workspace).encode('utf-8')})
    large_cards=large.locator('#candidates .disc-card')
    rack_card=large_cards.filter(has=large.get_by_role('heading',name='kitchen cabinet rack',exact=True))
    tray_card=large_cards.filter(has=large.get_by_role('heading',name='kitchen cabinet tray',exact=True))
    large_count=large.locator('#disc-candidate-count')
    expect(large_cards).to_have_count(24)
    expect(large_cards.first).to_contain_text('kitchen cabinet rack')
    expect(tray_card).to_have_count(0)
    expect(large_count).to_have_text('Hiện 1–24 / 30 ứng viên')
    rack_card.get_by_role('checkbox').check()
    large.locator('#disc-candidate-next').click()
    expect(large_count).to_have_text('Hiện 25–30 / 30 ứng viên')
    expect(large_count).to_be_focused()
    expect(large_cards).to_have_count(6)
    tray_card.get_by_role('checkbox').check()
    tray_card.get_by_role('link',name='Mở bảng').click()
    picks=large.locator('#discovery-comparison-picks')
    expect(picks.locator('button')).to_have_count(2)
    expect(large.locator('#discovery-comparison-table thead th')).to_have_text(
        ['Bằng chứng','kitchen cabinet rack','kitchen cabinet tray'])

    search=large.get_by_role('searchbox',name='Tìm theo tên hoặc từ khóa')
    stage=large.locator('#disc-candidate-stage')
    compare_snapshot=large.evaluate("sessionStorage.getItem('onelab.discovery-session.tab.v1')")
    search.fill('buy trÁy')
    expect(search).to_be_focused()
    expect(tray_card).to_be_visible()
    expect(large_count).to_have_text('Hiện 1–1 / 1 ứng viên')
    stage.select_option('sample')
    expect(large_count).to_have_text('Không tìm thấy ứng viên khớp tìm kiếm và trạng thái.')
    expect(large_cards).to_have_count(0)
    assert large.evaluate("sessionStorage.getItem('onelab.discovery-session.tab.v1')")==compare_snapshot
    picks.get_by_role('button',name='Bỏ kitchen cabinet rack khỏi so sánh',exact=True).click()
    expect(picks.get_by_role('button',name='Bỏ kitchen cabinet tray khỏi so sánh',exact=True)).to_be_focused()
    search.fill('')
    expect(rack_card).to_be_visible()
    expect(rack_card.get_by_role('checkbox')).not_to_be_checked()
    stage.select_option('')
    large.locator('#disc-candidate-next').click()
    tray_card.get_by_role('button',name='Chọn để kiểm chứng',exact=True).click()
    large.reload()
    expect(large_count).to_have_text('Hiện 25–30 / 30 ứng viên')
    expect(tray_card.get_by_role('checkbox')).to_be_checked()
    expect(large.locator('#picked')).to_contain_text('kitchen cabinet tray')
    remaining={**large_workspace,'manual':[],'selected':'kitchen-cabinet-tray','compared':['kitchen-cabinet-tray'],
               'reports':[{**large_workspace['reports'][0],'rows':[{'keyword':'kitchen cabinet tray','volume':40}]}]}
    large.once('dialog',lambda dialog:dialog.accept())
    large.locator('#restore-file').set_input_files({'name':'remaining-candidate.json','mimeType':'application/json',
                                                     'buffer':json.dumps(remaining).encode('utf-8')})
    expect(large_cards).to_have_count(1)
    expect(large.locator('#discovery-comparison-count')).to_have_text('1/3 đã chọn')
    large.locator('#discovery-comparison-title').click()
    picks.get_by_role('button',name='Bỏ kitchen cabinet tray khỏi so sánh',exact=True).click()
    expect(large.locator('#discovery-comparison')).to_be_hidden()
    expect(search).to_be_focused()
    assert not large_calls and large.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    large.close()

    history=context.new_page()
    history.set_viewport_size({'width':320,'height':840})
    history.on('pageerror',lambda e:errors.append(str(e)))
    history.route('**/api/research/query',block_large_query)
    history.goto(base+'discovery.html')
    old_session={**large_workspace,'selected':'kitchen-cabinet-tray','compared':['kitchen-cabinet-rack','kitchen-cabinet-tray']}
    history.evaluate("(old) => sessionStorage.setItem('onelab.discovery-session.tab.v1', JSON.stringify(old))",old_session)
    history.reload()
    expect(history.locator('#picked')).to_contain_text('kitchen cabinet tray')
    expect(history.locator('#discovery-comparison-count')).to_have_text('2/3 đã chọn')
    expect(history.locator('#manual-count')).to_have_text('0 ghi nhận tự đối chiếu.')
    history.once('dialog',lambda dialog:dialog.accept())
    history.locator('#restore-file').set_input_files({'name':'another-niche.json','mimeType':'application/json',
                                                      'buffer':json.dumps(saved_continuity).encode('utf-8')})
    history_menu=history.locator('#disc-tab-history')
    expect(history_menu.locator('option')).to_have_count(2)
    expect(history_menu).to_have_value('live|slim towel rack')
    history.reload()
    expect(history.locator('#seed')).to_have_value('slim towel rack')
    history.goto(base+'discovery.html#seed=kitchen%20cabinet%20storage')
    history.reload()
    expect(history_menu).to_have_value('live|kitchen cabinet storage')
    expect(history.locator('#picked')).to_contain_text('kitchen cabinet tray')
    expect(history.locator('#disc-candidate-count')).to_have_text('Hiện 25–30 / 30 ứng viên')
    expect(history.locator('#discovery-comparison-count')).to_have_text('2/3 đã chọn')
    assert history.evaluate(tab_snapshot)['manual']==old_session['manual']
    history_menu.select_option('live|slim towel rack')
    history.once('dialog',lambda dialog:dialog.accept())
    history.locator('#disc-tab-open').click()
    expect(history.locator('#seed')).to_have_value('slim towel rack')
    expect(history.locator('#manual-count')).to_contain_text('1 ghi nhận')
    history.reload()
    expect(history.locator('#seed')).to_have_value('slim towel rack')
    expect(history.locator('#manual-count')).to_contain_text('1 ghi nhận')
    history.once('dialog',lambda dialog:dialog.dismiss())
    history.locator('#disc-tab-clear').click()
    expect(history_menu.locator('option')).to_have_count(2)
    history.once('dialog',lambda dialog:dialog.accept())
    history.locator('#disc-tab-clear').click()
    expect(history_menu).to_be_hidden()
    expect(history.locator('#disc-tab-keep')).not_to_be_checked()
    expect(history.locator('#results')).to_be_visible()
    assert not large_calls and history.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    history.locator('#disc-workspace-save').click()
    expect(history.locator('#disc-workspace-save-status')).to_have_text('Đã lưu phiên vào thư viện.')
    history.locator('#disc-workspace-save').click()
    expect(history.locator('#disc-workspace-save-status')).to_have_text('Phiên này đã có trong thư viện.')
    history.close()

    reopened_history=context.new_page()
    reopened_history.set_viewport_size({'width':320,'height':840})
    reopened_history.on('pageerror',lambda e:errors.append(str(e)))
    reopened_history.route('**/api/research/query',block_large_query)
    reopened_history.goto(base+'discovery.html')
    expect(reopened_history.locator('#results')).to_be_hidden()
    reopened_history.locator('#disc-workspace-library > summary').click()
    saved_workspaces=reopened_history.locator('#disc-workspace-choice')
    expect(saved_workspaces.locator('option')).to_have_count(1)
    expect(saved_workspaces.locator('option')).to_contain_text('slim towel rack')
    expect(reopened_history.locator('#disc-workspace-meta')).to_contain_text('1 ghi nhận kiểm chứng')
    reopened_history.locator('#disc-workspace-open').click()
    expect(reopened_history.locator('#results-meta')).to_contain_text('Đã mở từ thư viện')
    expect(reopened_history.locator('#picked')).to_contain_text('door towel rack')
    expect(reopened_history.locator('#manual-count')).to_contain_text('1 ghi nhận')
    expect(reopened_history.locator('#discovery-comparison-count')).to_have_text('2/3 đã chọn')
    expect(reopened_history.locator('#discovery-results-title')).to_be_focused()
    with reopened_history.expect_popup() as created:
        reopened_history.locator('#discovery-draft').click()
    source_case=created.value
    source_case.on('pageerror',lambda e:errors.append(str(e)))
    expect(source_case.locator('#op-discovery-evidence')).to_contain_text('door towel rack')
    find_source=source_case.locator('#op-discovery-saved-find')
    expect(find_source).to_be_hidden()
    source_case.locator('#op-save').click()
    expect(source_case.locator('#op-status')).to_contain_text('Đã lưu bản 1')
    find_source.click()
    expect(source_case.locator('#op-discovery-saved-status')).to_contain_text('1 phiên khớp')
    with source_case.expect_popup() as opened_source:
        source_case.locator('#op-discovery-saved-list a').click()
    linked=opened_source.value
    linked.on('pageerror',lambda e:errors.append(str(e)))
    expect(linked.locator('#results-meta')).to_contain_text('Đã mở từ thư viện')
    expect(linked.locator('#picked')).to_contain_text('door towel rack')
    expect(linked.locator('#discovery-evidence-title')).to_be_focused()
    expect(linked.locator('#manual-count')).to_contain_text('1 ghi nhận')
    assert linked.evaluate("window.opener===null")
    linked.close()
    original_workspace_id=saved_workspaces.input_value()
    original_workspace=reopened_history.request.get(base+'api/discovery-workspaces/'+original_workspace_id).json()
    with reopened_history.expect_download() as library_download:
        reopened_history.get_by_role('button',name='Tải bản sao phiên này',exact=True).click()
    library_path=Path(data)/'discovery-library.json'
    library_download.value.save_as(str(library_path))
    archive=json.loads(library_path.read_text(encoding='utf-8'))
    assert archive['schema']=='onelab-discovery-library/v1' and len(archive['workspaces'])==1
    assert archive['workspaces'][0]['workspace']['selected']==saved_continuity['selected']
    assert archive['workspaces'][0]['savedAt']==original_workspace['savedAt']
    reopened_history.once('dialog',lambda dialog:dialog.accept())
    reopened_history.locator('#disc-workspace-delete').click()
    expect(reopened_history.locator('#disc-workspace-status')).to_have_text('Đã xóa bản lưu khỏi thư viện.')
    expect(saved_workspaces).to_be_hidden()
    expect(reopened_history.locator('#results')).to_be_visible()
    find_source.click()
    expect(source_case.locator('#op-discovery-saved-status')).to_contain_text('Chưa tìm thấy phiên khớp')
    expect(source_case.locator('#op-discovery-evidence')).to_contain_text('door towel rack')
    recovery_page=context.new_page()
    recovery_page.on('pageerror',lambda error:errors.append(str(error)))
    source_day=original_workspace['savedAt'][:10]
    recovery_page.goto(base+'discovery.html#workspace='+original_workspace_id+'&candidate='+saved_continuity['selected']+'&asOf='+source_day)
    recovery_input=recovery_page.get_by_label('Khôi phục từ bản sao thư viện Discovery')
    expect(recovery_input).to_be_visible()
    wrong_backup={**archive,'workspaces':[{**archive['workspaces'][0],
        'workspace':{**archive['workspaces'][0]['workspace'],'manual':[]}}]}
    recovery_input.set_input_files({'name':'another-discovery.json','mimeType':'application/json',
                                   'buffer':json.dumps(wrong_backup).encode('utf-8')})
    expect(recovery_page.locator('#disc-historical-status')).to_contain_text('không có đúng phiên Discovery')
    assert recovery_page.request.get(base+'api/discovery-workspaces').json()['workspaces']==[]
    recovery_input.set_input_files(str(library_path))
    expect(recovery_page.locator('#disc-historical-status')).to_contain_text('Đối chiếu ngày '+source_day)
    expect(recovery_page.locator('#disc-historical-content')).to_contain_text('door towel rack')
    expect(recovery_input).to_be_hidden()
    restored_source_url=base+'api/discovery-workspaces/'+original_workspace_id
    assert recovery_page.request.get(restored_source_url).json()==original_workspace
    assert recovery_page.request.delete(restored_source_url,headers={'Origin':base.rstrip('/')}).ok
    recovery_page.close()
    transfer_file_input=reopened_history.locator('#disc-workspace-file')
    reopened_history.once('dialog',lambda dialog:dialog.dismiss())
    transfer_file_input.set_input_files(str(library_path))
    expect(reopened_history.locator('#disc-workspace-status')).to_have_text('Đã hủy nhập thư viện.')
    expect(saved_workspaces).to_be_hidden()
    for added,duplicates in [(1,0),(0,1)]:
        reopened_history.once('dialog',lambda dialog:dialog.accept())
        transfer_file_input.set_input_files(str(library_path))
        expect(reopened_history.locator('#disc-workspace-status')).to_have_text(f'Đã nhập {added} phiên. Có {duplicates} bản trùng.')
        expect(saved_workspaces.locator('option')).to_have_count(1)
    find_source.click()
    expect(source_case.locator('#op-discovery-saved-status')).to_contain_text('1 phiên khớp')
    expect(reopened_history.locator('#picked')).to_contain_text('door towel rack')
    previous_id=saved_workspaces.input_value()
    assert previous_id==original_workspace_id
    change=archive['workspaces'][0]['workspace']
    comparison_month=(datetime.now(timezone.utc).date().replace(day=1)-timedelta(days=1)).strftime('%Y-%m')
    revised_workspace={**change,'manual':[],'selected':None,'compared':[],
        'reports':[{**change['reports'][0],'period':[comparison_month,comparison_month],
            'rows':[{'keyword':'wall mounted towel shelf','monthlyVolume':110,'competitionCode':1}]}]}
    next_save=datetime.now(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z')
    added=reopened_history.request.post(base+'api/discovery-workspaces/transfer',headers={'Origin':base.rstrip('/')},
        data={'schema':archive['schema'],'workspaces':[{'savedAt':next_save,'workspace':revised_workspace}]})
    assert added.ok and added.json()['added']==1
    reopened_history.locator('#disc-workspace-refresh').click()
    expect(saved_workspaces.locator('option')).to_have_count(2)
    expect(saved_workspaces).to_have_value(previous_id)
    workspace_search=reopened_history.get_by_role('searchbox',name='Tìm theo ngách hoặc nguồn')
    workspace_search.fill('slím keyword planner')
    expect(reopened_history.locator('#disc-workspace-count')).to_have_text('2 / 2 phiên khớp')
    expect(reopened_history.locator('#disc-workspace-meta')).to_contain_text('Keyword Planner')
    workspace_search.fill('ngách không tồn tại')
    expect(reopened_history.locator('#disc-workspace-count')).to_have_text('Không có phiên khớp bộ lọc.')
    expect(saved_workspaces).to_be_hidden()
    expect(reopened_history.locator('#disc-workspace-export')).to_be_enabled()
    reopened_history.get_by_role('button',name='Xóa bộ lọc',exact=True).click()
    expect(workspace_search).to_be_focused()
    reopened_history.get_by_role('checkbox',name='Chỉ phiên có ghi nhận kiểm chứng').check()
    expect(reopened_history.locator('#disc-workspace-count')).to_have_text('1 / 2 phiên khớp')
    expect(saved_workspaces).to_have_value(previous_id)
    with reopened_history.expect_download() as full_library:
        reopened_history.locator('#disc-workspace-export').click()
    full_path=Path(data)/'discovery-library-full.json'
    full_library.value.save_as(full_path)
    assert len(json.loads(full_path.read_text(encoding='utf-8'))['workspaces'])==2
    with reopened_history.expect_download() as chosen_workspace:
        reopened_history.get_by_role('button',name='Tải bản sao phiên này',exact=True).click()
    chosen_path=Path(data)/'discovery-library-selected.json'
    chosen_workspace.value.save_as(chosen_path)
    assert json.loads(chosen_path.read_text(encoding='utf-8'))==archive
    expect(reopened_history.locator('#disc-workspace-compare-choice option')).to_have_count(1)
    reopened_history.locator('#disc-workspace-compare').click()
    workspace_diff=reopened_history.locator('#disc-workspace-diff')
    expect(workspace_diff).to_be_focused()
    expect(workspace_diff).to_contain_text('Mỗi bản được tính theo ngày lưu')
    expect(workspace_diff).to_contain_text('1 xuất hiện')
    expect(workspace_diff).to_contain_text('wall mounted towel shelf')
    expect(workspace_diff).to_contain_text('door towel rack')
    expect(workspace_diff).to_contain_text('Ghi nhận kiểm chứng · 1 → 0')
    candidate_diff_search=workspace_diff.get_by_role('searchbox',name='Tìm ứng viên trong bảng so sánh')
    candidate_diff_filter=workspace_diff.get_by_label('Loại thay đổi')
    candidate_diff_filter.select_option('removed')
    expect(workspace_diff.get_by_role('rowheader',name='wall mounted towel shelf Xuất hiện')).to_have_count(0)
    expect(workspace_diff.get_by_role('rowheader',name='door towel rack Rời kết quả')).to_be_visible()
    candidate_diff_filter.select_option('all')
    candidate_diff_search.fill('wáll shélf')
    expect(workspace_diff.get_by_role('status').filter(has_text='Hiện 1/')).to_be_visible()
    expect(workspace_diff.get_by_role('rowheader',name='door towel rack Rời kết quả')).to_have_count(0)
    shelf_summary=workspace_diff.get_by_label('Xem dữ kiện thay đổi của wall mounted towel shelf',exact=True)
    shelf_summary.click()
    shelf_diff=shelf_summary.locator('..')
    expect(shelf_diff).to_contain_text('Bản cũ · —')
    expect(shelf_diff).to_contain_text('110 lượt/tháng')
    expect(shelf_diff.get_by_role('link',name='Mở ứng viên trong bản cũ')).to_have_count(0)
    with reopened_history.expect_popup() as historical_candidate:
        shelf_diff.get_by_role('link',name='Xem bản mới tại ngày lưu',exact=True).click()
    saved_date_candidate=historical_candidate.value
    expect(saved_date_candidate.locator('#disc-historical-status')).to_contain_text('Đối chiếu ngày '+next_save[:10])
    expect(saved_date_candidate.locator('#disc-historical-content')).to_contain_text('110/tháng')
    expect(saved_date_candidate.locator('#disc-historical-manual')).to_be_hidden()
    with saved_date_candidate.expect_popup() as historical_draft:
        saved_date_candidate.get_by_role('button',name='Mở hồ sơ nháp từ ngày này',exact=True).click()
    drafted_at_date=historical_draft.value
    expect(drafted_at_date.locator('[data-field="title"]')).to_have_value('wall mounted towel shelf')
    expect(drafted_at_date.locator('#op-discovery-context')).to_contain_text('Sàng lọc ngày '+next_save[:10])
    expect(drafted_at_date.locator('#op-discovery-rows')).to_contain_text('110/tháng')
    expect(drafted_at_date.locator('#op-discovery-saved-find')).to_be_hidden()
    back_to_source=drafted_at_date.get_by_role('link',name='Mở phiên Discovery gốc tại ngày '+next_save[:10],exact=True)
    with drafted_at_date.expect_popup() as historical_roundtrip:
        back_to_source.click()
    returned_source=historical_roundtrip.value
    expect(returned_source.locator('#disc-historical-status')).to_contain_text('Đối chiếu ngày '+next_save[:10])
    expect(returned_source.locator('#disc-historical-content')).to_contain_text('110/tháng')
    returned_source.close()
    drafted_at_date.close()
    saved_date_candidate.close()
    candidate_diff_search.fill('door towel rack')
    old_summary=workspace_diff.get_by_label('Xem dữ kiện thay đổi của door towel rack',exact=True)
    old_summary.click()
    with reopened_history.expect_popup() as old_candidate_at_save:
        old_summary.locator('..').get_by_role('link',name='Xem bản cũ tại ngày lưu',exact=True).click()
    old_at_save=old_candidate_at_save.value
    historical_manual=old_at_save.locator('#disc-historical-manual')
    historical_manual.locator('summary').click()
    expect(historical_manual.get_by_role('link',name='Mở nguồn')).to_have_attribute('href','https://market.example/sold/towel-rack')
    expect(historical_manual).to_contain_text('Đang dùng để đánh giá.')
    old_at_save.close()
    candidate_diff_search.fill('wáll shélf')
    with reopened_history.expect_popup() as candidate_tab:
        shelf_diff.get_by_role('link',name='Mở ứng viên trong bản mới').click()
    opened_candidate=candidate_tab.value
    expect(opened_candidate.locator('#picked')).to_contain_text('wall mounted towel shelf')
    expect(opened_candidate.locator('#discovery-evidence-title')).to_be_focused()
    expect(opened_candidate.locator('#discovery-keyword-rows')).to_contain_text('110/tháng')
    assert opened_candidate.evaluate('window.opener===null')
    opened_candidate.close()
    with reopened_history.expect_popup() as created_from_archive:
        shelf_diff.get_by_role('button',name='Tạo hồ sơ từ bản mới cho wall mounted towel shelf',exact=True).click()
    archive_draft=created_from_archive.value
    expect(archive_draft.locator('[data-field="title"]')).to_have_value('wall mounted towel shelf')
    expect(archive_draft.locator('#op-discovery-context')).to_contain_text('Sàng lọc ngày '+next_save[:10])
    expect(archive_draft.locator('#op-discovery-rows')).to_contain_text('110/tháng')
    expect(archive_draft.locator('#op-discovery-saved-find')).to_be_hidden()
    expect(shelf_diff.locator('.disc-workspace-draft-status')).to_contain_text('Đã mở hồ sơ nháp')
    archive_draft.locator('#op-save').click()
    expect(archive_draft.locator('#op-status')).to_contain_text('Đã lưu bản 1')
    archive_draft.reload()
    persistent_link=archive_draft.get_by_role('link',name='Mở phiên Discovery gốc tại ngày '+next_save[:10],exact=True)
    expect(persistent_link).to_be_visible()
    assert 'workspace='+reopened_history.locator('#disc-workspace-compare-choice').input_value() in persistent_link.get_attribute('href')
    archive_draft.locator('#op-discovery-saved-find').click()
    expect(archive_draft.locator('#op-discovery-saved-status')).to_contain_text('1 phiên khớp')
    assert 'workspace='+reopened_history.locator('#disc-workspace-compare-choice').input_value() in archive_draft.locator('#op-discovery-saved-list a').get_attribute('href')
    archive_draft.locator('#op-discovery-remove').click()
    archive_draft.locator('#op-save').click()
    expect(archive_draft.locator('#op-status')).to_contain_text('Đã lưu bản 2')
    archive_draft.reload()
    archived_evidence=archive_draft.locator('#op-discovery-history')
    archived_evidence.locator(':scope > summary').click()
    with archive_draft.expect_popup() as archived_source_return:
        archived_evidence.get_by_role('link',name='Mở phiên Discovery gốc tại ngày '+next_save[:10],exact=True).click()
    source_from_history=archived_source_return.value
    expect(source_from_history.locator('#disc-historical-status')).to_contain_text('Đối chiếu ngày '+next_save[:10])
    expect(source_from_history.locator('#disc-historical-content')).to_contain_text('110/tháng')
    source_from_history.close()
    archive_draft.close()
    expect(reopened_history.locator('#picked')).to_contain_text('door towel rack')
    expect(reopened_history.locator('#manual-count')).to_contain_text('1 ghi nhận')
    reopened_history.get_by_role('checkbox',name='Chỉ phiên có ghi nhận kiểm chứng').uncheck()
    saved_workspaces.select_option(index=0)
    expect(workspace_diff).to_be_hidden()
    source_case.close()
    assert not large_calls and reopened_history.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    reopened_history.close()

    assert not errors,errors
    chromium.close()
print('PASS: mobile discovery, tab restore, reusable Planner reports and CSV, opportunity handoff, SKU creation and Marketing provenance')
