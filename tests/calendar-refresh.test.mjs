import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = name=>readFileSync(new URL('../docs/'+name,import.meta.url),'utf8');
const json = name=>JSON.parse(read(name+'.json'));
test('Restaurant Month has 18 distinct mapped offers with photos and directions',()=>{
  const html=read('guide/restaurant-month.html');
  const cards=[...html.matchAll(/<article id="meal-(\d+)"[^>]*data-x="([-.\d]+)" data-y="([-.\d]+)" data-town="(\w+)">[\s\S]*?<\/article>/g)];
  assert.equal(cards.length,18);
  assert.equal(new Set(cards.map(c=>c[1])).size,18);
  assert.equal(cards.filter(c=>c[4]==='Hawley').length,10);
  assert.equal(cards.filter(c=>c[4]==='Honesdale').length,8);
  const pictures=new Set();
  for(const [html,,x,y] of cards){
    assert(Number.isFinite(+x)&&Number.isFinite(+y));
    assert.match(html,/maps\/dir\/\?api=1&amp;destination=/);
    assert.match(html,/class="cr".*href="https:/);
    pictures.add(html.match(/<img [^>]*src="([^"]+)"/)[1]);
  }
  assert.equal(pictures.size,18);
});
test('Rolling guides and map keys match every Friday through Sunday',()=>{
  let end=json('outings').end;
  const future=Object.values(json('rolling-weekends'));
  assert.equal(future.length,13);
  for(const week of future){
    assert.equal(Date.parse(week.end)-Date.parse(end),604800000);
    assert.equal(new Date(week.end).getUTCDay(),0);
    assert.equal(week.events.length,new Set(week.events.map(e=>e.key)).size);
    for(const event of week.events){
      assert(week.html.includes('id="f-wk-'+event.key+'"'));
      if(event.x!=null)assert(week.html.includes('href="/?outing='+event.key+'"'));
    }
    end=week.end;
  }
});
test('Calendar serves dated concerts, weekly music and images without duplicate bookings',()=>{
  const html=read('guide/events.html'), data=json('calendar');
  const cards=html.match(/<li class="fc"[^>]*>[\s\S]*?<\/li>/g)||[];
  const build=html.match(/Page built (\d{4}-\d\d-\d\d)/)[1];
  assert(html.includes('data-g="music"'));
  for(const gig of json('music').gigs.filter(g=>g.d>=build)){
    const escaped=gig.act.replaceAll('&','&amp;').replaceAll("'","&#x27;");
    const matches=cards.filter(c=>c.includes('data-start="'+gig.d+'"')&&c.includes('data-music="1"')&&c.includes(escaped));
    assert.equal(matches.length,1,gig.act+' '+gig.d);
    assert(data.pictures[gig.act]?.[0]||data.pictures[gig.venue]?.[0],gig.act);
  }
  for(const card of cards){
    const end=card.match(/data-end="([^"]+)"/)?.[1];
    if(end)assert(end>=build);
    assert.match(card,/<img .*?src=/);
  }
});
