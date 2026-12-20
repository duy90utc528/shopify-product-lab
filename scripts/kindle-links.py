"""Optional CLI-only HTML reader. Read one public article or a local snapshot.
Return candidate hrefs to the Node process. Never visit discovered links.
"""
from html.parser import HTMLParser
from http.client import HTTPSConnection
from ipaddress import ip_address
import json
import sys
from urllib.parse import urljoin, urlsplit
from urllib.robotparser import RobotFileParser


class Anchors(HTMLParser):
    def __init__(self):
        super().__init__()
        self.hrefs = []
        self.hidden = []

    def handle_starttag(self, tag, attrs):
        if tag in ("template", "noscript", "textarea", "iframe", "title", "style", "script"):
            self.hidden.append(tag)
        if not self.hidden and tag == "a":
            href = dict(attrs).get("href")
            if href and len(href) <= 4096 and len(self.hrefs) < 5000:
                self.hrefs.append(href)

    def handle_endtag(self, tag):
        if self.hidden and self.hidden[-1] == tag:
            self.hidden.pop()


AGENT = "OneLabKindleLinks"
LIMIT = 4_000_000


def read_public(host, path, *, robots=False, sitemap=False):
    conn = HTTPSConnection(host, timeout=10)
    try:
        conn.connect()
        address = ip_address(conn.sock.getpeername()[0])
        if not address.is_global or address.is_multicast:
            raise ValueError("public_source_required")
        conn.request("GET", path, headers={"User-Agent": AGENT, "Accept-Encoding": "identity"})
        res = conn.getresponse()
        if robots and res.status == 404:
            return ""
        if res.status != 200:
            raise ValueError("source_http_" + str(res.status))
        mime = res.headers.get_content_type()
        if robots and mime != "text/plain":
            raise ValueError("cannot_check_robots")
        if sitemap and mime not in ("application/xml", "text/xml", "text/plain", "application/atom+xml"):
            raise ValueError("xml_required")
        if not robots and not sitemap and mime not in ("text/html", "application/xhtml+xml"):
            raise ValueError("html_required")
        body = res.read(LIMIT + 1)
        if len(body) > LIMIT:
            raise ValueError("html_too_large")
        return body.decode(res.headers.get_content_charset() or "utf-8", errors="replace")
    finally:
        conn.close()


def extract(source, local):
    url = urlsplit(source)
    if url.scheme != "https" or not url.hostname or url.username or url.password or url.port:
        raise ValueError("invalid_source")
    if local:
        data = sys.stdin.buffer.read(LIMIT + 1)
        if len(data) > LIMIT:
            raise ValueError("html_too_large")
        html = data.decode("utf-8-sig", errors="replace")
    else:
        if "amazon" in url.hostname.split(".") or url.hostname in ("amzn.to", "a.co"):
            raise ValueError("external_article_only")
        rules = RobotFileParser()
        rules.parse(read_public(url.hostname, "/robots.txt", robots=True).splitlines())
        if not rules.can_fetch(AGENT, source) or rules.crawl_delay(AGENT):
            raise ValueError("use_permitted_local_snapshot")
        html = read_public(url.hostname, url.path + ("?" + url.query if url.query else ""))
    links = Anchors()
    links.feed(html)
    links.close()
    urls = set()
    for href in links.hrefs:
        try:
            dest = urljoin(source, href.strip())
            if urlsplit(dest).scheme == "https":
                urls.add(dest)
        except ValueError:
            continue
    return sorted(urls)


if __name__ == "__main__":
    try:
        print(json.dumps({"urls": extract(sys.argv[1], "--local" in sys.argv[2:])}))
    except ValueError as exc:
        message = str(exc)
        print(json.dumps({"error": message if message.replace("_", "").isalnum() else "invalid_page"}))
    except Exception:
        print(json.dumps({"error": "source_unavailable"}))
