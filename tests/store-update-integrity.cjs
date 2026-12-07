'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');
const runtime=fs.readFileSync(path.join(root,'my_store_runtime.js'),'utf8');
const loader=fs.readFileSync(path.join(root,'my_store_loader.js'),'utf8');
const original=JSON.parse(fs.readFileSync(path.join(root,'live_catalog.json'),'utf8'));
const clone=x=>JSON.parse(JSON.stringify(x));
const end=runtime.lastIndexOf('})();');
const code=runtime.slice(0,end)+
'window.qa={set:function(c,f){LIVE_DATA=c;LIVE_META=c.meta.tracked;LAST_LIVE_URL=(f?CONFIG.fallback:CONFIG.catalog)+"?_test=1";lastLiveLoadAt=Date.now();},'+
'state:updateState,show:showUpdateCenter,replace:replaceInstalled,rollback:rollbackUpdate,auto:updateInstalledAutomatically,'+
'check:loadLive,active:function(){return versionActive},pending:function(){return Object.keys(versionRequests).length},'+
'request:requestVersion,version:isVersionNewer,parse:parseSourceVersion,current:function(n){return LIVE_META[n].version;},recover:recoverLinkTransaction,status:installedStatus};'+runtime.slice(end);
const name='HDREZKA', latest=original.meta.tracked[name];
const prev=original.meta.history[name].filter(x=>x.version!==latest.version).at(-1);
assert.ok(prev);
const oldURL=latest.link.replace(latest.sha,prev.sha);
const backupKey='alexgood321_store_update_backup', journalKey='alexgood321_update_transaction_v1';
function setup(options={}){
  const catalog=clone(original);
  catalog.meta.last_checked_at=new Date().toISOString();
  const installed=clone(options.installed||[{url:oldURL,status:1}]);
  let disk=clone(installed),saves=0,seq=0;
  const timers=new Map(),storage=new Map(),requests=[],menus=[],notices=[];
  const win={appready:false};
  const Lampa={Plugins:{get:()=>installed,save(){saves++;disk=clone(installed);}},
    Storage:{get:(k,d)=>storage.has(k)?storage.get(k):d,set:(k,v)=>{if(options.failKey===k)throw Error('Storage write failure');storage.set(k,clone(v));}},
    Select:{show:m=>menus.push(m)},Noty:{show:m=>notices.push(m)},Listener:{follow(){}},
    Reguest:function(){this.native=(url,ok,fail)=>requests.push({url,ok,fail});
      this.silent=(url,ok,fail)=>{requests.push({url,ok,fail});if(options.response)ok(clone(options.response));};}};
  const doc={};
  vm.runInNewContext(code,{window:win,Lampa,document:doc,console,
    setTimeout(fn,ms){timers.set(++seq,{fn,ms});return seq;},clearTimeout(i){timers.delete(i);},setInterval(){return 1;}});
  win.qa.set(catalog,options.fallback);
  return {q:win.qa,installed,storage,catalog,requests,menus,notices,timers,
    saves:()=>saves,disk:()=>disk,expire(ms){const entry=[...timers].find(x=>x[1].ms===ms);assert.ok(entry);timers.delete(entry[0]);entry[1].fn();}};
}
{
 const e=setup();assert.equal(e.q.state(name).canUpdate,true);
 assert.equal(e.q.version('0.1.0-alpha','0.1.1-alpha'),true);
 assert.equal(e.q.version('1.0.0-beta.2','1.0.0-beta.11'),true);
 assert.equal(e.q.version('1.0.0-rc.1','1.0.0'),true);
 assert.equal(e.q.version('1.0.0','1.0.0-rc.1'),false);
 assert.equal(e.q.parse("var VERSION = '0.1.1-alpha', BASE = 'x';"),'0.1.1-alpha');
}
{
 const e=setup({failKey:backupKey});
 assert.equal(e.q.replace(name,true),false);
 assert.equal(e.saves(),0,'backup must exist before any save');
 assert.equal(e.installed[0].url,oldURL);assert.equal(e.disk()[0].url,oldURL);
}
{
 const e=setup();
 assert.equal(e.q.replace(name,true),true);
 assert.equal(e.q.rollback(),true);
 e.storage.set('alexgood321_store_auto_update',true);
 assert.deepEqual(Array.from(e.q.auto(true)),[]);
 assert.equal(e.installed[0].url,oldURL);
}
{
 const e=setup({fallback:true});
 e.storage.set('alexgood321_store_auto_update',true);
 assert.equal(e.q.replace(name,true),false);
 assert.deepEqual(Array.from(e.q.auto(true)),[]);
}
{
 const e=setup();
 e.catalog.meta.verification={[name]:{status:'retained',checked_at:new Date().toISOString()}};
 e.q.set(e.catalog);
 assert.equal(e.q.replace(name,true),false);
 assert.equal(e.q.state(name).outdated,true);
}
{
 const e=setup({installed:[{url:oldURL,status:1},{url:latest.link,status:1}]});
 assert.equal(e.q.replace(name,true),false,'ambiguous active duplicates cannot be changed');
}
{
 const unknown=latest.link.replace(latest.sha,'f'.repeat(40));
 const e=setup({installed:[{url:unknown,status:1}]});
 e.q.show(false,false);
 const row=e.menus.at(-1).items.find(x=>x.name===name);
 assert.equal(row.canUpdate,false);assert.equal(row.outdated,true);
 assert.equal(e.q.active(),1);
 e.requests[0].ok("var VERSION = '"+prev.version+"';");
 assert.equal(row.canUpdate,true,'open menu state must reconcile after old source arrives');
}
{
 const e=setup({installed:[]});
 e.q.request('https://example.test/a.js');e.q.request('https://example.test/b.js');e.q.request('https://example.test/c.js');
 assert.equal(e.q.active(),2);assert.equal(e.q.pending(),3);
 e.expire(7500);assert.equal(e.q.active(),2);assert.equal(e.requests.length,3);
 e.requests[0].ok("var VERSION = '1.0.0';");
 assert.equal(e.q.active(),2,'late callback cannot release slot twice');
 e.expire(7500);e.expire(7500);assert.equal(e.q.active(),0);assert.equal(e.q.pending(),0);
}
{
 const e=setup();
 e.storage.set(journalKey,{items:[{name,from:oldURL,to:latest.link}]});
 e.installed[0].url=latest.link;
 e.q.recover();
 assert.equal(e.installed[0].url,oldURL);
 assert.equal(e.storage.get(journalKey),null);
}
{
 const older=clone(original);
 older.meta.last_checked_at=new Date().toISOString();
 older.meta.tracked[name]={...older.meta.tracked[name],sha:prev.sha,version:prev.version,link:oldURL};
 const e=setup({response:older});
 e.q.check(()=>{},true);
 assert.equal(e.q.current(name),latest.version,'newer accepted version cannot disappear on older catalog response');
}
{
 const timers=new Map(),scripts=[],requests=[];let seq=0;
 const window={appready:false};
 const document={createElement(){return {};},head:{appendChild(el){scripts.push(el);}}};
 const Lampa={Storage:{get:(k,d)=>d,set(){}},Reguest:function(){this.silent=(url,ok,fail)=>requests.push({url,ok,fail});},Noty:{show(){}}};
 vm.runInNewContext(loader,{window,document,Lampa,console,Date,
   setTimeout(fn,ms){timers.set(++seq,{fn,ms});return seq;},clearTimeout(i){timers.delete(i);}});
 function expire(ms){const entry=[...timers].find(x=>x[1].ms===ms);assert.ok(entry);timers.delete(entry[0]);entry[1].fn();}
 assert.equal(requests.length,1);expire(9000);assert.equal(requests.length,2);
 expire(9000);assert.equal(scripts.length,1);
 expire(12000);assert.equal(scripts.length,2);
 expire(12000);assert.equal(window.AlexgoodStoreBootstrap.state.status,'error');
}
console.log('PASS update integrity: SemVer, backup, rollback, fallback, verification, duplicates, live rows, watchdogs, recovery, stale catalog, loader');
