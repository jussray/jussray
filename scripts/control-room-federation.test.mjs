import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
const file = p => new URL('../'+p, import.meta.url);
const read = p => readFileSync(file(p),'utf8');
const manifest = JSON.parse(read('.control-room/repository.manifest.json'));
test('Juss & Co federation stays scoped to its own public site', () => {
  assert.equal(manifest.projectId,'juss-and-co');
  assert.deepEqual(manifest.repository,{provider:'github',identifier:'jussray/jussray',defaultBranch:'main'});
  assert.equal(manifest.buildAssist.enabled,false);
  for(const key of ['unapproved outcome stories','private portfolio operations','personal or child identifiers','unpublished business information']) assert.ok(manifest.privacy.forbiddenData.includes(key));
});
test('federated source verification cannot imply production provider readback', () => {
  const workflow = read('.github/workflows/site-proof.yml');
  assert.deepEqual(manifest.verification.requiredSignals,[{id:'site-browser-proof',name:'Juss & Co Site Browser Proof',required:true}]);
  assert.ok(workflow.includes('name: Juss & Co Site Browser Proof'));
  assert.ok(workflow.includes('node --test scripts/control-room-federation.test.mjs'));
  for(const c of manifest.capabilities){
    for(const p of c.evidencePaths) assert.ok(statSync(file(p)).isFile(),p);
    for(const u of c.usageAssertions??[]){assert.ok(c.evidencePaths.includes(u.path));assert.ok(read(u.path).includes(u.marker),u.id);}
  }
  assert.equal(manifest.capabilities.find(c=>c.id==='provider-readback-proof').status,'planned');
  assert.ok(read('.github/workflows/provider-site-proof.yml').includes('Verify public production via Cloudflare Browser Rendering'));
});
