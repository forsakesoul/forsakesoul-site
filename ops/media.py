"""Publish verified assets into a private Standard R2 bucket. Run after the build."""
import base64
import hashlib
import json
import mimetypes
import os
import re
import sys
from xml.etree import ElementTree
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BUCKET = 'forsakesoul-media'
ENDPOINT = 'https://2572718110e532b270361607a29763cb.r2.cloudflarestorage.com'
ROOT = Path('dist')
POINTER = 'active.json'


def sha(data):
    return hashlib.sha256(data).hexdigest()


def plan():
    files = {}
    catalog = json.loads(Path('src/catalog.json').read_text())
    for item in catalog.values():
        for asset in item.get('files', []):
            name = asset['path'].lstrip('/')
            data = (ROOT/name).read_bytes()
            if len(data) != asset['size'] or sha(data) != asset['sha256']:
                raise ValueError(name)
            files[name] = 'packages/' + asset['sha256'] + '/' + Path(name).name
    if len(files) != 8:
        raise ValueError('Expected eight installers')
    for folder in ['films', '_astro', 'social', '']:
        for path in (ROOT/folder).iterdir():
            if path.suffix in {'.jpg', '.png', '.webp', '.svg', '.mp4'} and path.is_file():
                name = path.relative_to(ROOT).as_posix()
                files[name] = 'assets/' + name
    return files


def mirror_assets():
    # Regional mirrors refresh atomically from Pages, bypassing the media Worker.
    required = {'mark.svg', 'stack.svg', 'share.png'}
    for loc in ElementTree.parse(ROOT/'sitemap.xml').findall('{*}url/{*}loc'):
        page = ROOT/loc.text.removeprefix('https://forsakesoul.cc/')/'index.html'
        required.update(re.findall(r'/_astro/[a-zA-Z0-9_.-]+', page.read_text()))
    return {name.lstrip('/') for name in required}


def publish(s3, mode, *, pages=False):
    files = plan() if mode == 'stage' else json.loads(os.environ['R2_PACKAGES'])
    if mode != 'stage' and (len(files) != 8 or any(
        not k.startswith('downloads/files/') or not v.startswith('packages/') or
        Path(k).name != Path(v).name for k,v in files.items()
    )):
        raise ValueError('Unexpected packages')
    existing = {o['Key']: o['ETag'].strip('"')
                for page in s3.get_paginator('list_objects_v2').paginate(Bucket=BUCKET)
                for o in page.get('Contents', [])}

    def put(key, data, kind):
        digest = hashlib.md5(data, usedforsecurity=False)
        if existing.get(key) == digest.hexdigest():
            return
        result = s3.put_object(Bucket=BUCKET, Key=key, Body=data, ContentType=kind,
                               ContentMD5=base64.b64encode(digest.digest()).decode(),
                               Metadata={'sha256': sha(data)})
        if result['ETag'].strip('"') != digest.hexdigest():
            raise ValueError('Upload mismatch: ' + key)
        print('Verified', key.split('/')[-1], flush=True)

    def upload(name):
        kind = mimetypes.guess_type(name)[0] or 'application/octet-stream'
        put(files[name], (ROOT/name).read_bytes(), kind)

    if mode == 'stage':
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(upload, files))
        if pages:
            routes = json.loads(Path('ops/wrangler.json').read_text())['routes']
            for name in files.keys() - mirror_assets():
                url = 'forsakesoul.cc/' + name
                if any(url == r['pattern'] or (r['pattern'].endswith('*') and
                       url.startswith(r['pattern'][:-1])) for r in routes):
                    (ROOT/name).unlink()
        packages = {k:v for k,v in files.items() if k.startswith('downloads/files/')}
        if os.getenv('GITHUB_OUTPUT'):
            with open(os.environ['GITHUB_OUTPUT'], 'a') as out:
                print('packages='+json.dumps(packages, sort_keys=True),file=out)
    elif mode == 'activate':
        if not set(files.values()).issubset(existing):
            raise ValueError('Incomplete upload')
        # A single strongly consistent pointer selects all eight installers together.
        put(POINTER, json.dumps(files,sort_keys=True).encode(), 'application/json')
    elif mode == 'prune':
        active = json.loads(s3.get_object(Bucket=BUCKET,Key=POINTER)['Body'].read())
        if active != files:
            raise ValueError('Active release changed')
        for key in existing:
            if key.startswith('packages/') and key not in active.values():
                s3.delete_object(Bucket=BUCKET, Key=key)
    else:
        raise ValueError(mode)
    print(mode, len(files), 'assets')


if __name__ == '__main__':
    import boto3
    from botocore.config import Config
    client = boto3.client('s3', endpoint_url=ENDPOINT, region_name='auto',
                          config=Config(retries={'max_attempts':5},request_checksum_calculation='when_required'))
    publish(client, sys.argv[1], pages=sys.argv[2:] == ['--pages'])
