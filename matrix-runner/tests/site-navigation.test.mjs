import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const file = name => readFile(new URL('../public/'+name, import.meta.url), 'utf8');

test('core pages share a navigable bilingual shell and an in-flow footer', async () => {
  for (const page of ['index', 'setup', 'help', 'contact', 'legal', 'account']) {
    const html = await file(page+'.html');
    assert.match(html, /<body[^>]*class="[^"]*site-shell/);
    assert.match(html, /<header class="site-chrome">[\s\S]+?<main[^>]*>[\s\S]+?<\/main>[\s\S]*?<footer class="site-end">/);
    assert.match(html, /href="\/setup\.html"[^>]+data-en="Setup"/);
    assert.match(html, /href="\/help\.html"[^>]+data-en="Help"/);
    assert.match(html, /href="\/account\.html"[^>]+data-en="Account"/);
    assert.match(html, /data-lang="ro"/);
    assert.match(html, /data-lang="en"/);
  }
  const css = await file('styles.css');
  assert.match(css, /\.site-shell\s*\{[^}]*min-block-size:\s*100dvh[^}]*display:\s*flex/);
  assert.match(css, /\.site-shell > main\s*\{[^}]*flex:\s*1 0 auto/);
});

test('public guides link to runnable source without exposing the account APK tool', async () => {
  for (const page of ['setup', 'help']) {
    const html = await file(page+'.html');
    assert.doesNotMatch(html, /release-form|href="\/releases(?:\.html)?"/);
    assert.match(html, /data-en=/);
  }
  const setup = await file('setup.html');
  assert.match(setup, /github\.com\/ciobdev\/mobile-android-emulator/);
  assert.match(setup, /github\.com\/ciobdev\/matrixrunner-desktop/);
});

test('homepage funnels visitors to local setup and keeps APK access behind the account', async () => {
  const html = await file('index.html');
  assert.match(html, /href="\/setup\.html" data-local-link data-en="View the setup guide"/);
  assert.match(html, /<h2 id="demo-title">Brew Notes<\/h2>/);
  assert.match(html, /data-en="Sample app"/);
  assert.match(html, /aria-controls="sample-recipe-detail" aria-expanded="false"/);
  assert.match(html, /id="sample-recipe-detail" data-demo-detail hidden/);
  assert.doesNotMatch(html, /href="\/releases|release-form|localhost:|8 GB RAM|<figcaption|<script(?![^>]*\bsrc=)/);
});
