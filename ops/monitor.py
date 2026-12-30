"""Read-only availability checks for the public Pages sites."""
import concurrent.futures
import http.client
import os
import re, base64, hashlib
import ssl
import subprocess
import sys
import time
from pathlib import Path
from xml.etree import ElementTree

ROOT = 'forsakesoul.cc'
SITES = {'': 'Forsakesoul', 'palmhelm.': 'Palmhelm', 'nakama.': 'Nakama',
         'routecheck.': 'RouteCheck', 'probelet.': 'Probelet', 'skills.': 'Awesome Skills', 'www.': None}


def check_scripts(html,policy):
    scripts=re.findall(r'<script>(.*?)</script>',html,re.S)
    if not scripts:
        raise ValueError('missing reader scripts')
    for script in scripts:
        tag="'sha256-"+base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()+"'"
        if tag not in policy or tag not in html:
            raise ValueError('reader script missing from CSP: '+tag)

def release_policy():
    for path in ['/','/projects/','/blog/','/blog/palmhelm/','/docs/','/projects/routecheck/']:
        conn=http.client.HTTPSConnection(ROOT,timeout=15)
        try:
            conn.request('GET',path)
            r=conn.getresponse()
            if r.status!=200:raise ValueError('cannot read edge CSP')
            policy=r.getheader('Content-Security-Policy','')
            if path == '/projects/routecheck/' and ("media-src 'self'" not in policy or 'https://forsakesoul.cc/product-data.json' not in policy):
                raise ValueError('Product media or catalog blocked')
            check_scripts(Path('dist'+path+'index.html').read_text(),policy)
        finally:conn.close()

def check(prefix):
    host = prefix + ROOT
    conn = http.client.HTTPSConnection(host, timeout=12)
    try:
        conn.connect()
        cert = conn.sock.getpeercert()
        seconds = ssl.cert_time_to_seconds(cert['notAfter']) - time.time()
        if seconds < 14 * 86400:
            raise ValueError('TLS certificate expires within 14 days')
        paths = ['/'] if prefix else ['/', '/rss.xml', '/sitemap.xml','/blog/','/blog/palmhelm/','/docs/']
        if prefix=='comments.': paths=['/health','/thread/palmhelm']
        for path in paths:
            conn.request('GET', path, headers={'User-Agent': 'Forsakesoul-Health/1.0'})
            response = conn.getresponse()
            body = response.read(2_000_000).decode('utf-8')
            if prefix == 'www.':
                if response.status not in (301, 308) or response.getheader('Location') != 'https://' + ROOT + '/':
                    raise ValueError('unexpected www redirect')
            elif response.status != 200:
                raise ValueError(f'{path} HTTP {response.status}')
            elif prefix=='comments.':
                if path=='/health' and body!='ready': raise ValueError('notification heartbeat')
                if path!='/health' and not all('/login/'+x+'/palmhelm' in body for x in ['github','google','apple']):
                    raise ValueError('missing sign-in links')
            elif path in ('/blog/','/blog/palmhelm/','/docs/'):
                policy=response.getheader('Content-Security-Policy','')
                check_scripts(body,policy)
                if path=='/blog/palmhelm/' and ('frame-src https://comments.forsakesoul.cc' not in policy or 'id="discussion"' not in body):
                    raise ValueError('missing comment panel')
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


def fallback(target):
    if target == 'GitHub Pages':
        # Pin the public Pages origin while retaining the site's TLS hostname.
        for last in (153, 154, 155, 156):
            result = subprocess.run([
                'curl', '-qfsS', '--max-time', '6', '--max-filesize', '2000000',
                '--resolve', f'{ROOT}:443:185.199.108.{last}', 'https://' + ROOT + '/'
            ], capture_output=True)
            if result.returncode == 0 and b'<h1' in result.stdout and b'Forsakesoul' in result.stdout:
                return 'origin ready'
        raise ValueError('Pages origin unavailable')

    conn = http.client.HTTPSConnection(target + '-site.' + ROOT, timeout=12)
    try:
        conn.request('GET', '/', headers={'X-Site-Fetch': 'mirror-v1'})
        response = conn.getresponse()
        body = response.read(2000000)
        if (target == 'beijing' and response.status == 503 and not body
                and response.getheader('Cache-Control') == 'no-store'):
            print('::warning::Beijing traffic gate closed. Check quota and meter in the local console.')
            return 'traffic gate closed — use Seoul'
        if (response.status != 200 or response.getheader('X-Site-Source') != target + '-v1'
                or b'Forsakesoul' not in body or b'<h1' not in body):
            raise ValueError(f'invalid mirror response (HTTP {response.status})')
        return 'mirror ready'
    finally:
        conn.close()


SITES['comments.']='Comments'

def probe(prefix):
    label = prefix + ROOT if prefix in SITES else prefix
    for delay in [0, 10, 30]:
        time.sleep(delay)
        try:
            note = str(check(prefix)) + ' days' if prefix in SITES else fallback(prefix)
            return label, note, True
        except (OSError, ValueError, http.client.HTTPException, ElementTree.ParseError) as error:
            reason = str(error).splitlines()[0] if str(error) else type(error).__name__
    return label, reason, False


if __name__ == '__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=9) as pool:
        results = list(pool.map(probe, [*SITES, 'beijing', 'seoul', 'GitHub Pages']))
    summary = ['| Host or origin | TLS validity or status | Result |', '|---|---|---|']
    for host, note, ok in results:
        summary.append(f'| {host} | {note} | {"OK" if ok else "FAILED"} |')
    report = '\n'.join(summary) + '\n'
    print(report)
    if 'GITHUB_STEP_SUMMARY' in os.environ:
        with Path(os.environ['GITHUB_STEP_SUMMARY']).open('a') as stream:
            stream.write(report)
    sys.exit(0 if all(row[2] for row in results) else 1)
