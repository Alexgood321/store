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
'state:updateState,report:notifyGitHubCheck,pin:canPinVerifiedRelease,show:showUpdateCenter,replace:replaceInstalled,rollback:rollbackUpdate,auto:updateInstalledAutomatically,'+
'loader:loaderUpdateTarget,updateLoader:updateLoaderLink,plan:getSafeBatchPlan,saveBatch:saveSafeBatch,'+
'check:loadLive,active:function(){return versionActive},pending:function(){return Object.keys(versionRequests).length},'+
'request:requestVersion,version:isVersionNewer,parse:parseSourceVersion,current:function(n){return LIVE_META[n].version;},recover:recoverLinkTransaction,status:installedStatus,recovery:recoveryPending};'+runtime.slice(end);
const name='HDREZKA', latest=original.meta.tracked[name];
const prev=original.meta.history[name].filter(x=>x.version!==latest.version).at(-1);
assert.ok(prev);
const oldURL=latest.link.replace(latest.sha,prev.sha);
const backupKey='alexgood321_store_update_backup', journalKey='alexgood321_update_transaction_v1';
function setup(options={}){
  const catalog=clone(original);
  catalog.meta.last_checked_at=new Date().toISOString();
  for(const entry of Object.values(catalog.meta.verification||{}))entry.checked_at=catalog.meta.last_checked_at;
  const installed=clone(options.installed||[{url:oldURL,status:1}]);
  let disk=clone(installed),saves=0,seq=0;
  const timers=new Map(),storage=new Map(),requests=[],menus=[],notices=[];
  const win={appready:false,localStorage:{getItem:k=>k==='plugins'?JSON.stringify(disk):storage.has(k)?JSON.stringify(storage.get(k)):null}};
  const Lampa={Plugins:{get:()=>installed,save(){saves++;if(!options.silentSave)disk=clone(installed);}},
    Storage:{get:(k,d)=>storage.has(k)?storage.get(k):d,set:(k,v)=>{if(options.failKey===k)throw Error('Storage write failure');storage.set(k,clone(v));}},
    Select:{show:m=>menus.push(m)},Noty:{show:m=>notices.push(m)},Listener:{follow(){}},
    Reguest:function(){this.native=(url,ok,fail)=>requests.push({url,ok,fail});
      this.silent=(url,ok,fail)=>{requests.push({url,ok,fail});if(options.response)ok(clone(options.response));};}};
  const doc={};
  vm.runInNewContext(code,{window:win,Lampa,document:doc,console,
    setTimeout(fn,ms){timers.set(++seq,{fn,ms});return seq;},clearTimeout(i){timers.delete(i);},setInterval(){return 1;}});
  win.qa.set(catalog,options.fallback);
  return {q:win.qa,win,installed,storage,catalog,requests,menus,notices,timers,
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
 assert.equal(e.storage.get(journalKey),false);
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
{
 const store=original.meta.tracked['My Store'];
 const e=setup({installed:[{url:store.link,status:1}]});
 e.win.AlexgoodStoreBootstrap={version:'1.1.2'};
 e.catalog.meta.loader={path:'my_store_loader.js',sha:'e'.repeat(40),version:'1.2.0',history:[]};
 e.q.set(e.catalog);
 assert.equal(e.q.state('My Store').canLoaderUpdate,true,'old cached loader migrates by immutable SHA');
 const target=e.q.loader().to;
 assert.ok(target.includes('@'+'e'.repeat(40)+'/my_store_loader.js'));
 assert.equal(e.q.saveBatch(e.q.plan().items),1,'loader participates in the same batch transaction');
 assert.equal(e.installed[0].url,target);
 assert.equal(e.q.state('My Store').canRestart,true);
 assert.equal(e.q.state('My Store').canLoaderUpdate,false);
 e.win.AlexgoodStoreBootstrap.version='1.2.0';
 assert.equal(e.q.state('My Store').canRestart,false);
}
{
 const store=original.meta.tracked['My Store'];
 const e=setup({installed:[{url:store.link,status:1}]});
 e.win.AlexgoodStoreBootstrap={version:'9.0.0'};
 e.catalog.meta.loader={path:'my_store_loader.js',sha:'e'.repeat(40),version:'1.2.0',history:[]};
 e.q.set(e.catalog);
 assert.equal(e.q.loader(),null,'do not downgrade an executing newer loader');
}
{
 const kin=original.meta.tracked['KinoPub Pro'];
 const old=kin.link.replace(kin.sha,'1'.repeat(40));
 const e=setup({installed:[{url:old,status:1}]});
 e.storage.set('alexgood321_installed_version_cache_v1',{[old]:{version:'0.1.0',time:Date.now()}});
 assert.equal(e.q.state('KinoPub Pro').canUpdate,false,'stable to prerelease is forbidden');
}
{
 const bad=clone(original);
 bad.meta.last_checked_at=new Date().toISOString();
 bad.meta.catalog_revision=10;bad.meta.catalog_content_id='b'.repeat(64);
 const e=setup({response:bad});
 e.catalog.meta.catalog_revision=10;e.catalog.meta.catalog_content_id='a'.repeat(64);
 e.storage.set('alexgood321_catalog_revision_floor_v1',{revision:10,id:'a'.repeat(64)});
 let result;
 e.q.check(url=>{result=url},true);
 assert.ok(result.includes('my_extensions_v1_14.json'),'conflicting equal revision must not be accepted');
}
{
 // Actual Lampa Storage serializes null to the literal string "null";
 // after a full restart it parses booleans and objects, not that sentinel.
 const e=setup();
 e.storage.set(journalKey,'null');
 assert.equal(e.q.state(name).canUpdate,true,'legacy persisted null cannot block updates');
 e.q.recover();
 assert.equal(e.storage.get(journalKey),false,'legacy sentinel migrated to boolean');
 assert.equal(e.q.replace(name,true),true);
 assert.equal(e.storage.get(journalKey),false);
 const afterRestart=setup({installed:[{url:oldURL,status:1}]});
 afterRestart.storage.set(journalKey,'false');
 assert.equal(afterRestart.q.state(name).canUpdate,true);
 assert.equal(afterRestart.q.replace(name,true),true);
}
{
 const e=setup();
 e.storage.set(journalKey,{items:[{name,from:'https://example.test/old.js',to:'https://example.test/new.js'}]});
 assert.equal(e.q.state(name).canUpdate,false,'real unresolved journal must still block');
 e.q.recover();
 assert.equal(e.q.state(name).canUpdate,false);
}
{
 // Regression: the exact three plugins reported on a real Lampa 3.7.10.
 // Their installed immutable release is known even without runtime handshake.
 const names=['KinoPub Pro','KP Rating Pro','TorrServer Switch Pro'];
 const e=setup({installed:names.map(n=>({url:original.meta.tracked[n].link,status:1}))});
 for(const n of names){
   assert.equal(e.q.state(n).releaseStatus,'current-pin');
   assert.equal(e.q.state(n).runtimeStatus,'unconfirmed');
   assert.equal(e.q.state(n).outdated,false);
 }
 e.q.report([],40);
 assert.match(e.notices.at(-1),/Новых версий для установки не найдено/);
 assert.equal(e.requests.length,0,'known release identity needs no source fetch');
 assert.equal(e.saves(),0);
}
{
 // Third-party publisher URLs do not expose an immutable local build.
 // Do not mistake a missing SemVer header for a failed release check.
 const names=['Онлайн Мод','Рейтинг КиноПоиск и IMDb','LGBT Unblock','EasyTorrent'];
 const e=setup({installed:names.map(n=>({url:original.meta.tracked[n].link,status:1}))});
 for(const n of names)assert.equal(e.q.state(n).releaseStatus,'publisher');
 e.q.report([],40);
 assert.match(e.notices.at(-1),/Новых версий для установки не найдено/);
 assert.equal(e.saves(),0);
}
{
 const e=setup({installed:[{url:latest.link,status:1}]});
 e.win.__AlexgoodPluginRuntime={[latest.repo.toLowerCase()+'/'+latest.path.toLowerCase()]:{ready:true,version:prev.version}};
 assert.equal(e.q.state(name).canRestart,true);
 e.q.report([],40);
 assert.match(e.notices.at(-1),/Ожидают перезапуска Lampa: HDREZKA/);
}
{
 const unknown=latest.link.replace(latest.sha,'f'.repeat(40));
 const e=setup({installed:[{url:unknown,status:1}]});
 assert.equal(e.q.state(name).releaseStatus,'unresolved');
 assert.equal(e.q.state(name).canUpdate,false);
 e.q.report([],40);
 assert.match(e.notices.at(-1),/HDREZKA/);
 assert.doesNotMatch(e.notices.at(-1),/Новых версий для установки не найдено/);
}
{
 const n='KinoPub Pro',m=original.meta.tracked[n];
 const previous=original.meta.history[n].filter(x=>x.version!==m.version).at(-1);
 assert.ok(previous);
 const e=setup({installed:[{url:m.link.replace(m.sha,previous.sha),status:1}]});
 assert.equal(e.q.state(n).canUpdate,true,'missing runtime handshake cannot block a known forward release');
 e.q.report([],40);
 assert.match(e.notices.at(-1),/Найдены обновления/);
 assert.equal(e.q.replace(n,true),true);
 assert.equal(e.installed[0].url,m.link);
}
{
 const e=setup({silentSave:true});
 assert.equal(e.q.replace(name,true),false,'a save returning undefined without persistence is not success');
 assert.equal(e.installed[0].url,oldURL);
 assert.equal(e.disk()[0].url,oldURL);
}
{
 const e=setup({installed:[{url:latest.link,status:1}]});
 e.catalog.meta.verification[name].status='retained';
 e.q.set(e.catalog);
 e.q.report([],40);
 assert.match(e.notices.at(-1),/Не проверены источники: HDREZKA/);
 assert.doesNotMatch(e.notices.at(-1),/^Проверено\. Новых версий/);
}
{
 for(const host of ['raw.githubusercontent.com','rawcdn.githack.com']){
   const raw='https://'+host+'/'+latest.repo+'/'+prev.sha+'/'+latest.path;
   const e=setup({installed:[{url:raw,status:1}]});
   assert.equal(e.q.state(name).outdated,true);
   assert.equal(e.q.state(name).canUpdate,true);
   assert.equal(e.q.pin(name,latest),false);
   assert.equal(e.requests.length,0);
   assert.equal(e.q.replace(name,true),true);
   assert.equal(e.disk()[0].url,latest.link);
   const unknown=setup({installed:[{url:raw.replace(prev.sha,'f'.repeat(40)),status:1}]});
   assert.equal(unknown.q.pin(name,latest),false);
   assert.equal(unknown.q.state(name).canUpdate,false);
 }
}
{
 // A content generation may advance independently from the overall heartbeat.
 const newer=clone(original);
 newer.meta.catalog_revision=(original.meta.catalog_revision||1)+1;
 newer.meta.catalog_content_id='e'.repeat(64);
 newer.meta.last_checked_at=new Date(Date.now()-60000).toISOString();
 const e=setup({response:newer});
 let result;
 e.q.check(url=>{result=url},true);
 assert.match(result,/raw\.githubusercontent\.com/);
}
{
 const raw='https://raw.githubusercontent.com/'+latest.repo+'/'+latest.sha+'/'+latest.path;
 const e=setup({installed:[{url:raw,status:1}]});
 e.win.__AlexgoodPluginRuntime={[latest.repo.toLowerCase()+'/'+latest.path.toLowerCase()]:{ready:true,version:prev.version}};
 assert.equal(e.q.state(name).releaseStatus,'current-pin');
 assert.equal(e.q.state(name).canRestart,true);
 assert.equal(e.q.state(name).canUpdate,false);
}
{
 // Out-of-order callbacks may deliver a higher generation. Do not rewind
 // the request serial and let a later failure invalidate that accepted data.
 const e=setup({installed:[{url:latest.link,status:1}]});
 const previous=clone(e.catalog),next=clone(e.catalog);
 next.meta.catalog_revision=(previous.meta.catalog_revision||1)+1;
 next.meta.catalog_content_id='c'.repeat(64);
 const results=[];
 e.q.check(u=>results.push(u),true);
 e.q.check(u=>results.push(u),true);
 e.requests[1].ok(previous);
 e.requests[0].ok(next);
 assert.match(results[0],/raw\.githubusercontent\.com/);
 assert.match(results[1],/raw\.githubusercontent\.com/);
 assert.equal(e.q.state(name).releaseStatus,'current-pin');
}
console.log('PASS update integrity: SemVer, backup, rollback, fallback, verification, duplicates, live rows, watchdogs, recovery, stale catalog, loader');
