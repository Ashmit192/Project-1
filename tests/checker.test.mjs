import test from 'node:test';
import assert from 'node:assert/strict';
import {check, checkBatch, csv, types} from '../dist/checker.mjs';

const example = 'L17110MH1973PLC019786';

test('listed company and leading zero in the serial', () => {
  const r = check(example);
  assert.equal(r.valid, true);
  assert.deepEqual([r.entity, r.listing, r.state, r.year, r.type, r.industry, r.registration],
    ['Company','Listed','Maharashtra','1973','Public limited','17110','019786']);
});

test('LLPIN conveys no state, year or stock listing', () => {
  const r = check('  aaa-1234  ');
  assert.equal(r.valid, true);
  assert.equal(r.entity, 'LLP');
  for (const key of ['year','state','listing','type']) assert.equal(r[key],undefined);
});

test('invalid LLPINs get relevant errors', () => {
  for (const [id, pattern] of [
    ['AB1-1234', /letters/], ['AAA1234', /hyphen/], ['AAA–1234', /hyphen/],
    ['aaa-12A4', /4 digits/], ['AAA-12345', /8 characters/], ['L12-1234', /letters/],
    ['AAA-１２３４', /digits/], ['AAA-123', /4 digits/]
  ]) assert.match(check(id).errors.join(' '),pattern,id);
});

test('reports each malformed CIN segment independently', () => {
  const r = check('X17A10ZZ20A0XYZ01A786');
  assert.equal(r.valid,false);
  assert.equal(r.errors.length,6);
  for (const id of ['L17110M11973PLC019786','L17110MH1973PL1019786',example.slice(0,-1),
    example+'0', 'ß17110MH1973PLC019786','L17110MH 1973PLC019786','', 'garbage']) {
    assert.equal(check(id).valid,false,id);
  }
});

test('company classes and the current year', () => {
  for (const code of Object.keys(types)) assert.ok(check('U00001KA2019'+code+'123456').valid);
  assert.equal(check('U00001KA2026PTC000123',2026).listing,'Unlisted');
  assert.match(check('U00001KA2027PTC000123',2026).errors[0],/2027/);
  assert.equal(check('U00001KA0000PTC000123').valid,false);
});

test('registry codes differ from postal abbreviations', () => {
  for (const [code, state] of Object.entries({PN:'Maharashtra',TZ:'Tamil Nadu',OR:'Odisha',
    TG:'Telangana',UR:'Uttarakhand',CT:'Chhattisgarh', DL:'Delhi'})) {
    assert.equal(check(example.replace('MH',code)).state,state);
  }
});

test('blank lines, duplicates, line numbers and case', () => {
  const batch = checkBatch(' \n aaa-1234\r\n\r\nAAA-1234\r' + example.toLowerCase());
  assert.deepEqual(batch.map(r=>r.line),[2,4,5]);
  assert.equal(batch[2].id,example);
  assert.equal(checkBatch('\n  \n').length,0);
});

test('spreadsheet formula prefixes and embedded quotes', () => {
  const output = csv(checkBatch('=1+1\n@SUM(A1)\n"test",x\n'+example));
  assert.ok(output.includes('"\'=1+1"'));
  assert.ok(output.includes('"\'@SUM(A1)"'));
  assert.ok(output.includes('"""test"",x"'));
  assert.ok(output.includes('"019786"'));
});

test('long list and overlong entry', () => {
  const batch = checkBatch(('AAA-0001\n'+example+'\n').repeat(25000)+'X'.repeat(100000));
  assert.equal(batch.length,50001);
  assert.equal(batch.at(-1).valid,false);
  assert.equal(batch[49999].line,50000);
});
