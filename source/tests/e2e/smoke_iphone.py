"""E2E-Smoke-Test der PWA-Hülle im iPhone-17-Viewport (402x874, DPR 3)."""
import json, sys, time
from playwright.sync_api import sync_playwright
OUT='./screenshots/'
res={}
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':402,'height':874},device_scale_factor=2,is_mobile=True,has_touch=True,
        user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1')
    # Altdaten aus Version 2 simulieren
    ctx.add_init_script("""if(!localStorage.getItem('bg3.stats.v1'))localStorage.setItem('bg3.stats.v1',JSON.stringify({runs:5,landings:1,bestTotal:48.2,bestAvg:5.3,correctTotal:20,answeredTotal:24,lastRuns:[{success:true,correct:9,total:48.2,date:'2026-11-30T09:00:00.000Z',phase:'Rollen zurück'},{success:false,correct:2,total:9,date:'2026-11-29T09:00:00.000Z',phase:'Crosswind'}],wrongByQuestion:{'3':1}}))""")
    pg=ctx.new_page()
    pg.on('pageerror',lambda e: errors.append('pageerror: '+str(e)))
    pg.on('console',lambda m: m.type=='error' and errors.append('console: '+m.text))
    pg.goto('http://localhost:8123/index.html',wait_until='load')
    pg.wait_for_function('window.BG && BG.started',timeout=60000)
    time.sleep(1.5)
    res['three_local']=pg.evaluate("!!window.THREE && [...document.scripts].some(s=>s.src.includes('vendor/three.min.js'))")
    res['tabbar_menu']=pg.locator('.app-tabbar').count()
    res['install_hint']=pg.locator('.app-install').count()
    pg.screenshot(path=OUT+'01_menu.png')
    pg.click('.app-install-pill'); time.sleep(.4)
    pg.screenshot(path=OUT+'02_menu_ohne_hinweis.png')
    # Tabs durchklicken
    for tab,name in [('Statistik','stats'),('Anleitung','howto'),('Optionen','settings'),('Info','credits')]:
        pg.click(f'.app-tab:has-text("{tab}")'); time.sleep(.5)
        res['open_'+name]=pg.evaluate(f"document.getElementById('screen-{name}').classList.contains('is-open')")
        pg.screenshot(path=OUT+f'03_{name}.png')
    pg.click('.app-tab:has-text("Statistik")'); time.sleep(.6)
    res['migrated_rows']=pg.evaluate("new Promise(r=>{const q=indexedDB.open('rundflug-bundesrat');q.onsuccess=()=>{const t=q.result.transaction('flights').objectStore('flights').count();t.onsuccess=()=>r(t.result)}})")
    pg.click('.app-seg-btn:has-text("Verlauf")'); time.sleep(.4); pg.screenshot(path=OUT+'04_stats_verlauf.png')
    # Ein Spiel über die echten Statistik-Funktionen simulieren
    pg.evaluate("""(()=>{BG.stats.startRun(); [1,2,3,4,5,6,7,8,9].forEach(i=>BG.stats.recordAnswer(i,true,3+i*0.4)); BG.stats.finishRun(true,'Rollen zurück');
      BG.stats.startRun(); BG.stats.recordAnswer(1,true,4); BG.game.failInfo={kind:'timeout'}; BG.stats.finishRun(false,'Upwind');})()""")
    time.sleep(1)
    pg.click('.app-seg-btn:has-text("Übersicht")'); time.sleep(.5); pg.screenshot(path=OUT+'05_stats_uebersicht.png',full_page=False)
    pg.evaluate("document.querySelector('#screen-stats .page-body').scrollTop=2000"); time.sleep(.3); pg.screenshot(path=OUT+'05b_stats_unten.png')
    pg.click('.app-seg-btn:has-text("Funksprüche")'); time.sleep(.4); pg.screenshot(path=OUT+'06_stats_fragen.png')
    res['flights_after']=pg.evaluate("new Promise(r=>{const q=indexedDB.open('rundflug-bundesrat');q.onsuccess=()=>{const t=q.result.transaction('flights').objectStore('flights').getAll();t.onsuccess=()=>r(t.result.map(f=>[f.success,f.correct,f.answered,f.failKind,f.origin]))}})")
    # Dunkelmodus
    pg.click('.app-tab:has-text("Optionen")'); time.sleep(.4)
    pg.click('.app-seg-btn:has-text("Dunkel")'); time.sleep(.4)
    res['theme']=pg.evaluate("document.documentElement.dataset.theme")
    pg.evaluate("document.querySelector('#screen-settings .page-body').scrollTop=2000"); time.sleep(.3)
    pg.screenshot(path=OUT+'07_settings_dunkel.png')
    pg.click('.app-tab:has-text("Statistik")'); time.sleep(.4); pg.screenshot(path=OUT+'08_stats_dunkel.png')
    pg.click('.app-tab:has-text("Start")'); time.sleep(.5); pg.screenshot(path=OUT+'09_menu_dunkel.png')
    # Touch-Ziele
    res['small_targets']=pg.evaluate("""[...document.querySelectorAll('.app-tab,.app-seg-btn,.app-row,.app-pill,.app-icon-btn')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect()).filter(r=>r.width<44||r.height<44).length""")
    # Service Worker
    pg.wait_for_function("navigator.serviceWorker.controller || navigator.serviceWorker.ready",timeout=30000)
    time.sleep(3)
    res['sw_state']=pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r&&r.active&&r.active.state)")
    res['cached']=pg.evaluate("caches.keys().then(async k=>{const c=await caches.open(k[0]);return [k, (await c.keys()).length]})")
    # Spielstart: Tab-Leiste muss verschwinden
    pg.click('#btn-start'); time.sleep(4)
    res['tabbar_in_game']=pg.locator('.app-tabbar').count()
    res['screen_game']=pg.evaluate("document.body.dataset.screen")
    pg.screenshot(path=OUT+'10_spiel.png')
    # Beenden → als 'quit' gespeichert
    pg.click('#btn-quit'); time.sleep(.3); pg.click('#quit-yes'); time.sleep(1)
    res['quit_saved']=pg.evaluate("new Promise(r=>{const q=indexedDB.open('rundflug-bundesrat');q.onsuccess=()=>{const t=q.result.transaction('flights').objectStore('flights').getAll();t.onsuccess=()=>r(t.result.filter(f=>f.failKind==='quit').length)}})")
    res['tabbar_back']=pg.locator('.app-tabbar').count()
    # Offline: Seite ohne Netzwerk neu laden
    ctx.set_offline(True)
    pg.reload(wait_until='load')
    pg.wait_for_function('window.BG && BG.started',timeout=60000); time.sleep(1)
    res['offline_ok']=pg.evaluate("BG.renderMode")
    pg.screenshot(path=OUT+'11_offline.png')
    b.close()
print(json.dumps(res,indent=1,ensure_ascii=False)); print('ERRORS',errors)
