(function () {
  'use strict';

  // Персональный магазин Alexgood321. Не использует внешний extensions.json.
  var CONFIG = {
    id: 'alexgood321_personal_store',
    component: 'alexgood321_personal_store',
    version: '3.8.0',
    name: 'Мои плагины',
    catalog: 'https://raw.githubusercontent.com/Alexgood321/store/main/live_catalog.json',
    fallback: 'https://cdn.jsdelivr.net/gh/Alexgood321/store@main/live_catalog.json',
    emergency: 'https://cdn.jsdelivr.net/gh/Alexgood321/store@76c6506aa50951e65b3b6edae5c4faf68490dfb8/my_extensions_v1_14.json'
  };

  if (window.__alexgood321_personal_store_runtime_loaded) return;

  var runtimeScript = '';
  try { runtimeScript = document.currentScript && document.currentScript.src || ''; }
  catch (e) {}
  var runtimeSHA = (runtimeScript.match(/@([a-f0-9]{40})\//i) ||
    runtimeScript.match(/(?:raw\.githubusercontent\.com|rawcdn\.githack\.com)\/Alexgood321\/store\/([a-f0-9]{40})\//i) || [])[1] || '';
  var pendingBuild = window.__AlexgoodStoreBootCandidate || {};
  // Reject a late script belonging to a loader attempt that has been superseded.
  if(runtimeSHA && pendingBuild.sha && runtimeSHA.toLowerCase()!==String(pendingBuild.sha).toLowerCase()) return;
  if(pendingBuild.version && pendingBuild.version!==CONFIG.version)return;
  window.__alexgood321_personal_store_runtime_loaded = true;
  if (!runtimeSHA && /^[a-f0-9]{40}$/i.test(pendingBuild.sha || ''))
    runtimeSHA = pendingBuild.sha;
  window.__AlexgoodStoreRuntime = {
    version: CONFIG.version,
    sha: runtimeSHA.toLowerCase(),
    script_url: runtimeScript,
    evaluated_at: Date.now(),
    ready: false,
    started_at: null
  };

  var PERF_STARTED = Date.now();
  var STORE_PERF = window.__AlexgoodStorePerf = {
    version: CONFIG.version, started_at: PERF_STARTED, ready_ms: 0,
    catalog_requests: 0, catalog_request_ms: 0, catalog_cache_hits: 0,
    catalog_fallbacks: 0, version_requests: 0, version_bytes: 0,
    dom_scans: 0, dom_scan_ms: 0, dom_max_ms: 0,
    observer_records: 0, observer_ignored: 0, observer_scheduled: 0
  };
  var initialized = false;

  function title() {
    try {
      return Lampa.Lang.translate('alexgood321_personal_store_title') || CONFIG.name;
    } catch (e) {
      return CONFIG.name;
    }
  }

  function register() {
    if (Lampa.Lang && typeof Lampa.Lang.add === 'function') {
      Lampa.Lang.add({
        alexgood321_personal_store_title: {
          ru: 'Мои плагины',
          en: 'My plugins',
          uk: 'Мої плагіни'
        }
      });
    }

    Lampa.Manifest = Lampa.Manifest || {};
    Lampa.Manifest.plugins = Lampa.Manifest.plugins || {};
    Lampa.Manifest.plugins[CONFIG.id] = {
      type: 'other',
      name: CONFIG.name,
      version: CONFIG.version,
      description: 'Персональный каталог расширений Alexgood321'
    };
  }

  function addMenu() {
    if (!Lampa.Settings || typeof Lampa.Settings.main !== 'function') return;
    var main = Lampa.Settings.main();
    if (!main || typeof main.render !== 'function') return;
    var body = main.render();
    if (!body || typeof body.find !== 'function') return;

    // Скрыть устаревший пункт нашего старого загрузчика.
    var oldMenu = body.find('[data-component="alexgood321_store"]');
    if (oldMenu && typeof oldMenu.remove === 'function') oldMenu.remove();

    // The two legacy settings entries have moved inside the store itself.
    // Remove them from an already-rendered Lampa settings view too.
    var legacy = ['alexgood321_store_updates', 'alexgood321_store_device'];
    var cleaned = false;
    for (var k = 0; k < legacy.length; k++) {
      var obsolete = body.find('[data-component="' + legacy[k] + '"]');
      if (obsolete && obsolete.length && typeof obsolete.remove === 'function') {
        obsolete.remove();
        cleaned = true;
      }
    }
    if (body.find('[data-component="' + CONFIG.component + '"]').length) {
      if (cleaned && typeof main.update === 'function') main.update();
      return;
    }

    var icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      '<rect x="3" y="3" width="7" height="7" rx="1.5"/>' +
      '<rect x="14" y="3" width="7" height="7" rx="1.5"/>' +
      '<rect x="3" y="14" width="7" height="7" rx="1.5"/>' +
      '<rect x="14" y="14" width="7" height="7" rx="1.5"/>' +
      '</svg>';
    var html = '<div class="settings-folder selector" data-component="' +
      CONFIG.component + '" data-static="true"><div class="settings-folder__icon">' +
      icon + '</div><div class="settings-folder__name">' +
      title() + '</div></div>';
    var anchor = body.find('[data-component="more"]');
    if (anchor.length) anchor.after(html);
    else body.append(html);
    if (typeof main.update === 'function') main.update();
  }

  // UI v1.8: only the personal extension screen, never the global Lampa UI.
  var COLOR_MAP = {"Мои":"#91A8EA","Главный экран":"#98C6AE","Сериалы":"#B7A6DB","Онлайн-просмотр":"#93BCD8","Торренты":"#D5BA8C","Интерфейс":"#D9ACC1","Системные и ТВ":"#A9B9D0","Рейтинги и сервисы":"#A7C6C8","Архив и служебные":"#92959D"};
  var LINK_MAP = {"SURS Pro":"https://cdn.jsdelivr.net/gh/Alexgood321/lampa-plugins@02f879c9d18f05b9bee19baf09d1203bae5f0e18/surs.js","Home Categories Pro":"https://cdn.jsdelivr.net/gh/Alexgood321/lampa-plugins@0741ed1cba12c50c7acab47436577a27f8953335/home_categories.js","NUM Series Pro":"https://cdn.jsdelivr.net/gh/Alexgood321/lampa-plugins@b8a6411b3cf6c4d67de8e994635598d895e41952/num_series.js","HDREZKA":"https://cdn.jsdelivr.net/gh/Alexgood321/lampa-hdrezka@df85a7eb4d5a403a09eda34792fde0205327bf9b/rezka.js","Продолжить просмотр":"https://arst113.github.io/lampa-watch-resume/watch_resume.js","Онлайн Мод":"https://nb557.github.io/plugins/online_mod.js","EasyTorrent":"https://darkestclouds.github.io/plugins/easytorrent/easytorrent.min.js","Torrent Styles":"https://cdn.jsdelivr.net/gh/Alexgood321/store@main/torrent_styles_v2.js?v=1.2.1","Приятные мелочи":"http://skaztv.online/js/tricks.js","TraktTV":"https://lampame.github.io/main/trakttv.js","Рейтинг КиноПоиск и IMDb":"https://nb557.github.io/plugins/rating.js","SURS (оригинальный, отключён)":"https://aviamovie.github.io/surs.js","Пиратские плагины (старый магазин)":"https://lampaplugins.github.io/store/store.js","Добавляет пункт \"Парсер\" в меню":"http://cub.red/plugin/etor","Скрытие элементов карточки":"http://skaz.tv/meta.js","Настройка шапки":"https://and7ey.github.io/lampa/head_filter.js","Navigation Bar":"https://lampaplugins.github.io/store/navigation_bar.js"};
  var skinRoot = null, skinObserver = null, skinTimer = null;
  // The native installed row is a snapshot made when Extensions.show() opens.
  // Reopen the custom store after saving a catalog plugin to refresh that row.
  var nativePluginAdd = null;
  var installRefreshTimer = null;
  var reopenAfterInstall = false;
  var storeOpenPending = false;
  var backButton = null, backClick = null, backSelector = null,
    backEnter = null, backKey = null;
  // Keep the native Extensions.onBack for this exact screen. Lampa can move
  // the global Controller focus to Head/Settings while the store stays open.
  var storeNativeBack = null, storeBackClosing = false, activeStoreDOM = null;
  var installedGrid = null;
  var focusedGridCard = null;
  var patchedGridControllers = [];
  var skinClass = 'alexgood321-skin-v341';


  // Live manifest is fetched at each opening. Failed sources fall back safely.
  var LIVE_META = {};
  var LIVE_DATA = null;
  var LAST_LIVE_URL = null;
  var activeSnapshotStoreURL = '';
  var lastLiveLoadAt = 0;
  var LIVE_CACHE_MS = 30000;
  var CATALOG_REQUEST_TIMEOUT_MS = 8000;
  var LIVE_OVERRIDES = {};
  var catalogRequestSerial=0, acceptedRequestSerial=0;
  var CATALOG_FLOOR_KEY='alexgood321_catalog_revision_floor_v1';
  function validRevision(value){return typeof value==='number' && isFinite(value) && value>=1 && Math.floor(value)===value && value<=9007199254740991;}
  function catalogRevisionFloor(){
    try {
      var saved=Lampa.Storage && Lampa.Storage.get(CATALOG_FLOOR_KEY,0);
      if(validRevision(saved))return {revision:saved,id:''};
      if(saved && validRevision(saved.revision))return {revision:saved.revision,id:String(saved.id||'')};
    }catch(e){}
    return {revision:0,id:''};
  }
  function rememberCatalogRevision(value,id){
    var floor=catalogRevisionFloor();
    if(!validRevision(value)||value<floor.revision || value===floor.revision && floor.id)return;
    try{if(Lampa.Storage)Lampa.Storage.set(CATALOG_FLOOR_KEY,{revision:value,id:id});}catch(e){}
  }
  // CatalogManager publishes a candidate pointer without replacing a newer
  // cached candidate already verified by the independent bootstrap.
  function rememberNextRuntime(entry,metadata) {
    var key='alexgood321_store_boot_checked_release_v1';
    try{
      if(!Lampa.Storage||!entry||!semanticVersion(entry.version)||!/^[a-f0-9]{40}$/i.test(entry.sha||''))return;
      var saved=Lampa.Storage.get(key,null);
      var revision=metadata&&metadata.catalog_revision;
      if(saved&&saved.version&&isVersionNewer(entry.version,saved.version))return;
      if(saved&&validRevision(saved.revision)&&(!validRevision(revision)||revision<saved.revision))return;
      if(saved&&saved.version===entry.version&&saved.sha!==entry.sha&&
         (!validRevision(revision)||validRevision(saved.revision)&&revision<=saved.revision))return;
      var value={sha:entry.sha,version:entry.version};
      if(validRevision(revision)){value.revision=revision;value.content_id=metadata.catalog_content_id;}
      if(JSON.stringify(saved)!==JSON.stringify(value))Lampa.Storage.set(key,value);
    }catch(error){console.warn('[My Store] Cache next runtime:',error);}
  }
  var UPDATE_BACKUP_KEY = 'alexgood321_store_update_backup';
  var AUTO_KEY = 'alexgood321_store_auto_update';
  // Device-local opt-in; the button is never enabled automatically.
  var HEADER_BATCH_KEY = 'alexgood321_store_header_batch_v1';
  var HEADER_STORE_KEY = 'alexgood321_store_header_shortcut_v1';
  var headerStoreShortcutButton = null;
  var headerStoreShortcutLastClick = 0;
  var headerBatchButton = null;
  var headerBatchBusy = false;
  var headerBatchPendingRestart = false;
  var headerBatchLastClick = 0;

  // Keep newer data discovered manually if scheduled catalog sync has not run.
  function applyLiveOverrides() {
    if (!LIVE_DATA || !LIVE_META) return;
    for (var name in LIVE_OVERRIDES) {
      if (!Object.prototype.hasOwnProperty.call(LIVE_OVERRIDES,name)) continue;
      var newer = LIVE_OVERRIDES[name], existing = LIVE_META[name];
      if (!existing || existing.repo !== newer.repo || existing.path !== newer.path) continue;
      if (existing.sha === newer.sha ||
          isVersionNewer(newer.version, existing.version) ||
          (existing.published_at && newer.published_at &&
           existing.published_at > newer.published_at)) {
        delete LIVE_OVERRIDES[name];
        continue;
      }
      existing.sha = newer.sha;
      existing.version = newer.version;
      existing.link = newer.link;
      if (newer.published_at) existing.published_at = newer.published_at;
      for (var g=0;g<(LIVE_DATA.results || []).length;g++) {
        (LIVE_DATA.results[g].results || []).forEach(function(card) {
          if (card.name === name) {card.link = newer.link;card.version = newer.version;}
        });
      }
    }
  }

  function loadLive(callback, force, quietAutoUpdate, suppressAutomatic) {
    if (!force && LIVE_DATA && LAST_LIVE_URL &&
        Date.now() - lastLiveLoadAt < LIVE_CACHE_MS) {
      STORE_PERF.catalog_cache_hits++;
      return callback(LAST_LIVE_URL, []);
    }
    var completed = false, requestSerial=++catalogRequestSerial;
    function finish(url, applied) {
      if (completed) return;
      completed = true;
      callback(url, applied);
    }
    function accept(data, url, i) {
      if (!data || !Array.isArray(data.results) || !data.results.length ||
          !data.meta || !data.meta.tracked) return false;
      // Do not allow a delayed CDN response to replace a newer catalog
      // already accepted from another request in this session.
      var previousStamp = LIVE_DATA && LIVE_DATA.meta && Date.parse(LIVE_DATA.meta.last_checked_at);
      var incomingStamp = Date.parse(data.meta.last_checked_at);
      if(!isFinite(incomingStamp) || incomingStamp>Date.now()+5*60*1000)return false;
      // Content revision is independent of the verification heartbeat.
      var previousRevision = LIVE_DATA && LIVE_DATA.meta && LIVE_DATA.meta.catalog_revision;
      var incomingRevision = data.meta.catalog_revision;
      var savedFloor=catalogRevisionFloor();
      var revisionFloor=Math.max(validRevision(previousRevision)?previousRevision:0,savedFloor.revision);
      if(revisionFloor && (!validRevision(incomingRevision) || incomingRevision<revisionFloor))return false;
      var newerGeneration=validRevision(incomingRevision) && incomingRevision>(validRevision(previousRevision)?previousRevision:0);
      if(!newerGeneration && isFinite(previousStamp) && incomingStamp<previousStamp)return false;
      if(validRevision(incomingRevision)){
        var incomingID=String(data.meta.catalog_content_id||'');
        if(!/^[a-f0-9]{64}$/.test(incomingID))return false;
        if(savedFloor.revision===incomingRevision && savedFloor.id && savedFloor.id!==incomingID)return false;
        if(previousRevision===incomingRevision && LIVE_DATA.meta.catalog_content_id &&
            LIVE_DATA.meta.catalog_content_id!==incomingID)return false;
        var entries=data.meta.tracked;
        for(var name in entries){
          if(!Object.prototype.hasOwnProperty.call(entries,name))continue;
          var entry=entries[name];
          if(!entry || !/^[a-f0-9]{40}$/.test(String(entry.sha||'')) ||
              typeof entry.link!=='string' || typeof entry.version!=='string' ||
              !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(String(entry.repo||'')) ||
              !/^[A-Za-z0-9_./-]+\.js$/.test(String(entry.path||'')) || entry.path.indexOf('..')!==-1)return false;
          if(entry.owned && entry.link!=='https://cdn.jsdelivr.net/gh/'+entry.repo+'@'+entry.sha+'/'+entry.path)return false;
        }
      }
      if (LIVE_DATA && LIVE_DATA.meta) {
        var oldEntries = LIVE_META || {}, nextEntries = data.meta.tracked;
        for (var n in oldEntries) {
          if (!Object.prototype.hasOwnProperty.call(oldEntries,n) || !nextEntries[n]) continue;
          var oldEntry = oldEntries[n], nextEntry = nextEntries[n];
          if(oldEntry.repo!==nextEntry.repo || oldEntry.path!==nextEntry.path)continue;
          if(isVersionNewer(nextEntry.version,oldEntry.version) ||
              oldEntry.published_at && nextEntry.published_at && nextEntry.published_at<oldEntry.published_at)return false;
          if(incomingRevision===previousRevision && incomingStamp===previousStamp &&
              oldEntry.sha!==nextEntry.sha && oldEntry.version===nextEntry.version &&
              (!oldEntry.published_at || !nextEntry.published_at || nextEntry.published_at<=oldEntry.published_at))return false;
        }
      }
      if(!newerGeneration && requestSerial<acceptedRequestSerial && incomingStamp<=previousStamp) return false;
      acceptedRequestSerial=Math.max(acceptedRequestSerial,requestSerial);
      if(i===0)rememberCatalogRevision(incomingRevision,String(data.meta.catalog_content_id||''));
      LIVE_DATA = data;
      LAST_LIVE_URL = url;
      lastLiveLoadAt = Date.now();
      LIVE_META = data.meta.tracked;
      applyLiveOverrides();
      // Prepare an already-verified next runtime for the fast cached-first
      // loader. No in-session JavaScript replacement is attempted.
      var storeRevision = LIVE_META['My Store'];
      var currentRuntime = window.__AlexgoodStoreRuntime;
      if (i === 0 && catalogIsKnownGood() && storeRevision &&
          /^[a-f0-9]{40}$/i.test(String(storeRevision.sha || '')) &&
          currentRuntime && currentRuntime.ready &&
          storeRevision.version && (
            isVersionNewer(currentRuntime.version,storeRevision.version) ||
            (storeRevision.version === currentRuntime.version &&
              storeRevision.sha !== currentRuntime.sha))) {
        if(releaseIsFresh('My Store'))rememberNextRuntime(storeRevision,data.meta);
      }
      for (var g = 0; g < data.results.length; g++) {
        var items = data.results[g].results || [];
        for (var entryIndex = 0; entryIndex < items.length; entryIndex++)
          LINK_MAP[items[entryIndex].name] = items[entryIndex].link;
      }
      // Optional local diagnostics must never prevent catalog delivery.
      try {
        deviceGet();
        deviceSet({last_catalog_check:Date.now(),catalog_source:url,
          last_central_sync:data.meta.last_checked_at || ''});
      } catch (error) {console.warn('[My Store] Catalog diagnostics:',error);}
      // Never silently apply a stale CDN fallback or unverified catalog.
      var autoApplied = [];
      if (i === 0 && catalogHasFreshEntries() && !suppressAutomatic) {
        try {autoApplied = updateInstalledAutomatically(Boolean(quietAutoUpdate));}
        catch (error) {console.warn('[My Store] Catalog automatic update:',error);}
      }
      if (autoApplied.length) headerBatchPendingRestart=true;
      try {if (skinRoot) refreshSkin();refreshOpenUpdateRows();refreshHeaderBatchBadge();}
      catch (error) {console.warn('[My Store] Catalog skin:',error);}
      finish(url, autoApplied);
      return true;
    }
    // The bootstrap already downloaded this exact catalog. Avoid a second
    // startup request while still honoring explicit forced refresh actions.
    var snapshot = window.__AlexgoodStoreCatalogSnapshot;
    if (!force && snapshot && snapshot.data &&
        Date.now() - snapshot.received_at >= 0 &&
        Date.now() - snapshot.received_at < LIVE_CACHE_MS) {
      var snapshotURL = snapshot.url || CONFIG.catalog + '?_bootstrap=1';
      var snapshotSource = snapshotURL.indexOf(CONFIG.catalog + '?') === 0 ? 0 :
        snapshotURL.indexOf(CONFIG.fallback + '?') === 0 ? 1 : -1;
      if (snapshotSource >= 0 && accept(snapshot.data, snapshotURL, snapshotSource)) {
        STORE_PERF.catalog_cache_hits++;
        return;
      }
    }
    if (!Lampa.Reguest) { if(requestSerial>=acceptedRequestSerial) LAST_LIVE_URL=''; return finish(CONFIG.emergency, []); }
    var URLs = [CONFIG.catalog, CONFIG.fallback];
    function attempt(i) {
      if (completed) return;
      if (i >= URLs.length) { if(requestSerial>=acceptedRequestSerial) LAST_LIVE_URL=''; return finish(CONFIG.emergency, []); }
      if (i > 0) STORE_PERF.catalog_fallbacks++;
      var url = URLs[i] + '?_v=' + Date.now();
      var started = Date.now();
      var settled = false, timer;
      STORE_PERF.catalog_requests++;
      function settle(data) {
        if (settled || completed) return;
        settled = true;
        if (typeof clearTimeout === 'function') clearTimeout(timer);
        STORE_PERF.catalog_request_ms += Date.now() - started;
        try {
          if (data && accept(typeof data==='string'?JSON.parse(data):data, url, i)) return;
        } catch (error) {
          console.warn('[My Store] Catalog request:',error);
          if (completed) return;
        }
        attempt(i+1);
      }
      timer = setTimeout(function () {settle(null);}, CATALOG_REQUEST_TIMEOUT_MS);
      try {
        var request = new Lampa.Reguest();
        request.silent(url, function(data) {settle(data);},
          function() {settle(null);}, false, {timeout:CATALOG_REQUEST_TIMEOUT_MS});
      } catch (error) {settle(null);}
    }
    attempt(0);
  }

  function catalogIsKnownGood() {
    if (!LIVE_DATA || !LIVE_DATA.meta) return false;
    var stamp = Date.parse(LIVE_DATA.meta.last_checked_at || '');
    return isFinite(stamp) && stamp > 0 && Date.now() >= stamp &&
      Date.now() - stamp <= 30 * 24 * 60 * 60 * 1000;
  }

  function catalogIsFresh() {
    if (!LIVE_DATA || !LIVE_DATA.meta) return false;
    var stamp = Date.parse(LIVE_DATA.meta.last_checked_at || '');
    // Allow delayed scheduled checks for 12 hours. Immutable forward-only
    // release pins still require verified metadata, and long outages block
    // automatic URL replacement rather than trusting indefinitely stale data.
    return isFinite(stamp) && stamp > 0 &&
      Date.now() >= stamp && Date.now() - stamp <= 12 * 60 * 60 * 1000;
  }

  // An installed Lampa entry usually has url/status but no plugin name.
  // Commit-pinned versions must be matched by repository and JS path.
  function matchingInstalled(name, meta) {
    if (!Lampa.Plugins || typeof Lampa.Plugins.get !== 'function') return [];
    var key = meta && meta.repo && meta.path ?
      (meta.repo + '/' + meta.path).toLowerCase() :
      installedGithubKey(meta && meta.link);
    return (Lampa.Plugins.get() || []).filter(function(item) {
      if (!item || !item.url) return false;
      var identity = installedGithubKey(item.url);
      var isOwnStore = name === 'My Store' &&
        /^alexgood321\/store\/(?:my_store_loader|my_store_live|my_store_v\d+(?:_\d+)*|my_store|alex_store|store)\.js$/.test(identity);
      return Boolean((meta && normalized(item.url) === normalized(meta.link)) ||
        (key && identity === key) || isOwnStore);
    });
  }

  function findInstalled(name, meta) {
    var matches = matchingInstalled(name, meta);
    if (!matches.length) return null;
    // Preserve the existing outdated-URL preference, but an enabled
    // entry must take precedence over a disabled duplicate.
    var firstActive = null;
    for (var i=0;i<matches.length;i++) {
      var candidate = matches[i];
      if (candidate.status === 0 || candidate.status === '0' || candidate.status === false) continue;
      if (!firstActive) firstActive = candidate;
      if (meta && candidate.url !== meta.link) return candidate;
    }
    return firstActive || matches[0];
  }

  function runningVersion(name) {
    // Shared first-party runtime declaration, indexed by stable repo/path.
    // A saved URL is NOT evidence that JavaScript actually executed.
    var meta = LIVE_META[name];
    var key = meta && meta.repo && meta.path ?
      (meta.repo + '/' + meta.path).toLowerCase() : '';
    var states = window.__AlexgoodPluginRuntime;
    var running = key && states && states[key];
    if (running && running.ready === true &&
        semanticVersion(running.version))
      return String(running.version);
    if (name === 'My Store' && window.__AlexgoodStoreRuntime &&
        window.__AlexgoodStoreRuntime.ready)
      return String(window.__AlexgoodStoreRuntime.version);
    if (name === 'SURS Pro' && window.LampaShelfManager &&
        window.LampaShelfManager.version) return String(window.LampaShelfManager.version);
    // HDREZKA registers the manifest of the executing JS when startPlugin runs.
    // Do not use the catalog or the saved plugin URL as evidence of execution.
    if (name === 'HDREZKA' && window.rezka_plugin_started === true &&
        Lampa.Manifest && Lampa.Manifest.plugins) {
      var records = Lampa.Manifest.plugins;
      var rezka = null;
      if (Array.isArray(records)) {
        for (var i = 0; i < records.length; i++) {
          if (records[i] && records[i].component === 'rezka_online') {
            rezka = records[i];
            break;
          }
        }
      } else rezka = records.rezka_online;
      if (rezka && semanticVersion(rezka.version))
        return String(rezka.version);
    }
    return '';
  }

  function runtimeSuffix(name, savedVersion) {
    var running = runningVersion(name);
    return running ? ' · Запущена: ' + running +
      (savedVersion && isVersionNewer(running, savedVersion) ?
        ' · нужен перезапуск Lampa' : '') : '';
  }

  function isUpdateAvailable(name) {
    // Runtime and loader are separate artifacts; their SHA values are not interchangeable.
    if(name==='My Store')return false;
    var meta = LIVE_META[name];
    if (!meta || !meta.link || !meta.sha) return false;
    var item = findInstalled(name, meta);
    if (!item || item.status === 0 || item.status === '0' || item.status === false || item.url === meta.link) return false;

    var url = String(item.url);
    var pinned = immutablePin(url);
    // A previous immutable commit is outdated even if no version string is declared.
    if (pinned) return installedGithubKey(url)===(meta.repo+'/'+meta.path).toLowerCase() &&
      !currentImmutableIdentity(name,meta,url);

    // A floating URL can serve the latest JS while this Lampa session still
    // runs an older build. The executed version is stronger evidence than
    // fetching @main again. Never infer this from unknown running state.
    if (installedGithubKey(url) !==
        (meta.repo + '/' + meta.path).toLowerCase()) return false;
    var currentVersion = installedVersion(url, meta);
    var executedVersion = runningVersion(name);
    if (executedVersion === meta.version ||
        isVersionNewer(meta.version, currentVersion) ||
        isVersionNewer(meta.version, executedVersion)) return false;
    return isVersionNewer(currentVersion, meta.version) ||
      isVersionNewer(executedVersion, meta.version);
  }

  function notice(message) {
    if (Lampa.Noty && Lampa.Noty.show) Lampa.Noty.show(message);
    else console.log('[My Store] ' + message);
  }

  // All mutations share a fresh-primary gate. The latest accepted snapshot
  // is not proof of network availability after a failed forced refresh.
  var UPDATE_HOLD_KEY = 'alexgood321_update_holds_v1';
  var UPDATE_TRANSACTION_KEY = 'alexgood321_update_transaction_v1';
  var updateWriteBusy = false;
  // Lampa.Storage.set(key, null) persists the string "null" in localStorage.
  // After restart get() returns that string (not null). Older runtimes then
  // interpret a completed transaction as a pending journal forever.
  // StorageManager: never treat Lampa's readed[] cache as a durable write.
  // Its quota fallback uses asynchronous IndexedDB; we cannot verify that
  // commit synchronously, so do not clear a journal or claim success until
  // the localStorage copy is observable. Legacy hosts exposing Storage.value
  // without localStorage may supply an independent synchronous adapter.
  var recoveryRequired=false, lastWriteError='';
  var StorageManager={
    raw:function(key){
      if(window.localStorage && typeof window.localStorage.getItem==='function')
        return window.localStorage.getItem(key);
      if(Lampa.Storage && typeof Lampa.Storage.value==='function')
        return Lampa.Storage.value(key,'');
      throw Error('Independent persistent storage unavailable');
    },
    supported:function(){
      try {this.raw(UPDATE_TRANSACTION_KEY);return true;}catch(error){return false;}
    },
    parse:function(value){
      if(value===null||value===undefined||value==='')return null;
      if(typeof value==='string'){try{return JSON.parse(value);}catch(error){return value;}}
      return value;
    },
    read:function(key){return this.parse(this.raw(key));},
    equal:function(key,expected){
      return JSON.stringify(this.read(key))===JSON.stringify(expected);
    },
    write:function(key,value){
      Lampa.Storage.set(key,value);
      if(!this.equal(key,value))throw Error('Persistent write not observable: '+key);
    },
    verifyPlugins:function(){
      var disk=this.read('plugins'),memory=Lampa.Plugins.get();
      if(!Array.isArray(disk)||!Array.isArray(memory)||
         JSON.stringify(disk)!==JSON.stringify(memory))throw Error('Persistent plugin list differs from memory');
      return true;
    },
    savePlugins:function(){
      if(Lampa.Plugins.save()===false)throw Error('Plugin save rejected');
      return this.verifyPlugins();
    }
  };
  function emptyJournal(value) {
    return value===null||value===undefined||value===false||value===0||
      value===''||value==='null'||value==='false'||value==='0';
  }
  function readUpdateJournal() {
    if(!Lampa.Storage)return false;
    var memory=Lampa.Storage.get(UPDATE_TRANSACTION_KEY,false);
    if(StorageManager.supported()){
      var persisted=StorageManager.read(UPDATE_TRANSACTION_KEY);
      if(!emptyJournal(persisted))return persisted;
    }
    return emptyJournal(memory)?false:memory;
  }
  function clearUpdateJournal() {
    StorageManager.write(UPDATE_TRANSACTION_KEY,false);
    if(readUpdateJournal())throw Error('Journal clear not observable');
    recoveryRequired=false;
  }
  function recoveryPending() {
    try {return recoveryRequired||Boolean(readUpdateJournal());}
    catch(e){return true;}
  }
  function releaseIsFresh(name) {
    var verification=LIVE_DATA && LIVE_DATA.meta && LIVE_DATA.meta.verification;
    if(!verification)return catalogIsFresh();
    var check=verification[name];
    if(!check || check.status!=='verified')return false;
    var stamp=Date.parse(check.checked_at||'');
    return isFinite(stamp)&&Date.now()+5*60*1000>=stamp&&Date.now()-stamp<=12*60*60*1000;
  }
  function catalogHasFreshEntries(){
    if(!LIVE_DATA || !LIVE_DATA.meta)return false;
    if(!LIVE_DATA.meta.verification)return catalogIsFresh();
    return Object.keys(LIVE_META).some(releaseIsFresh);
  }
  function updateBlockReason(name) {
    if(!Lampa.Storage)return 'Хранилище недоступно';
    if(recoveryPending())return 'Незавершённая операция обновления';
    if(updateWriteBusy)return 'Выполняется запись ссылок';
    if(!LAST_LIVE_URL || LAST_LIVE_URL.indexOf(CONFIG.catalog + '?')!==0)return 'Основной каталог не подтверждён';
    if(!(name?releaseIsFresh(name):catalogHasFreshEntries()))return 'Нет свежей проверки источника';
    return '';
  }
  function canWriteUpdates(name) {return !updateBlockReason(name);}
  function heldRelease(name, sha) {
    try {var holds=Lampa.Storage.get(UPDATE_HOLD_KEY,{}) || {}; return holds[name]===sha;}
    catch(e) {return true;}
  }
  function setReleaseHold(name, sha) {
    var holds=Lampa.Storage.get(UPDATE_HOLD_KEY,{}) || {};
    var copy={}; Object.keys(holds).forEach(function(k){copy[k]=holds[k];});
    if (sha) copy[name]=sha; else delete copy[name];
    StorageManager.write(UPDATE_HOLD_KEY,copy);
  }
  // UpdateManager: validate the saved list, persist a write-ahead journal and
  // backup, mutate only the planned objects, confirm the actual persisted list.
  function writeLinks(entries, backupKey, backup, rollback) {
    if(!entries.length||updateWriteBusy||recoveryPending()||!Lampa.Storage||
       !Lampa.Plugins||typeof Lampa.Plugins.save!=='function')return false;
    updateWriteBusy=true;
    var prepared=false, mutated=false, previousBackup=null;
    try {
      lastWriteError='';
      StorageManager.verifyPlugins();
      if(backupKey)previousBackup=StorageManager.read(backupKey);
      var journal={at:Date.now(),items:entries.map(function(e){
        return {name:e.name,from:e.from,to:e.to};
      })};
      // Mark prepared before attempting the write: a host can partially
      // persist and then throw. Never proceed to changing URLs in that case.
      prepared=true;
      StorageManager.write(UPDATE_TRANSACTION_KEY,journal);
      if(backupKey)StorageManager.write(backupKey,backup);
      mutated=true;
      for(var i=0;i<entries.length;i++)entries[i].item.url=entries[i].to;
      StorageManager.savePlugins();
      clearUpdateJournal();
      return true;
    } catch(error) {
      if(mutated){
        entries.forEach(function(e){e.item.url=e.from;});
        try {
          StorageManager.savePlugins();
          if(backupKey)StorageManager.write(backupKey,previousBackup===null?false:previousBackup);
          clearUpdateJournal();
        }catch(restoreError){
          recoveryRequired=true;
          console.warn('[My Store] Recovery required:',restoreError);
        }
      }else if(prepared){
        try {clearUpdateJournal();}catch(ignored){recoveryRequired=true;}
      }
      lastWriteError=String(error && error.message || error);
      console.warn('[My Store] Link transaction failed:',error);
      return false;
    }finally{updateWriteBusy=false;}
  }
  function recoverLinkTransaction(){
    if(!Lampa.Storage||!Lampa.Plugins||!Lampa.Plugins.get||!Lampa.Plugins.save)return;
    try{
      var journal=readUpdateJournal();
      if(!journal){
        if(Lampa.Storage.get(UPDATE_TRANSACTION_KEY,false)==='null')clearUpdateJournal();
        return;
      }
      if(!Array.isArray(journal.items)||!journal.items.length)return;
      var list=Lampa.Plugins.get()||[],restore=[];
      for(var i=0;i<journal.items.length;i++){
        var entry=journal.items[i],matches=list.filter(function(e){return e&&(e.url===entry.from||e.url===entry.to);});
        if(matches.length!==1)return;
        if(matches[0].url===entry.to)restore.push({item:matches[0],entry:entry});
      }
      restore.forEach(function(r){r.item.url=r.entry.from;});
      // Even if memory already contains the old URLs, verify disk; previous
      // save may have failed silently or memory may have been restored alone.
      if(restore.length)StorageManager.savePlugins();
      else {
        try{StorageManager.verifyPlugins();}catch(error){StorageManager.savePlugins();}
      }
      clearUpdateJournal();
    }catch(error){recoveryRequired=true;console.warn('[My Store] Link recovery pending:',error);}
  }
  function recordUpdate(name,from,to,event) {
    try {historyAdd(event || 'link_updated',name,from,to);deviceSet({last_update_at:Date.now()});}
    catch(e) {console.warn('[My Store] Update diagnostics:',e);}
  }
  function replaceInstalled(name, quiet) {
    var meta=LIVE_META[name], item=meta && findInstalled(name,meta);
    if (!canWriteUpdates(name) || !item || item.url===meta.link ||
        !isUpdateAvailable(name) || !automaticUpgradeIsSafe(name,meta)) return false;
    var old=item.url;
    if (!writeLinks([{name:name,item:item,from:old,to:meta.link}],UPDATE_BACKUP_KEY,
        {name:name,oldUrl:old,newUrl:meta.link})) return false;
    recordUpdate(name,old,meta.link);
    if (!quiet) notice('Ссылка '+name+' обновлена. Перезапустите Lampa.');
    return true;
  }

  function rollbackUpdate() {
    if (!Lampa.Storage || !Lampa.Plugins || !Lampa.Plugins.get) return false;
    var backup=Lampa.Storage.get(UPDATE_BACKUP_KEY,null);
    if (!backup || !backup.oldUrl || !backup.newUrl) return false;
    var matches=(Lampa.Plugins.get() || []).filter(function(e){return e && e.url===backup.newUrl;});
    if(matches.length!==1) return false;
    var pin=immutablePin(backup.newUrl);
    try {if(pin) setReleaseHold(backup.name,pin[1].toLowerCase());}catch(e){return false;}
    if(!writeLinks([{name:backup.name,item:matches[0],from:backup.newUrl,to:backup.oldUrl}])) return false;
    try {Lampa.Storage.set(UPDATE_BACKUP_KEY,null);}catch(e){}
    recordUpdate(backup.name,backup.newUrl,backup.oldUrl,'rollback');
    notice('Предыдущая ссылка восстановлена. Перезапустите Lampa.');
    return true;
  }

  function verifiedSameVersionRevision(name, url, meta, version) {
    if (!meta || !meta.repo || !meta.path || !meta.sha ||
        !semanticVersion(version) ||
        version !== meta.version ||
        installedGithubKey(url) !== (meta.repo + '/' + meta.path).toLowerCase())
      return false;
    var pin = immutablePin(url);
    if (!pin || meta.sha.indexOf(pin[1].toLowerCase()) === 0) return false;
    var history = LIVE_DATA && LIVE_DATA.meta && LIVE_DATA.meta.history &&
      LIVE_DATA.meta.history[name];
    if (!Array.isArray(history) || !history.length) return false;
    var oldIndex = -1, newIndex = -1, oldMatches = 0;
    for (var i = 0; i < history.length; i++) {
      var revision = history[i];
      if (!revision || !revision.sha || revision.version !== version) continue;
      if (revision.sha.toLowerCase().indexOf(pin[1].toLowerCase()) === 0) {
        oldIndex = i;
        oldMatches++;
      }
      if (revision.sha.toLowerCase() === meta.sha.toLowerCase()) newIndex = i;
    }
    return oldMatches === 1 && oldIndex >= 0 && newIndex > oldIndex;
  }

  function uniqueWritableTarget(name,meta) {
    var matches=matchingInstalled(name,meta);
    var active=matches.filter(function(e){return e.status!==0 && e.status!=='0' && e.status!==false;});
    if(active.length!==1) return false;
    return !matches.some(function(e){return e!==active[0] && e.url===meta.link;});
  }
  function automaticUpgradeIsSafe(name, meta) {
    var item = findInstalled(name, meta);
    if (!item || !item.url || !uniqueWritableTarget(name,meta)) return false;
    var current = installedVersion(item.url, meta);
    var running = runningVersion(name);
    var targetSemver=semanticVersion(meta.version),localSemver=semanticVersion(current||running);
    if(targetSemver && targetSemver.pre && (!localSemver || !localSemver.pre))return false;
    // Never downgrade even when @main serves older cached source to Lampa.
    if (isVersionNewer(meta.version, current) ||
        isVersionNewer(meta.version, running)) return false;
    return isVersionNewer(current, meta.version) ||
      (!immutablePin(item.url) &&
       installedGithubKey(item.url) ===
         (meta.repo + '/' + meta.path).toLowerCase() &&
       semanticVersion(current) &&
       isVersionNewer(running, meta.version)) ||
      verifiedSameVersionRevision(name, item.url, meta, current);
  }

  // Explicit recovery for a recognized floating URL whose actual JS version
  // cannot be verified. The user chooses this action; auto-update never does.
  function canPinVerifiedRelease(name, meta) {
    if (name==='My Store' || !meta || !meta.sha || !meta.link || !meta.repo || !meta.path ||
        !catalogIsKnownGood() || !uniqueWritableTarget(name,meta)) return false;
    var item = findInstalled(name, meta);
    if (!item || !item.url || item.url === meta.link ||
        item.status === 0 || item.status === '0' || item.status === false) return false;
    if (immutablePin(item.url)) return false;
    if (installedGithubKey(item.url) !==
        (meta.repo + '/' + meta.path).toLowerCase()) return false;
    var current = installedVersion(item.url, meta);
    var running = runningVersion(name);
    if (running === meta.version) return false;
    var targetSemver=semanticVersion(meta.version),localSemver=semanticVersion(current||running);
    if(targetSemver && targetSemver.pre && (!localSemver || !localSemver.pre))return false;
    return !isVersionNewer(meta.version, current) &&
      !isVersionNewer(meta.version, running);
  }

  function pinVerifiedRelease(name) {
    var meta=LIVE_META[name];
    if(!canWriteUpdates(name) || !canPinVerifiedRelease(name,meta)) return false;
    var item=findInstalled(name,meta), old=item.url;
    if(!writeLinks([{name:name,item:item,from:old,to:meta.link}],UPDATE_BACKUP_KEY,
        {name:name,oldUrl:old,newUrl:meta.link})) return false;
    recordUpdate(name,old,meta.link,'verified_manual_pin');
    notice('Закреплена версия '+name+' '+meta.version+'. Перезапустите Lampa.');
    return true;
  }

  function updateInstalledAutomatically(quiet) {
    if (!canWriteUpdates() || isPlayerOpened() || typeof document!=='undefined' && document.hidden) return [];
    var allEnabled = Lampa.Storage.get(AUTO_KEY, false);
    var ownedEnabled = Lampa.Storage.get(AUTO_OWN_KEY, false);
    if (!allEnabled && !ownedEnabled) return [];
    var changed = [];
    for (var name in LIVE_META) {
      if (Object.prototype.hasOwnProperty.call(LIVE_META,name) &&
          (allEnabled || (ownedEnabled && LIVE_META[name].owned)) &&
          !heldRelease(name,LIVE_META[name].sha) && isUpdateAvailable(name) && automaticUpgradeIsSafe(name, LIVE_META[name]) &&
          replaceInstalled(name,quiet)) changed.push(name);
    }
    if (changed.length && !quiet)
      notice('Ссылки обновлены: ' + changed.length + '. Нужен перезапуск Lampa.');
    return changed;
  }


  function notifyGitHubCheck(automaticallyUpdated, attempt) {
    // Floating (@main) URLs may require a network request to determine their
    // installed version. Do not prematurely report "no new versions".
    if (Object.keys(versionRequests).length && attempt < 40) {
      setTimeout(function () {
        notifyGitHubCheck(automaticallyUpdated, attempt + 1);
      }, 200);
      return;
    }

    var applied = Array.isArray(automaticallyUpdated) ? automaticallyUpdated : [];
    var appliedLookup = {};
    for (var i = 0; i < applied.length; i++) appliedLookup[applied[i]] = true;

    var available = [];
    var manualPinCandidates = [];
    var unknown = [];
    var pending = [], blocked=[], unverifiedSources=[];
    function report(message) {
      var authorUpdates=Object.keys(publisherChangesThisSession).filter(function(n){var m=LIVE_META[n];return m&&findInstalled(n,m)&&publisherChangesThisSession[n]===m.sha;});
      if(authorUpdates.length)message+=' Новые ревизии авторов: '+authorUpdates.slice(0,4).join(', ')+'. Ссылки не требуют замены; запуск новой сборки не подтверждён.';
      if(unverifiedSources.length)message+=' Не проверены источники: '+unverifiedSources.slice(0,4).join(', ')+(unverifiedSources.length>4?' и ещё '+(unverifiedSources.length-4):'')+'.';
      if(unknown.length && (available.length||manualPinCandidates.length||blocked.length))message+=' Не подтверждена установленная сборка: '+unknown.slice(0,4).join(', ')+'.';
      notice(message + (pending.length ? ' Ожидают перезапуска Lampa: ' + pending.slice(0,4).join(', ') + '.' : '') + (blocked.length?' Найдены, но установка пока не подтверждена: '+blocked.slice(0,4).join(', ')+'.':''));
    }
    for (var name in LIVE_META) {
      if (!Object.prototype.hasOwnProperty.call(LIVE_META,name)) continue;
      var info = LIVE_META[name];
      var current = findInstalled(name,info);
      if (!info || !current || current.status === 0 || current.status === '0' || current.status === false) continue;

      // If auto-update just replaced the URL, it must still be included
      // in the report even though it is no longer considered outdated.
      var state=updateState(name);
      if(!releaseIsFresh(name))unverifiedSources.push(name);
      if (appliedLookup[name] || state && (state.outdated && state.canUpdate || state.canLoaderUpdate)) {
        available.push(name + ' ' + (info.version || ('rev-' + info.sha.slice(0,8))));
      } else if(state && state.outdated && !state.canPin) {
        blocked.push(name+' '+info.version);
      } else if (state && state.canRestart) {
        pending.push(name + ' ' + info.version);
      } else if (state && state.canPin) {
        manualPinCandidates.push(name);
      } else if(state && state.releaseStatus==='unresolved') {
        unknown.push(name);
      }
    }

    if (available.length) {
      var visible = available.slice(0,4);
      var remainder = available.length - visible.length;
      var suffix = remainder ? ' и ещё ' + remainder : '';
      if (applied.length) {
        report('Ссылки обновлены (' + applied.length + '): ' +
          visible.join(', ') + suffix +
          '. Запущенные версии не изменились; перезапустите Lampa.');
      } else {
        report('Найдены обновления (' + available.length + '): ' +
          visible.join(', ') + suffix + '. Для установки обновите ссылку.');
      }
    } else if (manualPinCandidates.length) {
      report('В каталоге есть проверенные сборки, но запуск не подтверждён: ' +
        manualPinCandidates.slice(0,3).join(', ') +
        '. Откройте «Обновления плагинов» для ручного закрепления.');
    } else if (blocked.length) {
      report('Требуется проверка установленных сборок.');
    } else if (unknown.length) {
      report('Проверка обновлений: не удалось подтвердить установленную сборку: ' +
        unknown.slice(0,4).join(', ') + (unknown.length>4?' и ещё '+(unknown.length-4):'') + '.');
    } else if (pending.length) {
      report('Ссылки обновлены.');
    } else if(unverifiedSources.length) {
      report('По проверенным источникам новых версий для установки не найдено. Проверка не завершена для всех источников.');
    } else {
      report('Проверено. Новых версий для установки не найдено.');
    }
  }


  // Explicit status colours, independent of the global Lampa theme. Colours
  // supplement text labels; they are never the sole signal of an update.
  var UPDATE_COLORS = {
    current: {background:'#244C39',foreground:'#C5F3D3'},
    newer: {background:'#65451E',foreground:'#FFE1A2'},
    ahead: {background:'#483861',foreground:'#E8D8FF'},
    catalog: {background:'#28435D',foreground:'#D1E9FF'},
    unknown: {background:'#41434A',foreground:'#E1E2E6'}
  };

  function updateVersionBadge(label, version, status) {
    return {label:label, version:version || 'неизвестна',
      status:UPDATE_COLORS[status] ? status : 'unknown'};
  }

  function compareKnownVersion(actual, expected) {
    if (!actual || !expected) return 'unknown';
    if (actual === expected) return 'current';
    if (isVersionNewer(actual, expected)) return 'newer';
    if (isVersionNewer(expected, actual)) return 'ahead';
    return 'unknown';
  }

  function versionDisplayState(name, savedVersion, availableVersion, hasUpdate) {
    var running = runningVersion(name);
    var savedState = compareKnownVersion(savedVersion, availableVersion);
    if (!savedVersion) savedState = 'unknown';
    var runningState = running ?
      compareKnownVersion(running, availableVersion) : 'unknown';
    var hint = '';
    if (running && savedVersion && isVersionNewer(running, savedVersion)) {
      runningState = 'newer';
      hint = 'Перезапустите Lampa: работает предыдущая версия.';
    } else if (savedState === 'newer' || hasUpdate && savedState !== 'ahead') {
      hint = 'Доступна новая ссылка. Для применения потребуется перезапуск.';
    } else if (savedState === 'ahead') {
      hint = 'Сохранённая версия новее каталога. Автооткат не выполняется.';
    } else if (!running) {
      hint = 'Исполняемая версия не подтверждена плагином.';
    } else if (savedState === 'current' && runningState === 'current') {
      hint = 'Версии совпадают.';
    }
    if (savedState === 'ahead' && hint.indexOf('Автооткат') === -1)
      hint += (hint ? ' ' : '') +
        'Сохранённая версия новее каталога. Автооткат не выполняется.';
    return {
      badges: [
        updateVersionBadge('Сохранена',savedVersion || 'не определена',savedState),
        updateVersionBadge('Каталог',availableVersion || 'не определена','catalog'),
        updateVersionBadge('Запущена',running || 'не подтверждена',runningState)
      ],
      hint:hint
    };
  }

  function decorateUpdateVersionRow(item, row) {
    if (!row || !row.versionDisplay || !item || typeof item.find !== 'function') return;
    var subtitle = item.find('.selectbox-item__subtitle');
    if (!subtitle || !subtitle.length || typeof subtitle.empty !== 'function') return;
    var group = document.createElement('div');
    group.className = 'alex-update-version-badges';
    group.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:.35em .45em;' +
      'max-width:100%;margin-top:.15em;';
    var badges = row.versionDisplay.badges || [];
    for (var i = 0; i < badges.length; i++) {
      var badge = badges[i];
      var palette = UPDATE_COLORS[badge.status] || UPDATE_COLORS.unknown;
      var pill = document.createElement('span');
      pill.className = 'alex-update-version-badge alex-update-version-badge--' + badge.status;
      pill.style.cssText = 'display:inline-flex;max-width:100%;box-sizing:border-box;' +
        'align-items:center;gap:.35em;border-radius:.45em;padding:.28em .58em;' +
        'background:' + palette.background + ';color:' + palette.foreground + ';' +
        'font-size:.87em;line-height:1.35;font-weight:500;white-space:normal;';
      var label = document.createElement('span');
      label.textContent = badge.label + ':';
      label.style.cssText = 'font-weight:400;opacity:.88;';
      var version = document.createElement('strong');
      version.textContent = badge.version;
      version.style.cssText = 'font-weight:650;';
      pill.appendChild(label);
      pill.appendChild(version);
      group.appendChild(pill);
    }
    subtitle.empty().append(group);
    if (row.versionDisplay.hint) {
      var hint = document.createElement('div');
      hint.className = 'alex-update-version-hint';
      hint.textContent = row.versionDisplay.hint;
      hint.style.cssText = 'margin-top:.38em;color:inherit;opacity:.72;' +
        'font-size:.83em;line-height:1.3;white-space:normal;';
      subtitle.append(hint);
    }
    if (typeof subtitle.css === 'function') {
      subtitle.css({'white-space':'normal','overflow':'visible',
        'text-overflow':'clip','max-height':'none','line-height':'1.4'});
    }
  }

  // An up-to-date saved plugin URL is not proof that its JS is running.
  // Offer a restart action instead of misleadingly saying no update exists.
  function pluginNeedsActivation(name, meta, installed) {
    if (!meta || !installed || !installed.url || !(installed.url===meta.link ||
        name!=='My Store' && currentImmutableIdentity(name,meta,installed.url)) ||
        installed.status === 0 || installed.status === '0' ||
        installed.status === false) return false;
    var running = runningVersion(name);
    return Boolean(running && isVersionNewer(running, meta.version));
  }

  function countPendingPluginActivations() {
    var count = 0;
    for (var name in LIVE_META) {
      if (!Object.prototype.hasOwnProperty.call(LIVE_META,name)) continue;
      if (pluginNeedsActivation(name,LIVE_META[name],
          findInstalled(name,LIVE_META[name]))) count++;
    }
    return count;
  }

  var openUpdateRows=[];
  // Release identity, publisher metadata and actual execution are independent
  // evidence. In particular, lack of a runtime handshake cannot invalidate an
  // already verified immutable release URL. A publisher-owned floating URL
  // has no local immutable identity and must not be reported as a verified
  // installed build merely because the publisher's catalog is current.
  function currentImmutableIdentity(name,info,url){
    var pin=immutablePin(url);
    if(!pin||!info||!info.sha||installedGithubKey(url)!==
       (String(info.repo||'')+'/'+String(info.path||'')).toLowerCase()||
       String(info.sha).toLowerCase().indexOf(pin[1].toLowerCase())!==0)return false;
    // A shortened commit must be unambiguous in verified catalog history.
    if(pin[1].length===40)return true;
    var history=LIVE_DATA&&LIVE_DATA.meta&&LIVE_DATA.meta.history&&LIVE_DATA.meta.history[name]||[];
    return history.filter(function(e){return e.sha&&e.sha.toLowerCase().indexOf(pin[1].toLowerCase())===0;}).length===1;
  }
  function releaseEvidence(name,info,installed,saved,running) {
    var url=String(installed.url||'');
    if(name==='My Store')return running?'runtime-known':'unresolved';
    var pin=immutablePin(url);
    if(currentImmutableIdentity(name,info,url))return 'current-pin';
    if(!info.owned && !pin && normalized(url)===normalized(info.link))
      return 'publisher';
    if(semanticVersion(saved)||semanticVersion(running))return 'version-known';
    return 'unresolved';
  }
  function updateState(name) {
    var info=LIVE_META[name],installed=info && findInstalled(name,info);
    if(!installed) return null;
    var active=installed.status!==0 && installed.status!=='0' && installed.status!==false;
    var saved=installedVersion(String(installed.url),info),running=runningVersion(name);
    var ahead=isVersionNewer(info.version,saved)||isVersionNewer(info.version,running);
    var outdated=active && !ahead && isUpdateAvailable(name);
    var eligible=outdated && automaticUpgradeIsSafe(name,info);
    var canUpdate=eligible && canWriteUpdates(name);
    var canPin=active && !canUpdate && canWriteUpdates(name) && canPinVerifiedRelease(name,info);
    var loaderCandidate=name==='My Store'?loaderUpdateTarget():null;
    var canLoaderUpdate=Boolean(active && loaderCandidate && canWriteUpdates(name));
    var canRestart=active && !canUpdate && !canPin && !canLoaderUpdate &&
      (pluginNeedsActivation(name,info,installed) || name==='My Store' && (needsCoreReload()||loaderNeedsRestart()));
    var releaseStatus=active?releaseEvidence(name,info,installed,saved,running):'disabled';
    var runtimeStatus=!active?'disabled':!running?'unconfirmed':
      isVersionNewer(running,info.version)?'older':isVersionNewer(info.version,running)?'ahead':'confirmed';
    var unconfirmed=active && !outdated && !canPin && !canRestart && info.owned && !running && releaseStatus==='current-pin';
    var hint=versionDisplayState(name,saved||'',info.version||'',outdated);
    if(!active) hint.hint='Плагин отключён.';
    else if(ahead)hint.hint='Локальная версия новее каталога. Автооткат запрещён.';
    else if(canLoaderUpdate)hint.hint='Доступен загрузчик '+loaderCandidate.version+'. Закрепить по SHA без очистки кэша.';
    else if(canRestart)hint.hint='Ссылка обновлена. Для применения нужен перезапуск Lampa.';
    else if(canPin)hint.hint='Можно вручную закрепить проверенный SHA.';
    else if(outdated && !canUpdate)hint.hint=saved===null?'Новая сборка найдена; проверяется установленный JS.':
      !canWriteUpdates(name)?'Новая сборка найдена; установка отложена: '+updateBlockReason(name)+'.':
      !uniqueWritableTarget(name,info)?'Новая сборка найдена; неоднозначная установка (дубликаты).':
      'Новая сборка найдена; версия или направление SHA не подтверждены.';
    else if(unconfirmed)hint.hint=name==='SURS Pro'?'Ссылка сохранена, запуск SURS не подтверждён.':'Ссылка актуальна, выполнение JS не подтверждено.';
    else if(releaseStatus==='publisher' && !running)hint.hint='Проверена ревизия автора. Фактически загруженный JS не подтверждён.';
    else if(releaseStatus==='unresolved')hint.hint='Установленная сборка не подтверждена.';
    if(heldRelease(name,info.sha))hint.hint+=' Автоустановка отменённого SHA приостановлена.';
    var copies=matchingInstalled(name,info).length;
    if(copies>1)hint.hint+=' Установлено копий: '+copies+'.';
    return {title:name,name:name,subtitle:hint.hint+runtimeSuffix(name,saved||''),canUpdate:canUpdate,canPin:canPin,
      canRestart:canRestart,canLoaderUpdate:canLoaderUpdate,unconfirmedSurs:unconfirmed,unsafeUpdate:outdated&&!canUpdate&&!canPin,
      outdated:outdated,eligible:eligible,checking:saved===null,unconfirmed:unconfirmed,ahead:ahead,
      releaseStatus:releaseStatus,runtimeStatus:runtimeStatus,versionDisplay:hint};
  }
  function refreshOpenUpdateRows() {
    openUpdateRows=openUpdateRows.filter(function(entry){
      var node=entry.item && entry.item[0];
      if(node && document.documentElement && document.documentElement.contains &&
          !document.documentElement.contains(node))return false;
      var next=updateState(entry.row.name);
      if(!next)return false;
      Object.keys(next).forEach(function(k){entry.row[k]=next[k];});
      if(entry.item)decorateUpdateVersionRow(entry.item,entry.row);
      return true;
    });
  }
  function showUpdateCenter(forceRefresh, reportResult, reopenAfterCheck) {
    loadLive(function (resolvedUrl, autoApplied) {
      if (reportResult) {
        if (!resolvedUrl || resolvedUrl === CONFIG.emergency) {
          notice('Не удалось получить каталог обновлений.');
        } else if (resolvedUrl.indexOf(CONFIG.catalog + '?') !== 0) {
          notice('Основной каталог недоступен. Резервная копия может быть устаревшей.');
        } else if (!catalogHasFreshEntries()) {
          notice('Каталог обновлений устарел: центральная синхронизация не подтверждена.');
        } else {
          notifyGitHubCheck(autoApplied,0);
        }
        if (reopenAfterCheck !== false) showUpdateCenter(false,false);
        return;
      }
      if (!Lampa.Select || typeof Lampa.Select.show !== 'function') {
        return notice('Меню обновлений недоступно');
      }
      var rows=[],count=0;
      openUpdateRows=[];
      for(var name in LIVE_META){
        if(!Object.prototype.hasOwnProperty.call(LIVE_META,name))continue;
        var state=updateState(name);
        if(!state)continue;
        if(state.outdated||state.canPin||state.canRestart||state.canLoaderUpdate)count++;
        state.onDraw=function(item,row){
          for(var i=0;i<openUpdateRows.length;i++) if(openUpdateRows[i].row===row){openUpdateRows[i].item=item;decorateUpdateVersionRow(item,row);return;}
          openUpdateRows.push({item:item,row:row});decorateUpdateVersionRow(item,row);
        };
        rows.push(state);
        openUpdateRows.push({row:state,item:null});
      }
      if (rows.length === 0) rows.push({title:'Установленных отслеживаемых плагинов нет', action:'none'});
      var enabled = Boolean(Lampa.Storage && Lampa.Storage.get(AUTO_KEY, false));
      rows.push({title:'Автообновление ссылок: ' + (enabled ? 'включено' : 'выключено'),
        subtitle:'По умолчанию отключено. При включении требуется перезапуск Lampa.',
        action:'auto'});
      var headerEnabled = isHeaderBatchEnabled();
      rows.push({
        title:'Кнопка обновления в шапке: ' + (headerEnabled ? 'включена' : 'выключена'),
        subtitle:'Одно нажатие обновляет все подтверждённые ссылки. По умолчанию выключена.',
        action:'header_batch_toggle'
      });
      var storeHeaderEnabled = isHeaderStoreShortcutEnabled();
      rows.push({
        title:'Иконка «Мои плагины» в шапке: ' + (storeHeaderEnabled ? 'включена' : 'выключена'),
        subtitle:'Быстрый переход в магазин с верхней панели. Настраивается отдельно для этого устройства.',
        action:'header_store_toggle'
      });
      var diagnostics=installedDiagnostics();
      rows.push({title:'Диагностика плагинов'+(diagnostics.length?' ('+diagnostics.length+')':''),
        subtitle:'Что означают красные значки, ошибки запуска и проверки 200/500',
        action:'diagnostics'});
      rows.push({title:'Откат последней замены ссылки',action:'rollback'});
      rows.push({title:'Проверить каталог повторно',action:'refresh'});
      rows.push({title:'Обновить мои и перезапустить',action:'apply_owned'});
      rows.push({title:'Данные этого устройства и журнал',action:'device'});
      rows.push({title:'Перезапустить Lampa без очистки кэша',action:'reload'});
      Lampa.Select.show({
        title: 'Обновления плагинов' + (count ? ' (' + count + ')' : ''),
        items: rows,
        onSelect: function (row) {
          if(row.name){var current=updateState(row.name);if(current)Object.keys(current).forEach(function(k){row[k]=current[k];});}
          openUpdateRows=[];
          if (row.action === 'auto') {
            if (Lampa.Storage) Lampa.Storage.set(AUTO_KEY, !enabled);
            if (!enabled) updateInstalledAutomatically();
            notice('Автообновление ' + (!enabled ? 'включено' : 'выключено'));
          } else if (row.action === 'header_batch_toggle') {
            if (Lampa.Storage) Lampa.Storage.set(HEADER_BATCH_KEY, !headerEnabled);
            syncHeaderBatchButton();
            notice('Кнопка обновления в шапке ' + (!headerEnabled ? 'включена' : 'выключена'));
            showUpdateCenter(false,false);
          } else if (row.action === 'header_store_toggle') {
            if (Lampa.Storage) Lampa.Storage.set(HEADER_STORE_KEY,!storeHeaderEnabled);
            syncHeaderStoreShortcut();
            notice('Иконка «Мои плагины» в шапке ' + (!storeHeaderEnabled ? 'включена' : 'выключена'));
            showUpdateCenter(false,false);
          } else if (row.action === 'diagnostics') {
            showPluginDiagnostics();
          } else if (row.action === 'rollback') {
            if (!rollbackUpdate()) notice('Нет ссылки для отката');
          } else if (row.action === 'refresh') {
            showUpdateCenter(true, true);
          } else if (row.action === 'apply_owned') {
            applyOwnedAndReload();
          } else if (row.action === 'device') {
            showThisDevice(true);
          } else if (row.action === 'reload') {
            confirmReload();
          } else if(row.canLoaderUpdate) {
            Lampa.Select.show({title:'Обновить загрузчик My Store?',items:[
              {title:'Закрепить новую проверенную сборку',action:'confirm'},
              {title:'Отмена',action:'cancel'}],onSelect:function(choice){
                if(choice.action==='confirm' && !updateLoaderLink(false))notice('Не удалось обновить загрузчик.');
              }});
          } else if (row.canUpdate) {
            var selected = row.name;
            Lampa.Select.show({
              title: 'Обновить ' + selected + '?',
              items: [{title:'Заменить установленную ссылку',action:'confirm'},
                      {title:'Отмена',action:'cancel'}],
              onSelect: function (decision) {
                if (decision.action === 'confirm') {
                  if (!replaceInstalled(selected)) notice('Обновление не удалось');
                }
              }
            });
          } else if (row.canPin) {
            var selectedPin = row.name;
            Lampa.Select.show({
              title: 'Закрепить проверенный релиз ' + selectedPin + '?',
              items: [
                {title:'Заменить плавающую ссылку на SHA из каталога',action:'confirm'},
                {title:'Отмена',action:'cancel'}
              ],
              onSelect:function(decision) {
                if (decision.action === 'confirm' && !pinVerifiedRelease(selectedPin))
                  notice('Не удалось закрепить сборку: проверьте версию и установку');
              }
            });
          } else if (row.canRestart) {
            confirmReload();
          } else if (row.unconfirmedSurs) {
            showPluginDiagnostics();
          } else if (row.unsafeUpdate || row.checking) {
            notice(row.versionDisplay.hint);
          } else if (row.action !== 'none') {
            notice('Обновление не требуется');
          }
        }
      });
    }, Boolean(forceRefresh), Boolean(reportResult));
  }


  // Device inventory v2.4: local observations, not proof of executed JS version.
  var DEVICE_KEY = 'alexgood321_device_record_v1';
  var HISTORY_KEY = 'alexgood321_device_history_v1';
  var BATCH_BACKUP_KEY = 'alexgood321_batch_backup_v1';
  var AUTO_OWN_KEY = 'alexgood321_auto_own_v1';
  var deviceCache = null;
  var catalogRefreshBusy = false;
  var firstCatalogPoll = true;

  function deviceGet() {
    if (deviceCache) return deviceCache;
    var record = null;
    try {
      if (Lampa.Storage) record = Lampa.Storage.get(DEVICE_KEY, null);
    } catch (e) {}
    if (!record || !record.id || typeof record !== 'object') {
      var randomPart = '';
      try {
        if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
          var bytes = new Uint8Array(16);
          window.crypto.getRandomValues(bytes);
          for (var n=0; n<bytes.length; n++)
            randomPart += ('0' + bytes[n].toString(16)).slice(-2);
        }
      } catch (error) {}
      if (!randomPart) randomPart=String(Math.random()).slice(2, 12)+String(Math.random()).slice(2, 10);
      record = {id: randomPart, created_at: Date.now(), name: ''};
    }
    if (!record.name) {
      var suggested = '';
      try { suggested = Lampa.Storage.get('device_name',''); } catch(e) {}
      record.name = suggested && String(suggested).trim() ? String(suggested).trim() : 'Это устройство';
    }
    deviceCache = record;
    deviceSet({last_store_start: Date.now()});
    return deviceCache;
  }

  function deviceSet(properties) {
    var device = deviceCache || deviceGet();
    for (var key in properties) {
      if (Object.prototype.hasOwnProperty.call(properties,key)) device[key]=properties[key];
    }
    if (Lampa.Storage) Lampa.Storage.set(DEVICE_KEY,device);
  }

  function localHistory() {
    var entries = [];
    try { if (Lampa.Storage) entries = Lampa.Storage.get(HISTORY_KEY,[]) || []; } catch(e){}
    return Array.isArray(entries) ? entries : [];
  }

  function historyAdd(event, plugin, oldUrl, newUrl) {
    var entries = localHistory();
    entries.unshift({
      time: Date.now(), event: event, plugin: plugin || '',
      from: oldUrl || '', to: newUrl || ''
    });
    if (entries.length > 80) entries.length = 80;
    if (Lampa.Storage) Lampa.Storage.set(HISTORY_KEY, entries);
  }

  function displayTime(value) {
    if (!value) return 'нет данных';
    try { return new Date(value).toLocaleString('ru-RU'); }
    catch (e) { return 'нет данных'; }
  }

  function loadedUrls() {
    try {
      return Lampa.Plugins && typeof Lampa.Plugins.loaded === 'function' ?
        (Lampa.Plugins.loaded() || []) : [];
    } catch(e) {return [];}
  }

  function snapshotThisDevice() {
    var result = {};
    try {
      var installed = Lampa.Plugins && Lampa.Plugins.get ? Lampa.Plugins.get() : [];
      var loaded = loadedUrls();
      for (var i = 0; i < installed.length; i++) {
        var item = installed[i];
        if (!item || !item.url) continue;
        var ref = metadataForURL(item.url);
        var name = ref ? ref.name : (item.name || 'Без названия');
        result[item.url] = {
          name: name,
          version: installedVersion(item.url, ref && ref.latest) || '',
          enabled: item.status === 1,
          loaded_url: loaded.indexOf(item.url) !== -1
        };
      }
      deviceSet({inventory:result,last_inventory_check:Date.now()});
      var log = localHistory(), changed = false;
      for (var j = 0; j < log.length; j++) {
        var entry=log[j];
        if (entry.event === 'link_updated' && !entry.loaded_at &&
            entry.to && loaded.indexOf(entry.to) !== -1) {
          entry.loaded_at=Date.now();
          changed=true;
        }
      }
      if (changed && Lampa.Storage) Lampa.Storage.set(HISTORY_KEY,log);
    } catch (e) {
      console.warn('[My Store] Device snapshot:',e);
    }
  }

  function rebootLampa() {
    historyAdd('reload_requested','','','');
    if (typeof window !== 'undefined' && window.location &&
        typeof window.location.reload === 'function') {
      setTimeout(function () { window.location.reload(); }, 450);
      return true;
    }
    notice('Автоматический перезапуск в этой сборке Lampa недоступен');
    return false;
  }


  function confirmReload() {
    if (!Lampa.Select || !Lampa.Select.show) return rebootLampa();
    Lampa.Select.show({
      title:'Перезапустить Lampa?',
      items:[
        {title:'Перезапустить без очистки кэша',action:'do_reload'},
        {title:'Отмена',action:'cancel'}
      ],
      onSelect:function(item) {
        if (item.action === 'do_reload') rebootLampa();
      }
    });
  }

  function applyOwnedBatch() {
    // Share the verified forward-only plan with toolbar and auto-update.
    var plan = getSafeBatchPlan();
    var owned = plan.items.filter(function(entry) {
      return entry.loader || LIVE_META[entry.name] && LIVE_META[entry.name].owned;
    });
    return saveSafeBatch(owned);
  }

  function rollbackOwnedBatch() {
    if(!Lampa.Storage || !Lampa.Plugins || !Lampa.Plugins.get) return false;
    var previous=Lampa.Storage.get(BATCH_BACKUP_KEY,null);
    if(!previous || !Array.isArray(previous.items) || !previous.items.length) return false;
    var entries=[];
    for(var i=0;i<previous.items.length;i++){
      var e=previous.items[i],matches=(Lampa.Plugins.get()||[]).filter(function(x){return x && x.url===e.to;});
      if(matches.length!==1) return false;
      entries.push({name:e.name,item:matches[0],from:e.to,to:e.from});
    }
    try {entries.forEach(function(e){var pin=immutablePin(e.from);if(pin) setReleaseHold(e.name,pin[1].toLowerCase());});}
    catch(e){return false;}
    if(!writeLinks(entries)) return false;
    entries.forEach(function(e){recordUpdate(e.name,e.from,e.to,'rollback');});
    try {Lampa.Storage.set(BATCH_BACKUP_KEY,null);}catch(e){}
    return true;
  }

  function isHeaderBatchEnabled() {
    try {
      return Boolean(Lampa.Storage && Lampa.Storage.get(HEADER_BATCH_KEY,false));
    } catch(e) { return false; }
  }

  function isPlayerOpened() {
    try {
      return Boolean(Lampa.Player && typeof Lampa.Player.opened === 'function' &&
        Lampa.Player.opened());
    } catch(e) { return true; }
  }

  function loaderUpdateTarget() {
    var meta=LIVE_META['My Store'],loader=LIVE_DATA && LIVE_DATA.meta && LIVE_DATA.meta.loader;
    var boot=window.AlexgoodStoreBootstrap,version=boot && boot.version;
    if(!meta || !loader || loader.path!=='my_store_loader.js' ||
       !/^[a-f0-9]{40}$/.test(String(loader.sha||'')) ||
       !semanticVersion(loader.version) || !semanticVersion(version) ||
       isVersionNewer(loader.version,version))return null;
    var item=findInstalled('My Store',meta);
    if(!item || !uniqueWritableTarget('My Store',meta) ||
       item.status===0 || item.status==='0' || item.status===false ||
       installedGithubKey(item.url)!=='alexgood321/store/my_store_loader.js')return null;
    var target='https://cdn.jsdelivr.net/gh/Alexgood321/store@'+loader.sha+'/my_store_loader.js';
    if(item.url===target || matchingInstalled('My Store',meta).some(function(other){return other!==item && other.url===target;}))return null;
    var pin=immutablePin(item.url);
    // A different immutable loader can only move forward by a known version.
    if(pin) {
      var history=loader.history||[],old=history.filter(function(e){return e && e.sha && e.sha.indexOf(pin[1].toLowerCase())===0;});
      var executed=boot && boot.state && boot.state.loader_sha;
      var known=old.length===1?old[0].version:executed && executed.indexOf(pin[1].toLowerCase())===0?version:'';
      if(!isVersionNewer(known,loader.version))return null;
    }
    return {name:'My Store',item:item,from:item.url,to:target,loader:true,sha:loader.sha,version:loader.version};
  }
  function updateLoaderLink(quiet) {
    var entry=loaderUpdateTarget();
    if(!entry || !canWriteUpdates('My Store'))return false;
    if(!writeLinks([entry],UPDATE_BACKUP_KEY,{name:entry.name,oldUrl:entry.from,newUrl:entry.to}))return false;
    recordUpdate(entry.name,entry.from,entry.to);
    headerBatchPendingRestart=true;
    if(!quiet)notice('Загрузчик My Store '+entry.version+' закреплён по SHA. Перезапустите Lampa.');
    return true;
  }
  function loaderNeedsRestart() {
    var meta=LIVE_META['My Store'],loader=LIVE_DATA && LIVE_DATA.meta && LIVE_DATA.meta.loader;
    var boot=window.AlexgoodStoreBootstrap,version=boot && boot.version;
    if(!meta||!loader||!/^[a-f0-9]{40}$/.test(String(loader.sha||''))||!semanticVersion(version)||!semanticVersion(loader.version))return false;
    var item=findInstalled('My Store',meta);
    return Boolean(item && item.status!==0 && item.status!=='0' && item.status!==false &&
      item.url==='https://cdn.jsdelivr.net/gh/Alexgood321/store@'+loader.sha+'/my_store_loader.js' &&
      isVersionNewer(version,loader.version));
  }
  function needsCoreReload() {
    var meta=LIVE_META['My Store'];
    var core=window.__AlexgoodStoreRuntime;
    if (!meta || !core || core.ready !== true || !meta.sha || !core.sha ||
        !meta.version || !core.version) return false;
    if (isVersionNewer(meta.version,core.version)) return false;
    return meta.sha.toLowerCase() !== core.sha.toLowerCase();
  }

  function getSafeBatchPlan() {
    var result = {items:[],skipped:[],already:0};
    for (var name in LIVE_META) {
      if (!Object.prototype.hasOwnProperty.call(LIVE_META,name)) continue;
      var meta=LIVE_META[name];
      if (!meta || !meta.link || !meta.sha) continue;
      var installed=findInstalled(name,meta);
      if (!installed || !installed.url || installed.status === 0 ||
          installed.status === '0' || installed.status === false) continue;
      if (installed.url === meta.link) {result.already++;continue;}
      var state=updateState(name);
      if(!state || !state.outdated)continue;
      // All tracked installed plugins are eligible; missing/older semantic
      // versions or unverifiable GitHub revisions are deliberately skipped.
      if (!state.eligible || LIVE_DATA && LIVE_DATA.meta && LIVE_DATA.meta.verification && !releaseIsFresh(name)) {
        result.skipped.push(name);
        continue;
      }
      result.items.push({name:name,item:installed,from:installed.url,to:meta.link});
    }
    var loaderEntry=loaderUpdateTarget();
    if(loaderEntry && canWriteUpdates('My Store'))result.items.push(loaderEntry);
    return result;
  }

  function skippedBatchText(names) {
    if (!names || !names.length) return '';
    var first = names.slice(0, 3).join(', ');
    return ' Пропущены: ' + first +
      (names.length > 3 ? ' и ещё ' + (names.length - 3) : '') +
      ' (неподтверждённая версия или SHA).';
  }

  function saveSafeBatch(plan) {
    if(!canWriteUpdates() || !plan || !plan.length) return 0;
    var changed=plan.filter(function(entry){
      if(entry.loader) {
        var currentLoader=loaderUpdateTarget();
        if(!currentLoader || !canWriteUpdates('My Store') || currentLoader.from!==entry.from || currentLoader.to!==entry.to)return false;
        entry.item=currentLoader.item;
        return true;
      }
      var meta=LIVE_META[entry.name];
      var actual=meta && findInstalled(entry.name,meta);
      if(!actual || actual.url!==entry.from)return false;
      entry.item=actual;
      return meta && canWriteUpdates(entry.name) && entry.to===meta.link &&
        isUpdateAvailable(entry.name) && automaticUpgradeIsSafe(entry.name,meta);
    });
    if(!changed.length) return 0;
    if(!writeLinks(changed,BATCH_BACKUP_KEY,{at:Date.now(),items:changed.map(function(e){
      return {name:e.name,from:e.from,to:e.to};
    })})) return -1;
    changed.forEach(function(e){recordUpdate(e.name,e.from,e.to);});
    return changed.length;
  }

  function refreshHeaderBatchBadge() {
    if (!headerBatchButton || !isHeaderBatchEnabled()) return;
    var count=0, blocked=0;
    for(var name in LIVE_META){
      if(!Object.prototype.hasOwnProperty.call(LIVE_META,name))continue;
      var state=updateState(name);
      if(!state)continue;
      if(state.canUpdate||state.canLoaderUpdate||state.canRestart)count++;
      else if(state.outdated)blocked++;
    }
    var total=count+blocked;
    var bubble=headerBatchButton.find('.alex-store-header-batch-count');
    if (bubble && bubble.length) {
      bubble.text(headerBatchPendingRestart ? '✓' :
        (total>0?String(total>9?'9+':total):''));
      bubble.toggle(headerBatchPendingRestart || total>0);
    }
    headerBatchButton.toggleClass('alex-store-header-batch-update',total>0);
    headerBatchButton.toggleClass('alex-store-header-batch-restart',headerBatchPendingRestart);
    headerBatchButton.attr('title',headerBatchPendingRestart ?
      'Ссылки обновлены. Перезапустите Lampa.' :
      (total ? 'Обновления: '+total+(blocked?' · заблокировано: '+blocked+' · '+(updateBlockReason()||'проверка версий'):'') : 'Проверить и обновить плагины'));
    headerBatchButton.attr('aria-label','My Store: '+
      (total ? total+' обновлений, '+blocked+' ожидают проверки' : 'проверить все обновления'));
  }

  function ensureHeaderBatchStyle() {
    if (typeof document === 'undefined' || !document.head ||
        typeof document.createElement !== 'function' ||
        typeof document.getElementById !== 'function') return;
    var id='alex-store-header-batch-style-v341';
    if (document.getElementById(id)) return;
    var style=document.createElement('style');
    style.id=id;
    // Scoped to this button: leave Lampa's stock refresh and other icons alone.
    style.textContent=
      '.head__action.alex-store-header-batch{'+
        'background-color:#186F68!important;color:#F6FFFD!important;'+
        'border-radius:50%!important;'+
        'box-shadow:inset 0 0 0 1px rgba(255,255,255,.17)!important;'+
        'transition:background-color .18s ease,box-shadow .18s ease;'+
      '}'+
      '.head__action.alex-store-header-batch svg{'+
        'width:1.65em!important;height:1.65em!important;'+
        'stroke:currentColor!important;stroke-width:2.2!important;'+
        'fill:none!important;flex-shrink:0;'+
      '}'+
      '.head__action.alex-store-header-batch.alex-store-header-batch-update{'+
        'background-color:#A96D25!important;color:#FFFFFF!important;'+
      '}'+
      '.head__action.alex-store-header-batch.alex-store-header-batch-restart{'+
        'background-color:#287D54!important;color:#FFFFFF!important;'+
      '}'+
      '.head__action.alex-store-header-batch.alex-store-header-batch-busy{'+
        'background-color:#385D8B!important;color:#FFFFFF!important;'+
      '}'+
      '.head__action.alex-store-header-batch.focus,'+
      '.head__action.alex-store-header-batch.hover{'+
        'box-shadow:inset 0 0 0 2px #FFFFFF,0 0 0 2px rgba(255,255,255,.3)!important;'+
      '}';
    document.head.appendChild(style);
  }

  function syncHeaderBatchButton() {
    if (!isHeaderBatchEnabled()) {
      if (headerBatchButton) {
        headerBatchButton.remove();
        headerBatchButton=null;
      }
      return;
    }
    if (headerBatchButton) {refreshHeaderBatchBadge();return;}
    if (!Lampa.Head || typeof Lampa.Head.addIcon !== 'function') return;
    ensureHeaderBatchStyle();
    // Clean circular synchronization icon: no overlapping download arrow.
    var svg='<svg viewBox="0 0 24 24" width="24" height="24" '+
      'fill="none" stroke="currentColor" stroke-width="2.2" '+
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+
      '<path d="M3 12a9 9 0 0 1 15.36-6.36L21 8"/>'+
      '<path d="M21 3v5h-5"/>'+
      '<path d="M21 12a9 9 0 0 1-15.36 6.36L3 16"/>'+
      '<path d="M8 16H3v5"/>'+
      '</svg><span class="alex-store-header-batch-count"></span>';
    headerBatchButton=Lampa.Head.addIcon(svg,function(){runHeaderBatch();});
    if (!headerBatchButton) return;
    headerBatchButton.addClass('alex-store-header-batch');
    headerBatchButton.css({'position':'relative','flex-shrink':'0'});
    var bubble=headerBatchButton.find('.alex-store-header-batch-count');
    if (bubble && bubble.length) bubble.css({
      'position':'absolute','top':'0','right':'0',
      'display':'none','background':'#d9a34e','color':'#191919',
      'border-radius':'999px','min-width':'1.4em','height':'1.4em',
      'line-height':'1.4em','font-size':'.53em','font-weight':'bold',
      'text-align':'center','padding':'0 .16em','pointer-events':'none'
    });
    // Native Lampa selector dispatches hover:enter. Also support pointer
    // click when a web shell does not synthesize the hover event.
    headerBatchButton.on('click.alex_store_batch',function(){runHeaderBatch();});
    refreshHeaderBatchBadge();
  }


  // Optional quick access to the personal plugin store. Keep independent of
  // the batch-update button and use the native Lampa head selector for DPAD.
  function isHeaderStoreShortcutEnabled() {
    try {
      return Boolean(Lampa.Storage && Lampa.Storage.get(HEADER_STORE_KEY,false));
    } catch (error) {return false;}
  }

  function ensureHeaderStoreShortcutStyle() {
    if (typeof document === 'undefined' || !document.head ||
        typeof document.createElement !== 'function' ||
        typeof document.getElementById !== 'function') return;
    var id='alex-store-header-shortcut-style-v342';
    if (document.getElementById(id)) return;
    var style=document.createElement('style');
    style.id=id;
    style.textContent=
      '.head__action.alex-store-header-shortcut{'+
        'color:#EAF0F9!important;background-color:#303B49!important;'+
        'border-radius:50%!important;'+
        'box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)!important;'+
      '}'+
      '.head__action.alex-store-header-shortcut svg{'+
        'width:1.45em!important;height:1.45em!important;'+
        'stroke:currentColor!important;stroke-width:1.9!important;'+
        'fill:none!important;flex-shrink:0;'+
      '}'+
      '.head__action.alex-store-header-shortcut.focus,'+
      '.head__action.alex-store-header-shortcut.hover{'+
        'box-shadow:inset 0 0 0 2px #FFFFFF,0 0 0 2px rgba(255,255,255,.3)!important;'+
      '}';
    document.head.appendChild(style);
  }

  function syncHeaderStoreShortcut() {
    if (!isHeaderStoreShortcutEnabled()) {
      if (headerStoreShortcutButton) {
        headerStoreShortcutButton.remove();
        headerStoreShortcutButton=null;
      }
      return;
    }
    if (headerStoreShortcutButton) return;
    if (!Lampa.Head || typeof Lampa.Head.addIcon !== 'function') return;
    ensureHeaderStoreShortcutStyle();

    // Four separate rounded tiles match the icon in the settings menu.
    var svg='<svg viewBox="0 0 24 24" width="24" height="24" '+
      'fill="none" stroke="currentColor" stroke-width="1.9" '+
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+
      '<rect x="3" y="3" width="7" height="7" rx="1.5"/>'+
      '<rect x="14" y="3" width="7" height="7" rx="1.5"/>'+
      '<rect x="3" y="14" width="7" height="7" rx="1.5"/>'+
      '<rect x="14" y="14" width="7" height="7" rx="1.5"/>'+
      '</svg>';
    function activate() {
      var now=Date.now();
      // Lampa may emit both hover:enter and click for one touch.
      if (now-headerStoreShortcutLastClick < 650) return;
      headerStoreShortcutLastClick=now;
      openStore();
    }
    headerStoreShortcutButton=Lampa.Head.addIcon(svg,activate);
    if (!headerStoreShortcutButton) return;
    headerStoreShortcutButton.addClass('alex-store-header-shortcut');
    headerStoreShortcutButton.attr('title','Мои плагины');
    headerStoreShortcutButton.attr('aria-label','Открыть Мои плагины');
    headerStoreShortcutButton.on('click.alex_store_shortcut',activate);
  }

  function waitForBatchVersions(callback, attempt) {
    var tasks=Object.keys(versionRequests);
    if (!tasks.length || attempt >= 16) return callback();
    setTimeout(function(){waitForBatchVersions(callback,attempt+1);},250);
  }

  function runHeaderBatch() {
    if (!isHeaderBatchEnabled() || headerBatchBusy) return;
    if (Date.now()-headerBatchLastClick < 850) return;
    headerBatchLastClick=Date.now();
    headerBatchBusy=true;
    if (headerBatchButton) headerBatchButton.addClass('alex-store-header-batch-busy');
    loadLive(function(url) {
      function done() {
        headerBatchBusy=false;
        if (headerBatchButton) headerBatchButton.removeClass('alex-store-header-batch-busy');
        refreshHeaderBatchBadge();
      }
      if (!url || url.indexOf(CONFIG.catalog + '?')!==0 || !catalogHasFreshEntries()) {
        done();
        notice('Массовое обновление отменено: нет свежего подтверждённого каталога.');
        return;
      }
      // First pass may request JS headers for unknown installed versions.
      // Wait briefly for those checks rather than silently skipping them.
      getSafeBatchPlan();
      waitForBatchVersions(function() {
        if (!catalogHasFreshEntries()) {
          done();
          notice('Массовое обновление отменено: отсутствует проверенная версия каталога.');
          return;
        }
        if(!canWriteUpdates()) {
          done();notice('Обновление отложено: '+updateBlockReason()+'.');return;
        }
        var plan=getSafeBatchPlan();
        var corePending=needsCoreReload()||loaderNeedsRestart();
        var pendingRestart=headerBatchPendingRestart ||
          countPendingPluginActivations() > 0;
        if (!plan.items.length && !corePending && !pendingRestart) {
          done();
          notice('Подтверждённых обновлений нет.'+
            skippedBatchText(plan.skipped));
          return;
        }
        var saved=plan.items.length ? saveSafeBatch(plan.items) : 0;
        if (saved<0) {
          done();
          notice(recoveryPending()?'Не удалось подтвердить запись или откат. Требуется восстановление журнала.':'Не удалось сохранить массовое обновление. Ссылки восстановлены.');
          return;
        }
        if (saved===0 && !corePending && !pendingRestart) {
          done();
          notice('Не найдено подтверждённых новых ссылок.');
          return;
        }
        headerBatchPendingRestart=true;
        done();
        var description=(saved ? 'Обновлено ссылок: '+saved :
          (pendingRestart ? 'Ранее обновлённые ссылки готовы к применению' :
            'Новых ссылок не требуется'))+
          (corePending ? '. Доступно обновление ядра My Store' : '')+
          skippedBatchText(plan.skipped)+'.';
        if (isPlayerOpened()) {
          notice(description+' Просмотр не прерывается; перезапустите Lampa позже.');
        } else {
          if (window.location && typeof window.location.reload === 'function') {
            notice(description+' Lampa перезапустится для применения обновлений.');
            setTimeout(function(){rebootLampa();},1600);
          } else {
            notice(description+' Для применения перезапустите Lampa.');
          }
        }
      },0);
    },true,true,true);
  }

  function applyOwnedAndReload() {
    loadLive(function(url) {
      if (!url || url.indexOf(CONFIG.catalog + '?') !== 0 ||
          !catalogHasFreshEntries())
        return notice('Нет подтверждённого каталога. Обновление отменено.');
      if (!Lampa.Select || typeof Lampa.Select.show !== 'function') return;
      getSafeBatchPlan();
      waitForBatchVersions(function() {
        if (!catalogHasFreshEntries())
          return notice('Каталог устарел. Обновление отменено.');
        var plan = getSafeBatchPlan();
        var candidates = plan.items.filter(function(entry) {
          return entry.loader || LIVE_META[entry.name] && LIVE_META[entry.name].owned;
        });
        var skipped = plan.skipped.filter(function(name) {
          return LIVE_META[name] && LIVE_META[name].owned;
        });
        if (!candidates.length) {
          if (skipped.length)
            return notice('Безопасное обновление не подтверждено.' +
              skippedBatchText(skipped));
          return notice('Мои плагины уже используют актуальные ссылки.');
        }
        Lampa.Select.show({
          title:'Обновить '+candidates.length+' и перезапустить?',
          items:[{title:'Применить и перезапустить',action:'apply'},
                 {title:'Отмена',action:'cancel'}],
          onSelect:function(choice) {
            if (choice.action !== 'apply') return;
            // Revalidate before writing in case installed URLs changed.
            var count = applyOwnedBatch();
            if (count > 0) {
              notice('Обновлено ссылок: '+count+skippedBatchText(skipped));
              rebootLampa();
            } else if (count < 0)
              notice(recoveryPending()?'Не удалось подтвердить запись или откат. Требуется восстановление журнала.':'Не удалось сохранить обновления. Ссылки восстановлены.');
            else
              notice('Обновление отменено: версия или SHA больше не подтверждены.');
          }
        });
      },0);
    },true,true,true);
  }

  function showPerformance() {
    if (!Lampa.Select || typeof Lampa.Select.show !== 'function') return;
    var boot = window.AlexgoodStoreBootstrap && window.AlexgoodStoreBootstrap.state || {};
    var bootPerf = boot.metrics || {};
    var hc = window.__LampaPluginPerf && window.__LampaPluginPerf.home_categories || {};
    var surs = window.SURS_PERFORMANCE || {};
    var rows = [
      {title:'My Store',subtitle:'Инициализация: ' + STORE_PERF.ready_ms + ' мс · запросов каталога: ' +
        STORE_PERF.catalog_requests + ' · суммарное ожидание: ' + STORE_PERF.catalog_request_ms + ' мс'},
      {title:'Кэш каталога',subtitle:'Попаданий: ' + STORE_PERF.catalog_cache_hits +
        ' · резервных запросов: ' + STORE_PERF.catalog_fallbacks +
        ' · загрузчик: ' + (bootPerf.catalog_ms || 0) + ' мс'},
      {title:'Обновления версий',subtitle:'Дополнительных JS-запросов: ' +
        STORE_PERF.version_requests + ' · прочитано JS: ' + STORE_PERF.version_bytes + ' символов'},
      {title:'Интерфейс My Store',subtitle:'Обходов: ' + STORE_PERF.dom_scans +
        ' · сумма: ' + STORE_PERF.dom_scan_ms + ' мс · максимум: ' +
        STORE_PERF.dom_max_ms + ' мс'},
      {title:'Наблюдатель DOM',subtitle:'Событий: ' + STORE_PERF.observer_records +
        ' · проигнорировано: ' + STORE_PERF.observer_ignored +
        ' · обновлений назначено: ' + STORE_PERF.observer_scheduled},
      {title:'Home Categories',subtitle:'Обходов: ' + (hc.scans || 0) +
        ' · сумма: ' + (hc.total_ms || 0) + ' мс · максимум: ' +
        (hc.max_ms || 0) + ' мс'},
      {title:'SURS',subtitle:'Инициализация: ' + (surs.init_ms || 0) +
        ' мс · версия: ' + (window.LampaShelfManager && window.LampaShelfManager.version || 'неизвестна')}
    ];
    Lampa.Select.show({title:'My Store · производительность',items:rows,onSelect:function(){}});
  }

  function showLocalHistory() {
    if (!Lampa.Select || !Lampa.Select.show) return;
    var names = {
      link_updated:'Ссылка обновлена',
      rollback:'Откат ссылки',
      reload_requested:'Запрошен перезапуск'
    };
    var events=localHistory().slice(0,40).map(function(e){
      return {title:(names[e.event] || e.event) + (e.plugin?' · '+e.plugin:''),
        subtitle:displayTime(e.time) + (e.loaded_at?' · адрес загружен: '+displayTime(e.loaded_at):'')};
    });
    if (!events.length) events.push({title:'Журнал пока пуст'});
    Lampa.Select.show({title:'Журнал обновлений · это устройство',items:events});
  }

  function showThisDevice(force) {
    loadLive(function(url){
      if (!Lampa.Select || !Lampa.Select.show) return;
      snapshotThisDevice();
      var device=deviceGet(), latest=LIVE_META;
      var runtimeInfo=window.__AlexgoodStoreRuntime || {};
      var entries=[{
        title:'Ядро My Store · ' + (runtimeInfo.version || CONFIG.version),
        subtitle:'Исполняется: ' + (runtimeInfo.sha ? runtimeInfo.sha.slice(0,12) : 'SHA не подтверждён') +
          ' · Запущено: ' + displayTime(runtimeInfo.started_at), action:'check_runtime'
      },
        {title:device.name + ' · ' + device.id.slice(0,8),
         subtitle:'Данные хранятся локально. Другие устройства пока не подключены.'},
        {title:'Последняя проверка каталога на устройстве',subtitle:displayTime(device.last_catalog_check)},
        {title:'Центральная синхронизация',
         subtitle:(catalogIsFresh() ? 'Актуальна · ' : 'Нет свежего подтверждения · ') +
           displayTime(Date.parse(device.last_central_sync || '') || 0)},
        {title:'Источник каталога',subtitle:LAST_LIVE_URL||'Не подтверждён'},
        {title:'Разрешение обновлений',subtitle:updateBlockReason()||'Разрешено'},
        {title:'Постоянное хранилище',subtitle:StorageManager.supported()?'Прямое чтение доступно':'Независимое чтение недоступно'},
        {title:'Последняя ошибка записи',subtitle:lastWriteError||'Нет ошибок в текущем сеансе'},
        {title:'Ревизия каталога',subtitle:String(LIVE_DATA&&LIVE_DATA.meta&&LIVE_DATA.meta.catalog_revision||'Не определена')},
        {title:'Проверка источников',subtitle:Object.keys(latest).filter(function(n){return !releaseIsFresh(n);}).join(', ')||'Все источники проверены'},
        {title:'Подтверждение запуска плагинов',subtitle:Object.keys(latest).filter(function(n){
          var state=updateState(n);return state && latest[n].owned && state.runtimeStatus==='unconfirmed';
        }).join(', ')||'Запуск установленных активных собственных плагинов подтверждён'},
        {title:'Загрузчик My Store',subtitle:(window.AlexgoodStoreBootstrap||{}).version||'Не подтверждён'},
        {title:'Последнее изменение ссылок',subtitle:displayTime(device.last_update_at)}
      ];
      var own=Object.keys(latest).filter(function(name){return latest[name].owned});
      for(var i=0;i<own.length;i++){
        var name=own[i], meta=latest[name], current=findInstalled(name,meta);
        if (!current) continue;
        var version=installedVersion(current.url,meta);
        var label=version===null?'проверяется':(version||'не определена');
        var isLoaded=loadedUrls().indexOf(current.url)!==-1;
        var changes=localHistory().filter(function(e){
          return e.plugin===name && e.event==='link_updated';
        });
        var lastChange=changes.length?changes[0]:null;
        var published=meta.published_at ? Date.parse(meta.published_at) : 0;
        entries.push({title:name,
          subtitle:'Установлена: '+label+' · Доступна: '+meta.version+
            ' · '+(isUpdateAvailable(name)?'есть обновление':'ссылка актуальна')+
            ' · Запущена: '+(runningVersion(name) || 'не подтверждена')+
            ' · '+(isLoaded?'URL загружен':'загрузка URL не подтверждена')+
            ' · GitHub: '+displayTime(published)+
            ' · Изменено на устройстве: '+displayTime(lastChange && lastChange.time)});
      }
      entries.push({title:'Проверить актуальные версии сейчас',action:'refresh'});
      entries.push({title:'Обновить мои и перезапустить',action:'apply'});
      entries.push({title:'Перезапустить Lampa без очистки кэша',action:'reload'});
      entries.push({title:'Производительность устройства',action:'performance'});
      entries.push({title:'Журнал изменений',action:'history'});
      entries.push({title:'Откатить последнее групповое обновление',action:'rollback'});
      var ownAuto=Boolean(Lampa.Storage && Lampa.Storage.get(AUTO_OWN_KEY,false));
      entries.push({title:'Автообновление моих: '+(ownAuto?'включено':'выключено'),
        subtitle:'Меняет URL собственных плагинов. Код обновится после следующего запуска Lampa.',
        action:'auto_owned'});
      Lampa.Select.show({
        title:'My Store · это устройство',
        items:entries,
        onSelect:function(option){
          if (option.action==='refresh') showThisDevice(true);
          if (option.action==='check_runtime' && window.AlexgoodStoreBootstrap &&
              typeof window.AlexgoodStoreBootstrap.check === 'function')
            window.AlexgoodStoreBootstrap.check(true);
          if (option.action==='apply') applyOwnedAndReload();
          if (option.action==='reload') confirmReload();
          if (option.action==='history') showLocalHistory();
          if (option.action==='performance') showPerformance();
          if (option.action==='rollback') {
            if (rollbackOwnedBatch()) notice('Ссылки восстановлены. Перезапустите Lampa.');
            else notice('Доступного группового отката нет');
          }
          if (option.action==='auto_owned') {
            if (Lampa.Storage) Lampa.Storage.set(AUTO_OWN_KEY,!ownAuto);
            notice('Автообновление моих '+(!ownAuto?'включено':'выключено'));
          }
        }
      });
    },Boolean(force));
  }

  // Publish a one-time per-SHA update notice when a source Action has
  // refreshed the central catalog. Polling is intentionally foreground-only.
  // v2 retries outstanding releases once: v1 could checkpoint a failed
  // toast before the notification renderer was ready.
  var UPDATE_NOTICE_SHA_KEY = 'alexgood321_store_notice_sha_v2';
  var publisherChangesThisSession={};
  var undeliveredAppliedNotices = {};
  function showReleaseNotice(message) {
    try {
      if (typeof document !== 'undefined' && document.hidden || isPlayerOpened()) return false;
      if (!Lampa.Noty || typeof Lampa.Noty.show !== 'function') return false;
      return Lampa.Noty.show(message) !== false;
    } catch (error) {
      console.warn('[My Store] Release notice not delivered:',error);
      return false;
    }
  }

  function notifyNewCatalogReleases(alreadyUpdated, appliedNoticeDelivered) {
    if (!catalogHasFreshEntries() || !LIVE_META || !Lampa.Storage ||
        typeof Lampa.Storage.get !== 'function' ||
        !LAST_LIVE_URL) return [];
    var primary = LAST_LIVE_URL.indexOf(CONFIG.catalog + '?') === 0;
    var fallback = LAST_LIVE_URL.indexOf(CONFIG.fallback + '?') === 0;
    if (!primary && !fallback) return [];
    var seen = {}, observed = {};
    try {
      var saved = Lampa.Storage.get(UPDATE_NOTICE_SHA_KEY, {});
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
        // Copy both maps: Storage implementations may return live references.
        Object.keys(saved.notified || {}).forEach(function(n) {seen[n]=saved.notified[n];});
        Object.keys(saved.observed || {}).forEach(function(n) {observed[n]=saved.observed[n];});
      }
    } catch (error) { return []; }
    var applied = {};
    (alreadyUpdated || []).forEach(function (name) {applied[name] = true;});
    var fresh = [], restart = [], publisher = [], pending = [], changed = false;
    for (var name in LIVE_META) {
      if (!Object.prototype.hasOwnProperty.call(LIVE_META,name)) continue;
      var meta = LIVE_META[name];
      if (!meta || !releaseIsFresh(name) || !/^[a-f0-9]{40}$/i.test(String(meta.sha || ''))) continue;
      var installed = findInstalled(name,meta);
      if (!installed || !installed.url || installed.status === 0 ||
          installed.status === '0' || installed.status === false) {
        delete undeliveredAppliedNotices[name];
        continue;
      }
      var running = runningVersion(name);
      if (isVersionNewer(meta.version, running)) continue;
      if (applied[name] && appliedNoticeDelivered === false)
        undeliveredAppliedNotices[name] = meta.sha;
      if (applied[name] && appliedNoticeDelivered !== false) {
        seen[name] = meta.sha;
        delete undeliveredAppliedNotices[name];
        changed = true;
        continue;
      }
      var retryApplied = undeliveredAppliedNotices[name] === meta.sha;
      if (undeliveredAppliedNotices[name] && !retryApplied) delete undeliveredAppliedNotices[name];
      var needsRestart = pluginNeedsActivation(name,meta,installed);
      if (name === 'My Store' && needsCoreReload()) needsRestart = true;
      // Third-party GitHub Pages links deliberately retain their publisher
      // origin. Observe verified source revisions even when the URL is stable.
      // A first observation is a baseline, not proof of an installed version.
      var stablePublisher = !meta.owned && name !== 'My Store' &&
        installed.url === meta.link && !running;
      var publisherChanged = false;
      if (stablePublisher) {
        var previous = observed[name];
        if (!previous) {
          observed[name] = {sha:meta.sha,version:meta.version};
          changed = true;
        } else if (previous.sha !== meta.sha &&
            !isVersionNewer(meta.version,previous.version)) {
          publisherChanged = true;
          publisherChangesThisSession[name]=meta.sha;
        }
      }
      if (!retryApplied && seen[name] === meta.sha) {
        if (publisherChanged) {
          observed[name] = {sha:meta.sha,version:meta.version};
          changed = true;
        }
        continue;
      }
      var state=updateState(name);
      var update=state && (state.outdated || state.canPin || state.canLoaderUpdate) && !heldRelease(name,meta.sha);
      // The CDN is a read-only hint: announce only verified forward moves.
      // Do not notify about an arbitrary unequal SHA from a cached catalog.
      if (fallback && update && !automaticUpgradeIsSafe(name,meta) &&
          !isVersionNewer(running,meta.version)) update = false;
      if (!retryApplied && !update && !needsRestart && !publisherChanged) continue;
      if (retryApplied || needsRestart) restart.push(name + ' ' + meta.version);
      else if (publisherChanged) publisher.push(name + ' ' + meta.version);
      else fresh.push(name + ' ' + meta.version);
      pending.push({name:name,sha:meta.sha,version:meta.version,publisher:publisherChanged});
    }
    var messages = [];
    if (fresh.length) messages.push('Обновления в My Store: ' +
      fresh.slice(0,4).join(', ') +
      (fresh.length > 4 ? ' и ещё ' + (fresh.length - 4) : '') + '.');
    if (restart.length) messages.push('Ссылки актуальны, нужен перезапуск Lampa: ' +
      restart.slice(0,3).join(', ') +
      (restart.length > 3 ? ' и ещё ' + (restart.length - 3) : '') + '.');
    if (publisher.length) messages.push('Новые ревизии у авторов: ' +
      publisher.slice(0,4).join(', ') +
      (publisher.length > 4 ? ' и ещё ' + (publisher.length - 4) : '') +
      '. Ссылки авторов не изменены; перезапуск может загрузить новую сборку, её исполнение не подтверждено.');
    var delivered = messages.length && showReleaseNotice(
      (fallback ? 'Резервный каталог. ' : '') + messages.join(' ') +
      (fallback ? ' Автоматическая установка отложена до проверки основного источника.' : ''));
    if (delivered) {
      pending.forEach(function(entry) {
        seen[entry.name] = entry.sha;
        if (entry.publisher) observed[entry.name] = {sha:entry.sha,version:entry.version};
        delete undeliveredAppliedNotices[entry.name];
      });
      changed = true;
    }
    if (changed) {
      try {Lampa.Storage.set(UPDATE_NOTICE_SHA_KEY,{notified:seen,observed:observed});}
      catch (error) {console.warn('[My Store] Update notice checkpoint:',error);}
    }
    return delivered ? fresh.concat(restart,publisher) : [];
  }

  function periodicCatalogCheck() {
    // Avoid network work while the app is backgrounded or a video is playing.
    // The next foreground/idle check catches up with the central catalog.
    if (typeof document !== 'undefined' && document.hidden) return;
    if (isPlayerOpened()) return;
    if (catalogRefreshBusy) return;
    catalogRefreshBusy = true;
    var force = !firstCatalogPoll;
    firstCatalogPoll = false;
    try {
      loadLive(function(url, applied) {
      catalogRefreshBusy = false;
      if (!url || url === CONFIG.emergency) return;
      // No client-side GitHub API requests. loadLive already performs opt-in
      // automatic URL replacement from the centrally generated catalog.
      var delivered = true;
      if (applied && applied.length)
        delivered = showReleaseNotice('Ссылки обновлены (' + applied.length + '). Перезапустите Lampa для применения кода.');
      notifyNewCatalogReleases(applied,delivered);
      if (skinRoot) queueSkin();
      refreshHeaderBatchBadge();
      snapshotThisDevice();
      }, force, true);
    } catch (error) {
      catalogRefreshBusy = false;
      console.warn('[My Store] Catalog polling:',error);
    }
  }

  function normalized(url) {
    return String(url || '').trim().toLowerCase()
      .replace(/^http:\/\//, 'https://')
      .replace(/[?#].*$/, '')
      .replace(/^(https:\/\/cdn\.jsdelivr\.net\/gh\/[^/]+\/[^/@]+)@[^/]+\//, '$1/');
  }

  function installedStatus(url) {
    var target = normalized(url), i, data, entry, ref;
    if (!target) return 'missing';
    try {
      if (Lampa.Plugins && typeof Lampa.Plugins.get === 'function') {
        data = Lampa.Plugins.get() || [];
        var disabledMatch=false;
        for (i = 0; i < data.length; i++) {
          entry = data[i];
          ref = typeof entry === 'string' ? entry : entry && entry.url;
          if (normalized(ref) === target) {
            if(entry && (entry.status===0 || entry.status==='0' || entry.status===false)) disabledMatch=true;
            else return 'installed';
          }
        }
        if(disabledMatch) return 'disabled';
      }
      if (Lampa.Plugins && typeof Lampa.Plugins.loaded === 'function') {
        data = Lampa.Plugins.loaded() || [];
        for (i = 0; i < data.length; i++) {
          if (normalized(data[i]) === target) return 'installed';
        }
      }
    } catch (e) { console.warn('[My Store] status:', e); }
    return 'missing';
  }

  function setStatus(el, status) {
    var kinds = ['installed','disabled','missing'];
    for (var i = 0; i < kinds.length; i++) {
      var cls = 'alex-status-' + kinds[i];
      var needed = kinds[i] === status;
      if (el.classList.contains(cls) !== needed) el.classList.toggle(cls, needed);
    }
  }


  // This custom store shows the native installed list as a wrapped vertical grid.

  var VERSION_CACHE_KEY = 'alexgood321_installed_version_cache_v1';
  var sourceVersionCache = null;
  var versionTasks = [];
  var versionRequests = {};
  var versionActive = 0;
  var versionLimit = 2;

  function savedVersions() {
    if (sourceVersionCache) return sourceVersionCache;
    var old = {};
    try {
      if (Lampa.Storage && typeof Lampa.Storage.get === 'function')
        old = Lampa.Storage.get(VERSION_CACHE_KEY, {}) || {};
    } catch (e) {}
    sourceVersionCache = old && typeof old === 'object' && !Array.isArray(old) ? old : {};
    return sourceVersionCache;
  }

  function putVersion(url, value) {
    var cache = savedVersions();
    cache[url] = {version: value || '', time: Date.now()};
    var urls = Object.keys(cache);
    if (urls.length > 65) {
      urls.sort(function (a,b) { return (cache[b].time || 0) - (cache[a].time || 0); });
      for (var i=65; i<urls.length; i++) delete cache[urls[i]];
    }
    try {
      if (Lampa.Storage && typeof Lampa.Storage.set === 'function')
        Lampa.Storage.set(VERSION_CACHE_KEY, cache);
    } catch (e) {}
  }

  function isFloatingURL(url) {
    return /@(main|master|dev|latest)\//i.test(url) ||
      !immutablePin(url);
  }

  function cachedSourceVersion(url) {
    var cache = savedVersions();
    var entry = cache[url];
    if (!entry) return null;
    var ttl = entry.version ? (isFloatingURL(url) ? 15*60*1000 : 30*24*60*60*1000) : 5*60*1000;
    return Date.now() - (entry.time || 0) < ttl ? entry.version : null;
  }

  function parseSourceVersion(raw) {
    if (typeof raw !== 'string' || !raw) return '';
    var header = raw.slice(0, 36000);
    var rules = [
      /(?:^|\n)\s*(?:\/\*+\s*)?(?:\*\s*)?(?:Версия|Version)\s*:\s*v?(\d+(?:\.\d+){1,3}(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?)\b/im,
      /\b(?:var|const|let)\s+VERSION\s*=\s*['"]v?(\d+(?:\.\d+){1,3}(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?)['"]/i,
      /\bversion\s*:\s*['"]v?(\d+(?:\.\d+){1,3}(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?)['"]/i,
      /\bversion\s*=\s*['"]v?(\d+(?:\.\d+){1,3}(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?)['"]/i,
      /^\s*\*\s*Lampa Shield Ads\s+v(\d+(?:\.\d+){1,3}(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?)\b/im
    ];
    for (var i=0; i<rules.length; i++) {
      var found = header.match(rules[i]);
      if (found) return found[1];
    }
    return '';
  }

  function requestVersion(url) {
    if (Object.prototype.hasOwnProperty.call(versionRequests,url) ||
        cachedSourceVersion(url) !== null ||
        !/^https?:\/\/[^ ]+\/[^ ]+\.js(?:[?#]|$)/i.test(url) ||
        !Lampa.Reguest) return;
    versionRequests[url] = true;
    versionTasks.push(url);
    runVersionTasks();
  }

  function runVersionTasks() {
    while (versionActive < versionLimit && versionTasks.length) {
      (function (url) {
        versionActive++;
        STORE_PERF.version_requests++;
        var finished = false, watchdog;
        function finish(version) {
          if (finished) return;
          finished = true;
          if(typeof clearTimeout==='function') clearTimeout(watchdog);
          delete versionRequests[url];
          versionActive--;
          putVersion(url, version);
          // Version fetching is asynchronous. Re-check opt-in updates as soon
          // as an old installed SHA has been verified, not five minutes later.
          var updated = [], delivered = true;
          try {
          if (catalogHasFreshEntries() && LAST_LIVE_URL &&
              LAST_LIVE_URL.indexOf(CONFIG.catalog + '?') === 0) {
            updated = updateInstalledAutomatically(true);
            if (updated.length) {
              headerBatchPendingRestart = true;
              delivered = showReleaseNotice('Ссылки обновлены (' + updated.length +
                '). Перезапустите Lampa для применения кода.');
            }
          }
          notifyNewCatalogReleases(updated,delivered);if(skinRoot)queueSkin();refreshOpenUpdateRows();refreshHeaderBatchBadge();}
          catch(error){console.warn('[My Store] Version UI refresh:',error);}
          finally {runVersionTasks();}
        }
        watchdog=setTimeout(function(){finish('');},7500);
        try {
          var request = new Lampa.Reguest();
          if (!request || typeof request.native !== 'function') return finish('');
          var sourceURL=isFloatingURL(url) && installedGithubKey(url)?url+(url.indexOf('?')<0?'?':'&')+'_store_check='+Date.now():url;
          request.native(sourceURL, function (body) {
            if (typeof body === 'string') STORE_PERF.version_bytes += body.length;
            finish(parseSourceVersion(body));
          }, function () { finish(''); }, false, {dataType:'text', timeout:7500});
        } catch (e) { finish(''); }
      })(versionTasks.shift());
    }
  }

  function actualInstalledRecord(displayedUrl) {
    if (!Lampa.Plugins || typeof Lampa.Plugins.get !== 'function') return null;
    var records = Lampa.Plugins.get() || [];
    var safe = String(displayedUrl || '').replace(/^http:\/\//i,'https://');
    for (var i=0; i<records.length; i++) {
      var item = records[i];
      if (item && item.url &&
          String(item.url).replace(/^http:\/\//i,'https://') === safe) return item;
    }
    for (var j=0; j<records.length; j++) {
      var possible = records[j];
      if (possible && possible.url && normalized(possible.url) === normalized(displayedUrl))
        return possible;
    }
    return null;
  }

  function metadataForURL(url) {
    var key = normalized(url), identity = installedGithubKey(url);
    for (var name in LIVE_META) {
      if (!Object.prototype.hasOwnProperty.call(LIVE_META, name)) continue;
      var info = LIVE_META[name];
      if (!info) continue;
      var expected = info.repo && info.path ?
        (info.repo + '/' + info.path).toLowerCase() : installedGithubKey(info.link);
      if ((info.link && normalized(info.link) === key) ||
          (identity && expected && identity === expected) ||
          (name==='My Store' && (identity==='alexgood321/store/my_store_loader.js'||identity==='alexgood321/store/my_store_live.js')))
        return {name:name, latest:info};
    }
    return null;
  }

  function installedVersion(url, info) {
    // Resolve old pinned revisions via central history, no JS request needed.
    var pin = immutablePin(url);
    var keyForHistory = installedGithubKey(url);
    var history = LIVE_DATA && LIVE_DATA.meta && LIVE_DATA.meta.history;
    if (pin && keyForHistory && history) {
      for (var historyName in LIVE_META) {
        if (!Object.prototype.hasOwnProperty.call(LIVE_META, historyName)) continue;
        var historicalMeta = LIVE_META[historyName];
        if (!historicalMeta || !historicalMeta.repo || !historicalMeta.path ||
            (historicalMeta.repo + '/' + historicalMeta.path).toLowerCase() !== keyForHistory)
          continue;
        var revisions = history[historyName] || [];
        var matches=revisions.filter(function(entry){return entry.sha && entry.sha.indexOf(pin[1].toLowerCase())===0;});
        if(matches.length===1 && semanticVersion(matches[0].version))return String(matches[0].version);
        if(matches.length>1)return '';
        break;
      }
    }
    var key = installedGithubKey(url);
    if (key === 'alexgood321/store/my_store_loader.js' ||
        key === 'alexgood321/store/my_store_live.js') {
      var running=window.__AlexgoodStoreRuntime;
      if (running && running.ready===true && running.version) return running.version;
    }
    var sha = pin;
    if (info && info.sha && sha && installedGithubKey(url)===(info.repo+'/'+info.path).toLowerCase() && info.sha.indexOf(sha[1].toLowerCase()) === 0)
      return info.version || '';
    var cached = cachedSourceVersion(url);
    if (cached === null) requestVersion(url);
    return cached;
  }

  function semanticVersion(value) {
    var m=String(value||'').match(/^(\d+(?:\.\d+){1,3})(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/);
    return m ? {core:m[1].split('.'),pre:m[2]?m[2].split('.'):null} : null;
  }
  function isVersionNewer(older,newer) {
    var a=semanticVersion(older),b=semanticVersion(newer);
    if(!a||!b) return false;
    for(var i=0;i<4;i++){var av=Number(a.core[i]||0),bv=Number(b.core[i]||0);if(av!==bv)return bv>av;}
    if(!a.pre||!b.pre)return Boolean(a.pre&&!b.pre);
    for(var j=0;j<Math.max(a.pre.length,b.pre.length);j++){
      if(j>=a.pre.length)return true;
      if(j>=b.pre.length)return false;
      var x=a.pre[j],y=b.pre[j];if(x===y)continue;
      var xn=/^\d+$/.test(x),yn=/^\d+$/.test(y);
      if(xn&&yn)return Number(y)>Number(x);
      if(xn!==yn)return xn;
      return y>x;
    }
    return false;
  }

  function inferVersionFromURL(url) {
    var match = String(url || '').match(/[?&]v=v?(\d+(?:\.\d+){1,3})(?:[&#]|$)/i);
    return match ? match[1] : '';
  }

  function versionText(url, label) {
    var match = metadataForURL(url);
    var available = match && match.latest;
    var found = installedVersion(url, available);
    var guessed = found === null ? inferVersionFromURL(url) : '';
    var installed = found === null ? 'проверяется…' : (found || 'не определена');
    var text = 'Сохранённая ссылка: ' + installed;
    if (available) text += ' · В каталоге: ' + (available.version || 'не определена');
    text += runtimeSuffix(match ? match.name : label, found || '');
    if (available && !runningVersion(match.name))
      text += ' · Запущена: не подтверждена';
    if (found === null && guessed) text += ' (в ссылке указано ' + guessed + ')';
    var newer = false;
    if (available && available.version) {
      var pin = immutablePin(url);
      var pinnedOld = match && match.name!=='My Store' && pin && available.sha && available.sha.indexOf(pin[1].toLowerCase()) !== 0;
      var executingOlder = match && isVersionNewer(runningVersion(match.name), available.version);
      var decision=match&&updateState(match.name);
      var actual=actualInstalledRecord(url);
      var chosen=match&&findInstalled(match.name,available);
      var manualPin=decision&&decision.canPin;
      newer=Boolean(decision&&!decision.ahead&&(!actual||actual===chosen)&&
        (decision.outdated||decision.canRestart||decision.canLoaderUpdate||manualPin));
      if(decision&&decision.canLoaderUpdate)text+=' · Доступен загрузчик '+(LIVE_DATA.meta.loader.version||'');
      if (newer && !(decision&&decision.canLoaderUpdate)) {
        if (manualPin && !pinnedOld && !executingOlder &&
            !isVersionNewer(found, available.version))
          text += ' · Можно закрепить проверенную сборку ' + available.version;
        else text += found === available.version && pinnedOld ?
          ' · Новая сборка: ' + available.version :
          ' · Доступна: ' + available.version;
      }
    }
    return {text:text, update:newer};
  }


  // Identify our own extensions by publisher/path rather than visible card title.
  // This works with @main, old SHA-pinned URLs and anonymous installed cards.
  function immutablePin(url) {
    var text=String(url||'').trim().replace(/^http:\/\//i,'https://');
    if(!installedGithubKey(text))return null;
    return text.match(/^https:\/\/cdn\.jsdelivr\.net\/gh\/[^/]+\/[^/@]+@([a-f0-9]{7,40})\//i) ||
      text.match(/^https:\/\/(?:raw\.githubusercontent\.com|rawcdn\.githack\.com)\/[^/]+\/[^/]+\/([a-f0-9]{7,40})\//i);
  }
  function installedGithubKey(url) {
    var text=String(url || '').trim().toLowerCase()
      .replace(/^http:\/\//,'https://').replace(/[?#].*$/,'');
    var jsdelivr=text.match(/^https:\/\/cdn\.jsdelivr\.net\/gh\/([a-z0-9_.-]+\/[a-z0-9_.-]+)(?:@[^/]+)?\/(.+\.js)$/);
    if (jsdelivr) return jsdelivr[1]+'/'+jsdelivr[2];
    var raw=text.match(/^https:\/\/(?:raw\.githubusercontent\.com|rawcdn\.githack\.com)\/([a-z0-9_.-]+\/[a-z0-9_.-]+)\/[^/]+\/(.+\.js)$/);
    if (raw) return raw[1]+'/'+raw[2];
    return '';
  }

  function isOwnInstalledPlugin(url) {
    var key=installedGithubKey(url);
    var clean=normalized(url);
    if (!clean) return false;
    // The manager itself is also ours, despite not being listed in category "Мои".
    if (/^alexgood321\/store\/(?:my_store_loader|my_store_live|my_store_v\d+(?:_\d+)*|my_store|alex_store|store)\.js$/.test(key))
      return true;

    var known={
      'alexgood321/lampa-plugins/surs.js':1,
      'alexgood321/lampa-plugins/home_categories.js':1,
      'alexgood321/lampa-plugins/num_series.js':1,
      'alexgood321/lampa-plugins/shield-ads/lampa-shield-ads.js':1,
      'alexgood321/lampa-hdrezka/rezka.js':1
    };
    if (key && known[key]) return true;

    // Future first-party catalog additions require no hand-edited color list.
    var ownSection=null;
    if (LIVE_DATA && Array.isArray(LIVE_DATA.results)) {
      for (var i=0; i<LIVE_DATA.results.length; i++) {
        if (LIVE_DATA.results[i].title==='Мои') {
          ownSection=LIVE_DATA.results[i].results || [];
          break;
        }
      }
    }
    if (ownSection) {
      for (var j=0; j<ownSection.length; j++) {
        var member=ownSection[j];
        if ((key && installedGithubKey(member.link)===key) ||
            (member.link && normalized(member.link)===clean)) return true;
      }
    }
    // Allowlisted first-party metadata includes the same plugin across categories.
    for (var name in LIVE_META) {
      if (!Object.prototype.hasOwnProperty.call(LIVE_META,name)) continue;
      var meta=LIVE_META[name];
      if (!meta || !meta.owned) continue;
      if ((key && installedGithubKey(meta.link)===key) ||
          (meta.link && normalized(meta.link)===clean)) return true;
    }
    return false;
  }



  // Lampa.Plugins.errors() contains only URLs of scripts that failed during
  // startup. The native 200/500 badge is a separate, later text inspection:
  // 200 means the response contains "Lampa.", NOT a runtime success signal.
  function sameDiagnosticURL(first,second) {
    if (!first || !second) return false;
    var a=String(first).trim().replace(/^http:\/\//i,'https://');
    var b=String(second).trim().replace(/^http:\/\//i,'https://');
    return a===b;
  }

  function pluginURLList(method) {
    try {
      if (!Lampa.Plugins || typeof Lampa.Plugins[method]!=='function') return [];
      var list=Lampa.Plugins[method]();
      return Array.isArray(list)?list:[];
    } catch(error) {return [];}
  }

  function nativePluginCheck(card) {
    if (!card || typeof card.querySelector!=='function') return '';
    var badge=card.querySelector('.extensions__item-code');
    if (!badge || (badge.classList && badge.classList.contains('hide'))) return '';
    var code=String(badge.textContent || badge.innerText || '').trim();
    return /^\d{3}$/.test(code)?code:'';
  }

  function pluginDiagnostic(url,card) {
    var failed=pluginURLList('errors').some(function(item){return sameDiagnosticURL(url,item);});
    var laterLoaded=pluginURLList('loaded').some(function(item){return sameDiagnosticURL(url,item);});
    var code=nativePluginCheck(card);
    var checked=code==='200'?'Проверка кода сейчас: 200 (файл распознан).':
      code==='500'?'Проверка кода сейчас: 500 (содержимое не распознано как плагин).':
      code?'Проверка кода сейчас: '+code+' (запрос завершился ошибкой).':
      'Повторная проверка кода ещё не завершена.';
    var summary='',detail='';
    if (failed) {
      summary=laterLoaded?
        '⚠ Был сбой загрузки при старте; позже загрузка отмечена Lampa.':
        '⚠ Не удалось загрузить JS при запуске Lampa.';
      detail='Lampa сохранила адрес не загрузившегося скрипта, но не сохранила причину сбоя или стек ошибки. '+
        (laterLoaded?'Позднее Lampa отметила загрузку файла. Это не доказывает работу всех функций плагина. ':
          'Нет подтверждения его успешной загрузки в этом сеансе. ');
    } else if (code && code!=='200') {
      summary='⚠ Проверка файла не пройдена ('+code+').';
      detail='Ошибка первоначальной загрузки не зафиксирована. Результат относится только к текущей проверке файла, а не к работе функций плагина. ';
    }
    if (!summary) return {problem:false,failed:false,loaded:laterLoaded,code:code,summary:'',detail:''};
    if (failed && code) summary+=' Проверка: '+code+'.';
    detail+=checked+' ';
    detail+='Число 200 в Lampa означает, что в полученном тексте найден шаблон «Lampa.», а не подтверждение запуска. ';
    if (failed) detail+='Точная причина первоначальной ошибки по этим данным неизвестна.';
    return {problem:true,failed:failed,loaded:laterLoaded,code:code,summary:summary,detail:detail};
  }

  function diagnosticPluginName(record) {
    if (record && record.name) return String(record.name);
    var url=record && record.url || '';
    if (LIVE_DATA && Array.isArray(LIVE_DATA.results)) {
      for(var i=0;i<LIVE_DATA.results.length;i++){
        var items=LIVE_DATA.results[i].results || [];
        for(var j=0;j<items.length;j++){
          if (items[j] && sameDiagnosticURL(url,items[j].link)) return items[j].name;
          if (items[j] && normalized(url)===normalized(items[j].link)) return items[j].name;
        }
      }
    }
    var path=String(url).replace(/[?#].*$/,'').split('/').pop();
    return path || 'Плагин без названия';
  }

  function installedDiagnostics() {
    var installed=pluginURLList('get').slice().reverse();
    var cards=installedGrid && typeof installedGrid.querySelectorAll==='function'?
      installedGrid.querySelectorAll('.extensions__item'):[];
    var matched=cards.length===installed.length;
    var problems=[];
    for (var i=0;i<installed.length;i++) {
      var item=installed[i];
      if (!item || !item.url || item.status===0 || item.status==='0' || item.status===false) continue;
      var card=matched?cards[i]:null;
      var diagnostic=pluginDiagnostic(item.url,card);
      if (diagnostic.problem) problems.push({name:diagnosticPluginName(item),url:item.url,diagnostic:diagnostic});
    }
    return problems;
  }

  function showPluginDiagnosticDetail(item) {
    if (!Lampa.Select || typeof Lampa.Select.show!=='function') return;
    Lampa.Select.show({
      title:'Диагностика: '+item.name,
      items:[
        {title:item.diagnostic.failed?'Ошибка загрузки при запуске':'Ошибка проверки файла',
          subtitle:item.diagnostic.detail,action:'info'},
        {title:'Адрес плагина',subtitle:String(item.url),action:'url'},
        {title:'Что означает проверка 200?',
          subtitle:'В тексте JS найдено «Lampa.». Это не тест выполнения плагина.',action:'code'}
      ],
      onSelect:function(){}
    });
  }

  function showPluginDiagnostics() {
    if (!Lampa.Select || typeof Lampa.Select.show!=='function') return;
    var problems=installedDiagnostics();
    var rows=problems.map(function(item){
      return {title:item.name,subtitle:item.diagnostic.summary,problem:item};
    });
    if (!rows.length)
      rows.push({title:'Зафиксированных ошибок нет',
        subtitle:'Это не означает, что все функции плагинов проверены.',action:'none'});
    rows.push({title:'О проверках Lampa',
      subtitle:'Красный !: не удалось загрузить JS при запуске. 200: код распознан при повторной проверке. Достоверная причина первоначального сбоя не сохраняется.',action:'help'});
    Lampa.Select.show({
      title:'Диагностика плагинов'+(problems.length?' ('+problems.length+')':''),
      items:rows,
      onSelect:function(row) {
        if (row.problem) showPluginDiagnosticDetail(row.problem);
        else if (row.action==='help') showPluginDiagnosticDetail({
          name:'Проверка Lampa',url:'Не применяется',
          diagnostic:{failed:false,detail:'Красный !: Lampa не смогла загрузить JS при старте. Результаты 200 и 500 относятся к отдельной проверке содержимого файла, не к исполнению JS.'}
        });
      }
    });
  }

  function refreshInstalledVersions() {
    if (!installedGrid) return;
    var cards = installedGrid.querySelectorAll('.extensions__item');
    // The Lampa built-in installed row uses Plugins.get().reverse() and appends
    // one .extensions__item per record. Its visible URL is populated lazily on
    // the "visible" event, so text-based matching alone can skip every card.
    var snapshot = [];
    try {
      if (Lampa.Plugins && typeof Lampa.Plugins.get === 'function')
        snapshot = (Lampa.Plugins.get() || []).slice().reverse();
    } catch (error) {
      console.warn('[My Store] Installed snapshot failed:',error);
    }
    var orderedSnapshot = snapshot.length === cards.length;
    for (var i=0; i<cards.length; i++) {
      var card = cards[i];
      var descr = card.querySelector('.extensions__item-descr');
      var visibleURL = descr ? String(descr.textContent || '').trim() : '';
      var installed = /^https?:\/\//i.test(visibleURL)
        ? actualInstalledRecord(visibleURL) : null;
      if (!installed && orderedSnapshot) installed = snapshot[i];
      if (!installed || !installed.url) continue;
      var own = isOwnInstalledPlugin(installed.url);
      if (card.classList.contains('alex-installed-own') !== own)
        card.classList.toggle('alex-installed-own',own);
      var info = versionText(installed.url, installed.name);
      var mark = card.querySelector('.alex-installed-version');
      if (!mark) {
        mark = document.createElement('div');
        mark.className = 'alex-installed-version';
        var footer = card.querySelector('.extensions__item-footer');
        if (footer) card.insertBefore(mark, footer);
        else card.appendChild(mark);
      }
      if (mark.textContent !== info.text) mark.textContent = info.text;
      mark.classList.toggle('alex-installed-version--update', Boolean(info.update));
      var check=pluginDiagnostic(installed.url,card);
      var note=card.querySelector('.alex-installed-diagnostic');
      if (check.problem) {
        if (!note) {
          note=document.createElement('div');
          note.className='alex-installed-diagnostic';
          var beforeFooter=card.querySelector('.extensions__item-footer');
          if (beforeFooter) card.insertBefore(note,beforeFooter);
          else card.appendChild(note);
        }
        if (note.textContent!==check.summary) note.textContent=check.summary;
      } else if (note && typeof note.remove==='function') note.remove();
    }
  }


  // Store actions are native focusable selectors inside the installed plugins
  // row, so both TV remotes and pointer/touch navigation can activate them.
  function storeTool(action, label, hint, glyph, invoke) {
    var button = document.createElement('div');
    button.className = 'selector alex-store-tool alex-store-tool--' + action;
    button.setAttribute('data-alex-store-tool', action);
    button.innerHTML = '<div class="alex-store-tool__icon">' + glyph + '</div>' +
      '<div class="alex-store-tool__title">' + label + '</div>' +
      '<div class="alex-store-tool__hint">' + hint + '</div>';
    var last = 0;
    function activate() {
      var now = Date.now();
      if (now - last < 650) return;
      last = now;
      invoke();
    }
    button.addEventListener('hover:enter', activate);
    button.addEventListener('click', activate);
    return button;
  }

  function renderStoreTools() {
    if (!installedGrid) return;
    var container = installedGrid.querySelector('.scroll__body');
    if (!container || container.querySelector('[data-alex-store-tool]')) return;
    var refreshGlyph = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">' +
      '<path d="M20 11a8 8 0 1 0-2 6"/><path d="M20 4v7h-7"/></svg>';
    var manageGlyph = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">' +
      '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor"/>' +
      '<circle cx="15" cy="12" r="2" fill="currentColor"/></svg>';
    var check = storeTool('check', 'Проверить обновления',
      'Проверка общего каталога и уведомление о новых версиях', refreshGlyph,
      function () { showUpdateCenter(true, true, false); });
    var manage = storeTool('manage', 'Управление обновлениями',
      'Версии, устройства, журнал, откат и перезапуск', manageGlyph,
      function () { showUpdateCenter(true, false); });

    var addPlugin = container.querySelector('.extensions__block-add');
    var anchor = addPlugin ? addPlugin.nextSibling : container.firstChild;
    container.insertBefore(check, anchor);
    container.insertBefore(manage, anchor);
  }

  function markInstalledGrid() {
    if (!skinRoot) return;
    var first = skinRoot.querySelector('.extensions__block');
    if (!first) return;
    var heading = first.querySelector('.extensions__block-title');
    var label = heading ? String(heading.textContent || '').trim() : '';
    var expected = '';
    try { expected = Lampa.Lang.translate('extensions_from_memory'); } catch (e) {}
    if (label !== expected && label !== 'Установленные в память') return;
    if (installedGrid !== first) {
      installedGrid = first;
      focusedGridCard = null;
    }
    first.classList.add('alex-installed-grid');
    refreshInstalledVersions();
    renderStoreTools();
    var cards = first.querySelectorAll('.scroll__body > .selector');
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].__alexGrid2800) continue;
      cards[i].__alexGrid2800 = true;
      cards[i].addEventListener('hover:focus', function () {
        focusedGridCard = this;
        enableGridArrows();
      });
    }
    enableGridArrows();
  }

  function enableGridArrows() {
    if (!installedGrid || !Lampa.Controller ||
        typeof Lampa.Controller.enabled !== 'function') return;
    var active = Lampa.Controller.enabled();
    var controller = active && active.controller;
    if (!active || active.name !== 'extensions_line' || !controller ||
        !controller.link || controller.link.html !== installedGrid ||
        controller.__alexGrid2800) return;
    var originalUp = controller.up;
    var originalDown = controller.down;
    controller.__alexGrid2800 = true;
    patchedGridControllers.push({value:controller, up:originalUp, down:originalDown});
    controller.up = function () {
      if (!moveGridRow(-1) && typeof originalUp === 'function') originalUp.apply(this, arguments);
    };
    controller.down = function () {
      if (!moveGridRow(1) && typeof originalDown === 'function') originalDown.apply(this, arguments);
    };
  }

  function moveGridRow(direction) {
    if (!installedGrid || !Lampa.Controller ||
        typeof Lampa.Controller.collectionFocus !== 'function') return false;
    var cards = Array.prototype.slice.call(installedGrid.querySelectorAll('.scroll__body > .selector'));
    var selected = focusedGridCard;
    if (!selected || cards.indexOf(selected) === -1) {
      selected = installedGrid.querySelector('.scroll__body > .selector.focus');
    }
    if (!selected || typeof selected.getBoundingClientRect !== 'function') return false;
    var rect = selected.getBoundingClientRect();
    var centerX = (rect.left + rect.right) / 2;
    var centerY = (rect.top + rect.bottom) / 2;
    var minimum = Math.max(8, rect.height * 0.35);
    var closest = null;
    var bestY = Infinity;
    var bestX = Infinity;
    for (var j = 0; j < cards.length; j++) {
      var card = cards[j];
      if (card === selected || card.classList.contains('hide') ||
          typeof card.getBoundingClientRect !== 'function') continue;
      var next = card.getBoundingClientRect();
      var distanceY = direction * ((next.top + next.bottom) / 2 - centerY);
      if (distanceY <= minimum) continue;
      var distanceX = Math.abs((next.left + next.right) / 2 - centerX);
      if (distanceY < bestY - 6 ||
          (Math.abs(distanceY - bestY) <= 6 && distanceX < bestX)) {
        closest = card;
        bestY = distanceY;
        bestX = distanceX;
      }
    }
    if (!closest) return false;
    try {
      Lampa.Controller.collectionFocus(closest, installedGrid);
      focusedGridCard = closest;
      // Lampa uses a transform-based vertical scroll on Android TV.
      var scroll = skinRoot && skinRoot.querySelector('.extensions__body > .scroll');
      if (scroll && scroll.Scroll && typeof scroll.Scroll.update === 'function') {
        var viewport = scroll.getBoundingClientRect();
        var nextRect = closest.getBoundingClientRect();
        if (nextRect.bottom > viewport.bottom - 12 || nextRect.top < viewport.top + 12) {
          scroll.Scroll.update(closest, false);
        }
      }
      return true;
    } catch (e) {
      console.warn('[My Store] Grid navigation:', e);
      return false;
    }
  }

  function refreshSkin() {
    if (!skinRoot || !skinRoot.parentNode) return;
    var domStarted = Date.now();
    STORE_PERF.dom_scans++;
    markInstalledGrid();
    var groups = skinRoot.querySelectorAll('.extensions__block');
    for (var i = 0; i < groups.length; i++) {
      var group = groups[i], titleNode = group.querySelector('.extensions__block-title');
      var title = titleNode ? (titleNode.textContent || '').trim() : '';
      if (!Object.prototype.hasOwnProperty.call(COLOR_MAP, title)) continue;
      if (!group.classList.contains('alex-colored-category')) group.classList.add('alex-colored-category');
      if (titleNode.style.borderLeftColor !== COLOR_MAP[title]) {
        titleNode.style.borderLeftColor = COLOR_MAP[title];
      }
      // One solid matte pastel fill per category; the installed row remains untouched.
      if (group.style && typeof group.style.setProperty === 'function' &&
          group.style.getPropertyValue('--alex-category-fill') !== COLOR_MAP[title]) {
        group.style.setProperty('--alex-category-fill', COLOR_MAP[title]);
      }
      var cards = group.querySelectorAll('.extensions__item');
      for (var j = 0; j < cards.length; j++) {
        var nameNode = cards[j].querySelector('.extensions__item-name');
        var name = nameNode ? (nameNode.textContent || '').trim() : '';
        if (Object.prototype.hasOwnProperty.call(LINK_MAP, name)) {
          setStatus(cards[j], installedStatus(LINK_MAP[name]));
          var state=updateState(name);
          var available=state && (state.outdated || state.canRestart || state.canPin || state.canLoaderUpdate);
          cards[j].classList.toggle('alex-update-available', available);
          var note = cards[j].querySelector('.alex-update-label');
          if (available && !note) {
            note = document.createElement('div');
            note.className = 'alex-update-label';
            cards[j].appendChild(note);
          }
          if (note) {
            var newText = available ? 'Обновление ' + (LIVE_META[name].version || '') : '';
            var visibility = available ? '' : 'none';
            if (note.textContent !== newText) note.textContent = newText;
            if (note.style.display !== visibility) note.style.display = visibility;
          }
        }
      }
    }
    var elapsed = Date.now() - domStarted;
    STORE_PERF.dom_scan_ms += elapsed;
    if (elapsed > STORE_PERF.dom_max_ms) STORE_PERF.dom_max_ms = elapsed;
  }

  function hasCatalogUrl(url) {
    var target = normalized(url);
    for (var name in LINK_MAP) {
      if (Object.prototype.hasOwnProperty.call(LINK_MAP, name) &&
          normalized(LINK_MAP[name]) === target) return true;
    }
    return false;
  }


  function refreshInstalledRow(attempt) {
    if (!skinRoot || !skinRoot.parentNode) return;
    if (!Lampa.Controller || typeof Lampa.Controller.enabled !== 'function' ||
        typeof Lampa.Controller.run !== 'function') return;

    var active = Lampa.Controller.enabled();
    var name = active && active.name;
    if (name === 'extensions' || name === 'extensions_line') {
      reopenAfterInstall = true;
      try {
        // Native extensions.onBack() destroys the current screen before onClose.
        Lampa.Controller.run('back');
      } catch (error) {
        reopenAfterInstall = false;
        console.warn('[My Store] Could not refresh installed row:', error);
      }
    } else if (attempt < 5) {
      installRefreshTimer = setTimeout(function () {
        installRefreshTimer = null;
        refreshInstalledRow(attempt + 1);
      }, 200);
    }
  }

  function watchInstalls() {
    if (!Lampa.Plugins || typeof Lampa.Plugins.add !== 'function' || nativePluginAdd) return;
    nativePluginAdd = Lampa.Plugins.add;

    Lampa.Plugins.add = function (plugin) {
      var saved = nativePluginAdd.apply(this, arguments);
      var url = plugin && plugin.url;
      if (skinRoot && url && hasCatalogUrl(url)) {
        var persisted = false;
        try {
          var installed = Lampa.Plugins.get() || [];
          persisted = installed.some(function (item) {
            return normalized(item && item.url) === normalized(url) && item.status !== 0;
          });
        } catch (error) {
          console.warn('[My Store] Could not confirm saved plugin:', error);
        }
        if (persisted) {
          if (installRefreshTimer !== null) clearTimeout(installRefreshTimer);
          installRefreshTimer = setTimeout(function () {
            installRefreshTimer = null;
            refreshInstalledRow(0);
          }, 180);
        }
      }
      return saved;
    };
  }

  function onStoreClose() {
    var reopen = reopenAfterInstall;
    reopenAfterInstall = false;
    storeOpenPending = false;
    releaseSkin();
    storeNativeBack = null;
    storeBackClosing = false;
    releaseNativeStoreURL();
    if (reopen) setTimeout(openStore, 0);
  }


  // Persistent reference to the store DOM element.
  // Verified strictly via document.body.contains(activeStoreDOM) without any fallback
  // to generic class selectors, ensuring we only track our own store instance.
  function isStoreMounted() {
    if (!activeStoreDOM) return false;
    var mounted = Boolean(
      typeof document !== 'undefined' &&
      document.body &&
      activeStoreDOM.parentNode &&
      document.body.contains(activeStoreDOM)
    );
    if (!mounted) {
      activeStoreDOM = null;
    }
    return mounted;
  }

  function storeVisible() {
    return isStoreMounted();
  }

  function captureStoreBack() {
    try {
      var active = Lampa.Controller && Lampa.Controller.enabled &&
        Lampa.Controller.enabled();
      if (active && (active.name === 'extensions' ||
          active.name === 'extensions_line') &&
          active.controller && typeof active.controller.back === 'function')
        storeNativeBack = active.controller.back;
    } catch (error) {
      console.warn('[My Store] Could not capture native store Back:',error);
    }
  }

  function overlayTop() {
    try {
      return Lampa.Controller && typeof Lampa.Controller.windowTop === 'function' ?
        Lampa.Controller.windowTop() : false;
    } catch (error) {return false;}
  }

  function hasActiveOverlay() {
    try {
      // Check real, mounted overlays before trusting Controller.enabled().
      // In particular, a stale 'select' focus must not hide a live modal.
      if (typeof document === 'undefined' ||
          typeof document.querySelector !== 'function') return true;
      if (document.querySelector('.selectbox--open, .select--open, .modal:not(.hide)'))
        return true;
      var active = Lampa.Controller && Lampa.Controller.enabled &&
        Lampa.Controller.enabled();
      var name = active && active.name;
      if (name === 'keyboard' || name === 'search' || name === 'player') return true;
      var top = overlayTop();
      if (top && top.name && top.name !== 'select' && top.name !== 'modal')
        return true;
    } catch (error) {
      // Unknown overlay state is not permission to destroy an open screen.
      return true;
    }
    return false;
  }


  function invokeNativeStoreClose() {
    var invoked = [];

    function tryHandler(fn, desc) {
      if (typeof fn !== 'function') return false;
      if (invoked.indexOf(fn) !== -1) return false;
      invoked.push(fn);

      var threw = false;
      try {
        fn();
      } catch (err) {
        threw = true;
        console.warn('[My Store] ' + desc + ' execution error:', err);
      }

      // Немедленно проверяем реальное состояние DOM после вызова
      if (!isStoreMounted()) return true;

      // Если обработчик выбросил исключение и экран не размонтировался,
      // прерываем дальнейшие вызовы back(), чтобы не работать с повреждённым контроллером
      if (threw) {
        console.warn('[My Store] Aborting secondary close attempts due to error in ' + desc);
        return false;
      }

      return false;
    }

    // 1. Штатный сохранённый callback Extensions.onBack ядра Lampa
    if (storeNativeBack) {
      if (tryHandler(storeNativeBack, 'storeNativeBack')) {
        return true;
      }
      if (!isStoreMounted()) return true;
    }

    // 2. Резерв: только если активный контроллер подтверждённо принадлежит нашему экрану
    // и если ни один обработчик ещё не вызывался
    if (isStoreMounted() && invoked.length === 0) {
      try {
        var active = Lampa.Controller && Lampa.Controller.enabled &&
          Lampa.Controller.enabled();
        if (active && (active.name === 'extensions' || active.name === 'extensions_line') &&
            active.controller && typeof active.controller.back === 'function') {
          var belongsToOurStore = false;
          if (active.controller.back === storeNativeBack) {
            belongsToOurStore = true;
          } else if (active.controller.link && typeof active.controller.link.render === 'function') {
            try {
              var renderedLink = active.controller.link.render();
              if (renderedLink && activeStoreDOM && activeStoreDOM.contains(renderedLink)) {
                belongsToOurStore = true;
              }
            } catch (_) {
              belongsToOurStore = false;
            }
          }
          if (belongsToOurStore) {
            tryHandler(active.controller.back, 'active.controller.back');
          }
        }
      } catch (e) {
        console.warn('[My Store] active controller check error:', e);
      }
    }

    return !isStoreMounted();
  }

  function safeExecuteStoreBack(event, source) {
    if (!isStoreMounted() || storeBackClosing) return false;
    if (hasActiveOverlay()) return false;

    storeBackClosing = true;
    var closed = false;

    try {
      closed = invokeNativeStoreClose();
    } finally {
      storeBackClosing = false;
    }

    // Событие считается обработанным ТОЛЬКО если DOM магазина реально закрыт штатным кодом Lampa
    if (closed && !isStoreMounted()) {
      if (event) {
        if (typeof event.preventDefault === 'function') event.preventDefault();
        if (typeof event.stopImmediatePropagation === 'function')
          event.stopImmediatePropagation();
        else if (typeof event.stopPropagation === 'function')
          event.stopPropagation();
      }
      return true;
    }

    return false;
  }

  function closeStoreFromArrow(event) {
    if (!isStoreMounted()) return;
    if (hasActiveOverlay()) {
      // Never send the pointer Back event to Head/Activity while a popup
      // is visible. Only a native select/modal controller may close itself.
      var active = Lampa.Controller && Lampa.Controller.enabled &&
        Lampa.Controller.enabled();
      var top = overlayTop();
      if (active && (active.name === 'select' || active.name === 'modal') &&
          (!top || top.name === active.name) && active.controller &&
          typeof active.controller.back === 'function') {
        active.controller.back();
      }
      return;
    }
    safeExecuteStoreBack(event, 'arrow');
  }

  function onStoreBackKey(event) {
    var code = event && (event.keyCode || event.which);
    if (code !== 8 && code !== 27 && code !== 461 &&
        code !== 10009 && code !== 88) return;
    var target = event && event.target;
    if (target && (target.isContentEditable ||
        /^(INPUT|TEXTAREA)$/i.test(String(target.tagName || '')))) return;

    if (hasActiveOverlay()) return;

    if (safeExecuteStoreBack(event, 'key')) {
      return;
    }
  }

  function bindStoreBack() {
    if (!isStoreMounted()) return;
    var root = skinRoot || activeStoreDOM;
    if (!root) return;
    var button = root.querySelector('.head-backward__button');
    if (button && typeof button.addEventListener === 'function') {
      backButton = button;
      backClick = closeStoreFromArrow;
      button.addEventListener('click', backClick, true);
    }
    // Lampa's focusable .head-backward selector dispatches hover:enter when
    // confirmed with a TV remote or via touch, not necessarily a child click.
    var selector = root.querySelector('.head-backward.selector');
    if (selector && typeof selector.addEventListener === 'function') {
      backSelector = selector;
      backEnter = closeStoreFromArrow;
      selector.addEventListener('hover:enter', backEnter);
    }
    if (typeof document !== 'undefined' &&
        typeof document.addEventListener === 'function') {
      backKey = onStoreBackKey;
      document.addEventListener('keydown', backKey, true);
    }
  }

  function queueSkin() {
    if (skinTimer !== null) clearTimeout(skinTimer);
    skinTimer = setTimeout(function () { skinTimer = null; refreshSkin(); }, 80);
  }

  function releaseSkin() {
    if (backButton && backClick && typeof backButton.removeEventListener === 'function')
      backButton.removeEventListener('click', backClick, true);
    if (backSelector && backEnter && typeof backSelector.removeEventListener === 'function')
      backSelector.removeEventListener('hover:enter',backEnter);
    if (backKey && typeof document !== 'undefined' &&
        typeof document.removeEventListener === 'function')
      document.removeEventListener('keydown', backKey, true);
    backButton = backClick = backSelector = backEnter = backKey = null;
    for (var i = 0; i < patchedGridControllers.length; i++) {
      var patch = patchedGridControllers[i];
      patch.value.up = patch.up;
      patch.value.down = patch.down;
      delete patch.value.__alexGrid2800;
    }
    patchedGridControllers = [];
    if (installedGrid) installedGrid.classList.remove('alex-installed-grid');
    installedGrid = null;
    focusedGridCard = null;
    if (nativePluginAdd && Lampa.Plugins && typeof Lampa.Plugins.add === 'function') {
      Lampa.Plugins.add = nativePluginAdd;
      nativePluginAdd = null;
    }
    if (installRefreshTimer !== null) {
      clearTimeout(installRefreshTimer);
      installRefreshTimer = null;
    }
    if (skinObserver) { skinObserver.disconnect(); skinObserver = null; }
    if (skinTimer !== null) { clearTimeout(skinTimer); skinTimer = null; }
    if (skinRoot) skinRoot.classList.remove(skinClass);
    skinRoot = null;
  }

  function attachSkin() {
    if (!Lampa.Extensions || typeof Lampa.Extensions.render !== 'function') return;
    var root = Lampa.Extensions.render(true);
    if (!root || !root.classList || !root.classList.contains('extensions')) return;
    releaseSkin();
    skinRoot = root;
    activeStoreDOM = root;
    root.classList.add(skinClass);
    bindStoreBack();
    watchInstalls();
    var css = document.getElementById('alexgood321-store-style-v341');
    if (!css) {
      css = document.createElement('style');
      css.id = 'alexgood321-store-style-v341';
      css.textContent = [
        '.extensions.' + skinClass + ' .alex-colored-category .extensions__item{background-color:var(--alex-category-fill)!important;color:#17212F!important;box-sizing:border-box;padding:1.1em 1em 1em;transition:background-color .18s ease,box-shadow .18s ease;}',
        '.extensions.' + skinClass + ' .alex-colored-category .extensions__item-author{padding-right:2.4em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.3;min-height:1.25em;}',
        '.extensions.' + skinClass + ' .alex-colored-category .extensions__item-name{padding-right:1.8em;line-height:1.25;margin-bottom:0.7em;}',
        '.extensions.' + skinClass + ' .alex-colored-category .extensions__item-descr{line-height:1.4;overflow-wrap:anywhere;}',
        '.extensions.' + skinClass + ' .alex-colored-category .extensions__item-included{display:none!important;}',
        '.extensions.' + skinClass + ' .alex-colored-category .extensions__item.focus{background-image:linear-gradient(rgba(255,255,255,.11),rgba(255,255,255,.11))!important;box-shadow:inset 0 0 0 2px rgba(255,255,255,.35);}',
        '.extensions.' + skinClass + ' .scroll--mask:not(.scroll--horizontal){-webkit-mask-image:none!important;mask-image:none!important;}',
        ".extensions.alexgood321-skin-v341 .alex-installed-grid .scroll--horizontal{overflow:visible!important;mask-image:none!important;-webkit-mask-image:none!important;}",
        ".extensions.alexgood321-skin-v341 .alex-installed-grid .scroll--horizontal>.scroll__content{width:100%!important;max-width:100%!important;box-sizing:border-box;}",
        ".extensions.alexgood321-skin-v341 .alex-installed-grid .scroll--horizontal>.scroll__content>.scroll__body{display:flex!important;flex-wrap:wrap!important;gap:1em!important;align-items:stretch!important;width:100%!important;-webkit-transform:none!important;transform:none!important;transition:none!important;}",
        ".extensions.alexgood321-skin-v341 .alex-installed-grid .scroll__body>.selector{flex:0 1 20em!important;max-width:100%!important;box-sizing:border-box;margin:0!important;}",

        '.extensions.' + skinClass + ' .alex-installed-grid .extensions__block-title:after{content:"  ·  My Store v' + CONFIG.version + '";font-size:.63em;font-weight:400;color:#A5B4C9;white-space:nowrap;margin-left:.5em;}',
        '.extensions.' + skinClass + ' .alex-store-tool{min-height:11.5em;box-sizing:border-box;padding:1.05em;border-radius:1em;background:#444D5B;color:#F0F5FA;border:2px solid transparent;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:.35em;cursor:pointer;}',
        '.extensions.' + skinClass + ' .alex-store-tool--manage{background:#47564E;}',
        '.extensions.' + skinClass + ' .alex-store-tool.focus{box-shadow:inset 0 0 0 2px #fff;border-color:#fff;background-image:linear-gradient(rgba(255,255,255,.1),rgba(255,255,255,.1));}',
        '.extensions.' + skinClass + ' .alex-store-tool__icon{width:2em;height:2em;margin-bottom:.4em;}',
        '.extensions.' + skinClass + ' .alex-store-tool__icon svg{width:100%;height:100%;}',
        '.extensions.' + skinClass + ' .alex-store-tool__title{font-size:1.04em;line-height:1.25;font-weight:600;}',
        '.extensions.' + skinClass + ' .alex-store-tool__hint{font-size:.75em;line-height:1.35;color:#CFD8E2;}',
        '.extensions.' + skinClass + ' .alex-store-tool--manage .alex-store-tool__hint{color:#D2E2D8;}',
        '.extensions.' + skinClass + ' .alex-installed-grid .extensions__item{height:auto!important;min-height:11.5em;box-sizing:border-box;}',
        '.extensions.' + skinClass + ' .alex-installed-grid .extensions__item.alex-installed-own{background:#E5D49E!important;background-image:none!important;color:#2C2A24!important;}',
        '.extensions.' + skinClass + ' .alex-installed-grid .extensions__item.alex-installed-own .extensions__item-author{color:#695B3E!important;}',
        '.extensions.' + skinClass + ' .alex-installed-grid .extensions__item.alex-installed-own .extensions__item-name{color:#27241C!important;}',
        '.extensions.' + skinClass + ' .alex-installed-grid .extensions__item.alex-installed-own .extensions__item-descr{color:#3E392D!important;}',
        '.extensions.' + skinClass + ' .alex-installed-grid .extensions__item.alex-installed-own .extensions__item-status{color:#5F5848!important;}',
        '.extensions.' + skinClass + ' .alex-installed-grid .extensions__item.alex-installed-own .alex-installed-version{color:#69552B!important;}',
        '.extensions.' + skinClass + ' .alex-installed-grid .extensions__item.alex-installed-own .alex-installed-version--update{color:#92520D!important;}',
        '.extensions.' + skinClass + ' .alex-installed-grid .extensions__item.alex-installed-own.focus{box-shadow:inset 0 0 0 2px rgba(255,255,255,.4);}',
        '.extensions.' + skinClass + ' .alex-installed-grid .alex-installed-version{font-size:.77em;line-height:1.35;margin-top:.45em;margin-bottom:.3em;color:#B4C7E6;overflow-wrap:anywhere;}',
        '.extensions.' + skinClass + ' .alex-installed-grid .alex-installed-version--update{color:#EDC37C;font-weight:700;}',
        '.extensions.' + skinClass + ' .alex-installed-grid .alex-installed-diagnostic{font-size:.78em;line-height:1.4;margin:.35em 0 .45em;color:#FFC9A7;overflow-wrap:anywhere;}',
        '.extensions.' + skinClass + ' .alex-installed-grid .extensions__item.alex-installed-own .alex-installed-diagnostic{color:#8C4027;}',

        "@media(max-width:640px){.extensions.alexgood321-skin-v341 .alex-installed-grid .scroll__body>.selector{flex:1 1 100%!important;width:100%!important;}}",
        '.extensions.' + skinClass + ' .alex-colored-category .extensions__item-author{color:#3E4A5B!important;}',
        '.extensions.' + skinClass + ' .alex-colored-category .extensions__item-name{color:#17212F!important;}',
        '.extensions.' + skinClass + ' .alex-colored-category .extensions__item-descr{color:#283548!important;}',
        '.extensions.' + skinClass + ' .alex-colored-category .extensions__item-status{color:#344458!important;}',
        '.extensions.' + skinClass + ' .alex-colored-category .extensions__item-code.success{color:#235837!important;}',
        '.extensions.' + skinClass + ' .alex-colored-category .extensions__item-code.error{color:#8C3529!important;}',
        '.extensions.' + skinClass + ' .alex-colored-category .extensions__block-title{color:var(--alex-category-fill);}',
        '.extensions.' + skinClass + ' .alex-colored-category .extensions__block-title{border-left:0.23em solid transparent;padding-left:0.65em;line-height:1.35;}',
        '.extensions.' + skinClass + ' .extensions__block:not(.alex-colored-category) .extensions__item-included:not(.hide){background:#3569B4!important;}',
        '.extensions.' + skinClass + ' .extensions__item-disabled:not(.hide){color:#885318!important;background:rgba(127,77,18,.09)!important;}',
        '.extensions.' + skinClass + ' .alex-colored-category .extensions__item:before{position:absolute;right:0.7em;top:0.7em;width:1.5em;height:1.5em;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:0.85em;pointer-events:none;}',
        '.extensions.' + skinClass + ' .alex-status-installed:before{content:"✓";color:#fff;background:#3569B4;}',
        '.extensions.' + skinClass + ' .alex-status-disabled:before{content:"–";color:#885318;background:rgba(127,77,18,.09);border:1px solid #885318;}',
        '.extensions.' + skinClass + ' .alex-status-missing:before{content:"+";color:#344458;border:1px solid #50637A;background:rgba(255,255,255,.17);}',
        '.extensions.' + skinClass + ' .alex-update-available:before{content:"↑";background:#926016;color:#fff;}',
        '.extensions.' + skinClass + ' .alex-update-label{margin-top:auto;padding-top:.6em;font-size:.79em;font-weight:700;color:#704512;}'
      ].join('\n');
      document.head.appendChild(css);
    }
    refreshSkin();
    if (typeof MutationObserver !== 'undefined') {
      skinObserver = new MutationObserver(function (mutations) {
        STORE_PERF.observer_records += mutations.length;
        for (var m = 0; m < mutations.length; m++) {
          var mutation = mutations[m];
          if (mutation.type !== 'childList') continue;
          var trigger = false;
          var target = mutation.target;
          // Ignore our own labels and tools; updating them must not trigger
          // another full traversal of all native Lampa cards.
          if (target && target.closest && target.closest(
              '.alex-installed-version, .alex-installed-diagnostic, .alex-update-label, .alex-store-tool')) {
            STORE_PERF.observer_ignored++;
            continue;
          }
          var added = mutation.addedNodes || [];
          for (var n = 0; n < added.length; n++) {
            var node = added[n];
            if (node.nodeType === 1) {
              if (node.classList && (
                  node.classList.contains('alex-installed-version') ||
                  node.classList.contains('alex-installed-diagnostic') ||
                  node.classList.contains('alex-update-label') ||
                  node.classList.contains('alex-store-tool'))) continue;
              if ((node.matches && node.matches('.extensions__item, .extensions__block, .extensions__item-name, .extensions__item-descr')) ||
                  (node.querySelector && node.querySelector('.extensions__item, .extensions__block'))) {
                trigger = true;
                break;
              }
            } else if (node.nodeType === 3 && target && target.closest &&
                       target.closest('.extensions__item-name, .extensions__item-descr')) {
              trigger = true;
              break;
            }
          }
          if (trigger) {
            STORE_PERF.observer_scheduled++;
            queueSkin();
            return;
          }
          STORE_PERF.observer_ignored++;
        }
      });
      skinObserver.observe(root, {subtree:true,childList:true});
    }
    setTimeout(refreshSkin, 300);
    setTimeout(refreshSkin, 1100);
  }

  // Native Lampa.Extensions.show() downloads params.store a second time.
  // A mutable @main CDN alias may be stale even after this runtime fetched
  // the newest manifest. Supply the SAME verified JSON with a local Blob URL.
  function nativeStoreURL(remote) {
    if (!LIVE_DATA || !Array.isArray(LIVE_DATA.results) ||
        !LIVE_DATA.meta || remote !== LAST_LIVE_URL ||
        remote === CONFIG.emergency) return remote;
    releaseNativeStoreURL();
    try {
      var BlobAPI = window.Blob || (typeof Blob !== 'undefined' ? Blob : null);
      var URLAPI = window.URL || window.webkitURL || null;
      if (!BlobAPI || !URLAPI ||
          typeof URLAPI.createObjectURL !== 'function') return remote;
      var url = URLAPI.createObjectURL(new BlobAPI(
        [JSON.stringify(LIVE_DATA)],{type:'application/json;charset=utf-8'}));
      if (typeof url !== 'string' || !/^blob:/i.test(url)) return remote;
      activeSnapshotStoreURL = url;
      return url;
    } catch (error) {
      console.warn('[My Store] In-memory catalog unavailable:',error);
      return remote;
    }
  }

  function releaseNativeStoreURL() {
    if (!activeSnapshotStoreURL) return;
    try {
      var URLAPI = window.URL || window.webkitURL;
      if (URLAPI && typeof URLAPI.revokeObjectURL === 'function')
        URLAPI.revokeObjectURL(activeSnapshotStoreURL);
    } catch (error) {}
    activeSnapshotStoreURL = '';
  }

  function openStore() {
    if (storeOpenPending || storeVisible()) return;
    if (!Lampa.Extensions || typeof Lampa.Extensions.show !== 'function') {
      console.error('[Alexgood321 Store] Lampa.Extensions.show unavailable');
      return;
    }
    if (typeof Lampa.Extensions.render === 'function') {
      var existing = Lampa.Extensions.render(true);
      if (existing && existing.parentNode && existing.classList &&
          existing.classList.contains('extensions')) return;
    }
    storeOpenPending = true;
    try {
      // A deliberate store opening always fetches current catalog metadata.
      loadLive(function (url) {
        storeOpenPending = false;
        if (storeVisible()) return;
        try {
          Lampa.Extensions.show({
            store: nativeStoreURL(url),
            with_installed: true,
            onClose: onStoreClose
          });
          attachSkin();
          captureStoreBack();
        } catch (error) {
          releaseNativeStoreURL();
          console.warn('[My Store] Unable to open store:', error);
        }
      }, true);
    } catch (error) {
      storeOpenPending = false;
      console.warn('[My Store] Unable to fetch store:', error);
    }
  }

  function onSettingsOpen(event) {
    if (!event || event.name !== 'main') return;
    addMenu();

    var body = event.body;
    if (!body || typeof body.find !== 'function') return;
    var menu = body.find('[data-component="' + CONFIG.component + '"]');
    if (!menu || !menu.length) return;
    syncHeaderBatchButton();
    syncHeaderStoreShortcut();
    menu.off('hover:enter.alexgood321_personal_store');
    menu.on('hover:enter.alexgood321_personal_store', openStore);
  }

  function ready() {
    if (initialized) return;
    var currentCandidate=window.__AlexgoodStoreBootCandidate || {};
    if(runtimeSHA && currentCandidate.sha && runtimeSHA.toLowerCase()!==String(currentCandidate.sha).toLowerCase())return;
    if(currentCandidate.version && currentCandidate.version!==CONFIG.version)return;
    initialized = true;
    recoverLinkTransaction();
    register();
    addMenu();
    try {deviceGet();}
    catch (error) {console.warn('[My Store] Device diagnostics:',error);}
    syncHeaderBatchButton();
    syncHeaderStoreShortcut();
    // Some Lampa builds create Head after appready; retry without touching
    // the global toolbar unless this device has opted in.
    if (isHeaderBatchEnabled()) setTimeout(syncHeaderBatchButton,1200);
    if (isHeaderStoreShortcutEnabled()) setTimeout(syncHeaderStoreShortcut,1200);
    setTimeout(snapshotThisDevice,5000);
    setTimeout(periodicCatalogCheck,12000);
    if (typeof setInterval === 'function') setInterval(periodicCatalogCheck,60*1000);
    if (typeof document !== 'undefined' &&
        typeof document.addEventListener === 'function')
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden && Date.now() - lastLiveLoadAt > 60*1000)
          periodicCatalogCheck();
      });
    if (Lampa.Settings && Lampa.Settings.listener && typeof Lampa.Settings.listener.follow === 'function') {
      Lampa.Settings.listener.follow('open', onSettingsOpen);
    }
    var runtime = window.__AlexgoodStoreRuntime;
    if (runtime && runtime.version === CONFIG.version) {
      runtime.ready = true;
      runtime.started_at = Date.now();
      try {
        if (typeof window.__AlexgoodStoreBootReady === 'function')
          window.__AlexgoodStoreBootReady(runtime);
      } catch (error) {
        console.warn('[Alexgood321 Store] Bootstrap acknowledgment failed:', error);
      }
    }
    STORE_PERF.ready_ms = Date.now() - PERF_STARTED;
    console.log('[Alexgood321 Store] ready v' + CONFIG.version);
  }

  if (typeof Lampa !== 'undefined') {
    if (window.appready) ready();
    else if (Lampa.Listener && typeof Lampa.Listener.follow === 'function') {
      Lampa.Listener.follow('app', function (event) {
        if (event && event.type === 'ready') ready();
      });
    }
  }
})();
