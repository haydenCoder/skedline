import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('the deploy workflow runs the test suite and publishes the assembled site', () => {
  const wf = readFileSync(new URL('../../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  for (const marker of ['npm test', 'upload-pages-artifact', 'deploy-pages', 'cp index.html']) {
    assert.ok(wf.includes(marker), 'workflow marker: ' + marker);
  }
});

test('the page mounts the plans panel and the README pins the package version', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  for (const id of ['plans-panel', 'windows-panel', 'elevations-table']) {
    assert.ok(html.includes(id), 'panel id: ' + id);
  }
  const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8');
  assert.ok(readme.includes('prototype ' + pkg['version'] + '.'), 'README pins version ' + pkg['version']);
});
