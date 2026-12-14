"""Run frontend regression checks against a built PaperStish site."""

import argparse
import json
import os
import re
import shutil
import sys
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
VIEWPORTS = [(320, 720), (390, 844), (768, 1024), (1440, 900)]


@contextmanager
def serve_build(clean_routes=False):
    # Serve only the build under a project prefix, as on GitHub Pages.
    with TemporaryDirectory() as directory:
        destination = Path(directory) if clean_routes else Path(directory) / 'Paperxlink'
        shutil.copytree(ROOT / 'dist', destination, dirs_exist_ok=clean_routes)
        if clean_routes:
            rules = dict((src, (dst, int(code))) for src, dst, code in (line.split() for line in (destination / '_redirects').read_text().splitlines() if line.strip()))
            class RouteHandler(SimpleHTTPRequestHandler):
                def do_GET(self):
                    from urllib.parse import urlsplit
                    route = urlsplit(self.path).path
                    if route in rules:
                        target, status = rules[route]
                        if status == 302:
                            self.send_response(status)
                            self.send_header('Location', target)
                            self.end_headers()
                            return
                        self.path = target
                    super().do_GET()
            handler = partial(RouteHandler, directory=directory)
        else:
            handler = partial(SimpleHTTPRequestHandler, directory=directory)
        with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                yield f'http://127.0.0.1:{server.server_port}' + ('' if clean_routes else '/Paperxlink')
            finally:
                server.shutdown()
                thread.join()


def open_dashboard_link(page):
    page.locator('[data-nav="My Page"]:visible').first.click()
    page.locator('#myPageView [data-open="links"]:visible').first.click()
    page.locator('[data-ref-link="0"]').first.click()


def check_concurrent_save(page, base):
    # Make the editor dirty before the other tab writes, so it must keep the draft.
    page.locator('#tb [data-tab="links"]').click()
    field = page.locator('#sb [data-f="label"]').first
    field.fill('Unsaved second edit')
    dashboard = page.context.new_page()
    try:
        dashboard.goto(base + '/index.html')
        open_dashboard_link(dashboard)
        dashboard.locator('#refLabel').fill('Saved from the dashboard')
        dashboard.locator('[data-ref="save-detail"]').click()
        expect(dashboard.locator('[data-ref-link="0"]').first).to_contain_text('Saved from the dashboard')
        page.locator('#save').click()
        expect(page.locator('#toast')).to_contain_text('Reload before saving;')
        expect(field).to_have_value('Unsaved second edit')
        page.reload()
        expect(page.locator('#scroll')).to_contain_text('Saved from the dashboard')
        return True
    finally:
        dashboard.close()


def check_interface_styles(page, label, check):
    def keyboard_focus():
        page.keyboard.press('Tab')
        return page.evaluate("""() => {
            const el = document.activeElement;
            const ring = getComputedStyle(el);
            const visible = el.matches(':focus-visible') && el !== document.body &&
                ring.outlineStyle !== 'none' && parseFloat(ring.outlineWidth) >= 2;
            el.blur();
            return visible;
        }""")

    check(label+' visible keyboard focus', keyboard_focus)
    check(label+' reduced interface motion', lambda: page.evaluate("""() => {
        const buttons = [...document.querySelectorAll('button')].filter(b => b.getClientRects().length);
        return buttons.length > 0 && buttons.every(b => {
            const style = getComputedStyle(b);
            return [style.animationDuration, style.transitionDuration].every(list =>
                list.split(',').every(duration => parseFloat(duration) === 0));
        });
    }"""))


def check_auth(page, label, check, results, out, w, h):
    check(label+' character removed',lambda:page.locator('img.portrait, img[alt="Creator wearing headphones"]').count()==0)
    page.screenshot(path=str(out/(label+'-welcome.png')),animations='disabled',full_page=True)
    if w <= 1000 and h >= w:
        check(label+' character-free welcome layout',lambda:page.evaluate('''() => {const art=document.querySelector('.welcome .art').getBoundingClientRect();const actions=document.querySelector('.welcome .actions').getBoundingClientRect();const foot=document.querySelector('.welcome .small').getBoundingClientRect();const desc=document.querySelector('.welcome .panel>p:not(.small):not(.lead)').getBoundingClientRect();return art.height===0 && actions.top >= desc.bottom+20 && actions.bottom <= foot.top + 1 && actions.width > 0 && foot.bottom <= document.documentElement.scrollHeight+1;}'''))
    check(label+' welcome artwork loaded',lambda:page.evaluate('''() => Array.from(document.querySelectorAll('.welcome img')).filter(i=>i.getClientRects().length).every(i=>i.complete && i.naturalWidth>0)'''))
    check(label+' bundled Manrope loaded',lambda:page.evaluate("""async () => {
        const faces = await document.fonts.load('700 16px Manrope');
        return faces.length > 0 && faces.every(face => face.status === 'loaded');
    }"""))
    if w <= 1000 and h >= w:
        check(label+' hidden mobile artwork skipped',lambda:page.evaluate("""() =>
            !performance.getEntriesByType('resource').some(r => r.name.endsWith('/auth-4.webp'))"""))
    def signup_navigation():
        page.get_by_role('button', name='Create my page, free', exact=False).first.click()
        expect(page.locator('h1')).to_have_text('Make it yours.', use_inner_text=True)
        return True

    check(label+' signup navigation', signup_navigation)

    def google_preview():
        page.get_by_role('button', name='Continue with Google').click()
        expect(page.locator('#message')).to_contain_text('Authentication is not connected')
        return True

    preview_ok = check(label+' Google sign-in preview feedback', google_preview)
    results.append({
        'test':label+' Google login connected',
        'category':'release',
        'status':'BLOCKED' if preview_ok else 'UNVERIFIED',
        'detail':'Preview build has no hosted provider session evidence.' if preview_ok else 'An authenticated session has not been verified.',
    })
    def onboarding_art():
        page.get_by_role('button',name='Preview onboarding').click(timeout=5000)
        return page.locator('.category img').evaluate_all("""async imgs => {
            await Promise.all(imgs.map(img => img.decode()));
            return imgs.length === 4 && imgs.every(img =>
                img.clientWidth > 0 && img.currentSrc.endsWith('-320.webp'));
        }""")
    check(label+' responsive onboarding images',onboarding_art)


