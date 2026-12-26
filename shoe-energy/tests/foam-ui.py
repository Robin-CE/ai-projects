"""Read-only material display checks on an enriched release. SHOE_CHROME=... python tests/foam-ui.py URL"""
import os
import sys
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/')+'/'
with sync_playwright() as pw:
    proxy=os.getenv('HTTPS_PROXY') if url.startswith('https:') else None
    browser=pw.chromium.launch(executable_path=os.getenv('SHOE_CHROME'),proxy={'server':proxy} if proxy else None,args=['--no-sandbox','--disable-dev-shm-usage'])
    for w,h in [(390,844),(1363,936)]:
        page=browser.new_page(viewport={'width':w,'height':h},is_mobile=w==390,has_touch=w==390,ignore_https_errors=bool(proxy))
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(url)
        count=page.locator('#result-count').inner_text()
        page.goto(url+'?eligibility=screened_non_eva&category=trail_super')
        expect(page.locator('#result-count')).to_have_text(count) # Retired filters in old links are ignored.
        assert page.locator('[data-category]').evaluate_all('bb=>bb.map(b=>b.dataset.category)')==['all','supershoe','supertrainer','eva_other_daily_trainers','trail_super','trail_running_shoes','gravel_hybrid']
        assert 'eligib' not in page.evaluate('document.body.textContent').lower()
        for terrain,classes in (('trail',('trail_super','trail_running_shoes','gravel_hybrid')),('road',('supershoe','supertrainer','eva_other_daily_trainers'))):
            page.locator(f'[data-terrain={terrain}]').click()
            assert page.locator('#categories [data-category]:visible').evaluate_all('bb=>bb.map(b=>b.dataset.category)')==list(classes)
            for name in classes:
                page.locator(f'[data-category={name}]').click()
                want=page.evaluate("([c,t])=>window.SHOE_DATA.shoes.filter(s=>s.category===c&&s.terrain===t).length",[name,terrain])
                assert f' {want} found' in page.locator('#result-count').inner_text(),(name,want)
        page.locator('[data-terrain=all]').click()
        expect(page.locator('#categories [data-category]:visible')).to_have_count(6)
        page.locator('[data-terrain=road]').click()
        page.locator('[data-category=supershoe]').click()
        page.locator('#search').fill('Vomero Plus')
        expect(page.locator('.shoe')).to_have_count(0)
        page.locator('[data-category=all]').click()
        expect(page.locator('.shoe')).to_have_count(1)
        label=page.evaluate("({supertrainer:'Supertrainer',eva_other_daily_trainers:'Other trainer'})[window.SHOE_DATA.shoes.find(s=>s.slug==='nike-vomero-plus').category]")
        expect(page.locator('.shoe')).to_contain_text(label)
        page.reload()
        expect(page.locator('[data-open=nike-vomero-plus]')).to_be_visible()
        page.locator('[data-open=nike-vomero-plus]').click()
        expect(page.locator('#detail-eyebrow')).to_contain_text(label)
        text=page.locator('#detail-content').inner_text()
        assert 'eligibility:' not in text.lower() and 'eligibility status' not in text.lower()
        assert 'EVA/other' not in text and 'ZoomX' in text and 'Reviewer-reported broad TPE; exact polymer unknown' in text
        expect(page.locator('.foam-row a[href="https://runrepeat.com/nike-vomero-plus"]').first).to_be_visible()
        assert page.locator('.foam-row a').evaluate_all("aa=>aa.every(a=>a.protocol==='https:'&&a.rel.includes('noopener'))")
        assert page.evaluate('document.querySelector("#dialog").scrollWidth <= document.querySelector("#dialog").clientWidth+1')
        pairs=page.evaluate("window.SHOE_DATA.shoes.find(x=>x.slug==='nike-vomero-plus').paired_stack_observations")
        if pairs:
            stack=page.locator('.archived-stack').first
            expect(stack).to_contain_text('Archived RunRepeat paired stack')
            expect(stack).to_contain_text('Heel 42.3 mm · Forefoot 32.7 mm')
            expect(stack.locator('a')).to_have_attribute('href','https://runrepeat.com/nike-vomero-plus')
        else:
            expect(page.locator(".archived-stack")).to_have_count(0)
        page.keyboard.press('Escape')
        page.locator('[data-page=about]').click()
        assert 'EVA/other' not in page.locator('body').inner_text()
        page.goto(url+'catalogue.html')
        sample=page.evaluate('''()=>window.CATALOGUE.records.find(x=>!x[11].slug&&x[6]==null&&x[7]==null&&window.SHOE_DATA.source_only_foams?.[x[2]]?.length)''')
        assert sample
        page.locator('#q').fill(sample[1])
        row=page.locator('.entry').filter(has=page.locator('a[href="'+sample[2]+'"]'))
        expect(row).to_contain_text('Review foam:')
        expect(row).to_contain_text('No ER result available')
        expect(row.locator('.stat')).to_have_text('— / —')
        page.locator('#rank').click()
        expect(row).to_have_count(0)
        assert not errors,errors
        print(f'PASS {w}x{h}: class filters by terrain, retired links, ZoomX and TPE distinction, primary source links and dialog fit, separate stack, source-only foam/no ER')
        page.close()
    browser.close()
