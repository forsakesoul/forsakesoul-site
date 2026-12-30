import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const packages = {
  palmhelm: { mac: 'Palmhelm.dmg' },
  RouteCheck: { arm: 'RouteCheck-arm64.dmg', intel: 'RouteCheck-amd64.dmg' },
  nakama: { arm: 'nakama-darwin-arm64.tar.gz', intel: 'nakama-darwin-amd64.tar.gz' },
  'leek-desktop': {
    arm: 'Probelet-{version}-macos-apple-silicon.dmg',
    intel: 'Probelet-{version}-macos-intel.dmg',
    windows: 'Probelet-{version}-windows-x64.zip',
  },
};

export function hasInstallers(repo) {
  return Object.hasOwn(packages, repo);
}

export function targets(repo, tag) {
  if (!/^v[0-9][a-zA-Z0-9_.+-]{0,63}$/.test(tag)) throw Error('Invalid version for ' + repo);
  const version = tag.slice(1);
  return Object.entries(packages[repo]).map(([platform, pattern]) => {
    const name = pattern.replace('{version}', version);
    // Keep bookmarks stable while preserving the upstream filename on download.
    const path = '/downloads/files/' + pattern.replace('-{version}', '');
    return { platform, name, path };
  });
}

export function installers(repo, release) {
  if (release.draft || release.prerelease) throw Error('Expected a stable version for ' + repo);
  return targets(repo, release.tag_name).map(target => {
    const asset = release.assets.find(a => a.name === target.name);
    if (!asset || asset.state !== 'uploaded' || !/^sha256:[a-f0-9]{64}$/.test(asset.digest)
        || !Number.isSafeInteger(asset.size) || asset.size <= 0 || asset.size > 50 * 1024 * 1024
        || !Number.isSafeInteger(asset.id)) throw Error('Invalid or missing installer: ' + target.name);
    return { ...target, id: asset.id, size: asset.size, sha256: asset.digest.slice(7) };
  });
}

export function verify(file, bytes) {
  if (bytes.length !== file.size || createHash('sha256').update(bytes).digest('hex') !== file.sha256)
    throw Error('Installer verification failed: ' + file.name);
}

if (import.meta.main) {
  const { default: catalog } = await import('../src/catalog.json', { with: { type: 'json' } });
  for (const repo of Object.keys(packages)) {
    const { version, files } = catalog[repo];
    for (const target of targets(repo, version)) {
      const file = files.find(f => f.platform === target.platform);
      if (!file || file.name !== target.name || file.path !== target.path
          || !Number.isSafeInteger(file.id)) throw Error('Unexpected installer in ' + repo);
      const bytes = execFileSync('gh', ['api', '-H', 'Accept: application/octet-stream',
        'repos/forsakesoul/' + repo + '/releases/assets/' + file.id],
        { timeout: 120000, maxBuffer: file.size + 1 });
      verify(file, bytes);
      const path = join('dist', file.path);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, bytes, { flag: 'wx' });
      console.log('Verified', file.name);
    }
  }
}
