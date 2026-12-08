(function (window, document) {
  'use strict';

  // My Store bootstrap: install this fixed URL once. This file is intentionally
  // independent of the changing store runtime and never clears Lampa storage.
  if (window.__alexgood_store_bootstrap_loaded) return;
  window.__alexgood_store_bootstrap_loaded = true;

  var REPO = 'Alexgood321/store';
  var RUNTIME_PATH = 'my_store_runtime.js';
  var INITIAL_SHA = '2301bef4065000cf4cb71ab2502fcc4e368091e3';
  var LAST_GOOD_KEY = 'alexgood321_store_boot_last_good_v1';
  var PRIOR_GOOD_KEY = 'alexgood321_store_boot_prior_good_v1';
  var NEXT_RELEASE_KEY = 'alexgood321_store_boot_checked_release_v1';
  var FAILED_RELEASE_KEY = 'alexgood321_store_boot_failed_release_v1';
  var REVISION_FLOOR_KEY='alexgood321_catalog_revision_floor_v1';
  var loaderSource='';
  try {loaderSource=document.currentScript && document.currentScript.src || '';}catch(e){}
  var loaderPin=loaderSource.match(/@([a-f0-9]{40})\//i) ||
    loaderSource.match(/(?:raw\.githubusercontent\.com|rawcdn\.githack\.com)\/Alexgood321\/store\/([a-f0-9]{40})\//i);
  var state = {loader_version:'1.3.0',loader_sha:loaderPin?loaderPin[1].toLowerCase():'',status:'starting',sha:'',version:'',
    source:'',checked_at:0,last_error:'',catalog_fresh:false,catalog_checked_at:'',
    available_sha:'',available_version:'',
    metrics:{started_at:Date.now(),catalog_ms:0,runtime_ms:0,boot_ms:0,fallback_attempts:0}};
  var active = null;
  var attemptID = 0;
  var completed = false;

  function isSHA(value) {
    return typeof value === 'string' && /^[a-f0-9]{40}$/i.test(value);
  }

  function isVersion(value) {return typeof value==='string' && /^\d+(?:\.\d+){1,3}$/.test(value);}
  function isRevision(value){return typeof value==='number'&&isFinite(value)&&Math.floor(value)===value&&value>=1&&value<=9007199254740991;}
  function catalogFloor(){
    var saved=storageGet(REVISION_FLOOR_KEY);
    if(isRevision(saved))return {revision:saved,id:''};
    return saved&&isRevision(saved.revision)?saved:{revision:0,id:''};
  }
  function validCatalog(meta){
    if(!meta || !meta.tracked)return false;
    var timestamp=Date.parse(meta.last_checked_at||'');
    if(!isFinite(timestamp)||timestamp>Date.now()+5*60*1000||Date.now()-timestamp>30*24*60*60*1000)return false;
    var revision=meta.catalog_revision, id=String(meta.catalog_content_id||''),floor=catalogFloor();
    if(floor.revision&&(!isRevision(revision)||revision<floor.revision))return false;
    if(isRevision(revision)&&(!/^[a-f0-9]{64}$/.test(id)||
      revision===floor.revision&&floor.id&&floor.id!==id))return false;
    var check=meta.verification&&meta.verification['My Store'];
    if(meta.verification&&(!check||check.status!=='verified'||!isFinite(Date.parse(check.checked_at||''))))return false;
    var entry=meta.tracked['My Store'];
    return Boolean(entry&&entry.path===RUNTIME_PATH&&isSHA(entry.sha)&&isVersion(entry.version));
  }
  function storageGet(key) {
    try {
      return typeof Lampa !== 'undefined' && Lampa.Storage &&
        typeof Lampa.Storage.get === 'function' ? Lampa.Storage.get(key, null) : null;
    } catch (error) {return null;}
  }

  function storageSet(key, value) {
    try {
      if (typeof Lampa !== 'undefined' && Lampa.Storage &&
          typeof Lampa.Storage.set === 'function') Lampa.Storage.set(key, value);
    } catch (error) {console.warn('[My Store bootstrap] Saving state failed:', error);}
  }

  function notify(message) {
    if (typeof Lampa !== 'undefined' && Lampa.Noty &&
        typeof Lampa.Noty.show === 'function') Lampa.Noty.show(message);
    else console.log('[My Store bootstrap] ' + message);
  }

  function requestJSON(url, onSuccess, onFailure) {
    var finished = false, watchdog;
    function ok(body) {
      if (finished) return;
      finished = true;
      if(typeof clearTimeout==='function') clearTimeout(watchdog);
      try {onSuccess(typeof body === 'string' ? JSON.parse(body) : body);}
      catch (error) {onFailure(error);}
    }
    function fail(error) {
      if (finished) return;
      finished = true;
      if(typeof clearTimeout==='function') clearTimeout(watchdog);
      onFailure(error);
    }
    watchdog=setTimeout(function(){fail('Metadata timeout');},9000);
    try {
      if (typeof Lampa !== 'undefined' && Lampa.Reguest) {
        var request = new Lampa.Reguest();
        request.silent(url, ok, fail, false, {timeout:9000});
      } else if (typeof XMLHttpRequest !== 'undefined') {
        var xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.timeout = 9000;
        xhr.onreadystatechange = function () {
          if (xhr.readyState !== 4) return;
          if (xhr.status >= 200 && xhr.status < 300) ok(xhr.responseText);
          else fail('HTTP ' + xhr.status);
        };
        xhr.onerror = function () {fail('Network error');};
        xhr.ontimeout = function () {fail('Request timeout');};
        xhr.send();
      } else fail('No available JSON transport');
    } catch (error) {fail(error);}
  }

  function latestCommit(done) {
    state.checked_at = Date.now();
    var catalogStart = Date.now();
    // This is a plain JSON fetch, not an unauthenticated GitHub REST call.
    // All devices share the same server-generated version catalog.
    var url = 'https://raw.githubusercontent.com/' + REPO +
      '/main/live_catalog.json?_v=' + Date.now();
    requestJSON(url, function (body) {
      state.metrics.catalog_ms = Date.now() - catalogStart;
      var meta = body && body.meta;
      var entry = meta && meta.tracked && meta.tracked['My Store'];
      var sha = entry && entry.sha;
      if (validCatalog(meta)) {
        // Reuse the verified JSON in runtime: no second request at startup.
        window.__AlexgoodStoreCatalogSnapshot = {
          data:body, url:url, received_at:Date.now()
        };
        var checked = Date.parse(meta.last_checked_at || '');
        var fresh = isFinite(checked) && checked > 0 &&
          Date.now() >= checked && Date.now() - checked <= 2 * 60 * 60 * 1000;
        // Keep working when Actions is delayed, but distinguish freshness.
        state.catalog_fresh = fresh;
        state.catalog_checked_at = meta.last_checked_at || '';
        return done({sha:sha.toLowerCase(),source:fresh?'central-catalog':'stale-catalog',
          version:entry.version,revision:meta.catalog_revision,content_id:meta.catalog_content_id});
      }
      manifestFallback(done);
    }, function () {state.metrics.catalog_ms = Date.now() - catalogStart; manifestFallback(done);});
  }

  function manifestFallback(done) {
    var url = 'https://raw.githubusercontent.com/' + REPO +
      '/main/my_store_release.json?_v=' + Date.now();
    requestJSON(url, function (data) {
      var entry = data && data.runtime;
      if (entry && entry.path === RUNTIME_PATH && isSHA(entry.sha) && isVersion(entry.version)) {
        state.catalog_fresh = false;
        done({sha:entry.sha.toLowerCase(),source:'release-manifest',
          version:entry.version || ''});
      } else done(null);
    }, function () {done(null);});
  }

  // A stale network reply cannot replace a newer already-known candidate.
  // Cache only candidates that are at least as new as both running/last-good
  // and the previously checked release. No hot swap.
  function rememberLatest(latest){
    if(!latest||!isSHA(latest.sha)||!isVersion(latest.version))return false;
    var runtime=window.__AlexgoodStoreRuntime;
    var previous=storageGet(NEXT_RELEASE_KEY);
    var known=[runtime&&runtime.ready?runtime:null,storageGet(LAST_GOOD_KEY),previous];
    if(known.some(function(entry){return entry&&isVersion(entry.version)&&compareVersions(latest.version,entry.version)<0;}))return false;
    // At equal version a stale response cannot displace a known different SHA.
    if(previous&&isRevision(previous.revision)&&isRevision(latest.revision)&&latest.revision<previous.revision)return false;
    if(previous&&previous.version===latest.version&&previous.sha!==latest.sha&&
       (!isRevision(latest.revision)||isRevision(previous.revision)&&latest.revision<=previous.revision))return false;
    if(previous&&previous.sha===latest.sha&&previous.version===latest.version&&isRevision(previous.revision)&&!isRevision(latest.revision)){
      state.available_sha=previous.sha;state.available_version=previous.version;return true;
    }
    var record={sha:latest.sha,version:latest.version};
    if(isRevision(latest.revision)){record.revision=latest.revision;record.content_id=latest.content_id;}
    storageSet(NEXT_RELEASE_KEY,record);
    state.available_sha=latest.sha;state.available_version=latest.version;
    return true;
  }
  function listCandidates(primary) {
    var result = [];
    function add(sha,source,version) {
      if (!isSHA(sha)) return;
      sha = sha.toLowerCase();
      if (!result.some(function (entry) {return entry.sha === sha;}))
        result.push({sha:sha,source:source,version:isVersion(version)?version:''});
    }
    var failed=storageGet(FAILED_RELEASE_KEY);
    if (primary && !(failed && failed.sha===primary.sha && Date.now()>=failed.at &&
      Date.now()-failed.at<60*60*1000)) add(primary.sha,primary.source,primary.version);
    var stored = storageGet(LAST_GOOD_KEY);
    if (stored && stored.sha) add(stored.sha,'last-good',stored.version);
    var prior = storageGet(PRIOR_GOOD_KEY);
    if (prior && prior.sha) add(prior.sha,'previous-good',prior.version);
    add(INITIAL_SHA,'built-in-fallback');
    return result;
  }

  function finishSuccess(runtime) {
    if (completed || !active || runtime.sha !== active.sha ||
        runtime.ready !== true || active.version && runtime.version!==active.version) return;
    completed = true;
    state.metrics.runtime_ms = Date.now() - (state.metrics.runtime_started_at || Date.now());
    state.metrics.boot_ms = Date.now() - state.metrics.started_at;
    state.status = 'ready';
    state.sha = runtime.sha;
    state.version = runtime.version || '';
    state.source = active.source;
    state.last_error = '';
    var previous = storageGet(LAST_GOOD_KEY);
    if (previous && isSHA(previous.sha) && previous.sha !== runtime.sha)
      storageSet(PRIOR_GOOD_KEY, previous);
    var failed=storageGet(FAILED_RELEASE_KEY);
    if(failed && failed.sha===runtime.sha)storageSet(FAILED_RELEASE_KEY,null);
    storageSet(LAST_GOOD_KEY, {sha:runtime.sha,version:runtime.version,
      initialized_at:Date.now()});
    console.log('[My Store bootstrap] Runtime ready ' + state.version +
      ' (' + runtime.sha.slice(0,12) + ') via ' + active.source);
  }

  window.__AlexgoodStoreBootReady = finishSuccess;

  function runtimeURL(sha, alternative) {
    return alternative ?
      'https://rawcdn.githack.com/' + REPO + '/' + sha +
        '/' + RUNTIME_PATH + '?build=' + sha.slice(0,12) :
      'https://cdn.jsdelivr.net/gh/' + REPO + '@' + sha +
        '/' + RUNTIME_PATH + '?build=' + sha.slice(0,12);
  }

  function loadCandidate(candidates, position, alternative) {
    if (completed) return;
    if (position >= candidates.length) {
      state.status = 'error';
      state.last_error = 'Failed to start latest and backup runtime builds';
      notify('My Store: не удалось загрузить ядро. Настройки Lampa не изменены.');
      return;
    }
    var candidate = candidates[position];
    var run = ++attemptID;
    active = {sha:candidate.sha,source:candidate.source,version:candidate.version};
    state.status = 'loading';
    state.metrics.runtime_started_at = Date.now();
    if (alternative || position > 0) state.metrics.fallback_attempts++;
    window.__AlexgoodStoreBootCandidate = {sha:candidate.sha,version:candidate.version};
    var script = document.createElement('script');
    script.type = 'text/javascript';
    script.async = true;
    script.src = runtimeURL(candidate.sha,alternative);
    var processed = false, downloadWatchdog, readyWatchdog;

    function nextCandidate(reason,invalidRuntime) {
      if (processed || completed || run !== attemptID) return;
      processed = true;
      if(typeof clearTimeout==='function'){clearTimeout(downloadWatchdog);clearTimeout(readyWatchdog);}
      state.last_error = String(reason || 'unknown loading error');
      try {if (script.parentNode) script.parentNode.removeChild(script);}
      catch (ignore) {}
      if (!alternative) loadCandidate(candidates,position,true);
      else {
        if(invalidRuntime)storageSet(FAILED_RELEASE_KEY,{sha:candidate.sha,at:Date.now()});
        // A failed runtime must not block the previous known-good build.
        if (!window.__AlexgoodStoreRuntime || !window.__AlexgoodStoreRuntime.ready) {
          window.__alexgood321_personal_store_runtime_loaded = false;
          window.__AlexgoodStoreRuntime = null;
        }
        loadCandidate(candidates,position+1,false);
      }
    }

    script.onerror = function () {nextCandidate('Cannot download ' + script.src);};
    script.onload = function () {
      if (completed || processed || run !== attemptID) return;
      if(typeof clearTimeout==='function') clearTimeout(downloadWatchdog);
      var runtime = window.__AlexgoodStoreRuntime;
      if (!runtime || !runtime.version || runtime.sha !== candidate.sha || candidate.version&&runtime.version!==candidate.version) {
        nextCandidate('Runtime did not report its expected build',true);
        return;
      }
      if (runtime.ready) return finishSuccess(runtime);
      // Lampa may still be starting up. The runtime will acknowledge readiness
      // through __AlexgoodStoreBootReady after it registers with Lampa.
      var elapsed = 0;
      var readyStarted=Date.now();
      function checkReady() {
        if (completed || processed || run !== attemptID) return;
        var current = window.__AlexgoodStoreRuntime;
        if (current && current.ready && current.sha === candidate.sha && (!candidate.version||current.version===candidate.version)) {
          finishSuccess(current);
          return;
        }
        if (Date.now()-readyStarted < 45000 && (!window.appready || elapsed < 15000)) {
          if (window.appready) elapsed += 500;
          readyWatchdog=setTimeout(checkReady, 500);
        } else nextCandidate('Runtime was evaluated but did not initialize',true);
      }
      readyWatchdog=setTimeout(checkReady, 500);
    };
    var target = document.head || document.body;
    if (!target || typeof target.appendChild !== 'function') {
      nextCandidate('No script insertion target');
      return;
    }
    downloadWatchdog=setTimeout(function(){nextCandidate('Runtime download timeout');},12000);
    try {target.appendChild(script);}
    catch (error) {nextCandidate(error);}
  }

  function startup() {
    if (!document || typeof document.createElement !== 'function') {
      state.status = 'error'; state.last_error = 'No DOM';
      return;
    }
    state.status = 'checking';
    var latestCached = storageGet(NEXT_RELEASE_KEY);
    var lastGood = storageGet(LAST_GOOD_KEY);
    var primary = null;
    // A previously confirmed release is tried before last-good, with a
    // fallback to the last successfully initialized build.
    if (latestCached && isSHA(latestCached.sha) && isVersion(latestCached.version) &&
        (!lastGood || !isVersion(lastGood.version) || compareVersions(latestCached.version,lastGood.version)>=0))
      primary = {sha:latestCached.sha,source:'cached-verified-catalog',
        version:latestCached.version || ''};
    else if (lastGood && isSHA(lastGood.sha))
      primary = {sha:lastGood.sha,source:'cached-last-good',
        version:lastGood.version || ''};


    if (primary) {
      // Prefer the current verified SHA before evaluating a stale cached
      // runtime. Fall back quickly when the network is slow or unavailable.
      var started = false;
      var timer = setTimeout(function () {
        if (started) return;
        started = true;
        loadCandidate(listCandidates(primary),0,false);
      }, 1800);
      latestCommit(function (latest) {
        var accepted=rememberLatest(latest);
        if (started) return;
        started = true;
        if (typeof clearTimeout === 'function') clearTimeout(timer);
        var chosen = accepted && latest && isSHA(latest.sha) ? latest : primary;
        if (chosen !== primary && primary.version && chosen.version &&
            compareVersions(chosen.version,primary.version) < 0)
          chosen = primary;
        loadCandidate(listCandidates(chosen),0,false);
      });
    } else {
      latestCommit(function (latest) {
        var accepted=rememberLatest(latest);
        if (!completed) loadCandidate(listCandidates(accepted?latest:null),0,false);
      });
    }
  }

  function compareVersions(a,b) {
    var aa=String(a || '').split('.'), bb=String(b || '').split('.');
    for (var i=0;i<4;i++) {
      var left=Number(aa[i] || 0), right=Number(bb[i] || 0);
      if (left > right) return 1;
      if (left < right) return -1;
    }
    return 0;
  }

  window.AlexgoodStoreBootstrap = {
    version: state.loader_version,
    state: state,
    check: function (showNotice) {
      latestCommit(function (latest) {
        var accepted=rememberLatest(latest);
        if (!showNotice) return;
        if (!latest) {
          notify('My Store: общий каталог недоступен, используется резервная сборка.');
        } else if (state.status === 'ready' && latest.sha === state.sha) {
          notify(state.catalog_fresh ?
            'My Store ' + state.version + ': актуальная версия подтверждена каталогом.' :
            'My Store ' + state.version + ': версия совпадает, но каталог устарел.');
        } else if(!accepted) {
          notify('My Store: получен более старый или неподтверждённый указатель; сохранена последняя известная сборка.');
        } else {
          notify('Доступна новая сборка My Store (' + latest.sha.slice(0,12) +
            '). Для её загрузки перезапустите Lampa.');
        }
      });
    }
  };

  startup();
})(window, document);
