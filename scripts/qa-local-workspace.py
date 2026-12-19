"""Exercise the Windows/local launcher in a disposable workspace."""
import argparse
import csv
from contextlib import closing, contextmanager
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
from queue import Empty, Queue
import re
import socket
import sqlite3
import subprocess
from tempfile import TemporaryDirectory, gettempdir
from threading import Thread
from urllib.parse import quote

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
LINK = re.compile(r"Open this session in your browser: (http://127\.0\.0\.1:(\d+)/_local/open#[a-f0-9]{64})")


@contextmanager
def local_workspace(directory, port, keyword, disabled_provider=None):
    env = {**os.environ, "ONELAB_LOCAL_DATA_DIR": str(directory)}
    env.pop("ONELAB_PLANNER_CURL_FILE", None)
    env["YOUTUBE_API_KEY"] = "fake_local_qa_youtube_key"
    env["FASTMOSS_API_KEY"] = "fake_local_qa_fastmoss_key"
    if disabled_provider:
        del env[disabled_provider]
    options = {"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {}
    mock = """const fetchOriginal = globalThis.fetch;
        let youtubeLookups = 0;
        globalThis.fetch = (input, options) => {
            const url = new URL(input);
            if (url.origin === 'https://youtube.googleapis.com' && url.pathname === '/youtube/v3/search') {
                const ok = url.searchParams.get('q') === 'cable storage pouch organizer' &&
                    options.headers['x-goog-api-key'] === 'fake_local_qa_youtube_key';
                if (ok && ++youtubeLookups === 2) return Promise.resolve(Response.json({
                    error: {errors: [{reason: 'quotaExceeded'}]}
                }, {status: 403}));
                return Promise.resolve(Response.json({items: [{id: {videoId: 'abcdefghijk'}, snippet: {
                    title: 'YouTube reference fixture', channelTitle: 'Fixture channel', publishedAt: '2026-11-02T00:00:00Z'
                }}]}, {status: ok ? 200 : 400}));
            }
            if (url.origin === 'https://openapi.fastmoss.com') {
                const q = JSON.parse(options.body);
                if (url.pathname === '/account/quota') {
                    return Promise.resolve(Response.json({code:200,data:{endpoints:[
                        {endpoint:'/product/v1/search',remaining:4},{endpoint:'/video/v1/search',remaining:0}
                    ]}}));
                }
                if (url.pathname === '/product/v1/search') {
                    const ok=q.keywords==='cable storage pouch organizer'&&q.filter.region==='US'&&q.page===1;
                    return Promise.resolve(Response.json({code:0,data:{list:[
                        {product_id:'1732066715342246712',title:'Same name pouch',region:'US',shop:{name:'Shop A'}},
                        {product_id:'1732066715342246713',title:'Same name pouch',region:'US',shop:{name:'Shop B'}}
                    ]}}, {status:ok?200:400}));
                }
                const ok = url.pathname === '/video/v1/search' && q.keywords === 'cable storage pouch organizer' &&
                    q.filter.region === 'US' && options.headers.authorization === 'Bearer fake_local_qa_fastmoss_key';
                return Promise.resolve(Response.json({code:0,data:{list:[{video_id:'7517469614079610199',
                    desc:'FastMoss transient QA marker',region:'US',video_url:'https://www.tiktok.com/@vendor/video/7517469614079610199',
                    comment_count:169,play_count:1942,product_info:[{product_id:'1732066715342246712',region:'US',
                        detail_url:'https://shop.tiktok.com/view/product/1732066715342246712?region=US&tracking=qa-only'}]}]}},
                    {status:ok?200:400}));
            }
            if (url.origin === 'https://ads.google.com' && url.pathname === '/ga/_/AwKeywordPlanner/_/rpc/BatchService/Batch') {
                const parts = JSON.parse(options.body.get('__ar'))['2'].map(part => JSON.parse(part));
                const expected = """ + json.dumps(keyword) + """;
                const matches = parts.length === 2 && parts.every(part => part['2']['2']
                    .find(filter => filter['1'] === 'keyword_seed')['4'][0]['6'] === expected);
                if (!matches || !options.headers.cookie.endsWith('; localqa=updated')) {
                    return Promise.resolve(new Response(null, { status: 400 }));
                }
                return Promise.resolve(new Response(""" + json.dumps(planner_batch(keyword)) + """));
            }
            return fetchOriginal(input, options);
        };"""
    node_flags = ["--import", "data:text/javascript," + quote(mock, safe="")]
    with subprocess.Popen(
        ["node", *node_flags, str(ROOT / "scripts" / "preview-worker.mjs"), "--persistent", "--port", str(port)],
        cwd=ROOT, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        text=True, encoding="utf-8", errors="replace", **options
    ) as process:
        links = Queue()

        def read_output():
            for line in process.stdout:
                match = LINK.fullmatch(line.strip())
                if match and int(match[2]) == port:
                    links.put(match[1])
            links.put(None)

        Thread(target=read_output, daemon=True).start()
        try:
            try:
                link = links.get(timeout=20)
            except Empty:
                raise RuntimeError("OneLab did not open the disposable workspace in time.") from None
            if link is None:
                raise RuntimeError("OneLab exited before opening the disposable workspace.")
            yield link
        finally:
            if process.poll() is None:
                try:
                    process.stdin.write("q\n")
                    process.stdin.flush()
                    process.wait(timeout=10)
                except (OSError, subprocess.TimeoutExpired):
                    process.terminate()
                    process.wait(timeout=10)


def open_session(page, link, base):
    try:
        page.goto(link)
        page.wait_for_url(base)
    except Exception:
        raise RuntimeError("Could not open the local browser session.") from None


def planner_batch(keyword):
    status = {"3": {"1": 0}}
    table = {"1": status, "2": {"1": [{"1": keyword, "1000": 0}]}}
    chart = {"1": status, "2": {}}
    return ")]}'\n" + json.dumps({"2": [json.dumps(table), json.dumps(chart)]})


parser = argparse.ArgumentParser()
parser.add_argument("--chromium", default=os.environ.get("CHROMIUM_EXECUTABLE"))
args = parser.parse_args()
with socket.socket() as probe:
    probe.bind(("127.0.0.1", 0))
    port = probe.getsockname()[1]
base = f"http://127.0.0.1:{port}/"

with TemporaryDirectory(prefix="onelab-local-browser-") as scratch, sync_playwright() as pw:
    temporary = Path(scratch).resolve()
    assert temporary.parent == Path(gettempdir()).resolve()
    browser = pw.chromium.launch(executable_path=args.chromium)
    context = browser.new_context(viewport={"width": 390, "height": 840}, accept_downloads=True)
    original = context.new_page()
    dossier = context.new_page()
    planner = context.new_page()
    reopened = context.new_page()
    social = context.new_page()
    failures = []
    for tab in [original, dossier, planner, reopened, social]:
        tab.on("pageerror", lambda error: failures.append(str(error)))

    keyword = "desk cable holder"
    read_on = datetime.now(timezone.utc).date().isoformat()
    batch = planner_batch(keyword)
    with local_workspace(temporary / "workspace", port, keyword) as link:
        open_session(original, link, base)
        captured = context.new_page()
        captured_requests = []
        captured.on('request', lambda request: captured_requests.append(request.url) if request.method == 'POST' else None)
        source = 'https://www.youtube.com/watch?v=abcdefghijk&tracking=ignore'
        captured.goto(base + 'discovery.html#social=' + quote(source, safe=''))
        capture = captured.locator('#disc-shared-social')
        expect(capture).to_be_visible()
        expect(capture.get_by_role('link')).to_have_attribute('href', 'https://www.youtube.com/watch?v=abcdefghijk')
        expect(capture.locator('#disc-shared-social-attach')).to_be_disabled()
        capture.locator('#disc-shared-social-topic').fill('reusable desk cable holder')
        capture.locator('#disc-shared-social-new').click()
        form = captured.locator('#manual-form')
        expect(form.locator('[name=source]')).to_have_value('https://www.youtube.com/watch?v=abcdefghijk')
        expect(form.locator('[name=verified]')).not_to_be_checked()
        expect(captured.locator('#manual-records > li')).to_have_count(0)
        expect(capture.locator('#disc-shared-social-attach')).to_be_enabled()
        capture.locator('#disc-shared-social-attach').click()
        expect(form.locator('[name=source]')).to_have_value('https://www.youtube.com/watch?v=abcdefghijk')
        selected_target = capture.locator('#disc-shared-social-target').inner_text()
        second_source = 'https://www.reddit.com/comments/1xf1sqt'
        captured.evaluate('window.captureDocument = document')
        captured.goto(base + 'discovery.html#social=' + quote(second_source, safe=''))
        expect(capture.get_by_role('link')).to_have_attribute('href', second_source)
        expect(capture.locator('#disc-shared-social-target')).to_have_text(selected_target)
        expect(form.locator('[name=source]')).to_have_value('https://www.youtube.com/watch?v=abcdefghijk')
        assert captured.evaluate('window.captureDocument === document')
        capture.locator('#disc-shared-social-attach').click()
        expect(form.locator('[name=source]')).to_have_value(second_source)
        expect(form.locator('[name=verified]')).not_to_be_checked()
        expect(captured.locator('#manual-records > li')).to_have_count(0)
        assert not captured_requests
        capture.locator('#disc-shared-social-dismiss').click()
        expect(capture).to_be_hidden()
        assert '#social=' not in captured.url
        captured.goto(base + 'discovery.html#social=' + quote('https://example.org/article', safe=''))
        expect(capture.locator('#disc-shared-social-status')).to_contain_text('Chưa nhận diện')
        expect(capture.locator('#disc-shared-social-actions')).to_be_hidden()
        for creator, video, kind in [('reviewer', '7517469614079610142', 'purchase'),
                                     ('Reviewer', '7517469614079610143', 'demo'),
                                     ('reviewer', '7517469614079610144', 'problem'),
                                     ('another', '7517469614079610145', 'problem')]:
            captured.locator('#disc-record-social').click()
            form.locator('[name=source]').fill(f'https://www.tiktok.com/@{creator}/video/{video}')
            form.locator('[name=buyerSignal]').fill('Readers asked about the fit')
            form.locator('[name=demoIdea]').fill('Fit two cables under the edge')
            form.locator('[name=signalType]').select_option(kind)
            form.locator('[name=independent]').check()
            form.locator('[name=verified]').check()
            form.locator('button[type=submit]').click()
            if kind == 'demo':
                expect(captured.locator('#manual-records > li')).to_have_count(2)
                expect(captured.locator('#disc-sample-gaps-list')).to_contain_text('cùng tài khoản TikTok')
                expect(captured.locator('#candidates')).to_contain_text('Social · Có đầu mối')
        expect(captured.locator('#manual-records > li')).to_have_count(4)
        expect(captured.locator('#candidates')).to_contain_text('Social · Đáng đối chiếu')
        form.locator('[name=kind]').select_option('quote')
        form.locator('[name=date]').fill(read_on)
        form.locator('[name=source]').fill('QA cable holder quote')
        form.locator('[name=validUntil]').fill((datetime.now(timezone.utc).date() + timedelta(days=7)).isoformat())
        for name, value in {'price': 39, 'fees': 7, 'reserve': 4, 'buffer': 3}.items():
            form.locator(f'[name={name}]').fill(str(value))
        quote_preview = captured.locator('#disc-quote-preview')
        expect(quote_preview).to_contain_text('$24.99')
        expect(quote_preview).not_to_contain_text('/đơn')
        expect(captured.locator('#manual-records > li')).to_have_count(4)
        form.locator('[name=landed]').fill('25')
        expect(quote_preview).to_contain_text('$0.00/đơn')
        form.locator('[name=landed]').fill('15')
        expect(quote_preview).to_contain_text('$10.00/đơn')
        form.locator('[name=verified]').check()
        expiry = form.locator('[name=validUntil]')
        expiry.fill((datetime.fromisoformat(read_on).date() - timedelta(days=1)).isoformat())
        form.locator('button[type=submit]').click()
        expect(captured.locator('#notice')).to_contain_text('ngày hiệu lực')
        expect(captured.locator('#manual-records > li')).to_have_count(4)
        expect(form.locator('[name=landed]')).to_have_value('15')
        expiry.fill((datetime.now(timezone.utc).date() + timedelta(days=7)).isoformat())
        form.locator('button[type=submit]').click()
        support_url = 'https://www.tiktok.com/@another/video/7517469614079610145'
        expect(captured.locator('#disc-sample-shortlist-rows').get_by_role(
            'link', name='Xem nguồn đối chiếu độc lập')).to_have_attribute('href', support_url)
        form.locator('[name=kind]').select_option('organic')
        form.locator('[name=date]').fill(read_on)
        form.locator('[name=startDate]').fill((datetime.fromisoformat(read_on).date() - timedelta(days=7)).isoformat())
        form.locator('[name=source]').fill('QA organic counts')
        for key, value in {'orders':12,'refunds':2,'days':3,'creatives':2,'delivered':11,'contribution':61,'unresolved':0}.items():
            form.locator(f'[name={key}]').fill(str(value))
        form.locator('[name=paidOrganic]').check()
        form.locator('[name=verified]').check()
        form.locator('button[type=submit]').click()
        expect(captured.locator('#notice')).to_contain_text('không khớp')
        expect(captured.locator('#manual-records > li')).to_have_count(5)
        expect(form.locator('[name=delivered]')).to_have_value('11')
        captured.locator('#discovery-draft').click()
        evidence = captured.locator('#op-observations [data-key=url]')
        expect(evidence).to_have_count(3)
        assert [evidence.nth(i).input_value() for i in range(3)] == [
            'https://www.tiktok.com/@reviewer/video/7517469614079610142',
            'https://www.tiktok.com/@Reviewer/video/7517469614079610143', support_url
        ]
        captured.close()
        multi = context.new_page()
        multi_lookups = []
        external_share_requests = []
        multi.on("request", lambda r: multi_lookups.append(r.url) if r.method == "POST" and "/api/research/" in r.url else None)
        multi.on("request", lambda r: external_share_requests.append(r.url) if any(
            pattern in r.url for pattern in ("https://vm.tiktok.com/", "/share/r/", "/share/reel/", "/r/cats/s/")) else None)
        multi.goto(base + 'discovery.html')
        multi.locator('#seed').fill('desk cable pouch')
        multi.locator('#disc-social-lead').click()
        multi.locator('#disc-social-link-preview summary').click()
        multi.locator('#disc-social-links').fill(
            'https://youtu.be/abcdefghijk\nhttps://www.youtube.com/watch?v=abcdefghijk&tracking=1\n'
            'https://www.tiktok.com/@demo/video/7517469614079610142\n'
            'https://www.reddit.com/comments/1xf1sqt\nhttps://www.instagram.com/reel/PouchDemo\nhttps://example.org/invalid\n'
            'https://vm.tiktok.com/Example123/?tracking=1\nhttps://www.facebook.com/share/r/Example123/\n'
            'https://www.instagram.com/share/reel/Example123/\nhttps://www.reddit.com/r/cats/s/Example123/'
        )
        multi.get_by_role('button', name='Xem trước link').click()
        preview = multi.locator('#disc-social-link-items')
        expect(preview.locator('li')).to_have_count(8)
        expect(preview.get_by_role('link', name='Mở link chia sẻ')).to_have_count(4)
        expect(preview.get_by_role('button', name='Ghi nhận bài này')).to_have_count(4)
        expect(multi.locator('#disc-social-link-status')).to_contain_text('4 link chia sẻ cần mở')
        expect(multi.locator('#disc-social-link-status')).to_contain_text('1 link trùng')
        expect(multi.locator('#disc-social-link-status')).to_contain_text('1 dòng không nhận diện được')
        expect(multi.locator('#manual-records > li')).to_have_count(0)
        assert not external_share_requests
        playback_urls = []

        def simulated_player(route):
            playback_urls.append(route.request.url)
            route.fulfill(content_type='text/html', body='<p>Playback QA</p>')

        player_pattern = 'https://www.tiktok.com/player/v1/**'
        context.route(player_pattern, simulated_player)
        assert not playback_urls
        expect(multi.locator('#disc-tiktok-player iframe')).to_have_count(0)
        preview.locator('li').filter(has_text='TikTok').get_by_role('button', name='Xem video tại đây').click()
        player = multi.locator('#disc-tiktok-player iframe')
        expect(player).to_have_attribute('src', 'https://www.tiktok.com/player/v1/7517469614079610142?autoplay=0&rel=0')
        expect(multi.frame_locator('#disc-tiktok-player iframe').get_by_text('Playback QA')).to_be_visible()
        expect(multi.locator('#disc-tiktok-original')).to_have_attribute(
            'href', 'https://www.tiktok.com/@demo/video/7517469614079610142'
        )
        multi.frame_locator('#disc-tiktok-player iframe').get_by_text('Playback QA').evaluate(
            """() => parent.postMessage({type:'onPlayerError', 'x-tiktok-player':true}, '*')"""
        )
        expect(multi.locator('#disc-tiktok-status')).to_contain_text('Dùng link bài gốc')
        multi.get_by_role('button', name='Đóng video').click()
        expect(player).to_have_count(0)
        assert len(playback_urls) == 1
        context.unroute(player_pattern, simulated_player)
        for network in ['YouTube', 'TikTok', 'Reddit']:
            item = preview.locator('li').filter(has_text=network).filter(
                has_not=multi.get_by_role('link', name='Mở link chia sẻ')
            )
            item.get_by_role('button', name='Ghi nhận bài này').click()
            intake = multi.locator('#manual-form')
            expect(intake.locator('[name=independent]')).not_to_be_checked()
            intake.locator('[name=buyerSignal]').fill('Separate observation on '+network)
            intake.locator('[name=demoIdea]').fill('Show the pouch holding one cable for '+network)
            intake.locator('[name=verified]').check()
            intake.locator('button[type=submit]').click()
            expect(item).to_contain_text('Đã ghi nhận')
        with multi.expect_response(lambda r: r.url == base + 'api/discovery-workspaces' and r.request.method == 'POST') as batch_saved:
            multi.locator('#disc-workspace-save').click()
        assert batch_saved.value.ok and not multi_lookups
        batch_id = batch_saved.value.json()['id']
        multi.goto(base + 'discovery.html#workspace=' + batch_id)
        multi.reload()
        expect(multi.locator('#manual-records > li')).to_have_count(3)
        expect(multi.locator('#disc-social-link-items > li')).to_have_count(0)
        expect(multi.locator('#disc-tiktok-player iframe')).to_have_count(0)
        multi.locator('#manual-panel > details > summary').click()
        expect(multi.locator('#manual-records').get_by_role('button', name='Xem video tại đây')).to_have_count(1)
        selected_social = multi.locator('#manual-records > li').filter(has_text='Separate observation on YouTube')
        selected_social.get_by_role('button', name='Dùng cảnh này trong Marketing Lab').click()
        expect(multi.locator('#source1')).to_contain_text('Show the pouch holding one cable for YouTube')
        expect(multi.locator('#source1')).not_to_contain_text('Show the pouch holding one cable for Reddit')
        expect(multi.locator('#source1').get_by_role('link', name='Mở bài tham chiếu do người bán ghi')).to_have_attribute(
            'href', 'https://www.youtube.com/watch?v=abcdefghijk'
        )
        multi.close()
        social.goto(base + "discovery.html")
        social_lookups = []
        social.on("request", lambda request: social_lookups.append(request.post_data_json) if request.url == base + "api/research/query" else None)
        social.locator("#seed").fill("cable storage pouch organizer")
        social.locator("#disc-social-lead").click()
        form = social.locator("#manual-form")
        form.locator('[name=source]').fill('https://www.tiktok.com/@example/video/7517469614079610142?tracking=1')
        form.locator('[name=relatedSources]').fill('https://www.instagram.com/reel/abcde/\nhttps://youtu.be/abcdefghijk\nhttps://www.youtube.com/watch?v=abcdefghijk')
        form.locator('[name=buyerSignal]').fill('Questions about pouch size')
        form.locator('[name=demoIdea]').fill('Show two cables in the organizer')
        published_on = (datetime.now(timezone.utc).date() - timedelta(days=7)).isoformat()
        social_read_on = (datetime.now(timezone.utc).date() - timedelta(days=1)).isoformat()
        form.locator('[name=date]').fill(social_read_on)
        form.locator('[name=publishedOn]').fill(published_on)
        form.locator('[name=searchQuery]').fill('organize cables for travel')
        form.locator('[name=geography]').select_option('US')
        form.locator('[name=geographyBasis]').fill('The video mentions delivery in the US')
        form.locator('[name=signalType]').select_option('purchase')
        form.locator('[name=independent]').check()
        form.locator('[name=verified]').check()
        form.locator('button[type=submit]').click()
        records = social.locator('#manual-records > li')
        expect(records).to_have_count(1)
        expect(records.locator('a')).to_have_count(3)
        expect(records).to_contain_text('Hỏi mua cụ thể')
        expect(social.locator('#candidates')).to_contain_text('Social · Có đầu mối')
        assert social_lookups == []
        records.get_by_role('button', name='Sửa ghi nhận').click()
        form.locator('[name=buyerSignal]').fill('Questions about pouch size and price')
        form.locator('button[type=submit]').click()
        expect(records).to_contain_text('Questions about pouch size and price')
        social.locator('#disc-youtube summary').click()
        social.locator('#disc-youtube-search').click()
        expect(social.locator('#disc-youtube-results')).to_contain_text('YouTube reference fixture')
        expect(social.locator('#disc-youtube-scope')).to_contain_text('cable storage pouch organizer')
        expect(social.locator('#disc-youtube-scope')).to_contain_text('Có thể xem ở Mỹ')
        social.locator('#disc-youtube-results').get_by_role('button',name='Mở ghi nhận đã có').click()
        expect(form.locator('[name=source]')).to_have_value('https://www.tiktok.com/@example/video/7517469614079610142')
        expect(form.locator('[name=relatedSources]')).to_have_value(re.compile('youtube.com/watch'))
        expect(form.locator('[name=searchQuery]')).to_have_value('organize cables for travel')
        expect(form.locator('[name=publishedOn]')).to_have_value(published_on)
        social.locator('#disc-youtube-record').click()
        expect(form.locator('[name=source]')).to_have_value('')
        expect(form.locator('[name=searchQuery]')).to_have_value('cable storage pouch organizer')
        expect(form.locator('[name=verified]')).not_to_be_checked()
        records.get_by_role('button', name='Sửa ghi nhận').click()
        form.locator('button[type=submit]').click()
        expect(social.locator('#disc-youtube-results')).to_contain_text('YouTube reference fixture')
        assert social_lookups == [{'provider': 'youtube', 'keyword': 'cable storage pouch organizer'}]
        # The preview applies the actual three-second YouTube cooldown before reaching the quota fixture.
        social.wait_for_timeout(3100)
        social.locator('#disc-youtube-search').click()
        expect(social.locator('#disc-youtube-status')).to_contain_text('Nguồn báo đã hết quota hoặc credit')
        expect(social.locator('#disc-youtube-results')).to_contain_text('YouTube reference fixture')
        expect(records).to_contain_text('Questions about pouch size and price')
        assert len(social_lookups) == 2
        social.locator('#disc-fastmoss-search').click()
        social.locator('#radar-quota').click()
        expect(social.locator('#radar-quota-status')).to_contain_text('Tìm listing 4 lượt · Tìm video 0 lượt')
        expect(social.locator('#radar-quota-status')).to_contain_text('Video theo listing chưa có số liệu')
        expect(social.locator('#radar-social-confirm')).not_to_be_checked()
        social.locator('#radar-social-confirm').check()
        social.locator('#radar-social-go').click()
        expect(social.locator('#radar-social-results')).to_contain_text('FastMoss transient QA marker')
        expect(social.locator('#radar-social-scope')).to_contain_text('1 video chưa rõ creator')
        listing = social.get_by_role('link', name='Mở listing 1732066715342246712 trên TikTok Shop')
        expect(listing).to_have_attribute('href', 'https://shop.tiktok.com/view/product/1732066715342246712?region=US&local=en')
        transient_values = ('YouTube reference fixture', 'FastMoss transient QA marker', '7517469614079610199', '1732066715342246712',
                            'fake_local_qa_youtube_key', 'fake_local_qa_fastmoss_key')
        with social.expect_response(lambda res: res.request.method == 'POST' and res.url == base + 'api/discovery-workspaces') as saved_social:
            social.locator('#disc-workspace-save').click()
        assert saved_social.value.ok
        social_snapshot_id = saved_social.value.json()['id']
        snapshot = social.request.get(base + 'api/discovery-workspaces/' + social_snapshot_id).json()
        assert all(value not in json.dumps(snapshot) for value in transient_values)
        with social.expect_download() as raw_discovery_download:
            social.locator('#save').click()
        raw_discovery = temporary / 'social-discovery-export.json'
        raw_discovery_download.value.save_as(raw_discovery)
        exported = raw_discovery.read_text(encoding='utf-8-sig')
        assert all(value not in exported for value in transient_values)
        assert json.loads(exported)['manual'][0]['buyerSignal'] == 'Questions about pouch size and price'
        assert len(snapshot['workspace']['manual'][0]['relatedSources']) == 2
        source_record = snapshot['workspace']['manual'][0]
        assert source_record['publishedOn'] == published_on
        assert source_record['searchQuery'] == 'organize cables for travel'
        assert source_record['geography'] == 'US'
        assert source_record['geographyBasis'] == 'The video mentions delivery in the US'
        network_filter = social.locator('#manual-network-filter')
        expect(network_filter.locator('option[value="Instagram"]')).to_have_text('Instagram · 1 ghi nhận')
        expect(network_filter.locator('option[value="YouTube"]')).to_have_text('YouTube · 1 ghi nhận')
        network_filter.select_option('Instagram')
        expect(social.locator('#manual-network-count')).to_have_text('1/1 ghi nhận có link Instagram.')
        expect(social.locator('#manual-records > li')).to_have_count(1)
        expect(social.locator('#manual-records a')).to_have_count(3)
        network_filter.select_option('')
        shared = context.new_page()
        shared_writes = []
        shared.on('request', lambda request: shared_writes.append(request.url) if request.method == 'POST' else None)
        incoming = 'https://www.reddit.com/comments/1xf1sqt'
        shared.goto(base + 'discovery.html#social=' + quote(incoming, safe=''))
        quick_open = shared.locator('#disc-shared-social-open')
        expect(quick_open).to_be_disabled()
        shared.locator('#disc-shared-social-workspace').select_option(social_snapshot_id)
        quick_open.click()
        expect(shared.locator('#picked')).to_contain_text('cable storage pouch organizer')
        expect(shared.locator('#manual-form [name=source]')).to_have_value(incoming)
        expect(shared.locator('#manual-form [name=verified]')).not_to_be_checked()
        duplicate = context.new_page()
        duplicate.on('request', lambda request: shared_writes.append(request.url) if request.method == 'POST' else None)
        duplicate.goto(base + 'discovery.html#social=' + quote(source_record['relatedSources'][0], safe=''))
        duplicate.locator('#disc-shared-social-workspace').select_option(social_snapshot_id)
        duplicate.locator('#disc-shared-social-open').click()
        expect(duplicate.locator('#manual-form [name=source]')).to_have_value(source_record['source'])
        expect(duplicate.locator('#manual-form [name=buyerSignal]')).to_have_value(source_record['buyerSignal'])
        expect(duplicate.locator('#manual-form [name=verified]')).to_be_checked()
        expect(duplicate.locator('#disc-shared-social-status')).to_contain_text('Đã mở ghi nhận cũ')
        assert not shared_writes
        duplicate.close()
        shared.close()
        grouped = context.new_page()
        grouped.on('pageerror', lambda error: failures.append(str(error)))
        grouped.goto(base + 'discovery.html#workspace=' + social_snapshot_id)
        expect(grouped.locator('#picked')).to_contain_text('cable storage pouch organizer')
        grouped.locator('#disc-record-social').click()
        group_form = grouped.locator('#manual-form')
        group_form.locator('[name=source]').fill('https://www.reddit.com/comments/abc123')
        group_form.locator('[name=buyerSignal]').fill('Storage problem shown in another post of the same clip')
        group_form.locator('[name=demoIdea]').fill('Show the pouch capacity before closing it')
        group_form.locator('[name=signalType]').select_option('problem')
        group_form.locator('[name=independent]').check()
        group_form.locator('[name=verified]').check()
        group_form.locator('button[type=submit]').click()
        grouped_records = grouped.locator('#manual-records > li')
        expect(grouped_records).to_have_count(2)
        expect(grouped.locator('#candidates')).to_contain_text('Social · Đáng đối chiếu')
        international = grouped_records.filter(has_text='Storage problem shown in another post of the same clip')
        international.get_by_role('button', name='Sửa ghi nhận').click()
        group_form.locator('[name=geography]').select_option('outside_us')
        group_form.locator('[name=geographyBasis]').fill('The discussion is based in Ireland')
        group_form.locator('button[type=submit]').click()
        expect(international).to_contain_text('Nguồn ngoài Mỹ, chỉ dùng tham khảo')
        expect(international).to_contain_text('The discussion is based in Ireland')
        expect(grouped.locator('#candidates')).to_contain_text('Social · Có đầu mối')
        international.get_by_role('button', name='Sửa ghi nhận').click()
        group_form.locator('[name=geography]').select_option('unknown')
        group_form.locator('[name=geographyBasis]').fill('')
        group_form.locator('button[type=submit]').click()
        expect(grouped.locator('#candidates')).to_contain_text('Social · Đáng đối chiếu')
        grouped_records.first.get_by_role('button', name='Gộp cùng clip').click()
        grouped.locator('#disc-social-group-target').select_option('1')
        grouped.get_by_role('button', name='Xác nhận cùng clip').click()
        expect(grouped.locator('#candidates')).to_contain_text('Social · Có đầu mối')
        expect(grouped.locator('#disc-sample-shortlist-empty')).to_be_visible()
        expect(grouped_records).to_have_count(2)
        expect(grouped_records.locator('a')).to_have_count(4)
        grouped_notes = ('Questions about pouch size and price', 'Storage problem shown in another post of the same clip')
        for note in grouped_notes:
            expect(grouped.locator('#manual-records')).to_contain_text(note)
        with grouped.expect_response(lambda res: res.request.method == 'POST' and res.url == base + 'api/discovery-workspaces') as saved_group:
            grouped.locator('#disc-workspace-save').click()
        assert saved_group.value.ok
        grouped_snapshot_id = saved_group.value.json()['id']
        grouped_snapshot = grouped.request.get(base + 'api/discovery-workspaces/' + grouped_snapshot_id).json()
        stored_group = grouped_snapshot['workspace']['manual']
        assert stored_group[0]['socialGroup'] == stored_group[1]['socialGroup']
        topic_lookup = context.new_page()
        topic_lookup.on('pageerror', lambda error: failures.append(str(error)))
        topic_lookup.goto(base + 'discovery.html#workspace=' + social_snapshot_id)
        expect(topic_lookup.locator('#picked')).to_contain_text('cable storage pouch organizer')
        topic_calls = []
        prior_month = (datetime.now(timezone.utc).date().replace(day=1) - timedelta(days=1)).strftime('%Y-%m')
        def answer_topic_query(route):
            topic_calls.append(route.request.post_data_json)
            route.fulfill(json={'kind':'google_ads_web_ideas','market':'US','language':'en','network':'GOOGLE_SEARCH',
              'keyword':'cable storage pouch organizer','period':[prior_month,prior_month],
              'rows':[{'keyword':'travel cable organizer bag','monthlyVolume':200,'competitionCode':1},
                      {'keyword':'cable storage pouch organizer','monthlyVolume':19,'competitionCode':2}]},
              headers={'x-onelab-planner-config':'loaded','x-onelab-planner-status':'accepted'})
        topic_lookup.route('**/api/research/query', answer_topic_query)
        topic_lookup.locator('#disc-social-demand').click()
        expect(topic_lookup.locator('#demand-term')).to_have_value('cable storage pouch organizer')
        assert not topic_calls
        topic_lookup.locator('#demand-planner-web').click()
        expect(topic_lookup.locator('#demand-planner-save-topic')).to_be_enabled()
        topic_lookup.locator('#demand-planner-save-topic').click()
        expect(topic_lookup.locator('#discovery-keyword-rows')).to_contain_text('19')
        expect(topic_lookup.locator('#discovery-keyword-rows')).not_to_contain_text('travel cable organizer bag')
        expect(topic_lookup.locator('#manual-records a')).to_have_count(3)
        assert topic_calls == [{'provider':'google_planner_web','keyword':'cable storage pouch organizer'}]
        topic_lookup.close()
        split = context.new_page()
        split.goto(base + 'discovery.html#workspace=' + social_snapshot_id)
        expect(split.locator('#picked')).to_contain_text('cable storage pouch organizer')
        split.locator('#disc-variants summary').click()
        split.locator('#disc-variant-name').fill('hard shell cable organizer pouch')
        split.locator('#disc-variant-submit').click()
        expect(split.locator('#picked')).to_contain_text('hard shell cable organizer pouch')
        expect(split.locator('#manual-records > li')).to_have_count(0)
        split.locator('#disc-variant-name').fill('small hard shell cable organizer pouch')
        split.locator('#disc-variant-rename').click()
        expect(split.locator('#picked')).to_contain_text('small hard shell cable organizer pouch')
        native_searches = []
        def inspect_native_search(route):
            native_searches.append(route.request.url)
            route.fulfill(body='Native search fixture')
        context.route('https://www.tiktok.com/search/video?*', inspect_native_search)
        context.route('https://www.youtube.com/results?*', inspect_native_search)
        split.locator('#disc-social-search summary').click()
        expect(split.locator('#disc-social-search-keyword')).to_have_text('small hard shell cable organizer pouch')
        assert not native_searches
        for platform in ('TikTok','YouTube'):
            with context.expect_page() as native_tab:
                split.locator('#disc-social-search-links').get_by_role('link', name='Tìm trên '+platform).click()
            native_tab.value.wait_for_load_state()
            native_tab.value.close()
        assert native_searches == [
            'https://www.tiktok.com/search/video?q=small+hard+shell+cable+organizer+pouch',
            'https://www.youtube.com/results?search_query=small+hard+shell+cable+organizer+pouch'
        ]
        context.unroute('https://www.tiktok.com/search/video?*', inspect_native_search)
        context.unroute('https://www.youtube.com/results?*', inspect_native_search)
        split_lookups = []
        split.on('request', lambda request: split_lookups.append(request.url) if request.url == base + 'api/research/query' else None)
        split.locator('#disc-variant-demand').click()
        expect(split.locator('#demand-term')).to_have_value('small hard shell cable organizer pouch')
        assert split_lookups == []
        variant_keyword = 'small hard shell cable organizer pouch'
        prior_month = (datetime.now(timezone.utc).date().replace(day=1) - timedelta(days=1)).strftime('%Y-%m')
        variant_response = {'kind':'google_ads_web_ideas','market':'US','language':'en','network':'GOOGLE_SEARCH',
            'keyword':variant_keyword,'period':[prior_month,prior_month],
            'rows':[{'keyword':'related hard shell travel case','monthlyVolume':300,'competitionCode':1},
                    {'keyword':variant_keyword,'monthlyVolume':37,'competitionCode':2}]}
        split.route('**/api/research/query', lambda route: route.fulfill(json=variant_response, headers={
            'x-onelab-planner-config':'loaded','x-onelab-planner-status':'accepted'}))
        split.locator('#demand-planner-web').click()
        expect(split.locator('#demand-planner-save-variant')).to_be_enabled()
        split.locator('#demand-planner-save-variant').click()
        expect(split.locator('#demand-planner-draft-status')).to_contain_text('Đã gắn báo cáo với biến thể')
        expect(split.locator('#discovery-keyword-rows')).to_contain_text('37')
        expect(split.locator('#discovery-keyword-rows')).not_to_contain_text('related hard shell travel case')
        split.locator('#disc-variant-csv').click()
        expect(split.locator('#planner-batch')).to_have_value(variant_keyword)
        split.locator('#planner-batch-file').set_input_files({'name':'Keyword Stats.csv','mimeType':'text/csv',
            'buffer':f'Keyword,Avg. monthly searches\n{variant_keyword},41\nrelated hard shell travel case,300\n'.encode()})
        split.locator('#planner-batch-us').check()
        split.locator('#planner-batch-from').fill(prior_month + '-01')
        split.locator('#planner-batch-to').fill((datetime.now(timezone.utc).date().replace(day=1) - timedelta(days=1)).isoformat())
        split.locator('#planner-batch-variant').click()
        expect(split.locator('#planner-inbox-status')).to_contain_text('Đã gắn đúng dòng CSV')
        expect(split.locator('#discovery-keyword-rows')).to_contain_text('41')
        assert len(split_lookups) == 1
        newer_fixture = {**variant_response, 'rows': [{'keyword':variant_keyword,'monthlyVolume':53,'competitionCode':2}]}
        library_api = base + 'api/planner-reports'
        received_at = datetime.now(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z')
        workspace_headers = {'Origin': base.rstrip('/'), 'x-onelab-workspace-instance': split.evaluate('globalThis.OneLabLocalWorkspace')}
        fixture_response = split.request.post(library_api, headers=workspace_headers, data={
            'capture': {'report': newer_fixture, 'readOn': read_on}, 'receivedAt': received_at})
        assert fixture_response.ok, fixture_response.status
        fixture_id = fixture_response.json()['id']
        split.locator('#disc-planner-library > summary').click()
        split.locator('#disc-planner-library-report').select_option(fixture_id)
        split.locator('#disc-planner-library-variant').click()
        expect(split.locator('#disc-planner-library-status')).to_contain_text('Đã gắn đúng cụm từ báo cáo đã lưu')
        expect(split.locator('#discovery-keyword-rows')).to_contain_text('53')
        assert len(split_lookups) == 1
        assert split.request.delete(library_api + '/' + fixture_id, headers=workspace_headers).ok
        second_variant, third_variant = 'soft cable organizer pouch', 'wide zip cable organizer pouch'
        for variant_name in (second_variant, third_variant):
            split.locator('#candidates [data-candidate="cable-storage-pouch-organizer"]').click()
            if not split.locator('#disc-variants').evaluate('(element) => element.open'):
                split.locator('#disc-variants summary').click()
            split.locator('#disc-variant-name').fill(variant_name)
            split.locator('#disc-variant-submit').click()
        split.locator('#disc-variant-csv-batch').click()
        expect(split.locator('#planner-batch')).to_have_value('\n'.join([variant_keyword, second_variant, third_variant]))
        split.locator('#planner-batch-file').set_input_files({'name':'Keyword Stats.csv','mimeType':'text/csv',
            'buffer':f'Keyword,Avg. monthly searches\n{variant_keyword},\n{second_variant},0\nother unrelated result,500\n'.encode()})
        split.locator('#planner-batch-us').check()
        split.locator('#planner-batch-from').fill(prior_month + '-01')
        split.locator('#planner-batch-to').fill((datetime.now(timezone.utc).date().replace(day=1) - timedelta(days=1)).isoformat())
        batch_rows = split.locator('#planner-batch-variants-rows li')
        expect(batch_rows.filter(has_text=variant_keyword)).to_contain_text('giữ số đã lưu')
        expect(batch_rows.filter(has_text=third_variant)).to_contain_text('chưa có đúng cụm')
        split.locator('#planner-batch-variants').click()
        expect(split.locator('#planner-inbox-status')).to_contain_text('Đã gắn CSV cho 1 biến thể')
        expect(batch_rows.filter(has_text=second_variant)).to_contain_text('Đã có cùng báo cáo')
        assert len(split_lookups) == 1
        split.locator('#candidates [data-candidate="cable-storage-pouch-organizer"]').click()
        split.locator('#manual-panel summary').click()
        split.locator('#manual-records').get_by_role('button', name='Sửa ghi nhận').click()
        form = split.locator('#manual-form')
        form.locator('[name=targetCandidate]').select_option(label='small hard shell cable organizer pouch')
        form.locator('button[type=submit]').click()
        expect(split.locator('#picked')).to_contain_text('small hard shell cable organizer pouch')
        expect(split.locator('#manual-records a')).to_have_count(3)
        expect(split.locator('#disc-variant-remove')).to_be_hidden()
        with split.expect_response(lambda res: res.request.method == 'POST' and res.url == base + 'api/discovery-workspaces') as saved_split:
            split.locator('#disc-workspace-save').click()
        assert saved_split.value.ok
        split_snapshot_id = saved_split.value.json()['id']
        split_snapshot = split.request.get(base + 'api/discovery-workspaces/' + split_snapshot_id).json()['workspace']
        variant = split_snapshot['reports'][0]['variants'][0]
        assert split_snapshot['manual'][0]['candidateId'] == variant['id']
        assert split_snapshot['manual'][0]['independent'] is False
        quote_tab = context.new_page()
        quote_tab.goto(base + 'discovery.html#workspace=' + split_snapshot_id + '&candidate=' + variant['id'])
        expect(quote_tab.locator('#picked')).to_contain_text(variant_keyword)
        quote_tab.locator('#manual-panel summary').click()
        quote_form = quote_tab.locator('#manual-form')
        quote_form.locator('[name=kind]').select_option('quote')
        quote_form.locator('[name=source]').fill('QA hard shell quote')
        quote_form.locator('[name=price]').fill('25')
        quote_form.locator('[name=samplePassed]').check()
        quote_form.locator('[name=verified]').check()
        quote_tab.locator('#candidates [data-candidate="cable-storage-pouch-organizer"]').click()
        expect(quote_form.locator('[name=source]')).to_have_value('')
        expect(quote_form.locator('[name=price]')).to_have_value('')
        expect(quote_form.locator('[name=samplePassed]')).not_to_be_checked()
        expect(quote_form.locator('[name=verified]')).not_to_be_checked()
        quote_form.locator('[name=source]').fill('QA soft pouch quote')
        quote_form.locator('[name=price]').fill('15')
        quote_tab.locator('#candidates [data-candidate="'+variant['id']+'"]').click()
        expect(quote_form.locator('[name=source]')).to_have_value('QA hard shell quote')
        expect(quote_form.locator('[name=price]')).to_have_value('25')
        expect(quote_form.locator('[name=samplePassed]')).to_be_checked()
        expect(quote_form.locator('[name=verified]')).not_to_be_checked()
        quote_tab.reload()
        expect(quote_tab.locator('#picked')).to_contain_text(variant_keyword)
        expect(quote_tab.locator('#manual-records > li')).to_have_count(1)
        quote_tab.close()
        assert variant['parentId'] == 'cable-storage-pouch-organizer'
        assert len(variant['planner']['rows']) == 1 and variant['planner']['rows'][0]['monthlyVolume'] == 53
        saved_variants = {row['name']: row for row in split_snapshot['reports'][0]['variants']}
        assert saved_variants[second_variant]['planner']['rows'] == [{'keyword': second_variant, 'volume': 0}]
        assert 'planner' not in saved_variants[third_variant]
        other_variant = context.new_page()
        other_variant.goto(base + 'discovery.html#workspace=' + split_snapshot_id +
                           '&candidate=cable-storage-pouch-organizer&social=' +
                           quote(source_record['relatedSources'][0], safe=''))
        expect(other_variant.locator('#picked')).to_contain_text('cable storage pouch organizer')
        other_variant.locator('#disc-shared-social-other-records button').filter(
            has_text='small hard shell cable organizer pouch').click()
        expect(other_variant.locator('#picked')).to_contain_text('small hard shell cable organizer pouch')
        expect(other_variant.locator('#manual-form [name=source]')).to_have_value(source_record['source'])
        expect(other_variant.locator('#manual-form [name=buyerSignal]')).to_have_value(source_record['buyerSignal'])
        other_variant.locator('#candidates [data-candidate=cable-storage-pouch-organizer]').click()
        other_variant.locator('#disc-record-social').click()
        form = other_variant.locator('#manual-form')
        records = other_variant.locator('#manual-records > li')
        initial_records = records.count()
        form.locator('[name=source]').fill('https://www.reddit.com/comments/qaalt123')
        form.locator('[name=relatedSources]').fill(source_record['relatedSources'][0])
        form.locator('[name=buyerSignal]').fill('Separate section showing a soft pouch')
        form.locator('[name=demoIdea]').fill('Show the soft pouch alone')
        form.locator('[name=verified]').check()
        overlap = other_variant.locator('#disc-social-variant-overlap')
        expect(overlap).to_contain_text('small hard shell cable organizer pouch')
        form.locator('button[type=submit]').click()
        expect(records).to_have_count(initial_records)
        confirmation = form.locator('[name=confirmVariantOverlap]')
        confirmation.check()
        form.locator('[name=relatedSources]').fill(source_record['source'])
        expect(confirmation).not_to_be_checked()
        confirmation.check()
        form.locator('button[type=submit]').click()
        expect(records).to_have_count(initial_records + 1)
        expect(records.filter(has_text='Separate section showing a soft pouch')).to_have_count(1)
        other_variant.close()
        original.get_by_role("button", name="Tự thêm SKU", exact=True).click()
        original.locator('#editor [name="name"]').fill("Persistent local fixture")
        original.locator('#editor [name="sku"]').fill("QA-LOCAL")
        original.locator("#editor button.primary").click()
        expect(original.locator("#sync")).to_contain_text("Đã lưu trên máy")
        original.goto(base + "#video")
        original.locator('[data-action="post"][data-id="a1h1v1"]').click()
        editor = original.locator('#editor')
        editor.locator('[name="hook"]').fill('Cable pouch before and after')
        editor.locator('[name="demo"]').fill('Fit two cables in the pouch')
        editor.locator('[name="date"]').fill(read_on)
        editor.locator('[name="link"]').fill('https://example.org/qa-organic-clip')
        editor.locator('[name="status"]').select_option('Đã đăng')
        editor.locator('button.primary').click()
        expect(editor).to_be_hidden()
        original.goto(base + '#truck')
        original.get_by_role('button', name='Thêm đơn', exact=True).click()
        expect(editor.locator('[name="organicClip"]')).to_be_hidden()
        editor.locator('[name="ref"]').fill('QA-ORGANIC')
        editor.locator('[name="date"]').fill(read_on)
        editor.locator('[name="paid"]').fill('39')
        editor.locator('[name="refunded"]').fill('2.25')
        editor.locator('[name="status"]').select_option('Đã giao')
        editor.locator('[name="orderSource"]').select_option('organic')
        editor.locator('[name="organicClip"]').select_option('a1h1v1')
        editor.locator('button.primary').click()
        expect(original.locator('#order-results')).to_contain_text('Organic · tiktok · a1h1v1')
        expect(original.locator('#sync')).to_contain_text('Đã lưu trên máy')
        original.get_by_role('button', name='Thêm đơn', exact=True).click()
        editor.locator('[name="ref"]').fill('QA-UNKNOWN-SOURCE')
        editor.locator('[name="date"]').fill(read_on)
        editor.locator('[name="paid"]').fill('39')
        editor.locator('[name="status"]').select_option('Đã giao')
        editor.locator('button.primary').click()
        expect(original.locator('#sync')).to_contain_text('Đã lưu trên máy')
        original.goto(base + '#wallet')
        expect(original.locator('#content')).to_contain_text('Organic đã giao, còn tiền thu và đã đối chiếu clip')
        expect(original.locator('#content')).to_contain_text('1/3 đơn')
        expect(original.locator('#content')).to_contain_text('1 đơn đã giao còn tiền thu chưa xác định nguồn')
        original.goto(base + '#chart')
        original.get_by_role('button', name='Mở đối soát', exact=True).click()
        original.locator('#sales-pilot-14').click()
        expect(editor.locator('[name=from]')).to_have_value(original.evaluate('Lab.day(-13)'))
        pilot = original.locator('#sales-organic-pilot')
        expect(pilot).to_contain_text('Mốc pilot organic trong kỳ')
        expect(pilot).to_contain_text('Chưa có số đã đối soát')
        expect(pilot).to_contain_text('1 / 3')
        offers = pilot.locator('details').filter(has_text='Đối chiếu giá và trang bán theo clip')
        expect(pilot).to_contain_text('1 clip thiếu điều kiện bán lúc đăng')
        offers.locator('summary').click()
        expect(offers.locator('tbody tr')).to_contain_text('tiktok · a1h1v1')
        expect(offers.locator('tbody tr')).to_contain_text('Chưa lưu ưu đãi')
        mismatch = pilot.locator('details').filter(has_text='nhóm organic có chênh lệch')
        refund_mismatch = pilot.locator('details').filter(has_text='nhóm organic có số tiền hoàn khác nhau')
        expect(refund_mismatch).to_be_visible()
        mismatch.locator('summary').click()
        expect(mismatch.locator('tbody tr')).to_have_count(1)
        assert mismatch.locator('tbody td').all_text_contents()[:4] == [read_on, 'tiktok', '— / 1', '— / 0']
        pilot.locator('#sales-pilot-returns-closed').check()
        expect(pilot).to_contain_text('Cần thêm dữ liệu')
        row = original.locator('#sales-organic-clips tbody tr')
        expect(row).to_contain_text('tiktok · a1h1v1')
        assert row.locator('td').all_text_contents() == ['tiktok · a1h1v1', '—', '—', '1', '1']
        angle_row = original.locator('#sales-organic-angles tbody tr')
        expect(angle_row).to_contain_text('tiktok · A1')
        assert angle_row.locator('td').all_text_contents()[-5:] == ['—', '—', '—', '1', '1']
        with original.expect_download() as organic_download:
            original.locator('#sales-organic-export').click()
        exported_organic = temporary / 'organic.csv'
        organic_download.value.save_as(exported_organic)
        with exported_organic.open(encoding='utf-8-sig', newline='') as file:
            summary, clip, angle = list(csv.DictReader(file))
        assert [summary['row_type'], clip['row_type'], angle['row_type']] == ['period', 'clip', 'angle']
        assert summary['ledger_paid_unknown_source'] == '1'
        assert summary['marketing_orders_without_clip'] == ''
        assert clip['clip'] == 'a1h1v1' and angle['angle'] == 'A1'
        assert angle['marketing_orders'] == '' and angle['ledger_delivered_with_payment'] == '1'
        mismatch.locator('summary').click()
        mismatch.get_by_role('button', name='Mở sổ đơn', exact=True).click()
        expect(original.locator('#order-date-filter')).to_contain_text('Đơn organic đã thu · tiktok')
        expect(original.locator('#order-results')).to_contain_text('QA-ORGANIC')
        expect(original.locator('#order-results')).not_to_contain_text('QA-UNKNOWN-SOURCE')
        original.reload()
        expect(original.locator('#order-date-filter')).to_contain_text('Đơn organic đã thu · tiktok')
        original.get_by_role('button', name='Mở Đo lường cùng kênh', exact=True).click()
        expect(original.locator('#metric-date-filter')).to_contain_text('Organic · tiktok')
        original.get_by_role('button', name='Quay lại kỳ đối soát', exact=True).click()
        expect(editor.locator('[name=from]')).to_have_value(original.evaluate('Lab.day(-13)'))
        expect(original.locator('#sales-pilot-returns-closed')).not_to_be_checked()
        editor.get_by_role('button', name='Đóng', exact=True).click()
        original.get_by_role('button', name='Ghi số liệu', exact=True).click()
        editor.locator('[name=creative]').select_option('a1h1v2')
        editor.locator('[name=sessions]').fill('10')
        editor.locator('[name=orders]').fill('1')
        editor.locator('[name=revenue]').fill('39')
        editor.locator('[name=refunds]').fill('1')
        editor.locator('[name=cost]').fill('18')
        editor.locator('button.primary').click()
        expect(editor).to_be_hidden()
        original.get_by_role('button', name='Quay lại kỳ đối soát', exact=True).click()
        clip_mismatch = pilot.locator('details').filter(has_text='nhóm organic có chênh lệch')
        clip_mismatch.locator('summary').click()
        assert clip_mismatch.locator('tbody td').all_text_contents()[:4] == [read_on, 'tiktok · a1h1v2', '1 / —', '0 / —']
        refund_mismatch.locator('summary').click()
        expect(refund_mismatch.locator('tbody tr')).to_contain_text('2.25')
        original.locator('#sales-pilot-returns-closed').check()
        with original.expect_download() as pilot_download:
            original.locator('#sales-pilot-export').click()
        exported_pilot = temporary / 'organic-pilot.csv'
        pilot_download.value.save_as(exported_pilot)
        with exported_pilot.open(encoding='utf-8-sig', newline='') as file:
            conclusion, difference, refund, offer = list(csv.DictReader(file))
        assert conclusion['sku'] == 'QA-LOCAL' and conclusion['period_start'] == original.evaluate('Lab.day(-13)')
        assert conclusion['workspace_type'] == 'live' and conclusion['returns_reviewed'] == '1'
        assert conclusion['decision'] == 'needs_data' and conclusion['discrepancy_count'] == '1'
        assert conclusion['organic_clips_missing_offer'] == '1'
        assert (offer['row_type'], offer['clip'], offer['offer_price_usd']) == ('offer_clip', 'a1h1v1', '')
        assert difference['row_type'] == 'difference' and difference['clip'] == 'a1h1v2'
        assert difference['csv_paid_orders'] == '1' and difference['ledger_paid_orders'] == ''
        assert conclusion['refund_discrepancy_count'] == '1'
        assert refund['row_type'] == 'refund_difference' and refund['channel'] == 'tiktok'
        assert (refund['csv_refunds_usd'], refund['ledger_refunds_usd'], refund['refund_difference_usd']) == ('1', '2.25', '-1.25')
        clip_mismatch.locator('summary').click()
        clip_mismatch.get_by_role('button', name='Mở Đo lường', exact=True).click()
        expect(original.locator('#metric-date-filter')).to_contain_text('tiktok · a1h1v2')
        original.get_by_role('button', name='Mở đơn cùng kênh', exact=True).click()
        expect(original.locator('#order-date-filter')).to_contain_text('tiktok · a1h1v2')
        expect(original.locator('#order-results')).not_to_contain_text('QA-ORGANIC')
        original.goto(base + '#video')
        original.get_by_role('button', name='Bổ sung điều kiện bán', exact=True).click()
        recovered_url = ('https://example.org/qa-old-offer?variant=7&utm_source=tiktok&utm_medium=organic_social'
                         '&utm_campaign=us_qa_local_early&utm_content=a1h1v1')
        editor.locator('[name=trackedUrl]').fill(recovered_url.replace('tiktok', 'reels'))
        editor.locator('[name=price]').fill('38.75')
        editor.locator('[name=confirmed]').check()
        editor.locator('button.primary').click()
        expect(editor.locator('#err')).to_contain_text('Link UTM cần khớp')
        editor.locator('[name=trackedUrl]').fill(recovered_url)
        editor.locator('button.primary').click()
        expect(editor).to_be_hidden()
        expect(original.locator('#sync')).to_contain_text('Đã lưu trên máy')
        original.reload()
        original.locator('[data-action=utm][data-id=a1h1v1]').click()
        expect(editor.locator('[name=organic]')).to_have_value(recovered_url)
        expect(editor).to_contain_text('38.75')
        editor.get_by_role('button', name='Đóng', exact=True).click()
        original.goto(base + "#data")
        with original.expect_download() as download:
            original.get_by_role("button", name="Tải bản sao SQLite", exact=True).click()
        snapshot = temporary / "snapshot.sqlite"
        download.value.save_as(snapshot)
        with snapshot.open("rb") as file:
            assert file.read(16) == b"SQLite format 3\x00"
        with closing(sqlite3.connect(snapshot.as_uri()+'?mode=ro', uri=True)) as backup_db:
            stored_social = backup_db.execute('SELECT snapshot FROM discovery_workspaces WHERE workspace_id=?',
                                               (social_snapshot_id,)).fetchone()[0]
            assert json.loads(stored_social)['manual'][0]['source'] == source_record['source']
            sql_snapshot = '\n'.join(backup_db.iterdump())
            assert all(value not in sql_snapshot for value in transient_values)
        original.goto(base + "#search")

        dossier.goto(base + "opportunity.html")
        dossier.locator("#op-new").click()
        title = dossier.locator('[data-field="title"]')
        title.fill("Local case fixture")
        dossier.locator("#op-save").click()
        expect(dossier.locator("#op-status")).to_contain_text("Đã lưu bản 1")
        case_id = dossier.url.split("#case=", 1)[1]
        case_url = base + "api/opportunities/" + case_id

        planner.goto(base)
        lookup_calls=[]
        planner.on("request",lambda request:lookup_calls.append(request.post_data_json) if request.url==base+"api/research/query" else None)
        fixture = json.loads(subprocess.check_output([
            "node", "--input-type=module", "-e",
            "import {plannerWebFixture} from './test-support/planner-web.mjs'; process.stdout.write(plannerWebFixture());"
        ], cwd=ROOT))
        curl = " \\\n".join([
            f"curl '{fixture['url']}'", f"  --data-raw '{fixture['form']}'", f"  -H 'build-version: {fixture['buildVersion']}'",
            f"  -H 'x-framework-xsrf-token: {fixture['xsrf']}'", f"  -H 'Cookie: {fixture['cookie']}'"
        ])
        planner.locator("#home-planner-install-details > summary").click()
        curl_input = planner.locator("#home-planner-curl")
        command = planner.locator("#home-planner-command")
        install_button = planner.locator("#home-planner-install-run")
        install_message = planner.locator("#home-planner-install-message")
        expect(install_button).to_be_disabled()
        curl_input.set_input_files({"name":"response.txt","mimeType":"text/plain","buffer":b")]}'\n{}"})
        install_button.click()
        expect(install_message).to_contain_text("Nội dung vừa nhập là Response")
        assert not (temporary / "workspace" / "planner-capture.txt").exists()
        curl_input.set_input_files({"name":"planner-session.txt","mimeType":"text/plain","buffer":curl.encode()})
        install_button.click()
        expect(install_message).to_contain_text("Đã lưu phiên trên máy")
        expect(planner.locator("#home-planner-run")).to_be_enabled()
        assert (temporary / "workspace" / "planner-capture.txt").read_text(encoding="utf-8")==curl
        assert not lookup_calls
        command.fill(json.dumps([{"name": "fixture", "domain": ".google.com", "value": "fake"}]))
        install_button.click()
        expect(install_message).to_contain_text("Bản xuất cookie thiếu mã xác thực XSRF")
        assert (temporary / "workspace" / "planner-capture.txt").read_text(encoding="utf-8")==curl
        command.fill(curl[:-1] + "; localqa=updated'")
        install_and_lookup=planner.locator("#home-planner-install-query")
        expect(install_and_lookup).to_be_disabled()
        planner.locator("#home-planner-seed").fill(keyword)
        expect(install_and_lookup).to_be_enabled()
        install_and_lookup.click()
        expect(install_message).to_contain_text("Đã lưu phiên và nhận phản hồi từ Google")
        expect(command).to_have_value("")
        expect(planner.locator("#home-planner-status")).to_contain_text("Google đã trả kết quả")
        expect(planner.locator("#home-planner-result-title")).to_contain_text(keyword)
        assert lookup_calls==[{"provider":"google_planner_web","keyword":keyword}]
        planner.locator("#home-planner-batch > summary").click()
        planner.locator("#home-planner-import-seed").fill(keyword)
        planner.locator("#home-planner-import-date").fill(read_on)
        planner.locator("#home-planner-import-scope").check()
        planner.locator("#home-planner-response").fill(batch)
        planner.locator("#home-planner-import-run").click()
        expect(planner.locator("#home-planner-result-title")).to_contain_text(keyword)
        expect(planner.locator("#home-planner-import-message")).to_be_hidden()
        assert lookup_calls==[{"provider":"google_planner_web","keyword":keyword}]

    next_keyword = "reusable cable clips"
    with local_workspace(temporary / "workspace", port, next_keyword) as link:
        open_session(reopened, link, base)
        grouped_reopened = context.new_page()
        grouped_reopened.on('pageerror', lambda error: failures.append(str(error)))
        grouped_reopened.goto(base + 'discovery.html#workspace=' + grouped_snapshot_id)
        expect(grouped_reopened.locator('#candidates')).to_contain_text('Social · Có đầu mối')
        grouped_reopened.locator('#manual-panel > details > summary').click()
        grouped_records = grouped_reopened.locator('#manual-records > li')
        grouped_records.filter(has_text=grouped_notes[1]).get_by_role('button', name='Tách khỏi nhóm clip').click()
        expect(grouped_records.filter(has_text=grouped_notes[1])).to_contain_text('Chưa đối chiếu độc lập')
        expect(grouped_records.get_by_role('button', name='Tách khỏi nhóm clip')).to_have_count(0)
        expect(grouped_records.locator('a')).to_have_count(4)
        for note in grouped_notes:
            expect(grouped_reopened.locator('#manual-records')).to_contain_text(note)
        shortlist_form = grouped_reopened.locator('#manual-form')
        grouped_records.filter(has_text=grouped_notes[1]).get_by_role('button', name='Sửa ghi nhận').click()
        shortlist_form.locator('[name=availability]').select_option('restricted')
        shortlist_form.locator('[name=independent]').check()
        shortlist_form.locator('button[type=submit]').click()
        expect(grouped_records.filter(has_text=grouped_notes[1])).to_contain_text('Bài bị giới hạn quyền xem')
        expect(grouped_reopened.locator('#candidates')).to_contain_text('Social · Có đầu mối')
        grouped_records.filter(has_text=grouped_notes[1]).get_by_role('button', name='Sửa ghi nhận').click()
        shortlist_form.locator('[name=availability]').select_option('available')
        shortlist_form.locator('[name=independent]').check()
        shortlist_form.locator('button[type=submit]').click()
        for source_id in ('extra123', 'extra234'):
            grouped_reopened.locator('#disc-record-social').click()
            shortlist_form.locator('[name=source]').fill('https://www.reddit.com/comments/' + source_id)
            shortlist_form.locator('[name=buyerSignal]').fill('An extra reference about pouch storage')
            shortlist_form.locator('[name=demoIdea]').fill('Check the pouch opening')
            shortlist_form.locator('[name=verified]').check()
            shortlist_form.locator('button[type=submit]').click()
        grouped_reopened.locator('#disc-record-social').click()
        shortlist_form.locator('[name=source]').fill('https://www.facebook.com/watch/?v=123456789&tracking=ignore')
        shortlist_form.locator('[name=buyerSignal]').fill('Clip shows the pouch holding two chargers')
        shortlist_form.locator('[name=demoIdea]').fill('Close the pouch while holding two chargers')
        shortlist_form.locator('[name=signalType]').select_option('demo')
        shortlist_form.locator('[name=verified]').check()
        shortlist_form.locator('button[type=submit]').click()
        sample_gaps = grouped_reopened.locator('#disc-sample-gaps')
        expect(sample_gaps).to_be_visible()
        expect(sample_gaps.locator('li')).to_have_text(['Xin báo giá giao đến khách tại Mỹ còn hiệu lực.'])
        shortlist_form.locator('[name=kind]').select_option('quote')
        shortlist_form.locator('[name=date]').fill(read_on)
        shortlist_form.locator('[name=source]').fill('QA-POUCH-QUOTE')
        shortlist_form.locator('[name=validUntil]').fill((datetime.now(timezone.utc).date() + timedelta(days=7)).isoformat())
        for field, amount in {'price': '30', 'landed': '11', 'fees': '3', 'reserve': '2', 'buffer': '4'}.items():
            shortlist_form.locator(f'[name={field}]').fill(amount)
        shortlist_form.locator('[name=verified]').check()
        shortlist_form.locator('button[type=submit]').click()
        expect(sample_gaps).to_be_hidden()
        shortlist = grouped_reopened.locator('#disc-sample-shortlist-rows')
        expect(shortlist.locator('li')).to_have_count(1)
        expect(shortlist).to_contain_text('10 USD/đơn')
        expect(shortlist).to_contain_text('0 demo độc lập · 1 nguồn có dấu hiệu hỏi mua')
        expect(shortlist).to_contain_text('Google US · chưa đo')
        expect(shortlist).to_contain_text('QA-POUCH-QUOTE')
        expect(shortlist).to_contain_text(grouped_notes[0])
        expect(shortlist).to_contain_text('Close the pouch while holding two chargers')
        demo_url = 'https://www.facebook.com/watch?v=123456789'
        expect(shortlist.get_by_role('link', name='Mở bài demo')).to_have_attribute('href', demo_url)
        shortlist.get_by_role('button', name='Mở hồ sơ ứng viên').click()
        expect(grouped_reopened.locator('#picked')).to_contain_text('cable storage pouch organizer')
        grouped_reopened.locator('#discovery-draft').click()
        expect(grouped_reopened).to_have_url(re.compile(r'opportunity\.html'))
        transferred = grouped_reopened.locator('#op-observations .op-ob')
        expect(transferred).to_have_count(3)
        expect(transferred.nth(0).locator('[data-key=note]')).to_have_value(re.compile(grouped_notes[0]))
        expect(transferred.nth(1).locator('[data-key=note]')).to_have_value(re.compile('Close the pouch while holding two chargers'))
        expect(transferred.nth(1).get_by_role('link', name='Mở nguồn gốc')).to_have_attribute('href', demo_url)
        with grouped_reopened.expect_response(lambda r: r.url.startswith(base + 'api/opportunities/') and
                                              r.request.method == 'PUT') as demo_saved:
            grouped_reopened.locator('#op-save').click()
        assert demo_saved.value.ok
        grouped_reopened.goto(base + 'opportunity.html#case=' + demo_saved.value.json()['id'])
        grouped_reopened.reload()
        expect(transferred.nth(1).locator('[data-key=url]')).to_have_value(demo_url)
        grouped_reopened.close()
        split_reopened = context.new_page()
        split_reopened.goto(base + 'discovery.html#workspace=' + split_snapshot_id)
        expect(split_reopened.locator('#picked')).to_contain_text('small hard shell cable organizer pouch')
        expect(split_reopened.locator('#manual-records a')).to_have_count(3)
        expect(split_reopened.locator('#discovery-keyword-rows')).to_contain_text('53')
        split_reopened.locator('#candidates [data-candidate="cable-storage-pouch-organizer"]').click()
        expect(split_reopened.locator('#manual-records > li')).to_have_count(0)
        expect(split_reopened.locator('#discovery-keyword-rows')).not_to_contain_text('53')
        split_reopened.locator('#disc-record-social').click()
        quick_form = split_reopened.locator('#manual-form')
        quick_form.locator('[name=newVariant]').fill('roll-up cable organizer with straps')
        quick_form.locator('[name=source]').fill('https://www.reddit.com/comments/1xf1sqt')
        quick_form.locator('[name=verified]').check()
        quick_form.locator('button[type=submit]').click()
        expect(split_reopened.locator('#candidates')).not_to_contain_text('roll-up cable organizer with straps')
        quick_form.locator('[name=buyerSignal]').fill('Check fit before calling this the same pouch')
        quick_form.locator('[name=demoIdea]').fill('Show the cable straps unrolling')
        quick_form.locator('button[type=submit]').click()
        expect(split_reopened.locator('#picked')).to_contain_text('roll-up cable organizer with straps')
        expect(split_reopened.locator('#manual-records a')).to_have_attribute('href', 'https://www.reddit.com/comments/1xf1sqt')
        expect(split_reopened.locator('#discovery-keyword-rows')).not_to_contain_text('53')
        with split_reopened.expect_response(lambda r: r.url == base + 'api/discovery-workspaces' and
                                            r.request.method == 'POST') as quick_saved:
            split_reopened.locator('#disc-workspace-save').click()
        assert quick_saved.value.ok
        quick_id = quick_saved.value.json()['id']
        split_reopened.goto(base + 'discovery.html#workspace=' + quick_id)
        split_reopened.reload()
        expect(split_reopened.locator('#picked')).to_contain_text('roll-up cable organizer with straps')
        expect(split_reopened.locator('#manual-records a')).to_have_attribute('href', 'https://www.reddit.com/comments/1xf1sqt')
        social_reopened = context.new_page()
        social_reopened.on('request', lambda request: social_lookups.append(request.post_data_json) if request.url == base + 'api/research/query' else None)
        social_reopened.goto(base + 'discovery.html#workspace=' + social_snapshot_id)
        expect(social_reopened.locator('#manual-records')).to_contain_text('Questions about pouch size and price')
        expect(social_reopened.locator('#manual-records')).to_contain_text(published_on)
        expect(social_reopened.locator('#manual-records')).to_contain_text('organize cables for travel')
        expect(social_reopened.locator('#manual-records')).to_contain_text('The video mentions delivery in the US')
        expect(social_reopened.locator('#manual-records')).to_contain_text('Nguồn độc lập đã đối chiếu')
        expect(social_reopened.locator('#manual-records a')).to_have_count(3)
        expect(social_reopened.locator('#disc-youtube-results li')).to_have_count(0)
        assert len(social_lookups) == 2
        social_reopened.locator('#marketing').click()
        expect(social_reopened).to_have_url(re.compile(r'marketing-lab\.html'))
        expect(social_reopened.locator('#step1')).to_be_visible()
        expect(social_reopened.locator('#source1')).to_contain_text('cable storage pouch organizer')
        expect(social_reopened.locator('#source1')).to_contain_text('Show two cables in the organizer')
        expect(social_reopened.locator('#source1').get_by_role('link', name='Mở bài tham chiếu do người bán ghi')).to_have_attribute(
            'href', 'https://www.tiktok.com/@example/video/7517469614079610142')
        expect(social_reopened.locator('#verified')).not_to_be_checked()
        social_reopened.locator('#steps [data-id="2"]').click()
        expect(social_reopened.locator('#angles .angle').filter(has_text='Show two cables in the organizer')).to_have_count(2)
        with context.expect_page() as creative_handoff:
            social_reopened.locator('#send-experiment').click()
        creative = creative_handoff.value
        creative.on('pageerror', lambda error: failures.append(str(error)))
        expect(creative.locator('.creative-inbox')).to_contain_text('Kế hoạch 12 clip đang chờ')
        creative.get_by_role('button', name=re.compile(r'Xem trước cho ')).click()
        for clip_id in ('a1h2v1', 'a2h1v1'):
            preview_clip = creative.locator('#editor tbody tr').filter(has_text=clip_id)
            expect(preview_clip).to_contain_text('Show two cables in the organizer')
            preview_clip.locator('summary').filter(has_text='Cảnh quay và ghi chú').click()
            expect(preview_clip.get_by_role('link', name='Mở bài social tham chiếu')).to_have_attribute(
                'href', 'https://www.tiktok.com/@example/video/7517469614079610142'
            )
        creative.close()
        social_reopened.goto(base + 'discovery.html#workspace=' + social_snapshot_id)
        social_reopened.locator('#disc-record-social').click()
        demo_form = social_reopened.locator('#manual-form')
        website_demo = 'https://example.org/reviews/cable-pouch'
        demo_form.locator('[name=source]').fill(website_demo)
        demo_form.locator('[name=signalType]').select_option('demo')
        expect(social_reopened.locator('#disc-website-demo-note')).to_be_visible()
        expect(demo_form.locator('[name=independent]')).to_be_disabled()
        demo_form.locator('[name=buyerSignal]').fill('Review shows the pouch loaded with two cables')
        demo_form.locator('[name=demoIdea]').fill('Film the pouch closing with two cables inside')
        demo_form.locator('[name=verified]').check()
        demo_form.locator('button[type=submit]').click()
        website_record = social_reopened.locator('#manual-records > li').filter(has_text='Review shows the pouch')
        with social_reopened.expect_response(lambda r: r.url == base + 'api/discovery-workspaces' and
                                             r.request.method == 'POST') as website_saved:
            social_reopened.locator('#disc-workspace-save').click()
        assert website_saved.value.ok
        website_snapshot_id = website_saved.value.json()['id']
        website_record.get_by_role('button', name='Dùng cảnh này trong Marketing Lab').click()
        expect(social_reopened.locator('#source1').get_by_role('link', name='Mở bài tham chiếu do người bán ghi')).to_have_attribute(
            'href', website_demo)
        expect(social_reopened.locator('#verified')).not_to_be_checked()
        social_reopened.locator('#steps [data-id="2"]').click()
        with context.expect_page() as website_handoff:
            social_reopened.locator('#send-experiment').click()
        website_creative = website_handoff.value
        website_creative.get_by_role('button', name=re.compile(r'Xem trước cho ')).click()
        preview_clip = website_creative.locator('#editor tbody tr').filter(has_text='a1h2v1')
        preview_clip.locator('summary').filter(has_text='Cảnh quay và ghi chú').click()
        expect(preview_clip.get_by_role('link', name='Mở nguồn demo tham chiếu')).to_have_attribute('href', website_demo)
        website_creative.close()
        website_case = context.new_page()
        website_case.goto(base + 'discovery.html#workspace=' + website_snapshot_id)
        website_case.locator('#discovery-draft').click()
        website_observation = website_case.locator('#op-observations .op-ob').filter(has=website_case.locator(f'a[href="{website_demo}"]'))
        expect(website_observation.locator('[data-key=kind]')).to_have_value('context')
        expect(website_observation.locator('[data-key=note]')).to_have_value(re.compile('Film the pouch closing'))
        with website_case.expect_response(lambda r: r.url.startswith(base + 'api/opportunities/') and
                                           r.request.method == 'PUT') as website_case_saved:
            website_case.locator('#op-save').click()
        assert website_case_saved.value.ok and website_case_saved.value.json()['discoverySource']['id'] == website_snapshot_id
        quote_link = website_case.locator('#op-quote-to-discovery')
        expect(quote_link).to_be_hidden()
        for field, value in {'quoteLabel':'QA supplier','supplierSku':'QA-POUCH','variantSpec':'Soft pouch',
                             'quoteDate':datetime.now(timezone.utc).date().isoformat(),'days':'7','price':'29',
                             'fees':'2','returns':'1','handling':'1','quoteUrl':'https://supplier.example.org/pouch'}.items():
            website_case.locator(f'[data-field={field}]').fill(value)
        for field, value in {'zip':'95829','unitPrice':'7.50','orderShip':'2.75','importCost':'0',
                             'proof':'Synthetic quote fixture for one unit'}.items():
            website_case.locator(f'[data-cost={field}]').fill(value)
        website_case.locator('[data-cost=confirmed]').check()
        expect(quote_link).to_be_hidden()
        with website_case.expect_response(lambda r: r.url.startswith(base + 'api/opportunities/') and
                                           r.request.method == 'PUT') as confirmed_quote:
            website_case.locator('#op-save').click()
        assert confirmed_quote.value.ok
        expect(quote_link).to_be_visible()
        with context.expect_page() as transfer_quote:
            quote_link.click()
        quote_page = transfer_quote.value
        quote_form = quote_page.locator('#manual-form')
        expect(quote_form.locator('[name=kind]')).to_have_value('quote')
        expect(quote_page.locator('#disc-quote-origin')).to_contain_text('95829')
        for name, value in {'landed':'10.25','price':'29','fees':'3','reserve':'1','validUntil':'','buffer':'','quoteZip':'95829',
                            'source':'https://supplier.example.org/pouch'}.items():
            expect(quote_form.locator(f'[name={name}]')).to_have_value(value)
        expect(quote_form.locator('[name=verified]')).not_to_be_checked()
        expect(quote_form.locator('[name=samplePassed]')).not_to_be_checked()
        rows = quote_page.request.get(base + 'api/discovery-workspaces/' + website_snapshot_id).json()['workspace']['manual']
        assert not any(row['kind']=='quote' for row in rows)
        quote_form.locator('[name=validUntil]').fill((datetime.now(timezone.utc).date() + timedelta(days=7)).isoformat())
        quote_form.locator('[name=buffer]').fill('2')
        quote_form.locator('[name=verified]').check()
        quote_form.locator('button[type=submit]').click()
        expect(quote_page.locator('#manual-records')).to_contain_text('ZIP 95829')
        with quote_page.expect_response(lambda r: r.url == base + 'api/discovery-workspaces' and
                                        r.request.method == 'POST') as saved_quote_workspace:
            quote_page.locator('#disc-workspace-save').click()
        assert saved_quote_workspace.value.ok
        quote_workspace_id = saved_quote_workspace.value.json()['id']
        quote_page.goto(base + 'discovery.html#workspace=' + quote_workspace_id)
        quote_page.reload()
        expect(quote_page.locator('#manual-records')).to_contain_text('ZIP 95829')
        stored_quote = next(row for row in quote_page.request.get(
            base + 'api/discovery-workspaces/' + quote_workspace_id).json()['workspace']['manual'] if row['kind']=='quote')
        assert stored_quote['quoteZip']=='95829' and stored_quote['landed']==10.25 and not stored_quote['samplePassed']
        stale_quote_url = re.sub(r'quoteRevision=\d+', 'quoteRevision=1', quote_link.get_attribute('href'))
        quote_page.goto(base + stale_quote_url.removeprefix('./'))
        quote_page.reload()
        expect(quote_page.locator('#notice')).to_contain_text('Hồ sơ hoặc biến thể đã đổi')
        expect(quote_form.locator('[name=kind]')).not_to_have_value('quote')
        quote_page.close()
        website_case.close()
        social_reopened.goto(base + 'discovery.html#workspace=' + social_snapshot_id)
        social_reopened.locator('#discovery-draft').click()
        expect(social_reopened.locator('[data-field=title]')).to_have_value('cable storage pouch organizer')
        observations = social_reopened.locator('#op-observations [data-key=url]')
        expect(observations).to_have_count(3)
        primary_observation = social_reopened.locator('#op-observations .op-ob').first
        expect(primary_observation.locator('[data-key=date]')).to_have_value(social_read_on)
        expect(primary_observation.locator('[data-key=note]')).to_have_value(re.compile(
            r'Questions about pouch size and price\s+Cảnh thử mẫu: Show two cables in the organizer'
        ))
        source_link = social_reopened.locator('#op-discovery-draft-source-link')
        expect(source_link).to_be_visible()
        expect(source_link).to_have_attribute('href', re.compile('workspace=' + social_snapshot_id))
        with social_reopened.expect_response(lambda r: r.url.startswith(base + 'api/opportunities/') and
                                             r.request.method == 'PUT') as saved_case:
            social_reopened.locator('#op-save').click()
        assert saved_case.value.ok
        handoff_case = saved_case.value.json()['id']
        social_reopened.goto(base + 'opportunity.html#case=' + handoff_case)
        social_reopened.reload()
        expect(primary_observation.locator('[data-key=note]')).to_have_value(re.compile(r'Show two cables in the organizer'))
        expect(source_link).to_be_visible()
        expect(source_link).to_have_attribute('href', re.compile('candidate=cable-storage-pouch-organizer'))
        with social_reopened.expect_popup() as reopened_source:
            source_link.click()
        expect(reopened_source.value.locator('#picked')).to_contain_text('cable storage pouch organizer')
        reopened_source.value.close()
        expect(reopened.locator("#home-planner-status")).to_contain_text("Đã cấu hình")
        reopened.locator("#home-planner-seed").fill(next_keyword)
        lookup_button = reopened.locator("#home-planner-run")
        expect(lookup_button).to_be_enabled(timeout=15000)
        lookup_button.click()
        expect(reopened.locator("#home-planner-result-title")).to_contain_text(next_keyword)
        expect(reopened.locator("#home-planner-status")).to_contain_text("Google đã trả kết quả")
        expect(reopened.locator("#current")).to_have_value(original.locator("#current").input_value())
        before = reopened.request.get(base + "api/workspace").json()
        assert before["state"]["products"][0]["name"] == "Persistent local fixture"
        saved_order = before["state"]["products"][0]["orders"][0]
        assert (saved_order['orderSource'], saved_order['organicChannel'], saved_order['organicClip']) == ('organic', 'tiktok', 'a1h1v1')

        original.goto(base + "#data")
        original.get_by_role("button", name="Tải bản sao SQLite", exact=True).click()
        expect(original.locator("#toast")).to_contain_text("Mở lại workspace trước khi tải bản sao SQLite")
        original.goto(base + "#search")
        original.locator('[data-action="product"]').click()
        original.locator('#editor [name="buyer"]').fill("Draft saved after reviewing the new session")
        original.locator("#editor button.primary").click()
        expect(original.locator("#issues")).to_contain_text("OneLab trên máy đã mở phiên mới")
        assert reopened.request.get(base + "api/workspace").json() == before
        original.get_by_role("button", name="So sánh và hợp nhất", exact=True).click()
        original.locator("[data-merge-choice]").select_option("mine")
        original.get_by_role("button", name="Xác nhận hợp nhất", exact=True).click()
        expect(original.locator("#sync")).to_contain_text("Đã lưu trên máy")
        after = reopened.request.get(base + "api/workspace").json()
        assert after["revision"] == before["revision"] + 1
        assert after["state"]["products"][0]["buyer"] == "Draft saved after reviewing the new session"

        title.fill("Draft from the earlier session")
        dossier.locator("#op-save").click()
        expect(dossier.locator("#op-status")).to_contain_text("OneLab trên máy đã mở phiên mới")
        expect(title).to_have_value("Draft from the earlier session")
        case = reopened.request.get(case_url).json()
        assert case["revision"] == 1
        assert case["data"]["title"] == "Local case fixture"
        with dossier.expect_download() as download:
            dossier.locator("#op-export").click()
        summary = temporary / "review.json"
        download.value.save_as(summary)
        exported = json.loads(summary.read_text(encoding="utf-8"))
        assert exported["title"] == "Draft from the earlier session"
        assert exported["revision"] is None
        dossier.locator("#op-keep-draft").click()
        expect(dossier.locator("#op-status")).to_contain_text("Đã giữ bản nháp")
        dossier.reload()
        expect(title).to_have_value("Local case fixture")
        expect(dossier.locator("#op-kept-name")).to_have_text("Draft from the earlier session")
        dossier.locator("#op-kept-open").click()
        expect(title).to_have_value("Draft from the earlier session")
        assert reopened.request.get(case_url).json()["revision"] == 1
        dossier.locator("#op-save").click()
        expect(dossier.locator("#op-status")).to_contain_text("Đã lưu bản 2")
        dossier.reload()
        expect(title).to_have_value("Draft from the earlier session")
        expect(dossier.locator("#op-kept-draft")).to_be_hidden()

        title.fill("Draft requiring a new case")
        dossier.locator("#op-observation-add").click()
        incomplete_source = dossier.locator('#op-observations [data-key="note"]')
        incomplete_source.fill("Source to identify after checking similar products")
        dossier.locator("#op-retail-add").click()
        retail_availability = dossier.locator('#op-retail-comparisons [data-key="availability"]')
        retail_availability.select_option("in_stock")
        dossier.locator("#op-keep-draft").click()
        expect(dossier.locator("#op-status")).to_contain_text("Đã giữ bản nháp")
        reopened.goto(base + "opportunity.html#case=" + case_id)
        other_title = reopened.locator('[data-field="title"]')
        expect(other_title).to_have_value("Draft from the earlier session")
        other_title.fill("Newer case already saved")
        reopened.locator("#op-save").click()
        expect(reopened.locator("#op-status")).to_contain_text("Đã lưu bản 3")
        latest = reopened.request.get(case_url).json()

        dossier.reload()
        expect(title).to_have_value("Newer case already saved")
        dossier.locator("#op-kept-open").click()
        expect(dossier.locator("#op-kept-status")).to_contain_text("Bản gốc đã đổi")
        expect(title).to_have_value("Newer case already saved")
        dossier.locator("#op-kept-copy").click()
        expect(title).to_have_value("Draft requiring a new case")
        expect(incomplete_source).to_have_value("Source to identify after checking similar products")
        expect(retail_availability).to_have_value("in_stock")
        dossier.locator("#op-save").click()
        expect(dossier.locator("#op-status")).to_contain_text("Dùng link HTTPS công khai")
        dossier.locator("#op-observations button").click()
        dossier.locator("#op-save").click()
        expect(dossier.locator("#op-status")).to_contain_text("Đã lưu bản 1")
        assert dossier.url.split("#case=", 1)[1] != case_id
        assert reopened.request.get(case_url).json() == latest

        save_report = planner.get_by_role("button", name="Lưu vào thư viện", exact=True)
        library_status = planner.locator("#home-planner-library-status")
        library_url = base + "api/planner-reports"
        save_report.click()
        expect(library_status).to_contain_text("OneLab trên máy đã mở phiên mới")
        expect(planner.locator("#home-planner-result-title")).to_contain_text(keyword)
        assert reopened.request.get(library_url).json()["reports"] == []
        planner.reload()
        expect(planner.locator("#home-planner-result-title")).to_contain_text(keyword)
        save_report.click()
        expect(library_status).to_contain_text("Đã lưu báo cáo vào thư viện")
        assert len(reopened.request.get(library_url).json()["reports"]) == 1
    for disabled, provider, path, payload in [
        ("YOUTUBE_API_KEY", "youtube", "query", {"provider": "youtube", "keyword": "cable storage pouch organizer"}),
        ("FASTMOSS_API_KEY", "fastmoss_radar", "radar", {"feed": "videos", "keyword": "cable storage pouch organizer",
                                                     "acknowledgePaid": True}),
    ]:
        with local_workspace(temporary / "workspace", port, next_keyword, disabled_provider=disabled) as link:
            fallback = context.new_page()
            fallback.on("pageerror", lambda error: failures.append(str(error)))
            open_session(fallback, link, base)
            capabilities = fallback.request.get(base + "api/research/capabilities").json()
            other = "fastmoss_radar" if provider == "youtube" else "youtube"
            assert capabilities[provider] is False and capabilities[other] is True
            disabled_lookup = fallback.request.post(
                base + "api/research/" + path, headers={"Origin": base.rstrip("/")}, data=payload
            )
            assert disabled_lookup.status == 503 and disabled_lookup.json()["error"] == "provider_not_configured"
            lookups = []
            fallback.on("request", lambda request: lookups.append(request.url) if request.method == "POST" and
                        request.url in (base + "api/research/query", base + "api/research/radar") else None)
            fallback.goto(base + "discovery.html#workspace=" + social_snapshot_id)
            expect(fallback.locator("#manual-records")).to_contain_text("Questions about pouch size and price")
            if provider == "youtube":
                expect(fallback.locator("#disc-fastmoss-search")).to_be_visible()
                expect(fallback.locator("#disc-youtube-search")).to_be_disabled()
            else:
                fallback.locator("#disc-youtube summary").click()
                expect(fallback.locator("#disc-youtube-search")).to_be_enabled()
                expect(fallback.locator("#disc-fastmoss-search")).to_be_hidden()
            fallback.locator("#disc-record-social").click()
            manual = fallback.locator("#manual-form")
            manual.locator("[name=source]").fill("https://www.reddit.com/comments/1i3a1l4")
            manual.locator("[name=buyerSignal]").fill("A manually checked public source for fallback QA")
            manual.locator("[name=demoIdea]").fill("Check that this remains a manual observation")
            manual.locator("[name=verified]").check()
            manual.locator("button[type=submit]").click()
            with fallback.expect_response(lambda r: r.url == base + "api/discovery-workspaces" and
                                          r.request.method == "POST") as saved:
                fallback.locator("#disc-workspace-save").click()
            assert saved.value.ok and not lookups, lookups
            result = fallback.request.get(base + "api/discovery-workspaces/" + saved.value.json()["id"]).json()
            assert len(result["workspace"]["manual"]) == 2
            fallback.close()
    assert not failures, failures
    browser.close()

print("PASS: local access, SQLite backup and restart checks for SKU, opportunity drafts and Planner reports")