def check_dashboard(page, label, check, out):
    ctx = page.context
    def dashboard_motion():
        page.emulate_media(reduced_motion='no-preference')
        try:
            return page.locator('#homeShortcuts button').first.evaluate("""b => {
                const style = getComputedStyle(b);
                return style.transitionProperty.split(',').some(p => p.trim() === 'scale') &&
                    style.transitionDuration.split(',').some(t => parseFloat(t) > 0);
            }""")
        finally:
            page.emulate_media(reduced_motion='reduce')
    check(label+' dashboard button motion with standard preferences', dashboard_motion)
    check(label+' dashboard renders',lambda:page.locator('#homeDashboard').is_visible())
    check(label+' Home shortcuts and Analytics layout', lambda: page.evaluate('''() => {
        const cards=[...document.querySelectorAll('#homeShortcuts button')];
        const a=document.querySelector('.home-stat').getBoundingClientRect(),b=cards[0]?.getBoundingClientRect(),c=cards[1]?.getBoundingClientRect();
        return cards.map(t=>t.dataset.open).join('|')==='links|shop' && b && c && Math.abs(b.top-c.top)<1 && a.bottom<=b.top && Math.abs(a.left-b.left)<1 && Math.abs(a.right-c.right)<1;
    }'''))
    check(label+' default avatar renders in dashboard preview', lambda:page.locator('#livePreview .p-avatar').evaluate("async img => { await img.decode(); return img.naturalWidth === 256 && img.src.endsWith('avatar-portrait-male.webp') }"))
    check(label+' fresh local draft',lambda:page.locator('#homeAddress').inner_text()=='Local draft' and page.locator('#livePreview a').count()==0)
    def shop_navigation():
        page.locator('#homeShortcuts [data-open="shop"]').click(timeout=5000)
        expect(page.locator('#panelTitle')).to_have_text('Shop')
        expect(page.locator('.ps-studio-tabs')).to_have_text('Shop')
        switch=page.get_by_role('switch',name='Activate Shop')
        expect(switch).to_have_attribute('aria-checked','true')
        switch.click()
        expect(switch).to_have_attribute('aria-checked','false')
        page.locator('#editor [data-action="save"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.locator('#homeShortcuts [data-open="shop"]').click()
        expect(switch).to_have_attribute('aria-checked','false')
        switch.click()
        expect(switch).to_have_attribute('aria-checked','true')
        page.locator('#editor [data-action="save"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.locator('#homeShortcuts [data-open="shop"]').click()
        expect(switch).to_have_attribute('aria-checked','true')
        page.locator('[data-shop-op="add"]').click()
        expect(page.locator('dialog.ps-product-editor')).to_be_visible()
        page.locator('.ps-dismiss').click()
        page.locator('#editor [data-action="close"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        return True
    check(label+' Home Shop shortcut and product editor',shop_navigation)
    def analytics_empty():
        page.locator('.home-stat').click(timeout=5000)
        page.locator('#analyticsRange').select_option('30')
        page.get_by_role('button',name='Clicks',exact=True).click(timeout=5000)
        expect(page.locator('#analyticsPlot')).to_have_text('No clicks data yet')
        expect(page.locator('#analyticsLinks')).to_have_text('No links yet')
        return True
    check(label+' empty analytics',analytics_empty)
    def my_page_navigation():
        page.locator('[data-nav="My Page"]:visible').first.click()
        expect(page.locator('#myPageView')).to_be_visible()
        return True

    check(label+' My Page navigation', my_page_navigation)
    check(label+' clean My Page tiles and navigation', lambda: page.evaluate('''() => {
        const tiles = [...document.querySelectorAll('#tiles .tile')];
        const nav = document.querySelector(innerWidth <= 760 ? '#mobileNav' : '#desktopNav');
        return tiles.map(t=>t.dataset.open).join('|') === 'links|shop' && [...document.querySelectorAll('#homeShortcuts button')].map(t=>t.dataset.open).join('|') === 'links|shop' &&
            document.querySelector('#tiles [data-open="shop"]') && tiles.every(tile =>
            Math.abs(tile.getBoundingClientRect().height - 104) <= 1 &&
            getComputedStyle(tile.querySelector('.art')).display === 'none'
        ) && nav.querySelectorAll('button svg').length === 4 &&
            [...nav.querySelectorAll('button')].map(b => b.textContent.trim()).join('|') === 'Home|My Page|Analytics|Account';
    }'''))
    check(label+' My Page banner and tile layout', lambda: page.evaluate('''() => {
        const box = selector => document.querySelector(selector).getBoundingClientRect();
        const banner = box('#myPageView .identity'), grid = box('#tiles');
        const tiles = [...document.querySelectorAll('#tiles .tile')].map(el => el.getBoundingClientRect());
        if (tiles.length < 2 || getComputedStyle(document.querySelector('#tiles')).display !== 'grid') return false;
        const within = tiles.every(t => t.left >= grid.left - 1 && t.right <= grid.right + 1);
        const nav = box(innerWidth <= 760 ? '#mobileNav' : '#desktopNav');
        return within && nav.width > 0 && banner.width > banner.height && banner.bottom <= grid.top + 1 &&
            Math.abs(tiles[0].top - tiles[1].top) <= 1 && tiles[0].right <= tiles[1].left + 1;
    }'''))

    def export_html():
        with page.expect_download(timeout=15000) as info:
            page.locator('[data-action="publish"]:visible').first.click(timeout=5000)
        target=out/(label+'-export.html')
        info.value.save_as(str(target))
        contents=target.read_text()
        if not ('data:image/' in contents and '<article class="public' in contents and 'assets/images/' not in contents and '../images/' not in contents):
            return False
        offline=ctx.new_page()
        try:
            offline.route('http://**/*',lambda route:route.abort())
            offline.route('https://**/*',lambda route:route.abort())
            offline.goto(target.resolve().as_uri(),wait_until='load',timeout=10000)
            tokens = offline.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--ps-ink').trim()")
            return tokens == '#151515' and offline.locator('article.public').is_visible() and offline.locator('.p-avatar').evaluate('(img) => img.complete && img.naturalWidth > 0')
        finally:
            offline.close()
    def choose_portrait():
        page.locator('#idName').click()
        male = page.get_by_role('button', name='Male avatar', exact=True)
        female = page.get_by_role('button', name='Female avatar', exact=True)
        expect(male).to_be_visible()
        for option in (male,female):
            assert option.locator('img').evaluate("async img => { await img.decode(); return img.naturalWidth === 256 && img.naturalHeight === 256 }")
        male.click()
        expect(male).to_have_attribute('aria-pressed','true')
        expect(page.locator('.pf-avatar img')).to_have_attribute('src',re.compile('avatar-portrait-male.webp$'))
        assert page.evaluate("PaperStishProject.open('dashboard').state.avatar") == ''
        page.locator('.pf-save').click()
        expect(page.locator('#livePreview .p-avatar')).to_have_attribute('src',re.compile('avatar-portrait-male.webp
        assert page.evaluate("PaperStishProject.open('editor').state.image").endswith('avatar-portrait-male.webp')
        return True

    check(label+' choose and save 3D avatar',choose_portrait)
    check(label+' self-contained HTML export',export_html)

    def subscription_pages():
        page.locator('[data-nav="Account"]:visible').first.click()
        plans=page.get_by_role('button',name='Subscription',exact=True)
        info=page.get_by_role('button',name='Subscription Information',exact=True)
        expect(plans).to_be_visible()
        expect(info).to_be_visible()
        plans.click()
        dialog=page.locator('#ps-subscription-dialog')
        expect(dialog).to_be_visible()
        expect(dialog.locator('iframe')).to_have_attribute('sandbox','allow-scripts')
        frame=page.frame_locator('#ps-subscription-dialog iframe')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        expect(frame.locator('#ps-preloader')).not_to_be_visible(timeout=5500)
        expect(frame.locator('body')).to_have_class('ps-ready')
        width=page.viewport_size['width']
        upgrade=frame.locator('#screen-upgrade')
        expect(upgrade).to_have_css('display','grid' if width>=768 else 'flex')
        geometry=upgrade.evaluate("""el=>{
            const r=el.getBoundingClientRect(), a=el.children[0].getBoundingClientRect(), b=el.children[1].getBoundingClientRect();
            return {w:r.width, left:a.width, right:b.width, gapX:b.left-a.right, gapY:b.top-a.bottom, top:b.top-a.top, bottom:b.bottom-a.bottom, overflow:el.scrollWidth-el.clientWidth};
        }""")
        if width>=768:
            assert abs(geometry['gapX'])<=1 and abs(geometry['top'])<=1 and abs(geometry['bottom'])<=1, f'Desktop panel alignment: {geometry}'
            assert abs(geometry['left']/geometry['w']-.44)<.01 and abs(geometry['right']/geometry['w']-.56)<.01, f'Incorrect reference split: {geometry}'
        else:
            assert abs(geometry['gapY'])<=1 and abs(geometry['left']-geometry['w'])<=1 and abs(geometry['right']-geometry['w'])<=1, f'Mobile panel alignment: {geometry}'
        assert geometry['overflow']<=1, f'Horizontal overflow: {geometry}'
        showcase=frame.locator('#socialProofWrap')
        if width>=768:
            expect(showcase).to_be_visible()
            expect(showcase.locator('#creator-marquee img')).to_have_count(8)
            expect(showcase).to_contain_text('The link in bio trusted by')
            assert showcase.evaluate("""el=>{const shell=document.querySelector('#appShell').getBoundingClientRect(), r=el.getBoundingClientRect();return r.top>=shell.bottom && Math.abs(r.left-shell.left)<=1 && Math.abs(r.width-shell.width)<=1}"""), 'Creator strip must align below the complete card'
        else:
            expect(showcase).not_to_be_visible()
        expect(frame.locator('#marquee-toggle')).to_have_count(0)
        hero=frame.locator('#screen-upgrade img.hero-reveal')
        expect(hero).to_have_js_property('naturalWidth',800)
        expect(hero).to_have_js_property('naturalHeight',484)
        expect(frame.locator('#btn-subscribe-pro')).to_have_text('Subscribe to Plus')
        page.screenshot(path=str(out/(label+'-subscription-initial.png')),animations='disabled')
        frame.locator('#upgrade-opt-annual').click()
        expect(frame.locator('#upgrade-opt-annual')).to_have_attribute('aria-checked','true')
        frame.locator('#btn-subscribe-pro').click()
        expect(frame.locator('#upgrade-error')).to_have_text('This plan is not configured for checkout yet.')
        expect(frame.locator('#screen-success')).not_to_be_visible()
        page.screenshot(path=str(out/(label+'-subscription-upgrade.png')),animations='disabled')
        frame.locator('#btn-view-all-plans').click()
        expect(frame.locator('#screen-plans')).to_be_visible()
        expect(frame.locator('.plan-card')).to_have_count(3)
        expect(frame.locator('.plan-card.is-active h3')).to_have_text('Plus')
        expect(frame.locator('#due-today-amount')).to_have_text('₹5,280.00')
        carousel=frame.locator('#plans-carousel')
        expect(carousel).to_have_css('display','grid' if width>=900 else 'flex')
        if width>=900:
            expect(frame.locator('#carousel-dots')).not_to_be_visible()
            assert carousel.evaluate("el => [...el.querySelectorAll('.plan-card')].every(c=>c.getBoundingClientRect().left >= el.getBoundingClientRect().left-1 && c.getBoundingClientRect().right <= el.getBoundingClientRect().right+1)"), 'Desktop plan grid overflows'
            frame.locator('.plan-card[data-plan-index="0"] h3').click()
        else:
            expect(frame.locator('#carousel-dots')).to_be_visible()
            frame.locator('.dot-btn[data-index="0"]').click()
        expect(frame.locator('.plan-card.is-active h3')).to_have_text('Starter')
        expect(frame.locator('#due-today-amount')).to_have_text('₹360.00')
        frame.locator('.plan-card.is-active [data-cycle="annual"]').click()
        expect(frame.locator('#due-today-amount')).to_have_text('₹2,640.00')
        if width>=900:
            frame.locator('.plan-card[data-plan-index="2"] h3').click()
        else:
            frame.locator('.dot-btn[data-index="2"]').click()
        expect(frame.locator('.plan-card.is-active h3')).to_have_text('Studio')
        expect(frame.locator('#due-today-amount')).to_have_text('₹1,450.00')
        frame.locator('.plan-card.is-active [data-cycle="annual"]').click()
        expect(frame.locator('#due-today-amount')).to_have_text('₹15,000.00')
        frame.locator('#btn-get-started').click()
        expect(frame.locator('#plans-error')).to_have_text('This plan is not configured for checkout yet.')
        expect(frame.locator('#screen-success')).not_to_be_visible()
        page.screenshot(path=str(out/(label+'-subscription-plans.png')),animations='disabled')
        frame.locator('#btn-see-details').click()
        expect(frame.locator('#details-sheet')).to_be_visible()
        frame.locator('#btn-got-it-details').click()
        frame.locator('#btn-back-to-upgrade').click()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade-desktop' if width>=768 else '#btn-close-upgrade').click()
        expect(dialog).to_have_count(0)
        expect(info).to_be_visible()
        info.click()
        expect(page.locator('#panelTitle')).to_have_text('Subscription Information')
        expect(page.locator('.ps-billing-summary')).to_contain_text('You’re on Free')
        expect(page.locator('.ps-billing-row')).to_have_count(4)
        expect(page.locator('.ps-billing-row dd')).to_have_text(['Free','Active','—','—'])
        expect(page.locator('.ps-billing-empty')).to_have_text('No payments yet')
        expect(page.locator('.ps-billing-info')).not_to_contain_text('Receipts will appear here')
        expect(page.locator('.ps-billing-info')).not_to_contain_text('Not available')
        assert page.locator('.ps-subscription a').count()==0
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        nav=page.locator('#mobileNav' if page.viewport_size['width'] <= 760 else '#desktopNav')
        expect(nav).to_be_visible()
        expect(nav.locator('[data-nav="Account"]')).to_have_attribute('aria-current','page')
        page.locator('.ps-included summary').click()
        expect(page.locator('.ps-included ul')).to_be_visible()
        expect(page.locator('.ps-included ul')).to_contain_text('Link page editor')
        page.locator('.ps-included summary').click()
        expect(page.locator('.ps-included ul')).not_to_be_visible()
        page.screenshot(path=str(out/(label+'-subscription-information.png')),animations='disabled',full_page=True)
        page.get_by_role('button',name='View plans').click()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade-desktop' if width>=768 else '#btn-close-upgrade').click()
        expect(dialog).to_have_count(0)
        expect(page.locator('#panelTitle')).to_have_text('Subscription Information')
        return True

    check(label+' subscription catalog and separate billing information',subscription_pages)



def check_editor(page, label, check, results, base):
    check(label+' editor canvas visible',lambda:page.locator('#page').is_visible())
    def switch_portrait():
        expect(page.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-male.webp$'))
        coach=page.locator('#coachx')
        if coach.is_visible():
            coach.click()
        page.locator('#scroll .hero').click()
        female=page.get_by_role('button',name='Female avatar',exact=True)
        expect(female).to_be_visible()
        female.click()
        expect(page.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        assert page.locator('#scroll .hero img').evaluate("async img => { await img.decode(); return img.naturalWidth === 256 }")
        assert page.evaluate("PaperStishProject.open('editor').state.image").endswith('avatar-portrait-male.webp')
        page.locator('#save').click()
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        assert page.evaluate("PaperStishProject.open('dashboard').state.avatar").endswith('avatar-portrait-female.webp')
        return True

    check(label+' editor switches and persists 3D avatar',switch_portrait)
    def open_preview():
        page.get_by_role('button', name='Preview as a visitor').click()
        expect(page.locator('#pvback')).to_be_visible()
        return True

    check(label+' preview opens', open_preview)

    def share_status():
        page.locator('.chip.r').click(timeout=5000)
        valid='no public link' in page.locator('#vsh').inner_text() and page.locator('#vsh a').get_attribute('href')=='auth.html'
        page.locator('#vx').click(timeout=5000)
        return valid
    check(label+' unpublished share status',share_status)
    def edit_links():
        page.locator('#pvback').click(timeout=5000)
        coach=page.locator('#coachx')
        if coach.is_visible():
            coach.click(timeout=3000)
        page.locator('#tb [data-tab="links"]').click(timeout=5000)
        page.locator('[data-act="ladd"]').click(timeout=5000)
        picker=page.locator('#icpk > .cpbox')
        expect(picker).to_be_visible()
        expect(picker).to_have_css('background-color','rgb(255, 255, 255)')
        expect(picker.locator('.ps-sk-tabs [data-ic-mode="all"]')).to_have_css('color','rgb(22, 22, 22)')
        first=picker.locator('.ps-sk-pack').first
        expect(first.locator('[data-ik]')).to_have_count(5)
        assert first.locator('.ps-sk-grid').evaluate("""el => {
          const tiles=[...el.children].map(x=>x.getBoundingClientRect());
          return tiles.length===5 && tiles.every(r=>Math.abs(r.top-tiles[0].top)<1)
        }""")
        expect(first.locator('[data-ik]').first).to_have_css('color','rgb(22, 22, 22)')
        expect(first.locator('[data-ik] svg').first).to_have_css('stroke','rgb(22, 22, 22)')
        expect(first.locator('[data-ik] svg').first).to_have_css('width','26px')
        picker.locator('[data-ic-pack="Communication"]').click()
        expect(picker.locator('[data-ik]')).to_have_count(11)
        picker.locator('[data-ic-star="mail"]').click()
        picker.locator('[data-ic-mode="starred"]').click()
        expect(picker.locator('[data-ik="mail"]')).to_be_visible()
        picker.locator('[data-ik="mail"]').click()
        expect(picker.locator('[data-ik="mail"]')).to_have_attribute('aria-pressed','true')
        picker.locator('[data-ic-mode="all"]').click()
        picker.locator('#icq').fill('website')
        expect(picker.locator('[data-ik="globe"]')).to_be_visible()
        picker.locator('[data-ik="globe"]').click()
        expect(picker.locator('[data-ik="globe"]')).to_have_attribute('aria-pressed','true')
        picker.locator('[data-ict="emoji"]').click()
        expect(picker.locator('[data-ie]').first).to_be_visible()
        picker.locator('[data-ict="upload"]').click()
        expect(picker.locator('[data-icu]')).to_be_visible()
        page.locator('#icx').click(timeout=5000)
        page.locator('#sb [data-f="url"]').first.fill(base+'/auth.html')
        page.locator('#save').click(timeout=5000)
        page.locator('#tb [data-tab="links"]').click(timeout=5000)
        field=page.locator('#sb [data-f="label"]').first
        original=field.input_value(timeout=5000)
        field.fill('QA test link',timeout=5000)
        return original
    try:
        original=edit_links()
        check(label+' link edit updates preview',lambda:'QA test link' in page.locator('#scroll').inner_text())
        field = page.locator('#sb [data-f="label"]').first

        def history_action(button, expected_label):
            page.locator(button).click()
            expect(field).to_have_value(expected_label)
            return True

        def save_edit():
            page.locator('#save').click()
            return page.evaluate("JSON.parse(localStorage.getItem('paperstish-project-v1')).editor.links[0].label") == 'QA test link'

        def reload_edit():
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('#scroll')).to_contain_text('QA test link')
            return True

        check(label+' undo restores link', lambda: history_action('#undo', original))
        check(label+' redo restores edited link', lambda: history_action('#redo', 'QA test link'))
        check(label+' save persists editor data', save_edit)
        check(label+' reload restores saved edit', reload_edit)

        def leave_notice():
            page.locator('#tb [data-tab="links"]').click()
            field=page.locator('#sb [data-f="label"]').first
            field.fill('Unsaved sample')
            page.locator('#back').click()
            dialog=page.locator('#psLeaveNotice')
            expect(dialog).to_be_visible()
            expect(dialog).to_have_css('background-color','rgb(255, 255, 255)')
            expect(dialog.locator('[data-leave="discard"]')).to_have_css('background-color','rgb(220, 38, 38)')
            expect(dialog.locator('[data-leave="save"]')).to_have_css('background-color','rgb(39, 98, 238)')
            expect(dialog.locator('.ps-leave-warning')).to_have_css('color','rgb(220, 38, 38)')
            assert dialog.locator('.ps-leave-actions').evaluate("el=>{const a=el.children[0].getBoundingClientRect(),b=el.children[1].getBoundingClientRect();return Math.abs(a.top-b.top)<1&&a.right<=b.left}")
            dialog.locator('[data-leave="stay"]').click()
            expect(dialog).not_to_be_visible()
            expect(field).to_have_value('Unsaved sample')
            page.locator('#back').click()
            dialog.locator('[data-leave="discard"]').click()
            page.wait_for_url(lambda url: url.rstrip('/') in [base.rstrip('/'),base.rstrip('/')+'/home'])
            page.goto(base+'/profile-editor.html',wait_until='domcontentloaded')
            expect(page.locator('#scroll')).to_contain_text('QA test link')
            page.locator('#tb [data-tab="links"]').click()
            page.locator('#sb [data-f="label"]').first.fill('QA saved on exit')
            page.locator('#back').click()
            page.locator('#psLeaveNotice [data-leave="save"]').click()
            page.wait_for_url(lambda url: url.rstrip('/') in [base.rstrip('/'),base.rstrip('/')+'/home'])
            page.goto(base+'/profile-editor.html',wait_until='domcontentloaded')
            expect(page.locator('#scroll')).to_contain_text('QA saved on exit')
            page.locator('#tb [data-tab="links"]').click()
            page.locator('#sb [data-f="label"]').first.fill('QA test link')
            page.locator('#save').click()
            return True

        check(label+' custom leave notice keeps, discards and saves changes',leave_notice)

        def shared_roundtrip():
            page.goto(base+'/index.html',wait_until='domcontentloaded')
            if 'QA test link' not in page.locator('#livePreview').inner_text():
                return False
            open_dashboard_link(page)
            page.locator('#refLabel').fill('QA dashboard roundtrip')
            page.locator('[data-ref="save-detail"]').click()
            expect(page.locator('[data-ref-link="0"]').first).to_contain_text('QA dashboard roundtrip')
            page.goto(base+'/profile-editor.html',wait_until='domcontentloaded')
            return 'QA dashboard roundtrip' in page.locator('#scroll').inner_text()
        check(label+' shared dashboard/editor roundtrip',shared_roundtrip)
        check(label+' concurrent save preserves both edits',lambda:check_concurrent_save(page,base))
    except Exception as e:
        results.append({'test':label+' editor interaction setup','status':'ERROR','detail':str(e)})

def check_subscription_loader(browser, base, out, width, height):
    # Test standalone asset in a fresh context with a deliberately delayed
    # font stylesheet. No accounts, checkout, or external network required.
    context = browser.new_context(viewport={'width':width,'height':height}, reduced_motion='no-preference')
    page = context.new_page()
    held = []
    pattern = '**/fonts.googleapis.com/css2?*'
    page.route(pattern, lambda route: held.append(route))
    try:
        page.goto(base + '/assets/subscription/index.html',wait_until='domcontentloaded',timeout=15000)
        loader=page.locator('#ps-preloader')
        expect(loader).to_be_visible()
        expect(page.locator('body')).to_have_class('ps-loading')
        expect(page.locator('#appShell')).to_have_css('opacity','0')
        expect(loader.locator('.sk-card')).to_have_css('flex-direction','row' if width>=768 else 'column')
        expect(loader.locator('.sk-hero')).to_have_css('background-color','rgb(232, 240, 254)')
        expect(loader.locator('.sk-hero-art')).to_have_css('animation-name','psYoutubeShimmer')
        expect(loader.locator('.sk-hero-art')).to_have_css('animation-duration','1.4s')
        expect(loader.locator('.sk-marquee-wrap')).to_have_css('display','flex' if width>=768 else 'none')
        expect(loader.locator('.sk-radio-card')).to_have_count(2)
        expect(loader.locator('.sk-btn')).to_have_count(2)
        page.screenshot(path=str(out/(f'subscription-loader-{width}x{height}.png')),timeout=5000)
        assert held, 'Expected the font stylesheet request to remain pending'
        # One viewport exercises the real four-second fallback. The other
        # releases the font request and verifies the normal load path.
        if width>=768:
            held[0].fulfill(status=200,content_type='text/css',body='/* font network released */')
        expect(loader).to_have_class(re.compile(r'ps-exit'),timeout=5000)
        expect(page.locator('body')).to_have_class('ps-ready')
        elapsed=page.evaluate('performance.now()-loaderStartTime')
        assert elapsed>=600, f'Loader dismissed too early: {elapsed}'
        assert elapsed<5500, f'Loader exceeded fallback: {elapsed}'
        if width<768:
            assert elapsed>=3900, f'Fallback fired too early: {elapsed}'
        else:
            assert elapsed<3900, f'Normal font-ready path reached the fallback: {elapsed}'
        expect(loader).to_be_hidden(timeout=1500)
        expect(page.locator('#appShell')).to_have_css('opacity','1')
        if width<768:
            held[0].fulfill(status=200,content_type='text/css',body='/* font network released after fallback */')
        page.evaluate("window.PaperStishUpgrade.showLoader()")
        expect(loader).to_be_visible()
        expect(page.locator('body')).to_have_class('ps-loading')
        page.emulate_media(reduced_motion='reduce')
        expect(loader.locator('.sk-hero-art')).to_have_css('animation-name','none')
        page.evaluate("window.PaperStishUpgrade.hideLoader()")
        expect(loader).to_be_hidden(timeout=1500)
        expect(page.locator('#appShell')).to_have_css('opacity','1')
        return True
    finally:
        context.close()


def run(browser_name, base, out):
    # The skeleton audit deliberately stalls font downloads. A screenshot
    # must capture the currently painted frame, not wait for those fonts.
    os.environ['PW_TEST_SCREENSHOT_NO_FONTS_READY']='1'
    results = []

    def check(name, fn):
        try:
            value = fn()
            passed = value is True
            results.append({'test':name, 'status':'PASS' if passed else 'FAIL', 'detail':str(value)})
            return passed
        except Exception as error:
            results.append({'test':name, 'status':'ERROR', 'detail':str(error)})
            return False

    with sync_playwright() as playwright:
        browser = getattr(playwright, browser_name).launch()
        for width,height in [(390,844),(1440,900)]:
            check(f'subscription loader {width}x{height} initial paint, fonts and fallback',lambda:check_subscription_loader(browser,base,out,width,height))
        for width, height in VIEWPORTS:
            context = browser.new_context(viewport={'width':width, 'height':height},
                                          device_scale_factor=3 if width == 390 else 1,
                                          reduced_motion='reduce')
            context.set_default_timeout(5000)
            for file in ['index.html', 'auth.html', 'profile-editor.html']:
                label = f'{file}-{width}x{height}'
                page = context.new_page()
                errors, failed = [], []
                page.on('pageerror', lambda err:errors.append(str(err)))
                page.on('requestfailed', lambda req:failed.append(req.url))
                page.on('response', lambda res:failed.append(f'{res.status} {res.url}') if res.status >= 400 else None)
                try:
                    response = page.goto(base+'/'+file, wait_until='load', timeout=30000)
                    page.evaluate('document.fonts.ready')
                    check(label+' HTTP 200', lambda:response.status==200)
                    check(label+' horizontal document overflow', lambda:page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
                    check(label+' visible body', lambda:page.locator('body').is_visible())
                    check_interface_styles(page, label, check)
                    if file == 'auth.html':
                        check_auth(page, label, check, results, out, width, height)
                    elif file == 'index.html':
                        check_dashboard(page, label, check, out)
                    else:
                        check_editor(page, label, check, results, base)
                    page.screenshot(path=str(out/(label+'.png')), animations='disabled')
                except Exception as error:
                    results.append({'test':label, 'status':'ERROR', 'detail':str(error)})
                finally:
                    results.append({'test':label+' JS runtime errors', 'status':'FAIL' if errors else 'PASS', 'detail':errors})
                    results.append({'test':label+' failed resource requests', 'status':'FAIL' if failed else 'PASS', 'detail':failed})
                    page.close()
            context.close()
        browser.close()
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=['chromium','firefox','webkit'], default='chromium')
    args = parser.parse_args()
    out = ROOT / 'audit-results' / args.browser
    out.mkdir(parents=True, exist_ok=True)
    report = out / 'report.json'
    report.unlink(missing_ok=True)
    with serve_build() as base:
        results = run(args.browser, base, out)
    report.write_text(json.dumps(results, indent=2)+'\n')
    failures = [row for row in results if row.get('category') != 'release' and row['status'] != 'PASS']
    for row in results:
        if row['status'] != 'PASS':
            print(f"{row['status']} {row['test']}: {row['detail']}")
    print(f"{sum(row['status']=='PASS' for row in results)} passed, {len(failures)} regression failures. Report: {report}")
    return int(bool(failures))


if __name__ == '__main__':
    sys.exit(main())
))
        expect(page.locator('#accountThumb')).to_have_attribute('src',re.compile('avatar-portrait-male.webp
        assert page.evaluate("PaperStishProject.open('editor').state.image").endswith('avatar-portrait-male.webp')
        return True

    check(label+' choose and save 3D avatar',choose_portrait)
    check(label+' self-contained HTML export',export_html)

    def subscription_pages():
        page.locator('[data-nav="Account"]:visible').first.click()
        plans=page.get_by_role('button',name='Subscription',exact=True)
        info=page.get_by_role('button',name='Subscription Information',exact=True)
        expect(plans).to_be_visible()
        expect(info).to_be_visible()
        plans.click()
        dialog=page.locator('#ps-subscription-dialog')
        expect(dialog).to_be_visible()
        expect(dialog.locator('iframe')).to_have_attribute('sandbox','allow-scripts')
        frame=page.frame_locator('#ps-subscription-dialog iframe')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        expect(frame.locator('#ps-preloader')).not_to_be_visible(timeout=5500)
        expect(frame.locator('body')).to_have_class('ps-ready')
        width=page.viewport_size['width']
        upgrade=frame.locator('#screen-upgrade')
        expect(upgrade).to_have_css('display','grid' if width>=768 else 'flex')
        geometry=upgrade.evaluate("""el=>{
            const r=el.getBoundingClientRect(), a=el.children[0].getBoundingClientRect(), b=el.children[1].getBoundingClientRect();
            return {w:r.width, left:a.width, right:b.width, gapX:b.left-a.right, gapY:b.top-a.bottom, top:b.top-a.top, bottom:b.bottom-a.bottom, overflow:el.scrollWidth-el.clientWidth};
        }""")
        if width>=768:
            assert abs(geometry['gapX'])<=1 and abs(geometry['top'])<=1 and abs(geometry['bottom'])<=1, f'Desktop panel alignment: {geometry}'
            assert abs(geometry['left']/geometry['w']-.44)<.01 and abs(geometry['right']/geometry['w']-.56)<.01, f'Incorrect reference split: {geometry}'
        else:
            assert abs(geometry['gapY'])<=1 and abs(geometry['left']-geometry['w'])<=1 and abs(geometry['right']-geometry['w'])<=1, f'Mobile panel alignment: {geometry}'
        assert geometry['overflow']<=1, f'Horizontal overflow: {geometry}'
        showcase=frame.locator('#socialProofWrap')
        if width>=768:
            expect(showcase).to_be_visible()
            expect(showcase.locator('#creator-marquee img')).to_have_count(8)
            expect(showcase).to_contain_text('The link in bio trusted by')
            assert showcase.evaluate("""el=>{const shell=document.querySelector('#appShell').getBoundingClientRect(), r=el.getBoundingClientRect();return r.top>=shell.bottom && Math.abs(r.left-shell.left)<=1 && Math.abs(r.width-shell.width)<=1}"""), 'Creator strip must align below the complete card'
        else:
            expect(showcase).not_to_be_visible()
        expect(frame.locator('#marquee-toggle')).to_have_count(0)
        hero=frame.locator('#screen-upgrade img.hero-reveal')
        expect(hero).to_have_js_property('naturalWidth',800)
        expect(hero).to_have_js_property('naturalHeight',484)
        expect(frame.locator('#btn-subscribe-pro')).to_have_text('Subscribe to Plus')
        page.screenshot(path=str(out/(label+'-subscription-initial.png')),animations='disabled')
        frame.locator('#upgrade-opt-annual').click()
        expect(frame.locator('#upgrade-opt-annual')).to_have_attribute('aria-checked','true')
        frame.locator('#btn-subscribe-pro').click()
        expect(frame.locator('#upgrade-error')).to_have_text('This plan is not configured for checkout yet.')
        expect(frame.locator('#screen-success')).not_to_be_visible()
        page.screenshot(path=str(out/(label+'-subscription-upgrade.png')),animations='disabled')
        frame.locator('#btn-view-all-plans').click()
        expect(frame.locator('#screen-plans')).to_be_visible()
        expect(frame.locator('.plan-card')).to_have_count(3)
        expect(frame.locator('.plan-card.is-active h3')).to_have_text('Plus')
        expect(frame.locator('#due-today-amount')).to_have_text('₹5,280.00')
        carousel=frame.locator('#plans-carousel')
        expect(carousel).to_have_css('display','grid' if width>=900 else 'flex')
        if width>=900:
            expect(frame.locator('#carousel-dots')).not_to_be_visible()
            assert carousel.evaluate("el => [...el.querySelectorAll('.plan-card')].every(c=>c.getBoundingClientRect().left >= el.getBoundingClientRect().left-1 && c.getBoundingClientRect().right <= el.getBoundingClientRect().right+1)"), 'Desktop plan grid overflows'
            frame.locator('.plan-card[data-plan-index="0"] h3').click()
        else:
            expect(frame.locator('#carousel-dots')).to_be_visible()
            frame.locator('.dot-btn[data-index="0"]').click()
        expect(frame.locator('.plan-card.is-active h3')).to_have_text('Starter')
        expect(frame.locator('#due-today-amount')).to_have_text('₹360.00')
        frame.locator('.plan-card.is-active [data-cycle="annual"]').click()
        expect(frame.locator('#due-today-amount')).to_have_text('₹2,640.00')
        if width>=900:
            frame.locator('.plan-card[data-plan-index="2"] h3').click()
        else:
            frame.locator('.dot-btn[data-index="2"]').click()
        expect(frame.locator('.plan-card.is-active h3')).to_have_text('Studio')
        expect(frame.locator('#due-today-amount')).to_have_text('₹1,450.00')
        frame.locator('.plan-card.is-active [data-cycle="annual"]').click()
        expect(frame.locator('#due-today-amount')).to_have_text('₹15,000.00')
        frame.locator('#btn-get-started').click()
        expect(frame.locator('#plans-error')).to_have_text('This plan is not configured for checkout yet.')
        expect(frame.locator('#screen-success')).not_to_be_visible()
        page.screenshot(path=str(out/(label+'-subscription-plans.png')),animations='disabled')
        frame.locator('#btn-see-details').click()
        expect(frame.locator('#details-sheet')).to_be_visible()
        frame.locator('#btn-got-it-details').click()
        frame.locator('#btn-back-to-upgrade').click()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade-desktop' if width>=768 else '#btn-close-upgrade').click()
        expect(dialog).to_have_count(0)
        expect(info).to_be_visible()
        info.click()
        expect(page.locator('#panelTitle')).to_have_text('Subscription Information')
        expect(page.locator('.ps-billing-summary')).to_contain_text('You’re on Free')
        expect(page.locator('.ps-billing-row')).to_have_count(4)
        expect(page.locator('.ps-billing-row dd')).to_have_text(['Free','Active','—','—'])
        expect(page.locator('.ps-billing-empty')).to_have_text('No payments yet')
        expect(page.locator('.ps-billing-info')).not_to_contain_text('Receipts will appear here')
        expect(page.locator('.ps-billing-info')).not_to_contain_text('Not available')
        assert page.locator('.ps-subscription a').count()==0
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        nav=page.locator('#mobileNav' if page.viewport_size['width'] <= 760 else '#desktopNav')
        expect(nav).to_be_visible()
        expect(nav.locator('[data-nav="Account"]')).to_have_attribute('aria-current','page')
        page.locator('.ps-included summary').click()
        expect(page.locator('.ps-included ul')).to_be_visible()
        expect(page.locator('.ps-included ul')).to_contain_text('Link page editor')
        page.locator('.ps-included summary').click()
        expect(page.locator('.ps-included ul')).not_to_be_visible()
        page.screenshot(path=str(out/(label+'-subscription-information.png')),animations='disabled',full_page=True)
        page.get_by_role('button',name='View plans').click()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade-desktop' if width>=768 else '#btn-close-upgrade').click()
        expect(dialog).to_have_count(0)
        expect(page.locator('#panelTitle')).to_have_text('Subscription Information')
        return True

    check(label+' subscription catalog and separate billing information',subscription_pages)



def check_editor(page, label, check, results, base):
    check(label+' editor canvas visible',lambda:page.locator('#page').is_visible())
    def switch_portrait():
        expect(page.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-male.webp$'))
        coach=page.locator('#coachx')
        if coach.is_visible():
            coach.click()
        page.locator('#scroll .hero').click()
        female=page.get_by_role('button',name='Female avatar',exact=True)
        expect(female).to_be_visible()
        female.click()
        expect(page.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        assert page.locator('#scroll .hero img').evaluate("async img => { await img.decode(); return img.naturalWidth === 256 }")
        assert page.evaluate("PaperStishProject.open('editor').state.image").endswith('avatar-portrait-male.webp')
        page.locator('#save').click()
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        assert page.evaluate("PaperStishProject.open('dashboard').state.avatar").endswith('avatar-portrait-female.webp')
        return True

    check(label+' editor switches and persists 3D avatar',switch_portrait)
    def open_preview():
        page.get_by_role('button', name='Preview as a visitor').click()
        expect(page.locator('#pvback')).to_be_visible()
        return True

    check(label+' preview opens', open_preview)

    def share_status():
        page.locator('.chip.r').click(timeout=5000)
        valid='no public link' in page.locator('#vsh').inner_text() and page.locator('#vsh a').get_attribute('href')=='auth.html'
        page.locator('#vx').click(timeout=5000)
        return valid
    check(label+' unpublished share status',share_status)
    def edit_links():
        page.locator('#pvback').click(timeout=5000)
        coach=page.locator('#coachx')
        if coach.is_visible():
            coach.click(timeout=3000)
        page.locator('#tb [data-tab="links"]').click(timeout=5000)
        page.locator('[data-act="ladd"]').click(timeout=5000)
        picker=page.locator('#icpk > .cpbox')
        expect(picker).to_be_visible()
        expect(picker).to_have_css('background-color','rgb(255, 255, 255)')
        expect(picker.locator('.ps-sk-tabs [data-ic-mode="all"]')).to_have_css('color','rgb(22, 22, 22)')
        first=picker.locator('.ps-sk-pack').first
        expect(first.locator('[data-ik]')).to_have_count(5)
        assert first.locator('.ps-sk-grid').evaluate("""el => {
          const tiles=[...el.children].map(x=>x.getBoundingClientRect());
          return tiles.length===5 && tiles.every(r=>Math.abs(r.top-tiles[0].top)<1)
        }""")
        expect(first.locator('[data-ik]').first).to_have_css('color','rgb(22, 22, 22)')
        expect(first.locator('[data-ik] svg').first).to_have_css('stroke','rgb(22, 22, 22)')
        expect(first.locator('[data-ik] svg').first).to_have_css('width','26px')
        picker.locator('[data-ic-pack="Communication"]').click()
        expect(picker.locator('[data-ik]')).to_have_count(11)
        picker.locator('[data-ic-star="mail"]').click()
        picker.locator('[data-ic-mode="starred"]').click()
        expect(picker.locator('[data-ik="mail"]')).to_be_visible()
        picker.locator('[data-ik="mail"]').click()
        expect(picker.locator('[data-ik="mail"]')).to_have_attribute('aria-pressed','true')
        picker.locator('[data-ic-mode="all"]').click()
        picker.locator('#icq').fill('website')
        expect(picker.locator('[data-ik="globe"]')).to_be_visible()
        picker.locator('[data-ik="globe"]').click()
        expect(picker.locator('[data-ik="globe"]')).to_have_attribute('aria-pressed','true')
        picker.locator('[data-ict="emoji"]').click()
        expect(picker.locator('[data-ie]').first).to_be_visible()
        picker.locator('[data-ict="upload"]').click()
        expect(picker.locator('[data-icu]')).to_be_visible()
        page.locator('#icx').click(timeout=5000)
        page.locator('#sb [data-f="url"]').first.fill(base+'/auth.html')
        page.locator('#save').click(timeout=5000)
        page.locator('#tb [data-tab="links"]').click(timeout=5000)
        field=page.locator('#sb [data-f="label"]').first
        original=field.input_value(timeout=5000)
        field.fill('QA test link',timeout=5000)
        return original
    try:
        original=edit_links()
        check(label+' link edit updates preview',lambda:'QA test link' in page.locator('#scroll').inner_text())
        field = page.locator('#sb [data-f="label"]').first

        def history_action(button, expected_label):
            page.locator(button).click()
            expect(field).to_have_value(expected_label)
            return True

        def save_edit():
            page.locator('#save').click()
            return page.evaluate("JSON.parse(localStorage.getItem('paperstish-project-v1')).editor.links[0].label") == 'QA test link'

        def reload_edit():
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('#scroll')).to_contain_text('QA test link')
            return True

        check(label+' undo restores link', lambda: history_action('#undo', original))
        check(label+' redo restores edited link', lambda: history_action('#redo', 'QA test link'))
        check(label+' save persists editor data', save_edit)
        check(label+' reload restores saved edit', reload_edit)

        def leave_notice():
            page.locator('#tb [data-tab="links"]').click()
            field=page.locator('#sb [data-f="label"]').first
            field.fill('Unsaved sample')
            page.locator('#back').click()
            dialog=page.locator('#psLeaveNotice')
            expect(dialog).to_be_visible()
            expect(dialog).to_have_css('background-color','rgb(255, 255, 255)')
            expect(dialog.locator('[data-leave="discard"]')).to_have_css('background-color','rgb(220, 38, 38)')
            expect(dialog.locator('[data-leave="save"]')).to_have_css('background-color','rgb(39, 98, 238)')
            expect(dialog.locator('.ps-leave-warning')).to_have_css('color','rgb(220, 38, 38)')
            assert dialog.locator('.ps-leave-actions').evaluate("el=>{const a=el.children[0].getBoundingClientRect(),b=el.children[1].getBoundingClientRect();return Math.abs(a.top-b.top)<1&&a.right<=b.left}")
            dialog.locator('[data-leave="stay"]').click()
            expect(dialog).not_to_be_visible()
            expect(field).to_have_value('Unsaved sample')
            page.locator('#back').click()
            dialog.locator('[data-leave="discard"]').click()
            page.wait_for_url(lambda url: url.rstrip('/') in [base.rstrip('/'),base.rstrip('/')+'/home'])
            page.goto(base+'/profile-editor.html',wait_until='domcontentloaded')
            expect(page.locator('#scroll')).to_contain_text('QA test link')
            page.locator('#tb [data-tab="links"]').click()
            page.locator('#sb [data-f="label"]').first.fill('QA saved on exit')
            page.locator('#back').click()
            page.locator('#psLeaveNotice [data-leave="save"]').click()
            page.wait_for_url(lambda url: url.rstrip('/') in [base.rstrip('/'),base.rstrip('/')+'/home'])
            page.goto(base+'/profile-editor.html',wait_until='domcontentloaded')
            expect(page.locator('#scroll')).to_contain_text('QA saved on exit')
            page.locator('#tb [data-tab="links"]').click()
            page.locator('#sb [data-f="label"]').first.fill('QA test link')
            page.locator('#save').click()
            return True

        check(label+' custom leave notice keeps, discards and saves changes',leave_notice)

        def shared_roundtrip():
            page.goto(base+'/index.html',wait_until='domcontentloaded')
            if 'QA test link' not in page.locator('#livePreview').inner_text():
                return False
            open_dashboard_link(page)
            page.locator('#refLabel').fill('QA dashboard roundtrip')
            page.locator('[data-ref="save-detail"]').click()
            expect(page.locator('[data-ref-link="0"]').first).to_contain_text('QA dashboard roundtrip')
            page.goto(base+'/profile-editor.html',wait_until='domcontentloaded')
            return 'QA dashboard roundtrip' in page.locator('#scroll').inner_text()
        check(label+' shared dashboard/editor roundtrip',shared_roundtrip)
        check(label+' concurrent save preserves both edits',lambda:check_concurrent_save(page,base))
    except Exception as e:
        results.append({'test':label+' editor interaction setup','status':'ERROR','detail':str(e)})

def check_subscription_loader(browser, base, out, width, height):
    # Test standalone asset in a fresh context with a deliberately delayed
    # font stylesheet. No accounts, checkout, or external network required.
    context = browser.new_context(viewport={'width':width,'height':height}, reduced_motion='no-preference')
    page = context.new_page()
    held = []
    pattern = '**/fonts.googleapis.com/css2?*'
    page.route(pattern, lambda route: held.append(route))
    try:
        page.goto(base + '/assets/subscription/index.html',wait_until='domcontentloaded',timeout=15000)
        loader=page.locator('#ps-preloader')
        expect(loader).to_be_visible()
        expect(page.locator('body')).to_have_class('ps-loading')
        expect(page.locator('#appShell')).to_have_css('opacity','0')
        expect(loader.locator('.sk-card')).to_have_css('flex-direction','row' if width>=768 else 'column')
        expect(loader.locator('.sk-hero')).to_have_css('background-color','rgb(232, 240, 254)')
        expect(loader.locator('.sk-hero-art')).to_have_css('animation-name','psYoutubeShimmer')
        expect(loader.locator('.sk-hero-art')).to_have_css('animation-duration','1.4s')
        expect(loader.locator('.sk-marquee-wrap')).to_have_css('display','flex' if width>=768 else 'none')
        expect(loader.locator('.sk-radio-card')).to_have_count(2)
        expect(loader.locator('.sk-btn')).to_have_count(2)
        page.screenshot(path=str(out/(f'subscription-loader-{width}x{height}.png')),timeout=5000)
        assert held, 'Expected the font stylesheet request to remain pending'
        # One viewport exercises the real four-second fallback. The other
        # releases the font request and verifies the normal load path.
        if width>=768:
            held[0].fulfill(status=200,content_type='text/css',body='/* font network released */')
        expect(loader).to_have_class(re.compile(r'ps-exit'),timeout=5000)
        expect(page.locator('body')).to_have_class('ps-ready')
        elapsed=page.evaluate('performance.now()-loaderStartTime')
        assert elapsed>=600, f'Loader dismissed too early: {elapsed}'
        assert elapsed<5500, f'Loader exceeded fallback: {elapsed}'
        if width<768:
            assert elapsed>=3900, f'Fallback fired too early: {elapsed}'
        else:
            assert elapsed<3900, f'Normal font-ready path reached the fallback: {elapsed}'
        expect(loader).to_be_hidden(timeout=1500)
        expect(page.locator('#appShell')).to_have_css('opacity','1')
        if width<768:
            held[0].fulfill(status=200,content_type='text/css',body='/* font network released after fallback */')
        page.evaluate("window.PaperStishUpgrade.showLoader()")
        expect(loader).to_be_visible()
        expect(page.locator('body')).to_have_class('ps-loading')
        page.emulate_media(reduced_motion='reduce')
        expect(loader.locator('.sk-hero-art')).to_have_css('animation-name','none')
        page.evaluate("window.PaperStishUpgrade.hideLoader()")
        expect(loader).to_be_hidden(timeout=1500)
        expect(page.locator('#appShell')).to_have_css('opacity','1')
        return True
    finally:
        context.close()


def run(browser_name, base, out):
    # The skeleton audit deliberately stalls font downloads. A screenshot
    # must capture the currently painted frame, not wait for those fonts.
    os.environ['PW_TEST_SCREENSHOT_NO_FONTS_READY']='1'
    results = []

    def check(name, fn):
        try:
            value = fn()
            passed = value is True
            results.append({'test':name, 'status':'PASS' if passed else 'FAIL', 'detail':str(value)})
            return passed
        except Exception as error:
            results.append({'test':name, 'status':'ERROR', 'detail':str(error)})
            return False

    with sync_playwright() as playwright:
        browser = getattr(playwright, browser_name).launch()
        for width,height in [(390,844),(1440,900)]:
            check(f'subscription loader {width}x{height} initial paint, fonts and fallback',lambda:check_subscription_loader(browser,base,out,width,height))
        for width, height in VIEWPORTS:
            context = browser.new_context(viewport={'width':width, 'height':height},
                                          device_scale_factor=3 if width == 390 else 1,
                                          reduced_motion='reduce')
            context.set_default_timeout(5000)
            for file in ['index.html', 'auth.html', 'profile-editor.html']:
                label = f'{file}-{width}x{height}'
                page = context.new_page()
                errors, failed = [], []
                page.on('pageerror', lambda err:errors.append(str(err)))
                page.on('requestfailed', lambda req:failed.append(req.url))
                page.on('response', lambda res:failed.append(f'{res.status} {res.url}') if res.status >= 400 else None)
                try:
                    response = page.goto(base+'/'+file, wait_until='load', timeout=30000)
                    page.evaluate('document.fonts.ready')
                    check(label+' HTTP 200', lambda:response.status==200)
                    check(label+' horizontal document overflow', lambda:page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
                    check(label+' visible body', lambda:page.locator('body').is_visible())
                    check_interface_styles(page, label, check)
                    if file == 'auth.html':
                        check_auth(page, label, check, results, out, width, height)
                    elif file == 'index.html':
                        check_dashboard(page, label, check, out)
                    else:
                        check_editor(page, label, check, results, base)
                    page.screenshot(path=str(out/(label+'.png')), animations='disabled')
                except Exception as error:
                    results.append({'test':label, 'status':'ERROR', 'detail':str(error)})
                finally:
                    results.append({'test':label+' JS runtime errors', 'status':'FAIL' if errors else 'PASS', 'detail':errors})
                    results.append({'test':label+' failed resource requests', 'status':'FAIL' if failed else 'PASS', 'detail':failed})
                    page.close()
            context.close()
        browser.close()
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=['chromium','firefox','webkit'], default='chromium')
    args = parser.parse_args()
    out = ROOT / 'audit-results' / args.browser
    out.mkdir(parents=True, exist_ok=True)
    report = out / 'report.json'
    report.unlink(missing_ok=True)
    with serve_build() as base:
        results = run(args.browser, base, out)
    report.write_text(json.dumps(results, indent=2)+'\n')
    failures = [row for row in results if row.get('category') != 'release' and row['status'] != 'PASS']
    for row in results:
        if row['status'] != 'PASS':
            print(f"{row['status']} {row['test']}: {row['detail']}")
    print(f"{sum(row['status']=='PASS' for row in results)} passed, {len(failures)} regression failures. Report: {report}")
    return int(bool(failures))


if __name__ == '__main__':
    sys.exit(main())
))
        assert page.locator('#accountThumb').evaluate("img => img.src === document.querySelector('#livePreview .p-avatar').src")
        assert page.evaluate("PaperStishProject.open('editor').state.image").endswith('avatar-portrait-male.webp')
        return True

    check(label+' choose and save 3D avatar',choose_portrait)
    check(label+' self-contained HTML export',export_html)

    def subscription_pages():
        page.locator('[data-nav="Account"]:visible').first.click()
        plans=page.get_by_role('button',name='Subscription',exact=True)
        info=page.get_by_role('button',name='Subscription Information',exact=True)
        expect(plans).to_be_visible()
        expect(info).to_be_visible()
        plans.click()
        dialog=page.locator('#ps-subscription-dialog')
        expect(dialog).to_be_visible()
        expect(dialog.locator('iframe')).to_have_attribute('sandbox','allow-scripts')
        frame=page.frame_locator('#ps-subscription-dialog iframe')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        expect(frame.locator('#ps-preloader')).not_to_be_visible(timeout=5500)
        expect(frame.locator('body')).to_have_class('ps-ready')
        width=page.viewport_size['width']
        upgrade=frame.locator('#screen-upgrade')
        expect(upgrade).to_have_css('display','grid' if width>=768 else 'flex')
        geometry=upgrade.evaluate("""el=>{
            const r=el.getBoundingClientRect(), a=el.children[0].getBoundingClientRect(), b=el.children[1].getBoundingClientRect();
            return {w:r.width, left:a.width, right:b.width, gapX:b.left-a.right, gapY:b.top-a.bottom, top:b.top-a.top, bottom:b.bottom-a.bottom, overflow:el.scrollWidth-el.clientWidth};
        }""")
        if width>=768:
            assert abs(geometry['gapX'])<=1 and abs(geometry['top'])<=1 and abs(geometry['bottom'])<=1, f'Desktop panel alignment: {geometry}'
            assert abs(geometry['left']/geometry['w']-.44)<.01 and abs(geometry['right']/geometry['w']-.56)<.01, f'Incorrect reference split: {geometry}'
        else:
            assert abs(geometry['gapY'])<=1 and abs(geometry['left']-geometry['w'])<=1 and abs(geometry['right']-geometry['w'])<=1, f'Mobile panel alignment: {geometry}'
        assert geometry['overflow']<=1, f'Horizontal overflow: {geometry}'
        showcase=frame.locator('#socialProofWrap')
        if width>=768:
            expect(showcase).to_be_visible()
            expect(showcase.locator('#creator-marquee img')).to_have_count(8)
            expect(showcase).to_contain_text('The link in bio trusted by')
            assert showcase.evaluate("""el=>{const shell=document.querySelector('#appShell').getBoundingClientRect(), r=el.getBoundingClientRect();return r.top>=shell.bottom && Math.abs(r.left-shell.left)<=1 && Math.abs(r.width-shell.width)<=1}"""), 'Creator strip must align below the complete card'
        else:
            expect(showcase).not_to_be_visible()
        expect(frame.locator('#marquee-toggle')).to_have_count(0)
        hero=frame.locator('#screen-upgrade img.hero-reveal')
        expect(hero).to_have_js_property('naturalWidth',800)
        expect(hero).to_have_js_property('naturalHeight',484)
        expect(frame.locator('#btn-subscribe-pro')).to_have_text('Subscribe to Plus')
        page.screenshot(path=str(out/(label+'-subscription-initial.png')),animations='disabled')
        frame.locator('#upgrade-opt-annual').click()
        expect(frame.locator('#upgrade-opt-annual')).to_have_attribute('aria-checked','true')
        frame.locator('#btn-subscribe-pro').click()
        expect(frame.locator('#upgrade-error')).to_have_text('This plan is not configured for checkout yet.')
        expect(frame.locator('#screen-success')).not_to_be_visible()
        page.screenshot(path=str(out/(label+'-subscription-upgrade.png')),animations='disabled')
        frame.locator('#btn-view-all-plans').click()
        expect(frame.locator('#screen-plans')).to_be_visible()
        expect(frame.locator('.plan-card')).to_have_count(3)
        expect(frame.locator('.plan-card.is-active h3')).to_have_text('Plus')
        expect(frame.locator('#due-today-amount')).to_have_text('₹5,280.00')
        carousel=frame.locator('#plans-carousel')
        expect(carousel).to_have_css('display','grid' if width>=900 else 'flex')
        if width>=900:
            expect(frame.locator('#carousel-dots')).not_to_be_visible()
            assert carousel.evaluate("el => [...el.querySelectorAll('.plan-card')].every(c=>c.getBoundingClientRect().left >= el.getBoundingClientRect().left-1 && c.getBoundingClientRect().right <= el.getBoundingClientRect().right+1)"), 'Desktop plan grid overflows'
            frame.locator('.plan-card[data-plan-index="0"] h3').click()
        else:
            expect(frame.locator('#carousel-dots')).to_be_visible()
            frame.locator('.dot-btn[data-index="0"]').click()
        expect(frame.locator('.plan-card.is-active h3')).to_have_text('Starter')
        expect(frame.locator('#due-today-amount')).to_have_text('₹360.00')
        frame.locator('.plan-card.is-active [data-cycle="annual"]').click()
        expect(frame.locator('#due-today-amount')).to_have_text('₹2,640.00')
        if width>=900:
            frame.locator('.plan-card[data-plan-index="2"] h3').click()
        else:
            frame.locator('.dot-btn[data-index="2"]').click()
        expect(frame.locator('.plan-card.is-active h3')).to_have_text('Studio')
        expect(frame.locator('#due-today-amount')).to_have_text('₹1,450.00')
        frame.locator('.plan-card.is-active [data-cycle="annual"]').click()
        expect(frame.locator('#due-today-amount')).to_have_text('₹15,000.00')
        frame.locator('#btn-get-started').click()
        expect(frame.locator('#plans-error')).to_have_text('This plan is not configured for checkout yet.')
        expect(frame.locator('#screen-success')).not_to_be_visible()
        page.screenshot(path=str(out/(label+'-subscription-plans.png')),animations='disabled')
        frame.locator('#btn-see-details').click()
        expect(frame.locator('#details-sheet')).to_be_visible()
        frame.locator('#btn-got-it-details').click()
        frame.locator('#btn-back-to-upgrade').click()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade-desktop' if width>=768 else '#btn-close-upgrade').click()
        expect(dialog).to_have_count(0)
        expect(info).to_be_visible()
        info.click()
        expect(page.locator('#panelTitle')).to_have_text('Subscription Information')
        expect(page.locator('.ps-billing-summary')).to_contain_text('You’re on Free')
        expect(page.locator('.ps-billing-row')).to_have_count(4)
        expect(page.locator('.ps-billing-row dd')).to_have_text(['Free','Active','—','—'])
        expect(page.locator('.ps-billing-empty')).to_have_text('No payments yet')
        expect(page.locator('.ps-billing-info')).not_to_contain_text('Receipts will appear here')
        expect(page.locator('.ps-billing-info')).not_to_contain_text('Not available')
        assert page.locator('.ps-subscription a').count()==0
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        nav=page.locator('#mobileNav' if page.viewport_size['width'] <= 760 else '#desktopNav')
        expect(nav).to_be_visible()
        expect(nav.locator('[data-nav="Account"]')).to_have_attribute('aria-current','page')
        page.locator('.ps-included summary').click()
        expect(page.locator('.ps-included ul')).to_be_visible()
        expect(page.locator('.ps-included ul')).to_contain_text('Link page editor')
        page.locator('.ps-included summary').click()
        expect(page.locator('.ps-included ul')).not_to_be_visible()
        page.screenshot(path=str(out/(label+'-subscription-information.png')),animations='disabled',full_page=True)
        page.get_by_role('button',name='View plans').click()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade-desktop' if width>=768 else '#btn-close-upgrade').click()
        expect(dialog).to_have_count(0)
        expect(page.locator('#panelTitle')).to_have_text('Subscription Information')
        return True

    check(label+' subscription catalog and separate billing information',subscription_pages)



def check_editor(page, label, check, results, base):
    check(label+' editor canvas visible',lambda:page.locator('#page').is_visible())
    def switch_portrait():
        expect(page.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-male.webp$'))
        coach=page.locator('#coachx')
        if coach.is_visible():
            coach.click()
        page.locator('#scroll .hero').click()
        female=page.get_by_role('button',name='Female avatar',exact=True)
        expect(female).to_be_visible()
        female.click()
        expect(page.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        assert page.locator('#scroll .hero img').evaluate("async img => { await img.decode(); return img.naturalWidth === 256 }")
        assert page.evaluate("PaperStishProject.open('editor').state.image").endswith('avatar-portrait-male.webp')
        page.locator('#save').click()
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        assert page.evaluate("PaperStishProject.open('dashboard').state.avatar").endswith('avatar-portrait-female.webp')
        return True

    check(label+' editor switches and persists 3D avatar',switch_portrait)
    def open_preview():
        page.get_by_role('button', name='Preview as a visitor').click()
        expect(page.locator('#pvback')).to_be_visible()
        return True

    check(label+' preview opens', open_preview)

    def share_status():
        page.locator('.chip.r').click(timeout=5000)
        valid='no public link' in page.locator('#vsh').inner_text() and page.locator('#vsh a').get_attribute('href')=='auth.html'
        page.locator('#vx').click(timeout=5000)
        return valid
    check(label+' unpublished share status',share_status)
    def edit_links():
        page.locator('#pvback').click(timeout=5000)
        coach=page.locator('#coachx')
        if coach.is_visible():
            coach.click(timeout=3000)
        page.locator('#tb [data-tab="links"]').click(timeout=5000)
        page.locator('[data-act="ladd"]').click(timeout=5000)
        picker=page.locator('#icpk > .cpbox')
        expect(picker).to_be_visible()
        expect(picker).to_have_css('background-color','rgb(255, 255, 255)')
        expect(picker.locator('.ps-sk-tabs [data-ic-mode="all"]')).to_have_css('color','rgb(22, 22, 22)')
        first=picker.locator('.ps-sk-pack').first
        expect(first.locator('[data-ik]')).to_have_count(5)
        assert first.locator('.ps-sk-grid').evaluate("""el => {
          const tiles=[...el.children].map(x=>x.getBoundingClientRect());
          return tiles.length===5 && tiles.every(r=>Math.abs(r.top-tiles[0].top)<1)
        }""")
        expect(first.locator('[data-ik]').first).to_have_css('color','rgb(22, 22, 22)')
        expect(first.locator('[data-ik] svg').first).to_have_css('stroke','rgb(22, 22, 22)')
        expect(first.locator('[data-ik] svg').first).to_have_css('width','26px')
        picker.locator('[data-ic-pack="Communication"]').click()
        expect(picker.locator('[data-ik]')).to_have_count(11)
        picker.locator('[data-ic-star="mail"]').click()
        picker.locator('[data-ic-mode="starred"]').click()
        expect(picker.locator('[data-ik="mail"]')).to_be_visible()
        picker.locator('[data-ik="mail"]').click()
        expect(picker.locator('[data-ik="mail"]')).to_have_attribute('aria-pressed','true')
        picker.locator('[data-ic-mode="all"]').click()
        picker.locator('#icq').fill('website')
        expect(picker.locator('[data-ik="globe"]')).to_be_visible()
        picker.locator('[data-ik="globe"]').click()
        expect(picker.locator('[data-ik="globe"]')).to_have_attribute('aria-pressed','true')
        picker.locator('[data-ict="emoji"]').click()
        expect(picker.locator('[data-ie]').first).to_be_visible()
        picker.locator('[data-ict="upload"]').click()
        expect(picker.locator('[data-icu]')).to_be_visible()
        page.locator('#icx').click(timeout=5000)
        page.locator('#sb [data-f="url"]').first.fill(base+'/auth.html')
        page.locator('#save').click(timeout=5000)
        page.locator('#tb [data-tab="links"]').click(timeout=5000)
        field=page.locator('#sb [data-f="label"]').first
        original=field.input_value(timeout=5000)
        field.fill('QA test link',timeout=5000)
        return original
    try:
        original=edit_links()
        check(label+' link edit updates preview',lambda:'QA test link' in page.locator('#scroll').inner_text())
        field = page.locator('#sb [data-f="label"]').first

        def history_action(button, expected_label):
            page.locator(button).click()
            expect(field).to_have_value(expected_label)
            return True

        def save_edit():
            page.locator('#save').click()
            return page.evaluate("JSON.parse(localStorage.getItem('paperstish-project-v1')).editor.links[0].label") == 'QA test link'

        def reload_edit():
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('#scroll')).to_contain_text('QA test link')
            return True

        check(label+' undo restores link', lambda: history_action('#undo', original))
        check(label+' redo restores edited link', lambda: history_action('#redo', 'QA test link'))
        check(label+' save persists editor data', save_edit)
        check(label+' reload restores saved edit', reload_edit)

        def leave_notice():
            page.locator('#tb [data-tab="links"]').click()
            field=page.locator('#sb [data-f="label"]').first
            field.fill('Unsaved sample')
            page.locator('#back').click()
            dialog=page.locator('#psLeaveNotice')
            expect(dialog).to_be_visible()
            expect(dialog).to_have_css('background-color','rgb(255, 255, 255)')
            expect(dialog.locator('[data-leave="discard"]')).to_have_css('background-color','rgb(220, 38, 38)')
            expect(dialog.locator('[data-leave="save"]')).to_have_css('background-color','rgb(39, 98, 238)')
            expect(dialog.locator('.ps-leave-warning')).to_have_css('color','rgb(220, 38, 38)')
            assert dialog.locator('.ps-leave-actions').evaluate("el=>{const a=el.children[0].getBoundingClientRect(),b=el.children[1].getBoundingClientRect();return Math.abs(a.top-b.top)<1&&a.right<=b.left}")
            dialog.locator('[data-leave="stay"]').click()
            expect(dialog).not_to_be_visible()
            expect(field).to_have_value('Unsaved sample')
            page.locator('#back').click()
            dialog.locator('[data-leave="discard"]').click()
            page.wait_for_url(lambda url: url.rstrip('/') in [base.rstrip('/'),base.rstrip('/')+'/home'])
            page.goto(base+'/profile-editor.html',wait_until='domcontentloaded')
            expect(page.locator('#scroll')).to_contain_text('QA test link')
            page.locator('#tb [data-tab="links"]').click()
            page.locator('#sb [data-f="label"]').first.fill('QA saved on exit')
            page.locator('#back').click()
            page.locator('#psLeaveNotice [data-leave="save"]').click()
            page.wait_for_url(lambda url: url.rstrip('/') in [base.rstrip('/'),base.rstrip('/')+'/home'])
            page.goto(base+'/profile-editor.html',wait_until='domcontentloaded')
            expect(page.locator('#scroll')).to_contain_text('QA saved on exit')
            page.locator('#tb [data-tab="links"]').click()
            page.locator('#sb [data-f="label"]').first.fill('QA test link')
            page.locator('#save').click()
            return True

        check(label+' custom leave notice keeps, discards and saves changes',leave_notice)

        def shared_roundtrip():
            page.goto(base+'/index.html',wait_until='domcontentloaded')
            if 'QA test link' not in page.locator('#livePreview').inner_text():
                return False
            open_dashboard_link(page)
            page.locator('#refLabel').fill('QA dashboard roundtrip')
            page.locator('[data-ref="save-detail"]').click()
            expect(page.locator('[data-ref-link="0"]').first).to_contain_text('QA dashboard roundtrip')
            page.goto(base+'/profile-editor.html',wait_until='domcontentloaded')
            return 'QA dashboard roundtrip' in page.locator('#scroll').inner_text()
        check(label+' shared dashboard/editor roundtrip',shared_roundtrip)
        check(label+' concurrent save preserves both edits',lambda:check_concurrent_save(page,base))
    except Exception as e:
        results.append({'test':label+' editor interaction setup','status':'ERROR','detail':str(e)})

def check_subscription_loader(browser, base, out, width, height):
    # Test standalone asset in a fresh context with a deliberately delayed
    # font stylesheet. No accounts, checkout, or external network required.
    context = browser.new_context(viewport={'width':width,'height':height}, reduced_motion='no-preference')
    page = context.new_page()
    held = []
    pattern = '**/fonts.googleapis.com/css2?*'
    page.route(pattern, lambda route: held.append(route))
    try:
        page.goto(base + '/assets/subscription/index.html',wait_until='domcontentloaded',timeout=15000)
        loader=page.locator('#ps-preloader')
        expect(loader).to_be_visible()
        expect(page.locator('body')).to_have_class('ps-loading')
        expect(page.locator('#appShell')).to_have_css('opacity','0')
        expect(loader.locator('.sk-card')).to_have_css('flex-direction','row' if width>=768 else 'column')
        expect(loader.locator('.sk-hero')).to_have_css('background-color','rgb(232, 240, 254)')
        expect(loader.locator('.sk-hero-art')).to_have_css('animation-name','psYoutubeShimmer')
        expect(loader.locator('.sk-hero-art')).to_have_css('animation-duration','1.4s')
        expect(loader.locator('.sk-marquee-wrap')).to_have_css('display','flex' if width>=768 else 'none')
        expect(loader.locator('.sk-radio-card')).to_have_count(2)
        expect(loader.locator('.sk-btn')).to_have_count(2)
        page.screenshot(path=str(out/(f'subscription-loader-{width}x{height}.png')),timeout=5000)
        assert held, 'Expected the font stylesheet request to remain pending'
        # One viewport exercises the real four-second fallback. The other
        # releases the font request and verifies the normal load path.
        if width>=768:
            held[0].fulfill(status=200,content_type='text/css',body='/* font network released */')
        expect(loader).to_have_class(re.compile(r'ps-exit'),timeout=5000)
        expect(page.locator('body')).to_have_class('ps-ready')
        elapsed=page.evaluate('performance.now()-loaderStartTime')
        assert elapsed>=600, f'Loader dismissed too early: {elapsed}'
        assert elapsed<5500, f'Loader exceeded fallback: {elapsed}'
        if width<768:
            assert elapsed>=3900, f'Fallback fired too early: {elapsed}'
        else:
            assert elapsed<3900, f'Normal font-ready path reached the fallback: {elapsed}'
        expect(loader).to_be_hidden(timeout=1500)
        expect(page.locator('#appShell')).to_have_css('opacity','1')
        if width<768:
            held[0].fulfill(status=200,content_type='text/css',body='/* font network released after fallback */')
        page.evaluate("window.PaperStishUpgrade.showLoader()")
        expect(loader).to_be_visible()
        expect(page.locator('body')).to_have_class('ps-loading')
        page.emulate_media(reduced_motion='reduce')
        expect(loader.locator('.sk-hero-art')).to_have_css('animation-name','none')
        page.evaluate("window.PaperStishUpgrade.hideLoader()")
        expect(loader).to_be_hidden(timeout=1500)
        expect(page.locator('#appShell')).to_have_css('opacity','1')
        return True
    finally:
        context.close()


def run(browser_name, base, out):
    # The skeleton audit deliberately stalls font downloads. A screenshot
    # must capture the currently painted frame, not wait for those fonts.
    os.environ['PW_TEST_SCREENSHOT_NO_FONTS_READY']='1'
    results = []

    def check(name, fn):
        try:
            value = fn()
            passed = value is True
            results.append({'test':name, 'status':'PASS' if passed else 'FAIL', 'detail':str(value)})
            return passed
        except Exception as error:
            results.append({'test':name, 'status':'ERROR', 'detail':str(error)})
            return False

    with sync_playwright() as playwright:
        browser = getattr(playwright, browser_name).launch()
        for width,height in [(390,844),(1440,900)]:
            check(f'subscription loader {width}x{height} initial paint, fonts and fallback',lambda:check_subscription_loader(browser,base,out,width,height))
        for width, height in VIEWPORTS:
            context = browser.new_context(viewport={'width':width, 'height':height},
                                          device_scale_factor=3 if width == 390 else 1,
                                          reduced_motion='reduce')
            context.set_default_timeout(5000)
            for file in ['index.html', 'auth.html', 'profile-editor.html']:
                label = f'{file}-{width}x{height}'
                page = context.new_page()
                errors, failed = [], []
                page.on('pageerror', lambda err:errors.append(str(err)))
                page.on('requestfailed', lambda req:failed.append(req.url))
                page.on('response', lambda res:failed.append(f'{res.status} {res.url}') if res.status >= 400 else None)
                try:
                    response = page.goto(base+'/'+file, wait_until='load', timeout=30000)
                    page.evaluate('document.fonts.ready')
                    check(label+' HTTP 200', lambda:response.status==200)
                    check(label+' horizontal document overflow', lambda:page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
                    check(label+' visible body', lambda:page.locator('body').is_visible())
                    check_interface_styles(page, label, check)
                    if file == 'auth.html':
                        check_auth(page, label, check, results, out, width, height)
                    elif file == 'index.html':
                        check_dashboard(page, label, check, out)
                    else:
                        check_editor(page, label, check, results, base)
                    page.screenshot(path=str(out/(label+'.png')), animations='disabled')
                except Exception as error:
                    results.append({'test':label, 'status':'ERROR', 'detail':str(error)})
                finally:
                    results.append({'test':label+' JS runtime errors', 'status':'FAIL' if errors else 'PASS', 'detail':errors})
                    results.append({'test':label+' failed resource requests', 'status':'FAIL' if failed else 'PASS', 'detail':failed})
                    page.close()
            context.close()
        browser.close()
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=['chromium','firefox','webkit'], default='chromium')
    args = parser.parse_args()
    out = ROOT / 'audit-results' / args.browser
    out.mkdir(parents=True, exist_ok=True)
    report = out / 'report.json'
    report.unlink(missing_ok=True)
    with serve_build() as base:
        results = run(args.browser, base, out)
    report.write_text(json.dumps(results, indent=2)+'\n')
    failures = [row for row in results if row.get('category') != 'release' and row['status'] != 'PASS']
    for row in results:
        if row['status'] != 'PASS':
            print(f"{row['status']} {row['test']}: {row['detail']}")
    print(f"{sum(row['status']=='PASS' for row in results)} passed, {len(failures)} regression failures. Report: {report}")
    return int(bool(failures))


if __name__ == '__main__':
    sys.exit(main())
