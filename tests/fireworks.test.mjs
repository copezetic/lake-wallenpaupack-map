import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lakeDate,fireworksScheduled} from '../docs/sky.js';

const calendar = JSON.parse(readFileSync(new URL('../docs/events.json',import.meta.url)));
const scheduled = (utc,darkness=1,data=calendar) => fireworksScheduled(lakeDate(new Date(utc)),darkness,data);

test('New Year’s fireworks run after dark through midnight Eastern every year',()=>{
  assert.equal(scheduled('2026-12-31T06:00Z'),false);
  assert.equal(scheduled('2026-12-31T20:00Z',0),false);
  assert.equal(scheduled('2026-12-31T23:00Z'),true);
  assert.equal(scheduled('2027-01-01T04:59Z'),true);
  assert.equal(scheduled('2027-01-01T05:00Z'),true);
  assert.equal(scheduled('2027-01-01T05:59Z'),true);
  assert.equal(scheduled('2027-01-01T06:00Z'),false);
  assert.equal(scheduled('2027-01-01T23:00Z'),false);
  assert.equal(scheduled('2028-01-01T05:15Z'),true);
});
test('July 4, event-specific dates and unavailable calendar data',()=>{
  assert.equal(scheduled('2027-07-05T01:30Z'),true);
  assert.equal(scheduled('2027-07-05T04:01Z'),false);
  const once={events:[{d0:'2027-08-14',fx:'fireworks'}],fireworksDates:[]};
  assert.equal(scheduled('2027-08-15T02:00Z',1,once),true);
  assert.equal(scheduled('2028-08-15T02:00Z',1,once),false);
  assert.equal(scheduled('2027-01-01T05:05Z',1,once),false);
  assert.equal(scheduled('2027-01-01T05:05Z',1,{}),true);
});
