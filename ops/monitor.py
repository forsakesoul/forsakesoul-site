"""Read-only availability checks for the public Pages sites."""
import concurrent.futures
import http.client
import os
import ssl
import sys
import time
from pathlib import Path
from xml.etree import ElementTree

ROOT = 'forsakesoul.cc'
SITES = {'': 'Forsakesoul', 'palmhelm.': 'Palmhelm', 'nakama.': 'Nakama',
         'routecheck.': 'RouteCheck', 'skills.': 'Awesome Skills', 'www.': None}


def check(prefix):
    host = prefix + ROOT
    conn = http.client.HTTPSConnection(host, timeout=12)
    try:
        conn.connect()
        cert = conn.sock.getpeercert()
        seconds = ssl.cert_time_to_seconds(cert['notAfter']) - time.time()
        if seconds < 14 * 86400:
            raise ValueError('TLS certificate expires within 14 days')
        paths = ['/'] if prefix else ['/', '/rss.xml', '/sitemap.xml']
        for path in paths:
            conn.request('GET', path, headers={'User-Agent': 'Forsakesoul-Health/1.0'})
            response = conn.getresponse()
            body = response.read(2_000_000).decode('utf-8')
            if prefix == 'www.':
                if response.status not in (301, 308) or response.getheader('Location') != 'https://' + ROOT + '/':
                    raise ValueError('unexpected www redirect')
            elif response.status != 200:
                raise ValueError(f'{path} HTTP {response.status}')
            elif path == '/':
                if SITES[prefix] not in body or '<h1' not in body:
                    raise ValueError('unexpected home page')
                if "frame-ancestors 'none'" not in response.getheader('Content-Security-Policy', ''):
                    raise ValueError('missing anti-framing policy')
            elif path == '/rss.xml':
                if ElementTree.fromstring(body).find('channel/item') is None:
                    raise ValueError('empty RSS')
            elif ElementTree.fromstring(body).find('{*}url/{*}loc') is None:
                raise ValueError('empty sitemap')
        return int(seconds // 86400)
    finally:
        conn.close()


def probe(prefix):
    for delay in [0, 10, 30]:
        time.sleep(delay)
        try:
            return prefix + ROOT, str(check(prefix)) + ' days', True
        except (OSError, ValueError, http.client.HTTPException, ElementTree.ParseError) as error:
            reason = str(error).splitlines()[0] if str(error) else type(error).__name__
    return prefix + ROOT, reason, False


if __name__ == '__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        results = list(pool.map(probe, SITES))
    summary = ['| Host | TLS validity or issue | Result |', '|---|---|---|']
    for host, note, ok in results:
        summary.append(f'| {host} | {note} | {"OK" if ok else "FAILED"} |')
    report = '\n'.join(summary) + '\n'
    print(report)
    if 'GITHUB_STEP_SUMMARY' in os.environ:
        with Path(os.environ['GITHUB_STEP_SUMMARY']).open('a') as stream:
            stream.write(report)
    sys.exit(0 if all(row[2] for row in results) else 1)
