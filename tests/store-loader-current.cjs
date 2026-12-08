'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'../my_store_loader.js'),'utf8');
const oldSHA='a'.repeat(40),newSHA='b'.repeat(40),downSHA='c'.repeat(40);
function launch(version,sha,options={}) {
  const sources=[],timers=[];
  const storage=new Map([['alexgood321_store_boot_checked_release_v1',
                          {version:'3.6.10',sha:oldSHA}]]);
  if(options.lastGood)storage.set('alexgood321_store_boot_last_good_v1',options.lastGood);
  if(options.next)storage.set('alexgood321_store_boot_checked_release_v1',options.next);
  if(options.floor)storage.set('alexgood321_catalog_revision_floor_v1',options.floor);
  const head={appendChild(script){sources.push(script.src);script.parentNode=this;},
              removeChild(script){script.parentNode=null;}};
  const document={head,createElement(){return {};}};
  const window={appready:true};
  const Lampa={
    Storage:{get(k,d){return storage.has(k)?storage.get(k):d;},
             set(k,v){storage.set(k,v);}},
    Reguest:function(){this.silent=(url,ok,fail)=>{
      if(url.includes('/live_catalog.json'))return ok({
        meta:{last_checked_at:options.stamp||new Date().toISOString(),
              ...options.meta,
              tracked:{'My Store':{path:'my_store_runtime.js',
                                  version,sha}}}});
      fail('test offline');
    }},
    Noty:{show(){}}
  };
  vm.runInNewContext(code,{window,document,Lampa,console,Date,
    setTimeout(fn){timers.push(fn);return timers.length;},
    clearTimeout(id){timers[id-1]=null;}});
  return {sources,timers,storage,window};
}
const newer=launch('3.6.11',newSHA);
assert.equal(newer.sources.length,1,'must select release before loading stale cached script');
assert.ok(newer.sources[0].includes('@'+newSHA+'/my_store_runtime.js'),
  'current GitHub catalog SHA wins over older saved SHA');
const older=launch('3.6.9',downSHA);
assert.equal(older.sources.length,1);
assert.ok(older.sources[0].includes('@'+oldSHA+'/my_store_runtime.js'),
  'never downgrade if central catalog is older than saved release');
console.log('PASS My Store loader: latest verified SHA before cached runtime; no downgrade');

const known={version:'3.8.0',sha:newSHA,revision:20,content_id:'a'.repeat(64)};
const lagging=launch('3.7.15',downSHA,{lastGood:{version:'3.7.14',sha:oldSHA},next:known});
assert.equal(lagging.storage.get('alexgood321_store_boot_checked_release_v1').version,'3.8.0');
assert.ok(lagging.sources[0].includes('@'+newSHA+'/'));
const malformed=launch('99.0.0',downSHA,{next:known,stamp:'2000-01-01T00:00:00Z',
  meta:{catalog_revision:1,catalog_content_id:'invalid'},floor:{revision:20,id:'a'.repeat(64)}});
assert.ok(malformed.sources[0].includes('@'+newSHA+'/'));
assert.equal(malformed.storage.get('alexgood321_store_boot_checked_release_v1').version,'3.8.0');
const check=launch('3.8.1',downSHA,{next:known});
check.storage.set('alexgood321_store_boot_checked_release_v1',known);
check.window.AlexgoodStoreBootstrap.check(false);
assert.equal(check.storage.get('alexgood321_store_boot_checked_release_v1').version,'3.8.1');
