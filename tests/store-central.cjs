'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const loader = fs.readFileSync(path.join(root, 'my_store_loader.js'), 'utf8');
const runtime = fs.readFileSync(path.join(root, 'my_store_runtime.js'), 'utf8');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'live_catalog.json'), 'utf8'));
// Keep the test independent of the last scheduled GitHub Actions run.
catalog.meta.last_checked_at = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
for(const entry of Object.values(catalog.meta.verification||{}))entry.checked_at=catalog.meta.last_checked_at;

assert.ok(!loader.includes('api.github.com'), 'bootstrap must never call GitHub API');
assert.ok(!runtime.includes('api.github.com'), 'runtime must never call GitHub API');
assert.ok(catalog.meta.last_checked_at, 'catalog must carry central verification timestamp');

function loadBootScenario({failCatalog=false, stale=false}={}) {
  const requests=[], alerts=[], storage={}, expected=catalog.meta.tracked['My Store'];
  const browser = {appready:true};
  const doc = {
    createElement() { return {src:'',onload:null,onerror:null,parentNode:null}; },
    head:{appendChild(script){
      const sha = script.src.match(/@([a-f0-9]{40})\//)?.[1] ||
        script.src.match(/store\/([a-f0-9]{40})\//)?.[1];
      assert.ok(sha, 'loaded runtime must be SHA-pinned');
      browser.__AlexgoodStoreRuntime = {sha,version:expected.version,ready:true};
      browser.__AlexgoodStoreBootReady(browser.__AlexgoodStoreRuntime);
      script.onload();
    }}
  };
  const lampa = {
    Storage:{get:(k,d)=>Object.hasOwn(storage,k)?storage[k]:d,
      set:(k,v)=>{storage[k]=v;}},
    Noty:{show:msg=>alerts.push(msg)},
    Reguest:function(){this.silent=(url,ok,fail)=>{
      requests.push(url);
      if(url.includes('live_catalog.json')){
        if(failCatalog)return fail('offline');
        const data=JSON.parse(JSON.stringify(catalog));
        if(stale)data.meta.last_checked_at='2000-01-01T00:00:00Z';
        return ok(data);
      }
      if(url.includes('my_store_release.json'))return ok({
        runtime:{sha:expected.sha,path:'my_store_runtime.js',version:expected.version}
      });
      throw new Error('Unexpected bootstrap URL: '+url);
    }}
  };
  vm.runInNewContext(loader,{window:browser,document:doc,Lampa:lampa,console,setTimeout:()=>1});
  assert.equal(browser.AlexgoodStoreBootstrap.state.status,'ready');
  assert.equal(browser.AlexgoodStoreBootstrap.state.sha,expected.sha);
  assert.ok(storage.alexgood321_store_boot_last_good_v1);
  assert.ok(requests.every(url=>!url.includes('api.github.com')));
  return {requests,source:browser.AlexgoodStoreBootstrap.state.source,ready:browser.AlexgoodStoreBootstrap.state.status};
}

const fresh=loadBootScenario();
assert.equal(fresh.source,'central-catalog');
const fallback=loadBootScenario({failCatalog:true});
assert.equal(fallback.source,'release-manifest');
const outdated=loadBootScenario({stale:true});
assert.equal(outdated.source,'release-manifest','ancient metadata must not become a new boot candidate');

function loadRuntimeAutoUpdate(installedVersion='1.7.2', expectedUpdate=true) {
  const origin=runtime.lastIndexOf('})();');
  assert.ok(origin>0);
  const injected=runtime.slice(0,origin)+
    'window.__qa={load:loadLive,periodic:periodicCatalogCheck};'+runtime.slice(origin);
  const requests=[], saved=[];
  const installed=[{
    url:'https://cdn.jsdelivr.net/gh/Alexgood321/lampa-hdrezka@1111111111111111111111111111111111111111/rezka.js',
    name:'HDREZKA',status:1
  }];
  const storage={
    alexgood321_auto_own_v1:true,
    alexgood321_installed_version_cache_v1:{
      [installed[0].url]:{version:installedVersion,time:Date.now()}
    }
  };
  let persisted=JSON.stringify(installed);
  const app={
    Reguest:function(){this.silent=(url,success,fail)=>{
      requests.push(url);assert.ok(url.includes('live_catalog.json'));success(catalog);
    }},
    Plugins:{get:()=>installed,save:()=>{saved.push(installed[0].url);persisted=JSON.stringify(installed);},loaded:()=>[]},
    Storage:{get:(k,d)=>Object.hasOwn(storage,k)?storage[k]:d,
      set:(k,v)=>{storage[k]=v;},value:k=>k==='plugins'?persisted:Object.hasOwn(storage,k)?JSON.stringify(storage[k]):''},
    Noty:{show(){}},Listener:{follow(){}}
  };
  const browser={appready:false};
  vm.runInNewContext(injected,{
    window:browser,Lampa:app,document:{},console,
    setTimeout:()=>1,clearTimeout(){},setInterval:()=>1
  });
  let callback;
  browser.__qa.load((url,applied)=>{callback={url,applied};},true,true);
  assert.ok(callback.url.includes('live_catalog.json'));
  if (expectedUpdate) {
    assert.ok(callback.applied.includes('HDREZKA'));
    assert.equal(installed[0].url,catalog.meta.tracked.HDREZKA.link);
    assert.equal(saved.length,1);
    assert.ok(storage.alexgood321_device_history_v1);
  } else {
    assert.equal(callback.applied.length,0);
    assert.equal(saved.length,0);
    assert.ok(installed[0].url.includes('@11111111111111111111'));
  }
  assert.ok(requests.every(url=>!url.includes('api.github.com')));
  return requests.length;
}
const runtimeRequests=loadRuntimeAutoUpdate('1.7.2',true);
loadRuntimeAutoUpdate(catalog.meta.tracked.HDREZKA.version,false);
console.log('PASS centralized My Store: fresh/stale/fallback bootstrap, 0 client REST calls, automatic URL replacement; runtime catalog requests='+runtimeRequests);


// The real periodic path must recover even when a transport never calls
// either callback. Use a controllable clock, not the real network.
function pollScenario() {
  const end=runtime.lastIndexOf('})();');
  const code=runtime.slice(0,end)+
    'window.qa={poll:periodicCatalogCheck,busy:function(){return catalogRefreshBusy;},current:function(){return LIVE_META["SURS Pro"]&&LIVE_META["SURS Pro"].version;}};'+runtime.slice(end);
  const old={sha:'a'.repeat(40),version:'4.0.28'};
  const latest={repo:'Alexgood321/lampa-plugins',path:'surs.js',owned:true,
    sha:'b'.repeat(40),version:'4.0.29',link:'https://cdn.jsdelivr.net/gh/Alexgood321/lampa-plugins@'+'b'.repeat(40)+'/surs.js'};
  const item={url:'https://cdn.jsdelivr.net/gh/Alexgood321/lampa-plugins@'+old.sha+'/surs.js',status:1};
  const data={results:[{title:'Мои',results:[{name:'SURS Pro',link:latest.link,version:latest.version}]}],
    meta:{tracked:{'SURS Pro':latest},history:{'SURS Pro':[old,latest]},last_checked_at:new Date().toISOString()}};
  const requests=[],alerts=[],saves=[],timers=new Map(),storage={alexgood321_auto_own_v1:true};
  let timerID=0,mode='hang',failStorage=false,persisted=JSON.stringify([item]);
  const win={appready:false,LampaShelfManager:{version:old.version}};
  const doc={hidden:false};
  const app={
    Reguest:function(){this.silent=(url,ok,fail)=>{
      requests.push({url,ok,fail});
      if(mode==='throw')throw Error('transport failed');
      if(mode==='hang')return;
      if(mode==='fallback'&&url.includes('raw.githubusercontent.com'))return fail('offline');
      const value=JSON.parse(JSON.stringify(data));
      if(mode==='stale')value.meta.last_checked_at='2000-01-01T00:00:00Z';
      ok(value);
    }},
    Storage:{get:(k,d)=>Object.hasOwn(storage,k)?storage[k]:d,
      set:(k,v)=>{if(failStorage&&k.includes('device'))throw Error('disk full');storage[k]=v;},
      value:k=>k==='plugins'?persisted:Object.hasOwn(storage,k)?JSON.stringify(storage[k]):''},
    Plugins:{get:()=>[item],loaded:()=>[],save:()=>{saves.push(item.url);persisted=JSON.stringify([item]);}},
    Player:{opened:()=>false},Listener:{follow(){}},Noty:{show:m=>alerts.push(m)}
  };
  vm.runInNewContext(code,{window:win,document:doc,Lampa:app,console,
    Date,Math,Uint8Array,setTimeout(fn,ms){timers.set(++timerID,{fn,ms});return timerID;},
    clearTimeout(id){timers.delete(id);},setInterval(){}});
  function expire(){
    const entry=[...timers.entries()].find(([,t])=>t.ms===8000);
    assert.ok(entry,'bounded timeout must be scheduled');
    timers.delete(entry[0]);entry[1].fn();
  }
  return {q:win.qa,requests,alerts,saves,timers,storage,item,data,doc,expire,
    mode(v){mode=v;},failStorage(v){failStorage=v;}};
}
{
  const x=pollScenario();
  x.q.poll();assert.equal(x.requests.length,1);assert.equal(x.q.busy(),true);
  x.expire();assert.equal(x.requests.length,2);
  x.expire();assert.equal(x.q.busy(),false);
  x.requests[0].ok(x.data);assert.equal(x.q.current(),undefined,'late primary response ignored');
  x.mode('primary');x.q.poll();
  assert.equal(x.q.current(),'4.0.29');assert.equal(x.q.busy(),false);
  assert.equal(x.saves.length,1,'confirmed primary permits opt-in auto-update');
  assert.equal(x.timers.size,0,'successful requests cancel timeout');
}
{
  const x=pollScenario();x.mode('fallback');
  x.q.poll();
  assert.equal(x.q.busy(),false);
  assert.equal(x.q.current(),'4.0.29');
  assert.equal(x.saves.length,0,'fallback cannot automatically replace URLs');
  assert.match(x.alerts[0],/Резервный каталог.*SURS Pro 4\.0\.29/);
  x.q.poll();assert.equal(x.alerts.length,1,'same SHA deduplicated');
  x.mode('primary');x.q.poll();assert.equal(x.saves.length,1);
}
{
  const x=pollScenario();x.mode('primary');x.failStorage(true);
  x.storage.alexgood321_auto_own_v1=false;
  x.q.poll();assert.equal(x.q.busy(),false,'diagnostic write failure must not block polling');
  assert.match(x.alerts[0],/SURS Pro 4\.0\.29/);
  x.failStorage(false);x.q.poll();assert.equal(x.requests.length,2);
}
{
  const x=pollScenario();x.mode('throw');x.q.poll();
  assert.equal(x.requests.length,2);assert.equal(x.q.busy(),false);
  x.mode('primary');x.q.poll();assert.equal(x.saves.length,1);
}
{
  const x=pollScenario();x.mode('stale');x.q.poll();
  assert.equal(x.alerts.length,0);assert.equal(x.saves.length,0);
  assert.equal(x.q.busy(),false);
}
{
  const x=pollScenario();x.doc.hidden=true;x.q.poll();assert.equal(x.requests.length,0);
  x.doc.hidden=false;x.mode('primary');x.q.poll();assert.equal(x.requests.length,1);
}
console.log('PASS polling recovery: silent timeout, late callbacks, fallback read-only, diagnostic failure, transport error, stale guard, foreground');
