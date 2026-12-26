"""Source 2 checks with a made-up file; it never holds real lab data. SHOE_CHROME=... python tests/source2.py URL"""
import json
import os
import sys
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'

def made_up(models):
    shoes=[dict(name=m['name'],brand=m['brand'],slug=m['slug'],weight=100+i*10,forefoot=90-i*(-1)**i,heel=60+i,heel_stack=40-i,forefoot_stack=30-i,
                plate='Carbon Fiber',foam='PEBA',test_version='v0',updated='2026-01-01',note='Made-up <b>note</b>' if i==0 else None) for i,m in enumerate(models)]
    shoes.append(dict(name='Zzz Test Shoe',brand='Zzz Brand',slug=None,weight=200,forefoot=80,heel=70,heel_stack=35,forefoot_stack=28,plate='Carbon Fiber',foam=None))
    return dict(format='shoe-lab-source-2',version=1,source='RTINGS',shoes=shoes)

with sync_playwright() as pw:
    proxy=os.getenv('HTTPS_PROXY') if url.startswith('https:') else None
    browser=pw.chromium.launch(executable_path=os.getenv('SHOE_CHROME'),proxy={'server':proxy} if proxy else None,args=['--no-sandbox','--disable-dev-shm-usage'])
    for w,h in [(390,844),(1363,936)]:
        page=browser.new_context(viewport={'width':w,'height':h},ignore_https_errors=bool(proxy)).new_page()
        errors,posts=[],[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('request',lambda r: posts.append(r.url) if r.method!='GET' else None)
        def load(data):
            page.locator('#source2-file').set_input_files(dict(name='s.json',mimeType='application/json',buffer=(data if isinstance(data,str) else json.dumps(data)).encode()))
        names=lambda: page.locator('.shoe-name').all_inner_texts()
        page.goto(url+'?source=combined') # A shared link must work for someone without the file.
        before,count=names(),page.locator('#result-count').inner_text()
        expect(page.locator('#source-switch')).to_be_hidden()
        expect(page.locator('#source2-remove')).to_be_hidden()
        models=page.evaluate('''()=>window.SHOE_DATA.shoes.filter(s=>s.terrain==='road'&&s.labs.runrepeat?.forefoot_ratio&&s.labs.runrepeat.forefoot&&!window.SHOE_DATA.catalogue_dispositions[s.labs.runrepeat.source_url]).slice(0,5)
          .map(s=>({name:s.name,brand:s.brand,slug:s.slug,er:s.labs.runrepeat.forefoot}))''')
        good=made_up(models)
        bad=lambda **change: dict(good,shoes=[dict(good['shoes'][0],**change)]+good['shoes'][1:])
        for data,message in (('{','not a Source 2 file'),(dict(good,source='Robin'),'not a Source 2 file'),(bad(forefoot=101),'out of range'),(bad(weight='1'),'out of range'),(bad(name=models[1]['name']),'twice')):
            load(data)
            expect(page.locator('#source2-error')).to_contain_text(message)
            expect(page.locator('#source-switch')).to_be_hidden()
        load(good)
        expect(page.locator('#source2-status')).to_contain_text('6 shoes loaded, 5 also in RunRepeat')
        expect(page.locator('#source2-error')).to_be_hidden()
        expect(page.locator('#source2-credit a')).to_have_text('RTINGS.com')
        expect(page.locator('[data-source=source2]')).to_have_attribute('aria-pressed','true') # Loading opens the RTINGS view.
        page.locator('[data-source=runrepeat]').click()
        assert names()==before and page.locator('#result-count').inner_text()==count # RunRepeat stays exactly as it was.
        page.locator('#search').fill('zzz test')
        expect(page.locator('.empty').first).to_have_text('Zzz Test Shoe is only in RTINGS. Change Source above to see it.')
        page.locator('[data-source=source2]').click()
        expect(page.locator('.shoe')).to_have_count(1)
        page.locator('[data-category=supershoe]').click()
        expect(page.locator('.empty').first).to_have_text('Zzz Test Shoe has no class. Choose All classes to see it.')
        for foam,plate,forefoot,want in (('PEBA','Carbon Fiber',75,'supershoe'),('A-TPU','Plastic',75,'supertrainer'),('EVA','None',85,'eva_other_daily_trainers'),(None,'None',81,'supertrainer')):
            load(dict(good,shoes=good['shoes'][:5]+[dict(good['shoes'][5],foam=foam,plate=plate,forefoot=forefoot)]))
            page.locator(f'[data-category={want}]').click()
            expect(page.locator('.shoe-name')).to_have_text(['Zzz Test Shoe'])
        load(good)
        page.locator('[data-category=all]').click()
        page.locator('#search').fill('')
        page.locator('#sort-select').select_option('er')
        page.locator('[data-source=source2]').click()
        ranked=sorted(good['shoes'],key=lambda s:(-s['forefoot'],s['name'].lower()))
        assert names()==[s['name'] for s in ranked],names()
        expect(page.locator('.shoe').first).to_contain_text(f"{ranked[0]['forefoot']}.0%")
        expect(page.locator('[data-terrain=trail]')).to_be_disabled()
        expect(page.locator('#evidence')).to_be_disabled()
        page.locator('[data-source=combined]').click()
        place=lambda values,v: sum(o>v for o in values)+(sum(o==v for o in values)+1)/2
        ours,theirs=[m['er'] for m in models],[s['forefoot'] for s in good['shoes'][:5]]
        want=sorted(((place(ours,a)+place(theirs,b))/2,m['name']) for m,a,b in zip(models,ours,theirs))
        got=[(float(s.locator('.big').inner_text()),s.locator('.shoe-name').inner_text()) for s in page.locator('.shoe').all()]
        assert [round(v,1) for v,_ in want]==[v for v,_ in got] and {n for _,n in got}=={m['name'] for m in models},(want,got)
        expect(page.locator('.tinyunit').first).to_have_text('average position of 5')
        for sort in ('ratio','weight','stack-high','stack-low','name'):
            page.locator('#sort-select').select_option(sort)
            expect(page.locator('.shoe')).to_have_count(5)
        page.locator(f"[data-open={models[0]['slug']}]").click()
        expect(page.locator('.source2-detail')).to_contain_text('Made-up <b>note</b>')
        assert page.locator('#detail-content .source').all_inner_texts()==['RUNREPEAT','RTINGS']
        page.keyboard.press('Escape')
        page.locator(f"[data-add={models[0]['slug']}]").click()
        page.locator('[data-page=compare]').click()
        expect(page.locator('.comparison-card .comp-ratio')).to_have_count(2)
        page.locator('[data-page=ranking]').click()
        page.reload() # The browser remembers the file and the view.
        expect(page.locator('[data-source=combined]')).to_have_attribute('aria-pressed','true')
        page.locator('[data-source=source2]').click()
        page.locator('[data-open=source2-zzz-test-shoe]').click()
        assert page.locator('#detail-content .source').all_inner_texts()==['RTINGS']
        page.keyboard.press('Escape')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.locator('#source2-remove').click()
        expect(page.locator('#source-switch')).to_be_hidden()
        page.locator('#reset').click()
        page.locator('[data-page=ranking]').click()
        assert names()==before and page.locator('#result-count').inner_text()==count
        page.reload()
        expect(page.locator('#source-switch')).to_be_hidden()
        assert not errors and not posts,(errors,posts)
        print(f'PASS {w}x{h}: refused files, RTINGS and combined ranking, credit, details, compare, remembered, removed, nothing uploaded')
        page.context.close()
    browser.close()
