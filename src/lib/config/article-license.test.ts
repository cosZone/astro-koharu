import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeArticleLicenseConfig } from './article-license';

test('omitted or disabled article licenses hide the notice', () => {
  assert.equal(normalizeArticleLicenseConfig(undefined), undefined);
  assert.equal(normalizeArticleLicenseConfig({ enabled: false }), undefined);
});

test('a configured license keeps its display name and absolute link', () => {
  assert.deepEqual(normalizeArticleLicenseConfig({ name: ' CC BY-NC-ND 4.0 ', url: 'https://example.com/license' }), {
    name: 'CC BY-NC-ND 4.0',
    url: 'https://example.com/license',
  });
});

test('invalid license configurations fail with actionable errors', () => {
  assert.throws(() => normalizeArticleLicenseConfig([]), /articleLicense must be an object/);
  assert.throws(() => normalizeArticleLicenseConfig({ enabled: 'false' }), /articleLicense.enabled/);
  assert.throws(() => normalizeArticleLicenseConfig({ enabled: true }), /articleLicense.name/);
  assert.throws(() => normalizeArticleLicenseConfig({ name: 'License', url: '/license' }), /articleLicense.url/);
  assert.throws(() => normalizeArticleLicenseConfig({ name: 'License', url: 'file:///license' }), /articleLicense.url/);
});
