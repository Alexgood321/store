'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../my_store_runtime.js'),'utf8');
const end=source.lastIndexOf('})();');
assert.ok(end>0);
const code=source.slice(0,end)+
  "window.qa={set:function(c){LIVE_DATA=c;LIVE_META=c.meta.tracked;LAST_LIVE_URL=CONFIG.catalog+'?_test=1';lastLiveLoadAt=Date.now();},"+
  "available:isUpdateAvailable,replace:replaceInstalled,find:findInstalled,report:notifyGitHubCheck,batch:getSafeBatchPlan};\n"+source.slice(end);
function meta(repo,file,sha,version) {
  return {repo,path:file,ref:'main',owned:true,sha,version,
    link:'https://cdn.jsdelivr.net/gh/'+repo+'@'+sha+'/'+file};
}
const old=meta('Alexgood321/lampa-plugins','surs.js','a'.repeat(40),'4.0.22');
const latest=meta(old.repo,old.path,'b'.repeat(40),'4.0.23');
const hdOld=meta('Alexgood321/lampa-hdrezka','rezka.js','c'.repeat(40),'1.7.7');
const hdLatest=meta(hdOld.repo,hdOld.path,'d'.repeat(40),'1.7.8');
function launch(records,running,includeHd=false) {
  const db=new Map(),notes=[],saves=[],win={appready:false,LampaShelfManager:{version:running}};
  let requests=0;
  let persisted=JSON.stringify(records);
  const Lampa={Plugins:{get:()=>records,save(){saves.push(records.map(x=>x.url));persisted=JSON.stringify(records);}},
    Storage:{get:(k,d)=>db.has(k)?db.get(k):d,set:(k,v)=>db.set(k,v),value:k=>k==='plugins'?persisted:db.has(k)?JSON.stringify(db.get(k)):''},
    Listener:{follow(){}},Noty:{show:m=>notes.push(m)}};
  vm.runInNewContext(code,{window:win,Lampa,document:{},console,
    Date,Math,Uint8Array,setTimeout(){},clearTimeout(){}});
  const data={results:[{title:'Мои',results:[]}],meta:{last_checked_at:new Date().toISOString(),
    tracked:{'SURS Pro':latest},history:{'SURS Pro':[old,latest]}}};
  if(includeHd){data.meta.tracked.HDREZKA=hdLatest;data.meta.history.HDREZKA=[hdOld,hdLatest];}
  win.qa.set(data);
  return {q:win.qa,notes,saves,win,db};
}
for(const status of [0,'0',false]){
  const item={url:old.link,status};
  const {q,notes,saves}=launch([item],old.version);
  assert.equal(q.available('SURS Pro'),false);
  assert.equal(q.replace('SURS Pro',true),false);
  assert.equal(q.batch().items.length,0);
  q.report([],0);
  assert.equal(saves.length,0);
  assert.equal(item.url,old.link);
  assert.doesNotMatch(notes.at(-1),/Найдены обновления/);
}
for(const status of [1,'1',true]){
  const item={url:old.link,status};
  const {q,saves}=launch([item],old.version);
  assert.equal(q.available('SURS Pro'),true);
  assert.equal(q.batch().items.length,1);
  assert.equal(q.replace('SURS Pro',true),true);
  assert.equal(item.url,latest.link);
  assert.equal(saves.length,1);
}
{
  const {q,notes,saves}=launch([{url:latest.link,status:1}],old.version);
  q.report([],0);
  assert.match(notes.at(-1),/Ожидают перезапуска Lampa: SURS Pro 4\.0\.23/);
  assert.doesNotMatch(notes.at(-1),/Новых версий для установки не найдено/);
  assert.equal(saves.length,0);
}
{
  const {q,notes}=launch([{url:latest.link,status:1}],latest.version);
  q.report([],0);
  assert.match(notes.at(-1),/Новых версий для установки не найдено/);
  assert.doesNotMatch(notes.at(-1),/Ожидают перезапуска/);
}
{
  const {q,notes}=launch([{url:latest.link,status:'0'}],old.version);
  q.report([],0);
  assert.doesNotMatch(notes.at(-1),/Ожидают перезапуска/);
}
{
  const {q,notes}=launch([{url:latest.link,status:1},{url:hdOld.link,status:1}],old.version,true);
  q.report([],0);
  assert.match(notes.at(-1),/HDREZKA 1\.7\.8/);
  assert.match(notes.at(-1),/Ожидают перезапуска Lampa: SURS Pro 4\.0\.23/);
}
{
  const item={url:old.link,status:1};
  const {q,saves}=launch([item],'9.0.0');
  assert.equal(q.replace('SURS Pro',true),false);
  assert.equal(q.batch().items.length,0);
  assert.equal(saves.length,0);
}
{
  const {q,notes}=launch([{url:latest.link,status:1},{url:hdLatest.link,status:1}],old.version,true);
  q.report(['HDREZKA'],0);
  assert.match(notes.at(-1),/Ссылки обновлены \(1\): HDREZKA/);
  assert.match(notes.at(-1),/Ожидают перезапуска Lampa: SURS Pro 4\.0\.23/);
}
console.log('PASS disabled status, enabled updates, restart reporting, mixed updates, auto-applied reporting and downgrade safety');
