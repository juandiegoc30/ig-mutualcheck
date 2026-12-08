const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../src/background.js'), 'utf8');

function load({ store = true, stored = {}, check = async () => ({ status: 'no_update' }) } = {}) {
  let message, available, checks = 0;
  const opened = [];
  const runtime = {
    id: 'extension-id',
    getManifest: () => ({ version: '1.1.6', ...(store ? { update_url: 'https://clients2.google.com/service/update2/crx' } : {}) }),
    onMessage: { addListener: (fn) => { message = fn; } },
    onUpdateAvailable: { addListener: (fn) => { available = fn; } },
    requestUpdateCheck: async () => { checks++; return check(); }
  };
  vm.runInNewContext(source, { URL, chrome: {
    runtime,
    storage: { local: { get: async () => stored, set: async (data) => Object.assign(stored, data) } },
    action: { onClicked: { addListener() {} } },
    tabs: { create: async (data) => opened.push(data.url) }
  } });
  const sender = { id: runtime.id, tab: { url: 'https://www.instagram.com/' } };
  return {
    request: (type = 'IFC_GET_UPDATE') => new Promise((resolve) => message({ type }, sender, resolve)),
    message, available, opened, stored, checks: () => checks
  };
}

test('store checks are shared and limited to once per six hours', async () => {
  const app = load();
  await Promise.all([app.request(), app.request()]);
  await app.request();
  assert.equal(app.checks(), 1);
  app.stored.ifcUpdateCheckedAt -= 6 * 60 * 60 * 1000;
  await app.request();
  assert.equal(app.checks(), 2);
});

test('available update persists across service worker restarts', async () => {
  const app = load({ check: async () => ({ status: 'update_available', version: '1.2.0' }) });
  assert.equal((await app.request()).version, '1.2.0');
  const restarted = load({ stored: app.stored });
  assert.equal((await restarted.request()).version, '1.2.0');
  assert.equal(restarted.checks(), 0);
});

test('browser update event stores newer versions, including numeric major changes', async () => {
  const app = load();
  app.available({ version: '1.10.0' });
  assert.equal((await app.request()).version, '1.10.0');
  app.available({ version: '<invalid>' });
  app.available({ version: '1.1.6' });
  assert.equal(app.stored.ifcExtensionUpdate.version, '1.10.0');
});

test('installed, older, and invalid cached versions never prompt for an update', async () => {
  for (const version of ['1.1.6', '1.1.6.0', '1.1.5', '0.9.0', '<script>']) {
    const app = load({ stored: { ifcExtensionUpdate: { version } } });
    assert.equal((await app.request()).version, undefined);
  }
});

test('local installs show manual guidance without a store request', async () => {
  const app = load({ store: false });
  assert.equal((await app.request()).manual, true);
  assert.equal(app.checks(), 0);
});

test('offline and throttled checks remain silent and rate limited', async () => {
  for (const check of [async () => { throw new Error('offline'); }, async () => ({ status: 'throttled' })]) {
    const app = load({ check });
    assert.equal((await app.request()).version, undefined);
    await app.request();
    assert.equal(app.checks(), 1);
  }
});

test('update action opens extension management without reloading the extension', async () => {
  const app = load();
  assert.equal((await app.request('IFC_OPEN_UPDATES')).ok, true);
  assert.deepEqual(app.opened, ['chrome://extensions/?id=extension-id']);
  assert.equal(app.message({ type: 'IFC_OPEN_UPDATES' }, { id: 'other' }, () => assert.fail()), undefined);
  assert.equal(app.opened.length, 1);
});
