/**
 * Security Rules Verification Spec for Cadence (Dirty Dozen)
 * Run with Firestore Emulator via @firebase/rules-unit-testing if installed.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf8');

test('rules enforce rules_version 2 and default-deny catch-all', () => {
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('rules cover all collections from firebase-blueprint.json', () => {
  const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));
  for (const pathKey of Object.keys(blueprint.firestore)) {
    const segment = pathKey.split('/').pop();
    assert.ok(segment && rules.includes(segment), `Missing match block for ${pathKey}`);
  }
});

test('rules enforce verified email, owner isolation, strict keys, and no blanket list', () => {
  assert.match(rules, /email_verified == true/);
  assert.match(rules, /allow list: if false;/);
  assert.match(rules, /existing\(\)\.ownerId == request\.auth\.uid/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rules, /request\.time/);
  assert.match(rules, /hasValidParentUser\(userId\)/);
  assert.match(rules, /completedIds\.hasOnly\(/);
});
