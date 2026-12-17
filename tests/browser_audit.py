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


def expect_charcoal(panel):
    expect(panel).to_have_css('background-color','rgb(28, 29, 28)')
    expect(panel).to_have_css('color','rgb(255, 255, 255)')
    expect(panel).to_have_css('color-scheme','dark')


def check_panels(page,base,out,width):
    f=page.locator
    page.goto(base+'/profile-editor.html')
    page.evaluate("""()=>{
        const p=PaperStishProject.open('editor');
        p.state.blocks=[{kind:'text',id:104,body:'My story',at:0},{kind:'image',id:101,cap:'First image',at:0},{kind:'image',id:102,cap:'Second image',at:0},
          {kind:'music',id:103,title:'My record',musicStyle:'vinyl',at:0}];
        p.state.socials=[{id:10,key:'custom',name:'News',url:'https://example.org'},
          {id:20,key:'custom',name:'Store',url:'https://example.com'}];
        PaperStishProject.save('editor',p.state,p.revision);
        localStorage.setItem('pe-coach','1');
    }""")
    page.reload()
    def choose(name):
        f('[data-panel-section='+name+']').click()
    def snapshot(name):
        expect_charcoal(f('#sheet'))
        if width==390:
            page.screenshot(path=str(out/f'panel-{name}.png'),animations='disabled',timeout=20000)
        sizes=page.evaluate("""()=>['#sheet .sh','#qs','#sb'].map(q=>{
          const e=document.querySelector(q);return [q,e.scrollWidth,e.clientWidth]
        })""")
        assert all(x<=y+2 for _,x,y in sizes),(name,sizes)
    f('#scroll .nm').dblclick()
    expect(f('#inm')).to_be_visible()
    choose('Photo')
    snapshot('profile')
    if width<820:
        f('#sx').click()
    f('#tb [data-tab=links]').click()
    f('#qs [data-go=blocks]').click()
    expect(f('[data-panel-item]')).to_have_count(4)
    f('[data-panel-item="101"]').click()
    f('[data-bf="101:cap"]').fill('Edited')
    f('[data-panel-nav=next]').click()
    expect(f('[data-bf="102:cap"]')).to_have_value('Second image')
    expect(f('[data-bf="101:cap"]')).to_have_count(0)
    choose('Style')
    snapshot('image')
    f('[data-panel-nav=previous]').click()
    choose('Image')
    choose('Effects')
    f('[data-item-effect=Mono]').click()
    expect(f('[data-item-effect=Mono]')).to_have_attribute('aria-pressed','true')
    f('[data-panel-nav=next]').click()
    expect(f('[data-item-effect=Original]')).to_have_attribute('aria-pressed','true')
    f('[data-panel-nav=back]').click()
    f('[data-panel-item="104"]').click()
    choose('Font')
    f('#itemFont').select_option('1')
    choose('Effects')
    f('[data-item-effect=Shadow]').click()
    assert f('#scroll [data-bid="104"] .btxt').evaluate('e=>e.style.fontFamily.includes("Georgia")&&!!e.style.textShadow')
    snapshot('text')
    f('[data-panel-nav=back]').click()
    f('[data-panel-item="101"]').click()
    expect(f('[data-bf="101:cap"]')).to_have_value('Edited')
    f('[data-panel-nav=back]').click()
    f('[data-panel-item="103"]').click()
    choose('Shape')
    snapshot('record')
    choose('Motion')
    f('[data-panel-nav=back]').click()
    f('#qs [data-go=socials]').click()
    f('[data-panel-item]').first.click()
    f('[data-sn]').fill('Updates')
    f('[data-panel-nav=next]').click()
    expect(f('[data-sn]')).to_have_value('Store')
    snapshot('social')
    choose('Icon')
    expect(f('[data-act=sico]')).to_be_visible()
    if width<820:
        f('#sx').click()
    f('#tb [data-tab=stickers]').click()
    expect_charcoal(f('#sheet'))
    expect(f('#scroll')).to_have_css('position','relative')
    expect(f('#scroll')).to_have_css('isolation','isolate')
    expect_charcoal(f('#sheet .ps-sk-search'))
    expect(f('#skQuery')).to_have_css('color','rgb(255, 255, 255)')
    if width==390:
        page.screenshot(path=str(out/'panel-sticker-library.png'),animations='disabled')
    f('#skQuery').fill('Gothic corner')
    f('[data-sk-add=lace]').click()
    f('[data-sk-op=duplicate]').click()
    expect(f('.ps-sk-selected')).to_have_css('background-color','rgb(43, 43, 46)')
    expect(f('#qs [data-panel-section=Sticker]')).to_have_css('background-color','rgb(255, 255, 255)')
    expect(f('#qs [data-panel-section=Size]')).to_have_css('background-color','rgb(43, 43, 46)')
    expect(f('[data-sk-op=delete]')).to_have_css('color','rgb(255, 146, 153)')
    snapshot('sticker-detail')
    choose('Size')
    f('[data-sk-range=size]').fill('40')
    f('[data-panel-nav=previous]').click()
    assert f('[data-sk-range=size]').input_value()!='40'
    snapshot('sticker')
    f('#axShortcut').click()
    f('#qs [data-go=wallpaper]').click()
    choose('Effects')
    f('[data-act=wtype][data-v=pattern]').click()
    expect(f('[data-act=pat]').first).to_be_visible()
    snapshot('background')
    f('#save').click()
    expect(f('#save')).to_be_hidden()
    page.reload()
    assert page.evaluate("""()=>{
       const p=PaperStishProject.open('editor').state;
       return p.socials[0].name==='Updates'&&p.socials[1].name==='Store'&&p.blocks.find(x=>x.id===101).cap==='Edited'&&p.wall.type==='pattern';
    }""")
    return True


def check_link_focus(page,base,out,width):
    page.goto(base+'/profile-editor.html')
    f=page.locator
    page.evaluate("""()=>{
        const p=PaperStishProject.open('editor');
        p.state.links=[
          {id:71,type:'instagram',label:'Instagram',url:'https://instagram.com/paperstish'},
          {id:72,type:'youtube',label:'Studio sessions',url:'https://youtube.com/@paperstish',hide:true},
          {id:73,type:'custom',label:'Listen to the latest release',url:'https://example.org/'+('music/'.repeat(20))}
        ];
        PaperStishProject.save('editor',p.state,p.revision);
        localStorage.setItem('pe-coach','1');
    }""")
    page.reload()
    def snapshot(name):
        if width==390:
            page.screenshot(path=str(out/f'one-link-{name}.png'),animations='disabled',timeout=15000)
        sizes=page.evaluate("""()=>['#sheet .sh','#qs','#sb'].map(q=>{
            const el=document.querySelector(q);return [q,el.scrollWidth,el.clientWidth];
        })""")
        assert all(actual<=available+2 for _,actual,available in sizes),(name,sizes)
    f('#tb [data-tab=links]').click()
    expect(f('[data-edit-link]')).to_have_count(3)
    expect(f('#sb [data-f=label]')).to_have_count(0)
    snapshot('list')
    f('[data-edit-link="72"]').click()
    field=f('#sb [data-f=label]')
    expect(field).to_have_value('Studio sessions')
    expect(f('#scroll .ps-row-selected [data-lid="72"]')).to_have_count(1)
    snapshot('edit')
    field.fill('Music')
    f('[data-link-section=Style]').click()
    f('[data-act=lshape][data-v="26px"]').click()
    expect(f('[data-act=lshape][data-v="26px"]')).to_have_attribute('aria-pressed','true')
    snapshot('style')
    f('[data-link-nav=next]').click()
    expect(f('[data-link-nav=next]')).to_be_disabled()
    expect(f('[data-act=lshape][data-v=""]').first).to_have_attribute('aria-pressed','true')
    snapshot('long')
    f('[data-link-nav=previous]').click()
    f('[data-link-section=Layout]').click()
    expect(f('[data-ls="72:w"]')).to_have_count(1)
    snapshot('layout')
    f('[data-link-section=More]').click()
    expect(f('[data-f=from]')).to_be_visible()
    snapshot('more')
    f('[data-link-nav=back]').click()
    expect(f('[data-edit-link="72"]')).to_contain_text('Music')
    f('[data-link-tools]').click()
    f('[data-act=lrev]').click()
    expect(f('[data-edit-link]').first).to_have_attribute('data-edit-link','73')
    f('[data-edit-link="71"]').click()
    expect(field).to_have_value('Instagram')
    f('#deleteSelected').click()
    expect(f('[data-edit-link]')).to_have_count(2)
    f('#undo').click()
    expect(f('[data-edit-link]')).to_have_count(3)
    f('#save').click()
    expect(f('#save')).to_be_hidden()
    page.reload()
    link=f('#scroll [data-lid="72"]')
    link.click()
    expect(field).to_have_count(0)
    expect(f('#deleteSelected')).to_have_accessible_name('Delete selected link')
    page.wait_for_timeout(450)
    link.dblclick()
    expect(field).to_have_value('Music')
    assert page.evaluate("""()=>{
        const links=PaperStishProject.open('editor').state.links;
        return links.find(l=>l.id===72).r==='26px' && links.filter(l=>l.id!==72).every(l=>!l.r);
    }""")
    return True



def check_concurrent_save(page, base):
    # Make the editor dirty before the other tab writes, so it must keep the draft.
    page.locator('#tb [data-tab="links"]').click()
    page.locator('#sb [data-edit-link]').first.click()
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
    check(label+' default avatar renders in dashboard preview', lambda:page.locator('#livePreview .p-avatar').evaluate("async img => { await img.decode(); return img.naturalWidth === 1280 && img.naturalHeight === 720 && img.src.endsWith('avatar-hero-male.webp') }"))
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
        if not ('data:image/svg+xml' in contents and 'data:image/' in contents and '<article class="public' in contents and 'assets/images/' not in contents and '../images/' not in contents):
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
        expect(page.locator('#livePreview .p-avatar')).to_have_attribute('src',re.compile('avatar-hero-male.webp$'))
        expect(page.locator('#accountThumb')).to_have_attribute('src',re.compile('avatar-portrait-male.webp$'))
        assert page.locator('#accountThumb').evaluate("async img => { const hero=document.querySelector('#livePreview .p-avatar'); await Promise.all([img.decode(),hero.decode()]); const r=hero.getBoundingClientRect(); return img.naturalWidth===256 && hero.naturalWidth===1280 && hero.naturalHeight===720 && Math.abs(r.height-r.width*9/16)<1 }")
        assert page.evaluate("PaperStishProject.open('editor').state.image").endswith('avatar-portrait-male.webp')
        return True

    check(label+' choose and save 3D avatar',choose_portrait)
    check(label+' self-contained HTML export',export_html)

    def qr_private():
        page.locator('[data-nav="Account"]:visible').first.click()
        page.get_by_role('button',name='QR Code',exact=True).click()
        expect(page.locator('[data-qr-status]')).to_contain_text('Sign in on the hosted')
        expect(page.locator('[data-qr-actions]')).not_to_be_visible()
        return True
    check(label+' private QR page',qr_private)

    def subscription_pages():
        # QR is a nested settings page; the mobile tab bar is intentionally hidden.
        if not page.locator('[data-nav="Account"]:visible').count():
            page.locator('#editor .screen-back button').first.click()
        if not page.get_by_role('button',name='Subscription',exact=True).is_visible():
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
        plus=frame.locator('#btn-subscribe-pro')
        expect(plus).to_have_text('Soon')
        expect(plus).to_be_disabled()
        expect(plus.locator('svg path')).to_be_visible()
        page.screenshot(path=str(out/(label+'-subscription-initial.png')),animations='disabled')
        frame.locator('#upgrade-opt-annual').click()
        expect(frame.locator('#upgrade-opt-annual')).to_have_attribute('aria-checked','true')
        expect(plus).to_have_text('Soon')
        expect(plus).to_be_disabled()
        expect(plus.locator('svg path')).to_be_visible()
        expect(frame.locator('#upgrade-error')).not_to_be_visible()
        expect(frame.locator('#screen-success')).not_to_be_visible()
        page.screenshot(path=str(out/(label+'-subscription-upgrade.png')),animations='disabled')
        frame.locator('#btn-view-all-plans').click()
        expect(frame.locator('#screen-plans')).to_be_visible()
        expect(frame.locator('.plan-card')).to_have_count(3)
        def check_soon():
            button=frame.locator('#btn-get-started')
            expect(button).to_have_text('Soon')
            expect(button).to_be_disabled()
        check_soon()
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
        # The active class can change while the carousel scrolls past Plus.
        annual=frame.locator('.plan-card[data-plan-index="0"] [data-cycle="annual"]')
        expect(annual).to_be_in_viewport(ratio=0.95)
        check_soon()
        annual.click()
        expect(frame.locator('#due-today-amount')).to_have_text('₹2,640.00')
        check_soon()
        if width>=900:
            frame.locator('.plan-card[data-plan-index="2"] h3').click()
        else:
            frame.locator('.dot-btn[data-index="2"]').click()
        expect(frame.locator('.plan-card.is-active h3')).to_have_text('Studio')
        expect(frame.locator('#due-today-amount')).to_have_text('₹1,450.00')
        # The active class can change while the carousel scrolls past Plus.
        annual=frame.locator('.plan-card[data-plan-index="2"] [data-cycle="annual"]')
        expect(annual).to_be_in_viewport(ratio=0.95)
        check_soon()
        annual.click()
        expect(frame.locator('#due-today-amount')).to_have_text('₹15,000.00')
        check_soon()
        expect(frame.locator('#plans-error')).not_to_be_visible()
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
        expect(page.locator('.ps-billing-summary')).to_contain_text('Free plan preview')
        expect(page.locator('.ps-billing-info')).not_to_contain_text('Receipts will appear here')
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



def check_content_library(page, base, out):
    width=page.viewport_size['width']
    f=page.locator
    def tab(key):
        f(f'[data-link-tab="{key}"]').click()
        expect(f(f'[data-link-tab="{key}"]')).to_have_attribute('aria-pressed','true')
        assert f('.ref-tabs').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    def add(kind):
        f(f'.ps-add-entry[data-ref-content="{kind}"]').click()
        expect(f('.ps-entry-dialog')).to_be_visible()
    def save():
        f('.ps-entry-dialog [type=submit]').click()
        expect(f('.ps-entry-dialog')).to_have_count(0)
    page.goto(base+'/index.html')
    f('[data-nav="My Page"]:visible').first.click()
    f('#myPageView [data-open="links"]:visible').first.click()
    for key in ('gallery','media','more'):
        tab(key)
        expect(f('.ps-no-entries')).to_be_visible()
        expect(f('.ref-contentcard,.ref-add,.ps-entry-row')).to_have_count(0)
        expect(f('#panelTitle')).to_have_text(key.title())
        if width in (390,1440):
            page.screenshot(path=str(out/f'library-{width}-{key}.png'),animations='disabled')
    assert page.evaluate("PaperStishProject.open('dashboard').state.content.length")==0
    tab('gallery')
    add('Image')
    f('.ps-entry-dialog input[type=file]').set_input_files(ROOT/'assets/images/avatar-portrait-female.webp')
    expect(f('.ps-photo-input img')).to_be_visible()
    f('#refLabel').fill('Gallery caption')
    save()
    expect(f('.ps-entry-row img')).to_have_attribute('src',re.compile('^data:image/webp;base64,'))
    if width in (390,1440):
        page.screenshot(path=str(out/f'library-{width}-saved.png'),animations='disabled')
    tab('media')
    add('Video')
    f('#refUrl').fill('javascript:bad')
    f('.ps-entry-dialog [type=submit]').click()
    expect(f('.ps-entry-dialog [role=alert]')).to_contain_text('valid URL')
    f('[data-dismiss]').click()
    for kind in ('Video','Music','Product','Text','Embed link'):
        if kind=='Product':
            tab('more')
        add(kind)
        if kind=='Music':
            dialog=f('.ps-music-dialog')
            demo=dialog.locator('.hv-demo')
            expect(demo.locator('.ps-record')).to_be_visible()
            dialog.locator('[data-art=thumb]').set_input_files(ROOT/'assets/images/avatar-portrait-female.webp')
            expect(dialog.locator('[data-clear-art=thumb]')).to_be_visible()
            assert demo.locator('.hv-art').evaluate("el=>getComputedStyle(el).backgroundImage.includes('data:image/webp')")
            dialog.locator('[data-art=diskArt]').set_input_files(ROOT/'assets/images/avatar-portrait-male.webp')
            expect(dialog.locator('[data-clear-art=diskArt]')).to_be_visible()
            for shape in ('circle','disk','rounded'):
                dialog.locator(f'[data-option="{shape}"]').click()
                expect(demo.locator('.hv-sleeve')).to_have_count(0 if shape=='disk' else 1)
            dialog.locator('[data-option=picture]').click()
            dialog.locator('[data-option=slow]').click()
            assert dialog.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            spin=demo.locator('.hv-toggle')
            expect(demo.locator('.hv-disk-rotor')).to_have_css('animation-play-state','paused')
            expect(demo.locator('.hv-disk-rotor')).to_have_css('animation-name','psRecordSpin')
            expect(demo.locator('.hv-disk-rotor')).to_have_css('animation-duration','6s')
            spin.click()
            expect(demo.locator('.hv-disk-rotor')).to_have_css('animation-play-state','running')
            spin.click()
            expect(demo.locator('.hv-disk-rotor')).to_have_css('animation-play-state','paused')
            if width in (320,390,1440):
                dialog.evaluate('el=>el.scrollTop=0')
                page.screenshot(path=str(out/f'vinyl-{width}-controls.png'))
            f('#hvArtist').fill('Artist name')
        f('#refLabel').fill('My '+kind)
        f('#refUrl').fill('First line\nSecond line' if kind=='Text' else 'https://example.org/'+kind.split()[0])
        save()
    expect(f('.ps-entry-row')).to_have_count(3)
    f('.ps-library [data-action=draft-preview]').click()
    expect(f('#fullPreview .public-content a')).to_have_count(4)
    expect(f('#fullPreview .hv-rounded.hv-picture.hv-slow .hv-track')).to_have_attribute('href','https://example.org/Music')
    expect(f('#fullPreview .hv-track small')).to_have_text('Artist name')
    f('#fullPreview .hv-toggle').click()
    expect(f('#fullPreview .hv-disk-rotor')).to_have_css('animation-play-state','running')
    expect(f('#fullPreview .public-content figcaption')).to_have_text('Gallery caption')
    expect(f('#fullPreview .public-content p')).to_contain_text('First line')
    f('[data-action=close-preview]').click()
    f('.ps-entry-row[data-ref-content=Text]').click()
    f('#refUrl').fill('Edited note')
    save()
    tab('links')
    expect(f('.lm-compose')).to_be_visible()
    page.reload()
    f('[data-nav="My Page"]:visible').first.click()
    f('#myPageView [data-open="links"]:visible').first.click()
    tab('media')
    expect(f('.ps-entry-row')).to_have_count(2)
    if width==390:
        page.goto(base+'/profile-editor.html')
        if f('#coachx').is_visible():
            f('#coachx').click()
        expect(f('#scroll .hv-rounded.hv-picture .hv-art')).to_be_visible()
        f('#scroll .hv-toggle').dblclick()
        page.locator('[data-panel-section=Shape]').click()
        f('#sb [data-f=sleeveShape][data-v=circle]').click()
        expect(f('#scroll .hv-circle')).to_be_visible()
        f('#save').click()
        expect(f('#save')).to_be_hidden()
        page.goto(base+'/index.html')
        f('[data-nav="My Page"]:visible').first.click()
        f('#myPageView [data-open="links"]:visible').first.click()
        tab('media')
    f('.ps-entry-row[data-ref-content=Music]').click()
    expect(f('.hv-demo .hv-picture.hv-slow')).to_be_visible()
    expect(f('.hv-demo .hv-circle' if width==390 else '.hv-demo .hv-rounded')).to_be_visible()
    f('[data-clear-art=diskArt]').click()
    expect(f('.hv-demo .hv-art')).to_have_count(1)
    f('[data-clear-art=thumb]').click()
    expect(f('.hv-demo .hv-art')).to_have_count(0)
    page.once('dialog',lambda d:d.accept())
    f('[data-remove-entry]').click()
    expect(f('.ps-entry-row')).to_have_count(1)
    page.goto(base+'/profile-editor.html')
    expect(f('#scroll .bimg small')).to_have_text('Gallery caption')
    expect(f('#scroll .btxt p')).to_have_text('Edited note')
    for kind in ('Product','Embed','Video'):
        expect(f(f'#scroll a[href="https://example.org/{kind}"]')).to_have_count(1)
    expect(f('#scroll a[href="https://example.org/Music"]')).to_have_count(0)
    return True


def check_photo_layouts(page, base, out):
    width=page.viewport_size['width']
    page.goto(base+'/profile-editor.html')
    if page.locator('#coachx').is_visible():
        page.locator('#coachx').click()
    photo=page.locator('#scroll > .ps-header-photo')
    image=photo.locator('img')
    photo.dblclick()
    page.locator('[data-act="portrait"]').last.click()
    def choose(key):
        page.locator('[data-panel-section=Layout]').click()
        button=page.locator(f'[data-act="layout"][data-v="{key}"]')
        button.click()
        expect(button).to_have_attribute('aria-pressed','true')
        assert page.locator('.ps-photo-layouts').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        assert photo.count()==1
        shape=photo.evaluate("""async el=>{
            const img=el.querySelector('img');
            await img.decode();
            const css=getComputedStyle(el);
            return [el.offsetWidth,el.offsetHeight,el.parentElement.clientWidth,
                    img.offsetWidth,img.offsetHeight,css.borderRadius,css.maskImage||css.webkitMaskImage];
        }""")
        w,h,canvas,iw,ih,radius,mask=shape
        assert iw==w and ih==h, shape
        if key=='hero':
            assert abs(canvas-w)<=1 and 'gradient' in mask and radius=='0px',shape
        else:
            assert w==h and w<canvas and radius=='50%',shape
        return w
    small=choose('avatar')
    for key in ('avatar','large','hero'):
        size=choose(key)
        if key=='large':
            assert size>small
        artwork='hero' if key=='hero' else 'portrait'
        expect(image).to_have_attribute('src',re.compile(f'avatar-{artwork}-female.webp$'))
        if key=='hero':
            assert image.evaluate('img=>img.naturalWidth===1280 && img.naturalHeight===720 && Math.abs(img.offsetWidth*9/16-img.offsetHeight)<=1')
            assert page.locator('.ps-photo-layouts .lp.hero').evaluate("el=>getComputedStyle(el).backgroundImage.includes('avatar-hero-female.webp')")
        if width in (390,1440):
            page.screenshot(path=str(out/f'photo-{width}-{key}.png'),animations='disabled')
    page.locator('#undo').click()
    expect(page.locator('#page')).to_have_class(re.compile('lay-large'))
    page.locator('#redo').click()
    expect(page.locator('#page')).to_have_class(re.compile('lay-hero'))
    page.locator('#axShortcut').click()
    page.locator('#qs [data-go="header"]').click()
    page.locator('#f1').set_input_files(ROOT/'assets/images/avatar-portrait-male.webp')
    expect(image).to_have_attribute('src',re.compile('^data:image/webp;base64,'))
    original=image.get_attribute('src')
    for key in ('avatar','hero','large'):
        choose(key)
        assert image.get_attribute('src')==original
    page.locator('#save').click()
    expect(page.locator('#save')).to_be_hidden()
    page.reload()
    expect(page.locator('#page')).to_have_class(re.compile('lay-large'))
    page.locator('.pvb:visible').click()
    expect(photo).to_be_visible()
    assert image.get_attribute('src')==original and photo.evaluate('e=>e.offsetWidth')>small
    page.goto(base+'/index.html')
    expect(page.locator('#livePreview .public')).to_have_attribute('data-photo-layout','large')
    return True


def check_delete_selection(page,base,out):
    f=page.locator
    width=page.viewport_size['width']
    page.goto(base+'/profile-editor.html')
    if f('#coachx').is_visible():
        f('#coachx').click()
    trash=f('.top #deleteSelected')
    expect(trash).to_be_hidden()
    f('#axShortcut').click()
    expect(trash).to_be_hidden()
    f('[data-ax-add=vinyl]').click()
    expect(trash).to_be_visible()
    def toolbar():
        assert trash.evaluate("""el=>{
            const b=[...document.querySelectorAll('.top button')].map(e=>e.getBoundingClientRect()).filter(r=>r.width);
            return el.getBoundingClientRect().width>=44 && b.every((r,i)=>r.left>=0 && r.right<=innerWidth+.5 && (!i||b[i-1].right<=r.left+.5))
        }"""), 'Top bar overflows or overlaps'
    toolbar()
    if width in (320,390,1440):
        page.screenshot(path=str(out/f'delete-{width}.png'),animations='disabled')
    f('[data-ax-op=library]').click()
    expect(trash).to_be_hidden()
    f('[data-ax-add=text]').click()
    f('[data-ax-field=text]').fill('Keep this edit')
    expect(trash).to_have_accessible_name('Delete selected text')
    trash.click()
    expect(trash).to_be_hidden()
    expect(f('.ps-ax-text')).to_have_count(0)
    expect(f('.ps-ax-vinyl')).to_have_count(1)
    f('#undo').click()
    expect(f('.ps-ax-text')).to_have_text('Keep this edit')
    f('#redo').click()
    expect(f('.ps-ax-text')).to_have_count(0)
    f('[data-ax-select="nm"]').click()
    expect(trash).to_be_hidden()
    f('#save').click()
    expect(f('#save')).to_be_hidden()
    page.reload()
    f('#scroll .ps-ax-vinyl').click()
    expect(trash).to_have_accessible_name('Delete selected music disk')
    toolbar()
    f('.pvb:visible').click()
    expect(trash).to_be_hidden()
    f('#pvback').click()
    expect(trash).to_be_hidden()
    f('#scroll .ps-ax-vinyl').click()
    trash.press('Enter')
    expect(f('.ps-ax-vinyl')).to_have_count(0)
    f('#cancel').click()
    expect(f('.ps-ax-vinyl')).to_have_count(1)
    f('#scroll .ps-ax-vinyl').click()
    trash.click()
    f('#save').click()
    expect(f('#save')).to_be_hidden()
    page.reload()
    expect(f('.ps-ax-element')).to_have_count(0)
    f('#tb [data-tab=stickers]').click()
    f('[data-sk-add]').first.click()
    expect(trash).to_be_visible()
    f('[data-sk-op=lock]').click()
    expect(trash).to_be_hidden()
    f('[data-sk-op=lock]').click()
    trash.click()
    expect(f('.ps-sticker')).to_have_count(0)
    f('#undo').click()
    expect(f('.ps-sticker')).to_have_count(1)
    f('#cancel').click()
    page.evaluate("""()=>{
        const p=PaperStishProject.open('editor');
        p.state.links=[{id:101,type:'custom',label:'First',url:'https://example.org'},{id:102,type:'custom',label:'Second',url:'https://example.com'}];
        p.state.blocks=[{id:101,kind:'text',title:'Separate block',at:0}];
        PaperStishProject.save('editor',p.state,p.revision);
    }""")
    page.reload()
    f('#axShortcut').click()
    f('[data-ax-select="link:101"]').click()
    expect(trash).to_have_accessible_name('Delete selected link')
    trash.click()
    expect(f('#scroll [data-lid="101"]')).to_have_count(0)
    expect(f('#scroll [data-lid="102"]')).to_have_count(1)
    expect(f('#scroll [data-bid="101"]')).to_have_count(1)
    f('[data-ax-select="blk:101"]').click()
    expect(trash).to_have_accessible_name('Delete selected content block')
    trash.click()
    expect(f('#scroll [data-bid="101"]')).to_have_count(0)
    f('#undo').click()
    expect(f('#scroll [data-bid="101"]')).to_have_count(1)
    expect(f('#scroll [data-lid="101"]')).to_have_count(0)
    return True


def check_shelf_turn(page,base,out):
    page.goto(base+'/profile-editor.html')
    page.evaluate("""()=>{
        const p=PaperStishProject.open('editor');
        p.state.alexandrite={version:1,enabled:true,positions:{},height:100,items:[{
          kind:'bookshelf',id:'ax:'+crypto.randomUUID(),x:8,y:94,w:84,h:3,z:10,
          title:'Favorite Books',label:'Bookshelf',activeBook:1,
          books:Array.from({length:17},(_,i)=>({title:'Book '+(i+1),depth:8,color:'#953931'}))
        }]};
        PaperStishProject.save('editor',p.state,p.revision);
        localStorage.setItem('pe-coach','1');
    }""")
    page.reload()
    page.locator('.pvb:visible').click()
    rail=page.locator('#scroll .ax-rail')
    expect(rail).to_be_visible()
    page.wait_for_timeout(400)
    motion=rail.evaluate("""r=>{
        const items=r.querySelectorAll('.ax-book'),chosen=items[4],middle=items[2];
        const start=middle.offsetLeft,scroll=r.scrollLeft;
        const input=chosen.querySelector('input');
        input.click();
        const cover=chosen.querySelector('.ax-jacket');
        const style=getComputedStyle(cover);
        const before=middle.offsetLeft;
        const animations=[...chosen.getAnimations(),...cover.getAnimations()];
        return {start,scroll,before,turn:style.transitionDuration,curve:style.transitionTimingFunction,
            shadow:getComputedStyle(chosen,'::after').transitionDuration,
            props:animations.map(a=>a.transitionProperty),
            faces:[...chosen.querySelectorAll('.ax-volume>span')].filter(f=>getComputedStyle(f).display!=='none').length};
    }""")
    assert motion['faces']==5 and motion['turn']=='0.62s' and motion['shadow']=='0.5s',motion
    assert set(['transform','width']).issubset(motion['props']),motion
    assert abs(motion['start']-motion['before'])<2,motion
    page.wait_for_timeout(800)
    end=rail.evaluate("r=>[r.querySelectorAll('.ax-book')[2].offsetLeft,r.scrollLeft]")
    assert motion['start']-end[0]>50 and abs(motion['scroll']-end[1])<=1,(motion,end)
    rail.evaluate("r=>r.querySelectorAll('input')[1].click()")
    page.wait_for_timeout(90)
    rail.evaluate("r=>r.querySelectorAll('input')[5].click()")
    page.wait_for_timeout(850)
    assert rail.evaluate("""r=>{
        const v=r.getBoundingClientRect(),c=r.querySelector(':checked+.ax-volume .ax-jacket').getBoundingClientRect();
        return !r.classList.contains('ax-turning') && c.width>v.width*.32 && c.left>=v.left-1 && c.right<=v.right+1;
    }""")
    page.screenshot(path=str(out/'shelf-turn-390.png'),timeout=15000)
    return True


def check_shelf_swipe(page,base,out):
    page.goto(base+'/profile-editor.html')
    f=page.locator
    width=page.viewport_size['width']
    page.evaluate("""()=>{
        const p=PaperStishProject.open('editor');
        // A light background exposes clipped shadows on the last book.
        p.state.wall={type:'gradient',a:'#b2d6ff',b:'#e2c3ff'};
        p.state.alexandrite={version:1,enabled:true,positions:{},height:100,items:[{
          kind:'bookshelf',id:'ax:'+crypto.randomUUID(),x:8,y:94,w:84,h:3,z:10,
          title:'Favorite Books',label:'Bookshelf',activeBook:16,
          books:Array.from({length:17},(_,i)=>({title:'Book '+(i+1),depth:8,color:'#953931'}))
        }]};
        PaperStishProject.save('editor',p.state,p.revision);
        localStorage.setItem('pe-coach','1');
    }""")
    page.reload()
    rail=f('#scroll .ax-rail')
    books=rail.locator('.ax-book-choice')
    expect(books).to_have_count(17)
    expect(f('#scroll .ax-shelf-nav,#scroll .ax-shelf-page,#scroll .ax-fit')).to_have_count(0)
    def settled(active=None):
        page.wait_for_function("""active=>{
            const el=document.querySelector('#scroll .ax-rail');
            const view=el.getBoundingClientRect(),books=[...el.querySelectorAll('.ax-book')];
            if(el.scrollWidth<=el.clientWidth)return false;
            let count=0,selected=false;
            for(const [i,b] of books.entries()){
                const open=b.querySelector('input').checked;
                const r=b.querySelector(open?'.ax-jacket':'.ax-binding').getBoundingClientRect();
                if(r.right<=view.left+1 || r.left>=view.right-1)continue;
                if(r.left<view.left-1 || r.right>view.right+1 || r.top<view.top-1 || r.bottom>view.bottom+1)return false;
                if(!open && (r.height<view.width*.49 || r.width<view.width*.075))return false;
                count++;
                if(open && i===active && r.width>view.width*.33)selected=true;
            }
            return count>=4 && (active===null||selected);
        }""",arg=active,timeout=3500)
    settled(16)
    f('.pvb:visible').click()
    settled(16)
    if width in (390,1440):
        page.screenshot(path=str(out/f'shelf-swipe-{width}.png'),animations='disabled')
    for fraction in (0,.18,.56,.89,1):
        rail.evaluate('(r,f)=>r.scrollTo({left:f*(r.scrollWidth-r.clientWidth),behavior:"instant"})',fraction)
        settled()
        if fraction==0:assert rail.evaluate('r=>r.scrollLeft<=1')
        if fraction==1:assert rail.evaluate('r=>r.scrollLeft+r.clientWidth>=r.scrollWidth-1')
    rail.evaluate('r=>r.scrollTo({left:0,behavior:"instant"})')
    books.nth(8).click()
    settled(8)
    books.nth(8).press('ArrowRight')
    settled(9)
    f('#pvback').click()
    f('#axShortcut').click()
    f('[data-ax-select^="ax:"]').first.click()
    f('[data-ax-book="6"]').click()
    expect(f('[data-ax-field=bookTitle]')).to_have_value('Book 7')
    settled(6)
    page.locator('[data-panel-section=Style]').click()
    f('[data-ax-field=depth]').fill('15')
    settled(6)
    page.locator('[data-panel-section=Books]').click()
    f('[data-ax-book=add]').click()
    expect(books).to_have_count(18)
    settled(17)
    return True


def check_shelf(page,base,out):
    page.goto(base+'/profile-editor.html')
    f=page.locator
    width=page.viewport_size['width']
    if f('#coachx').is_visible():
        f('#coachx').click()
    f('#axShortcut').click()
    f('[data-ax-add=bookshelf]').click()
    row=f('#scroll .ax-shelf-3d')
    inputs=row.locator('.ax-book-choice')
    expect(inputs).to_have_count(1)
    expect(row.locator('.built-cover')).to_have_count(0)
    f('[data-ax-book=examples]').click()
    expect(inputs).to_have_count(6)
    expect(row.locator('.built-cover')).to_have_count(6)
    expect(row.locator('.ax-page-edge')).to_have_count(6)
    assert f('#sb').evaluate('e=>e.scrollWidth <= e.clientWidth+2')
    assert row.locator('.ax-volumes').evaluate('e=>e.firstElementChild.offsetLeft>=0')
    if width in (390,1440):
        f('#sb').evaluate('e=>e.scrollTop=0')
        page.screenshot(path=str(out/f'shelf-{width}-editor.png'),animations='disabled')
    inputs.nth(1).click()
    expect(f('[data-ax-field=bookTitle]')).to_have_value('Kinfolk Entrepreneur')
    f('[data-ax-book="0"]').click()
    f('[data-ax-field=bookTitle]').fill('My first title')
    # Hold the file read while selecting a different volume.
    page.evaluate("""()=>{
        const read=FileReader.prototype.readAsDataURL;
        FileReader.prototype.readAsDataURL=function(file){
            FileReader.prototype.readAsDataURL=read;
            window.finishBookRead=()=>read.call(this,file);
        }
    }""")
    page.locator('[data-panel-section=Covers]').click()
    f('[data-ax-art=cover]').set_input_files(ROOT/'assets/images/avatar-portrait-male.webp')
    page.locator('[data-panel-section=Books]').click()
    f('[data-ax-book="1"]').click()
    page.evaluate('window.finishBookRead()')
    expect(row.locator('.ax-jacket img')).to_have_count(1)
    expect(row.locator('.ax-book').first.locator('.ax-jacket img')).to_have_count(1)
    expect(inputs.nth(1)).to_be_checked()
    f('[data-ax-book="0"]').click()
    expect(f('[data-ax-field=bookTitle]')).to_have_value('My first title')
    page.locator('[data-panel-section=Style]').click()
    sampled=f('[data-ax-field=binding]').input_value()
    assert sampled not in ('#a93e2b','#9b372d')
    f('[data-ax-field=binding]').fill('#aa3355')
    f('[data-ax-book=match]').click()
    expect(f('[data-ax-field=binding]')).to_have_value(sampled)
    page.locator('[data-panel-section=Books]').click()
    f('[data-ax-art=newBook]').set_input_files(ROOT/'assets/images/avatar-portrait-female.webp')
    expect(inputs).to_have_count(7)
    expect(f('[data-ax-field=bookTitle]')).to_have_value('avatar portrait female')
    f('[data-ax-book=left]').click()
    expect(inputs.nth(5)).to_be_checked()
    f('[data-ax-book=remove]').click()
    expect(inputs).to_have_count(6)
    f('#undo').click()
    expect(inputs).to_have_count(7)
    f('#redo').click()
    expect(inputs).to_have_count(6)
    f('#save').click()
    expect(f('#save')).to_be_hidden()
    page.reload()
    expect(inputs).to_have_count(6)
    expect(row.locator('.ax-jacket img')).to_have_count(1)
    f('.pvb:visible').click()
    inputs.nth(1).click()
    expect(inputs.nth(1)).to_be_checked()
    inputs.nth(1).press('ArrowRight')
    expect(inputs.nth(2)).to_be_checked()
    assert row.locator('.ax-volume').first.evaluate("e=>getComputedStyle(e).transformStyle==='preserve-3d'")
    if width in (390,1440):
        inputs.nth(3).click()
        page.screenshot(path=str(out/f'shelf-{width}-preview.png'),animations='disabled')
    return True



def check_shared_modes(page,base,out):
    # Inspect the real publication payload without publishing a test profile.
    def expose_snapshot(route):
        response=route.fetch()
        body=response.text().replace('function publicationSnapshot(){',
            'window.testSnapshot=publicationSnapshot;function publicationSnapshot(){')
        route.fulfill(response=response,body=body)
    page.route('**/assets/js/profile-editor.js*',expose_snapshot)
    f=page.locator
    page.goto(base+'/profile-editor.html')
    page.evaluate("""()=>{
        const p=PaperStishProject.open('editor');
        const items=['text','image','button','shape','bookshelf','vinyl','text'].map((kind,i)=>({
          kind,id:'ax:'+crypto.randomUUID(),label:kind,x:8,y:90+i*80,w:84,h:12,z:10,
          hidden:i===6,title:kind==='vinyl'?'Soundtrack':'My books',text:i===6?'Hidden':'My collection',
          fill:'#253867',color:'#ffffff',radius:10,url:'https://example.org/collection',
          src:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9WQAAAAASUVORK5CYII=',
          books:[{title:'Book one',depth:8,color:'#953931'}]
        }));
        p.state.alexandrite={version:1,enabled:true,positions:{},height:100,items};
        PaperStishProject.save('editor',p.state,p.revision);
        localStorage.setItem('pe-coach','1');
    }""")
    page.reload()
    f('#axShortcut').click()
    f('[data-ax-mode=classic]').click()
    def check_stack():
        expect(f('#scroll.ps-ax-classic .ps-ax-element')).to_have_count(7)
        expect(f('#scroll .ps-ax-text').last).to_be_hidden()
        assert f('#scroll .ps-ax-element').evaluate_all("""els=>els.slice(0,6).every((el,i)=>{
            const r=el.getBoundingClientRect();
            return r.width>0 && r.height>0 && (!i || els[i-1].getBoundingClientRect().bottom<=r.top+1);
        })""")
    check_stack()
    f('#save').click()
    expect(f('#save')).to_be_hidden()
    page.reload()
    assert page.evaluate("PaperStishProject.open('editor').state.alexandrite.enabled") is False
    check_stack()
    assert page.evaluate("""async()=>{
        const snapshot=await window.testSnapshot();
        const doc=new DOMParser().parseFromString(snapshot.markup,'text/html');
        return doc.querySelectorAll('#scroll.ps-ax-classic .ps-ax-element').length===7 &&
          !doc.querySelector('.ps-ax-selected,.ps-ax-handle,.ps-ax-extent') &&
          doc.querySelector('.ps-ax-button').href==='https://example.org/collection' &&
          doc.querySelector('.ps-ax-bookshelf .ax-book-choice') && !!doc.querySelector('.ps-ax-vinyl .hv-toggle');
    }""")
    f('.pvb:visible').click()
    check_stack()
    f('#scroll .ps-ax-bookshelf').evaluate("el=>el.scrollIntoView({block:'center'})")
    page.screenshot(path=str(out/'shared-modes-390.png'),animations='disabled')
    return True


def check_objects(page, base, out):
    f=page.locator
    width=page.viewport_size['width']
    page.goto(base+'/profile-editor.html')
    if f('#coachx').is_visible():
        f('#coachx').click()
    f('#axShortcut').click()
    expect(f('.ax-objects')).to_be_visible()
    f('[data-ax-add=vinyl]').click()
    vinyl=f('#scroll .ps-ax-vinyl')
    expect(vinyl).to_have_count(1)
    expect(f('#scroll .blk .ps-record')).to_have_count(0)
    rect=vinyl.bounding_box()
    name=f('#scroll .nm').bounding_box()
    assert rect['y']>=name['y']+name['height'], 'New disk overlaps profile header'
    if width<820:
        assert rect['y']+rect['height']<f('#sheet').bounding_box()['y'], 'Disk behind settings'
    def art(key,name):
        f('[data-ax-art='+key+']').set_input_files(ROOT/'assets/images'/name)
        expect(f('[data-ax-clear='+key+']')).to_be_visible()
    def set_range(key,value):
        f('[data-ax-range='+key+']').fill(str(value))
    page.locator('[data-panel-section=Cover]').click()
    art('thumb','avatar-hero-female.webp')
    art('diskArt','avatar-hero-male.webp')
    page.locator('[data-panel-section=Shape]').click()
    f('[data-ax-choice=sleeveShape][data-value=rounded]').click()
    f('[data-ax-choice=diskMode][data-value=picture]').click()
    expect(vinyl.locator('.hv-picture.hv-rounded')).to_be_visible()
    assert f('#sb').evaluate('el=>el.scrollWidth<=el.clientWidth+2')
    if width in (390,1440):
        f('#sb').evaluate('el=>el.scrollTop=0')
        page.screenshot(path=str(out/f'objects-{width}-edit.png'),animations='disabled',timeout=20000)
    if width==1440:
        def drag(el,x,y):
            box=el.bounding_box()
            page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
            page.mouse.down()
            page.mouse.move(box['x']+box['width']/2+x,box['y']+box['height']/2+y,steps=6)
            page.mouse.up()
        x=vinyl.bounding_box()['x']
        drag(vinyl,22,16)
        assert vinyl.bounding_box()['x']>x+10
        old=vinyl.bounding_box()['width']
        drag(vinyl.locator('.ps-ax-handle'),26,12)
        assert vinyl.bounding_box()['width']>old+12
    page.locator('[data-panel-section=Music]').click()
    f('[data-ax-field=title]').fill('Vinyl object')
    f('[data-ax-field=url]').fill('https://example.org/record')
    page.locator('[data-panel-section=Layout]').click()
    set_range('x',16)
    set_range('y',75)
    set_range('w',68)
    set_range('r',-7)
    f('[data-ax-variant=wide]').click()
    set_range('r',10)
    f('[data-ax-variant=base]').click()
    assert f('[data-ax-range=r]').input_value()=='-7'
    f('[data-ax-op=duplicate]').click()
    expect(vinyl).to_have_count(2)
    page.locator('[data-panel-section=Cover]').click()
    f('[data-ax-clear=thumb]').click()
    page.locator('[data-panel-section=Layout]').click()
    f('[data-ax-op=delete]').click()
    expect(vinyl).to_have_count(1)
    f('[data-ax-add=bookshelf]').click()
    f('[data-ax-field=bookTitle]').fill('First volume')
    page.locator('[data-panel-section=Covers]').click()
    art('cover','avatar-hero-female.webp')
    page.locator('[data-panel-section=Books]').click()
    f('[data-ax-book=add]').click()
    f('[data-ax-field=bookTitle]').fill('Second volume')
    page.locator('[data-panel-section=Covers]').click()
    art('spine','avatar-portrait-male.webp')
    page.locator('[data-panel-section=Layout]').click()
    set_range('y',163)
    f('[data-ax-mode=classic]').click()
    shelf=f('#scroll .ps-ax-bookshelf')
    expect(f('.ps-ax-element')).to_have_count(2)
    expect(vinyl).to_be_visible()
    expect(shelf).to_be_visible()
    expect(f('.ps-ax-handle,.ps-ax-extent,[data-ax-range]')).to_have_count(0)
    disk=vinyl.bounding_box()
    assert shelf.bounding_box()['y']>=disk['y']+disk['height']-1
    page.locator('[data-panel-section=Books]').click()
    expect(f('[data-ax-field=bookTitle]')).to_have_value('Second volume')
    f('[data-ax-field=bookTitle]').fill('Edited in Classic')
    page.locator('[data-panel-section=Layout]').click()
    f('[data-ax-mode=alexandrite]').click()
    page.locator('[data-panel-section=Books]').click()
    expect(f('[data-ax-field=bookTitle]')).to_have_value('Edited in Classic')
    page.locator('[data-panel-section=Layout]').click()
    assert f('[data-ax-range=y]').input_value()=='163'
    f('#save').click()
    expect(f('#save')).to_be_hidden()
    page.reload()
    assert page.evaluate("PaperStishProject.open('dashboard').state.content.length")==0
    assert page.evaluate("PaperStishProject.open('editor').state.alexandrite.items[0].wide.r")==10
    assert page.evaluate("PaperStishProject.open('editor').state.alexandrite.items[1].books[1].title")=='Edited in Classic'
    f('.pvb:visible').click()
    expect(vinyl.locator('.hv-track')).to_have_attribute('href','https://example.org/record')
    assert vinyl.locator('.hv-sleeve').evaluate("el=>getComputedStyle(el).backgroundImage.includes('data:image/webp')")
    vinyl.locator('.hv-toggle').click()
    expect(vinyl.locator('.hv-disk-rotor')).to_have_css('animation-play-state','running')
    vinyl.locator('.hv-toggle').click()
    expect(vinyl.locator('.hv-disk-rotor')).to_have_css('animation-play-state','paused')
    books=f('#scroll .ax-book-choice')
    expect(books).to_have_count(2)
    expect(books.last).to_be_checked()
    books.first.click()
    expect(books.first).to_be_checked()
    if width in (390,1440):
        page.screenshot(path=str(out/f'objects-{width}-preview.png'),animations='disabled',timeout=20000)
    return True


def check_icon_studio(page,base,out,width):
    import base64
    f=page.locator
    page.goto(base+'/profile-editor.html')
    page.evaluate("""()=>{
        const p=PaperStishProject.open('editor');
        p.state.links=[
            {id:101,type:'custom',label:'My portfolio',url:'https://example.com',ik:'star'},
            {id:102,type:'custom',label:'My shop',url:'https://example.org',ik:'gift'}
        ];
        p.state.socials=[{id:10,key:'custom',name:'News',url:'https://instagram.com/artist'}];
        PaperStishProject.save('editor',p.state,p.revision);
        localStorage.setItem('pe-coach','1')
    }""")
    page.reload()
    def action(name):
        f('#ix [data-ix-action="'+name+'"]').click()
    def tool(name):
        f('#ix [data-tool="'+name+'"]').click()
    def opt(name):
        f('#ix [data-value="'+name+'"]').click()
    def snap(name):
        if width<820:
            bounds=f('#scroll [data-lid="101"]').bounding_box()
            assert bounds['y']+bounds['height']<=f('#sheet').bounding_box()['y']+1, bounds
        assert f('#ix-body').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        if width==390:
            page.screenshot(path=str(out/f'icon-{name}.png'),animations='disabled',timeout=15000)
    icon=f('#scroll [data-lid="101"] .ix-frame')
    f('#scroll [data-lid="101"]').dblclick()
    f('[data-act=lico]').click()
    expect_charcoal(f('#sheet'))
    snap('sources')
    if width==390:
        action('library')
        expect_charcoal(f('#icpk > .cpbox'))
        expect(f('#icpk [data-link-icon=spotify] svg g')).to_have_css('stroke','rgb(43, 43, 46)')
        page.screenshot(path=str(out/'panel-icon-library.png'),animations='disabled')
        f('#icx').click()
    action('stickers')
    f('#ix [data-ix-action=pick]').first.click()
    expect(icon.locator('.ix-art img')).to_have_attribute('src',re.compile('^data:image/svg'))
    tool('Shape')
    opt('circle')
    expect(icon).to_have_css('border-radius','50%')
    f('#undo').click()
    expect(icon).to_have_css('border-radius','16%')
    f('#redo').click()
    expect(icon).to_have_css('border-radius','50%')
    tool('Source')
    png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='
    with page.expect_file_chooser() as invalid:
        action('upload')
    invalid.value.set_files({'name':'broken.png','mimeType':'image/png','buffer':b'broken'})
    expect(f('#toast')).to_contain_text('Could not open this image')
    expect(icon.locator('.ix-art img')).to_have_attribute('src',re.compile('^data:image/svg'))
    with page.expect_file_chooser() as chooser:
        action('upload')
    chooser.value.set_files({'name':'photo.png','mimeType':'image/png','buffer':base64.b64decode(png)})
    expect(f('#ix-zoom')).to_be_visible()
    assert icon.locator('.ix-art img').evaluate('async img=>{await img.decode();return img.naturalWidth===1}')
    f('#ix-zoom').press('ArrowRight')
    expect(icon.locator('.ix-art')).to_have_attribute('style',re.compile('scale.*1.01'))
    f('[data-ix-reset=zoom]').click()
    expect(f('#ix-zoom')).to_have_value('100')
    tool('Background')
    opt('image')
    action('wall')
    f('#ix [data-ix-action=pick]').first.click()
    expect(icon.locator('img.ix-wall')).to_have_count(1)
    tool('Color')
    opt('gradient')
    snap('color')
    # A public derivative must lose the private original in both image and mask URLs.
    crop=page.evaluate('''async () => {
        const test=document.createElement('canvas');test.width=180;test.height=90;
        const ctx=test.getContext('2d');ctx.fillStyle='red';ctx.fillRect(0,0,90,90);
        ctx.fillStyle='blue';ctx.fillRect(90,0,90,90);
        const src=test.toDataURL(),wrapper=document.createElement('div');
        wrapper.innerHTML=PaperStishIcon.draw({icon:src,iconStyle:{color:'gradient',tint:35,panX:100}},'<img src="'+src+'">');
        const {markup}=await PaperStishIcon.publish(wrapper,{});
        const doc=new DOMParser().parseFromString(markup,'text/html');
        const img=new Image();
        img.src=doc.querySelector('.ix-art img').getAttribute('src');
        await img.decode();
        const output=document.createElement('canvas');
        output.width=img.naturalWidth;output.height=img.naturalHeight;
        const read=output.getContext('2d');
        read.drawImage(img,0,0);
        const [r,g,b,alpha]=read.getImageData(64,64,1,1).data;
        return {leak:markup.includes(src),metadata:markup.includes('data-ix-crop'),
            mask:doc.querySelector('.ix-wash').getAttribute('style').includes(img.src),
            width:img.naturalWidth,height:img.naturalHeight,r,g,b,alpha};
    }''')
    assert not crop['leak'] and not crop['metadata'] and crop['mask'], crop
    assert crop['width']==crop['height']==128 and crop['r']>200 and crop['b']<40 and crop['alpha']==255, crop
    tool('Motion')
    opt('pulse')
    tool('Source')
    action('save')
    tool('Styles')
    action('apply')
    second=f('#scroll [data-lid="102"] .ix-frame')
    expect(second.locator('.ix-art svg')).to_have_count(1)
    expect(second).to_have_class(re.compile('ix-pulse'))
    tool('Source')
    action('remove')
    expect(icon).to_have_count(0)
    action('saved')
    f('[data-ix-action=pick]').first.click()
    expect(icon.locator('.ix-art img')).to_have_attribute('src','data:image/png;base64,'+png)
    action('done')
    f('#save').click()
    expect(f('body')).not_to_have_class(re.compile('dirty'))
    page.reload()
    expect(icon).to_have_css('border-radius','50%')
    expect(icon.locator('img.ix-wall')).to_have_count(1)
    f('[data-social-id="10"]').dblclick()
    f('[data-panel-section=Icon]').click()
    f('[data-act=sico]').click()
    action('saved')
    f('[data-ix-action=pick]').first.click()
    expect(f('[data-social-id="10"] .ix-frame')).to_have_count(1)
    action('done')
    f('.pvb:visible').click()
    expect(icon).to_have_count(1)
    expect(f('#ix')).to_be_hidden()
    return True

def check_canvas_taps(page,base,browser_name):
    f=page.locator
    page.goto(base+'/profile-editor.html')
    page.evaluate("""()=>{
        const p=PaperStishProject.open('editor')
        Object.assign(p.state,{
          links:[{id:101,type:'custom',label:'Visit',url:'https://example.org'}],
          socials:[{id:11,key:'custom',name:'News',url:'https://example.org'}],
          stickers:[{id:crypto.randomUUID(),asset:'orbit',size:18,x:16,y:32,opacity:100}],
          alexandrite:{version:1,enabled:true,positions:{},height:100,items:[]}
        })
        PaperStishProject.save('editor',p.state,p.revision)
        localStorage.setItem('pe-coach','1')
    }""")
    page.reload()
    page.evaluate("""()=>{
        window.trace=[]
        for(const type of ['pointerdown','pointerup','click']){
          document.addEventListener(type,e=>window.trace.push([type,e.pointerType,e.detail,e.target.tagName,e.clientX,e.clientY,Math.round(e.timeStamp)]),true)
        }
    }""")
    def closed():
        assert not f('#sheet').evaluate("el=>el.classList.contains('show')"),page.evaluate("window.trace.slice(-12)")
    def tap(el):
        if browser_name=='chromium':
            el.tap()
        else:
            el.click()
    def opened(selector,field):
        el=f('#scroll '+selector)
        tap(el)
        closed()
        tap(el)
        expect(f(field),str(page.evaluate('window.trace.slice(-8)'))).to_be_visible()
        f('#sx').click()
        closed()
    sticker=f('#scroll .ps-sticker-edit')
    tap(sticker)
    expect(f('#deleteSelected')).to_have_accessible_name('Delete selected sticker')
    closed()
    tap(f('#scroll .nm'))
    expect(f('#deleteSelected')).to_be_hidden()
    closed()
    opened('.ps-sticker-edit','[data-sk-op=duplicate]')
    opened('[data-social-id="11"]','[data-panel-section=Account]')
    opened('[data-lid="101"]','[data-link-nav=back]')
    name=f('#scroll .nm')
    tap(name)
    page.wait_for_timeout(480)
    tap(name)
    closed()
    f('#scroll [data-lid="101"]').press('Enter')
    expect(f('[data-link-nav=back]'),'Enter opens link tools').to_be_visible()
    f('#sx').click()
    f('.pvb:visible').click()
    page.context.route('https://example.org/**',lambda route:route.fulfill(body='Test destination'))
    with page.context.expect_page(timeout=6000) as popup:
        tap(f('#scroll [data-lid="101"]'))
    expect(popup.value.locator('body')).to_have_text('Test destination')
    popup.value.close()
    return True



def check_classic_sticker_gestures(page,base,browser_name):
    page.goto(base+'/profile-editor.html')
    page.evaluate("""()=>{
        const p=PaperStishProject.open('editor');
        p.state.alexandrite={version:1,enabled:false,positions:{},height:100,items:[]};
        p.state.stickers=[
          {id:crypto.randomUUID(),asset:'orbit',size:20,x:37,y:47,rotation:0,opacity:100,flip:true},
          {id:crypto.randomUUID(),asset:'orbit',size:16,x:82,y:32,rotation:0,opacity:100,locked:true}
        ];
        PaperStishProject.save('editor',p.state,p.revision);
        localStorage.setItem('pe-coach','1');
    }""")
    page.reload()
    f=page.locator
    sc=f('#scroll')
    el=sc.locator('.ps-sticker-edit').first
    locked=sc.locator('.ps-sticker-edit').last
    expect(el).to_be_visible()
    expect(f('#scroll.ps-ax-editing')).to_have_count(0)
    page.wait_for_function("()=>Math.abs(document.querySelector('#scroll').getBoundingClientRect().width-document.querySelector('#scroll').clientWidth)<1")
    def pose(item=el):
        return item.evaluate("""el=>{
            const r=el.getBoundingClientRect();
            return [r.x+r.width/2,r.y+r.height/2,parseFloat(el.style.width),parseFloat(el.style.transform.split('rotate(')[1])];
        }""")
    cdp=page.context.new_cdp_session(page) if browser_name=='chromium' else None
    def touch(kind,*coords):
        cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[
            {'id':idx+1,'x':x,'y':y} for idx,(x,y) in enumerate(coords)]})
    def drag(item):
        x,y,*_=pose(item)
        if cdp:
            touch('touchStart',(x,y))
            touch('touchMove',(x+11,y+8))
            touch('touchMove',(x+22,y+16))
            touch('touchEnd')
        else:
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x+22,y+16,steps=4)
            page.mouse.up()
        expect(f('#sheet')).to_be_hidden()
    before=pose()
    drag(el)
    moved=pose()
    assert abs(moved[0]-before[0]-22)<2 and abs(moved[1]-before[1]-16)<2,(before,moved)
    expect(f('#deleteSelected')).to_have_accessible_name('Delete selected sticker')
    # Exercise a pinch anchored off-center, starting finger two outside the sticker.
    x,y,*_=moved
    if cdp:
        touch('touchStart',(x-18,y))
        touch('touchStart',(x-18,y),(x+46,y))
        for i in range(1,5):
            touch('touchMove',(x-18-4*i,y-9*i),(x+46+4*i,y+9*i))
        touch('touchEnd')
    else:
        el.evaluate("""el=>{
            const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
            function send(type,id,dx,dy){
                (type==='pointerdown'&&id===2?el.parentNode:el).dispatchEvent(new PointerEvent(type,{
                    bubbles:true,cancelable:true,pointerId:id,isPrimary:id===1,
                    pointerType:'touch',clientX:x+dx,clientY:y+dy}));
            }
            send('pointerdown',1,-18,0);send('pointerdown',2,46,0);
            send('pointermove',1,-34,-36);send('pointermove',2,62,36);
            send('pointerup',1,-34,-36);send('pointerup',2,62,36);
        }""")
    changed=pose()
    assert abs(changed[2]-37.5)<1 and abs(changed[3]-36.87)<2,(moved,changed)
    assert abs(changed[0]-x+7)<3 and abs(changed[1]-y+15.75)<3,(moved,changed)
    assert 'scaleX(-1)' in el.evaluate('el=>el.style.transform')
    expect(f('#sheet')).to_be_hidden()
    f('#undo').click()
    assert pose()==moved,(pose(),moved)
    f('#redo').click()
    assert pose()==changed,(pose(),changed)
    fixed=pose(locked)
    drag(locked)
    assert pose(locked)==fixed,(pose(locked),fixed)
    # Switch back to a single remaining contact, then cancel a second gesture.
    el.evaluate("""el=>{
        const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        const send=(type,id,dx)=>el.dispatchEvent(new PointerEvent(type,{
          bubbles:true,cancelable:true,pointerId:id,isPrimary:id===1,
          pointerType:'touch',clientX:x+dx,clientY:y}));
        send('pointerdown',1,-30);send('pointerdown',2,30);
        send('pointermove',1,-15);send('pointermove',2,15);
        send('pointerup',1,-15);send('pointermove',2,30);send('pointerup',2,30);
        send('pointerdown',1,0);send('pointermove',1,50);send('pointercancel',1,50);
    }""")
    final=pose()
    assert abs(final[0]-changed[0]-15)<1 and abs(final[2]-changed[2]/2)<0.1,(changed,final)
    f('#undo').click()
    assert pose()==changed,(pose(),changed)
    f('#redo').click()
    f('#save').click()
    expect(f('body')).not_to_have_class(re.compile('dirty'))
    page.reload()
    expect(el).to_be_visible()
    after=pose()
    assert after[2:]==final[2:] and abs(after[0]-final[0])<2,(after,final)
    expect(f('#scroll.ps-ax-editing')).to_have_count(0)
    expect(f('#sheet')).to_be_hidden()
    return True


def check_closed_alexandrite(page,base,browser_name):
    f=page.locator
    page.goto(base+'/profile-editor.html')
    page.evaluate("""()=>{
        const p=PaperStishProject.open('editor');
        p.state.links=[{id:101,type:'custom',label:'My link',url:'https://example.org',hide:true}];
        p.state.alexandrite={version:1,enabled:false,positions:{},height:100,items:[
          {kind:'shape',label:'Shape',id:'ax:'+crypto.randomUUID(),x:12,y:22,w:24,h:15,z:12,fill:'#2762ee'}
        ]};
        PaperStishProject.save('editor',p.state,p.revision);
        localStorage.setItem('pe-coach','1');
    }""")
    page.reload()
    cdp=page.context.new_cdp_session(page) if browser_name=='chromium' else None
    page.evaluate("""()=>{
        window.dragTrace=[];
        for(const type of ['pointerdown','pointerup','pointercancel']){
          document.addEventListener(type,e=>window.dragTrace.push([type,e.target.className,e.clientX,e.clientY]),true);
        }
    }""")
    def drag(el,dx,dy):
        el.scroll_into_view_if_needed()
        rect=el.bounding_box()
        x,y=rect['x']+rect['width']/2,rect['y']+rect['height']/2
        if cdp:
            def touch(kind,points):
                cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':points})
            touch('touchStart',[{'x':x,'y':y}])
            for step in range(1,7):
                touch('touchMove',[{'x':x+dx*step/6,'y':y+dy*step/6}])
            touch('touchEnd',[])
        else:
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x+dx,y+dy,steps=6)
            page.mouse.up()
        expect(f('#sheet')).to_be_hidden()
    def close_tools():
        f('#sx').click()
        expect(f('#sheet')).to_be_hidden()
        page.wait_for_function("()=>Math.abs(document.querySelector('#scroll').getBoundingClientRect().width-document.querySelector('#scroll').clientWidth)<1")
    gem=f('#axShortcut')
    shape=f('#scroll .ps-ax-shape')
    gem.click()
    f('[data-ax-select^="ax:"]').first.click()
    close_tools()
    handle=shape.locator('.ps-ax-handle')
    expect(handle).to_be_visible()
    expect(gem).to_have_attribute('aria-expanded','false')
    before=shape.bounding_box()
    drag(shape,42,36)
    after=shape.bounding_box()
    assert after['x']>before['x']+30 and after['y']>before['y']+25,(before,after,page.evaluate('window.dragTrace'))
    expect(handle).to_be_visible()
    drag(handle,31,18)
    assert shape.bounding_box()['width']>before['width']+20,page.evaluate('window.dragTrace')
    f('#tb [data-tab="links"]').click()
    expect(f('#scroll.ps-ax-editing')).to_have_count(0)
    close_tools()
    link=f('#scroll [data-ax-id="link:101"]')
    top=link.bounding_box()['y']
    drag(link,0,32)
    assert link.bounding_box()['y']>top+22,page.evaluate('window.dragTrace')
    expect(f('#deleteSelected')).to_have_accessible_name('Delete selected link')
    f('#undo').click()
    assert abs(link.bounding_box()['y']-top)<2
    f('#redo').click()
    assert link.bounding_box()['y']>top+22,page.evaluate('window.dragTrace')
    f('.pvb:visible').click()
    expect(f('#scroll.ps-ax-editing,#scroll .ps-ax-handle')).to_have_count(0)
    f('#pvback').click()
    expect(f('#scroll.ps-ax-editing')).to_have_count(1)
    f('#save').click()
    expect(f('#save')).to_be_hidden()
    page.reload()
    assert page.evaluate("""()=>{
        const a=PaperStishProject.open('editor').state.alexandrite;
        return a.enabled && a.items[0].x>12 && a.items[0].w>24 && a.positions['link:101'].y>0;
    }""")
    gem.click()
    f('[data-ax-mode="classic"]').click()
    close_tools()
    expect(f('#scroll.ps-ax-editing,#scroll .ps-ax-handle')).to_have_count(0)
    return True



def check_alexandrite(page, base, out):
    page.goto(base+'/profile-editor.html',wait_until='domcontentloaded')
    coach=page.locator('#coachx')
    if coach.is_visible():
        coach.click()
    gem=page.locator('#axShortcut')
    def assert_bar():
        assert gem.evaluate("""el=>{
            const box=el.getBoundingClientRect();
            const buttons=[...document.querySelectorAll('.top button')].map(b=>b.getBoundingClientRect()).filter(b=>b.width);
            return box.width>=44 && box.height>=44 &&
                buttons.every((b,i)=>b.left>=0 && b.right<=innerWidth+0.5 && (!i || buttons[i-1].right<=b.left+0.5));
        }""")
    expect(gem).to_have_accessible_name('Open Alexandrite')
    assert_bar()
    original=page.locator('#scroll .nm').inner_text()
    gem.click()
    expect(gem).to_have_attribute('data-active','true')
    expect(gem).to_have_attribute('aria-expanded','true')
    assert_bar()
    page.screenshot(path=str(out/('alexandrite-'+str(page.viewport_size['width'])+'.png')),animations='disabled')
    page.locator('#undo').click()
    expect(gem).to_have_attribute('data-active','false')
    page.locator('#redo').click()
    expect(gem).to_have_attribute('data-active','true')
    if page.locator('#sx').is_visible():
        page.locator('#sx').click()
    else:
        page.locator('#tb [data-tab="links"]').click()
    expect(gem).to_have_attribute('aria-expanded','false')
    gem.press('Enter')
    expect(page.locator('[data-ax-mode="alexandrite"]')).to_be_focused()
    expect(page.locator('[data-ax-mode="alexandrite"]')).to_have_attribute('aria-pressed','true')
    assert page.locator('#scroll .nm').inner_text()==original
    page.locator('[data-ax-add="text"]').click()
    expect(page.locator('#scroll .ps-ax-text')).to_have_count(1)
    page.locator('[data-ax-field="text"]').fill('Alexandrite browser test')
    expect(page.locator('#scroll .ps-ax-text')).to_have_text('Alexandrite browser test')
    page.locator('[data-panel-section=Layout]').click()
    page.locator('[data-ax-variant="wide"]').click()
    page.locator('[data-ax-range="x"]').fill('30')
    page.locator('[data-ax-variant="base"]').click()
    assert page.locator('[data-ax-range="x"]').input_value() == '10'
    page.locator('[data-ax-variant="wide"]').click()
    assert page.locator('[data-ax-range="x"]').input_value() == '30'
    page.locator('[data-ax-mode="classic"]').click()
    expect(page.locator('#scroll .ps-ax-element')).to_have_count(1)
    text=page.locator('#scroll .ps-ax-text')
    expect(text).to_be_visible()
    expect(text).to_have_text('Alexandrite browser test')
    assert text.evaluate("el=>el.style.getPropertyValue('--ax-wide-x')")=='30cqw'
    assert page.locator('#scroll .nm').inner_text()==original
    page.locator('[data-ax-mode="alexandrite"]').click()
    expect(page.locator('#scroll .ps-ax-text')).to_have_text('Alexandrite browser test')
    page.locator('#save').click()
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('#scroll .ps-ax-text')).to_have_text('Alexandrite browser test')
    assert page.evaluate("PaperStishProject.open('editor').state.alexandrite.enabled") is True
    return True

def check_editor(page, label, check, results, base):
    check(label+' editor canvas visible',lambda:page.locator('#page').is_visible())
    def switch_portrait():
        expect(page.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-hero-male.webp$'))
        coach=page.locator('#coachx')
        if coach.is_visible():
            coach.click()
        page.locator('#scroll .hero').dblclick()
        female=page.get_by_role('button',name='Female avatar',exact=True)
        expect(female).to_be_visible()
        female.click()
        expect(page.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-hero-female.webp$'))
        assert page.locator('#scroll .hero img').evaluate("async img => { await img.decode(); return img.naturalWidth === 1280 && img.naturalHeight === 720 }")
        assert page.evaluate("PaperStishProject.open('editor').state.image").endswith('avatar-portrait-male.webp')
        page.locator('#save').click()
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-hero-female.webp$'))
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
        expect_charcoal(page.locator('#vsh .vbox'))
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
        page.locator('#sb [data-act=lico]').click()
        page.locator('[data-ix-action=library]').click()
        picker=page.locator('#icpk > .cpbox')
        expect(picker).to_be_visible()
        expect_charcoal(picker)
        expect_charcoal(picker.locator('.ps-sk-search'))
        expect(picker.locator('.ps-sk-tabs [data-ic-mode="all"]')).to_have_css('color','rgb(255, 255, 255)')
        first=picker.locator('.ps-sk-pack').first
        expect(first.locator('[data-ik]')).to_have_count(5)
        assert first.locator('.ps-sk-grid').evaluate("""el => {
          const tiles=[...el.children].map(x=>x.getBoundingClientRect());
          return tiles.length===5 && tiles.every(r=>Math.abs(r.top-tiles[0].top)<1)
        }""")
        expect(first.locator('[data-ik]').first).to_have_css('color','rgb(255, 255, 255)')
        expect(first.locator('[data-ik] svg').first).to_have_css('stroke','rgb(255, 255, 255)')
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
        page.locator('[data-ix-action=done]').click()
        page.locator('#sb [data-f="url"]').first.fill(base+'/auth.html')
        page.locator('#save').click(timeout=5000)
        page.locator('#tb [data-tab="links"]').click(timeout=5000)
        page.locator('#sb [data-edit-link]').first.click()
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
            page.locator('#sb [data-edit-link]').first.click()
            field=page.locator('#sb [data-f="label"]').first
            field.fill('Unsaved sample')
            page.locator('#back').click()
            dialog=page.locator('#psLeaveNotice')
            expect(dialog).to_be_visible()
            expect_charcoal(dialog)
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
            page.locator('#sb [data-edit-link]').first.click()
            page.locator('#sb [data-f="label"]').first.fill('QA saved on exit')
            page.locator('#back').click()
            page.locator('#psLeaveNotice [data-leave="save"]').click()
            page.wait_for_url(lambda url: url.rstrip('/') in [base.rstrip('/'),base.rstrip('/')+'/home'])
            page.goto(base+'/profile-editor.html',wait_until='domcontentloaded')
            expect(page.locator('#scroll')).to_contain_text('QA saved on exit')
            page.locator('#tb [data-tab="links"]').click()
            page.locator('#sb [data-edit-link]').first.click()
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
        ctx=browser.new_context(viewport={'width':390,'height':844},reduced_motion='no-preference')
        ctx.set_default_timeout(8000)
        mobile=browser.new_context(viewport={'width':390,'height':844},has_touch=browser_name=='chromium',reduced_motion='reduce')
        mobile.set_default_timeout(7000)
        check('Canvas single tap selects and double tap edits',lambda:check_canvas_taps(mobile.new_page(),base,browser_name))
        check('Classic sticker drag, pinch, rotate, lock, undo and save',lambda:check_classic_sticker_gestures(mobile.new_page(),base,browser_name))
        check('Alexandrite drag and resize with Layout and Links dismissed',lambda:check_closed_alexandrite(mobile.new_page(),base,browser_name))
        mobile.close()
        for width,height in [(320,720),(390,844),(1440,900)]:
            focused=browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce')
            focused.set_default_timeout(6500)
            check(f'Focused panels {width}',lambda:check_panels(focused.new_page(),base,out,width))
            check(f'Icon and photo editor {width}',lambda:check_icon_studio(focused.new_page(),base,out,width))
            focused.close()
        shared_page=ctx.new_page()
        check('Classic shared items, save, reload, preview and publish snapshot',lambda:check_shared_modes(shared_page,base,out))
        shared_page.close()
        turn_page=ctx.new_page()
        check('Bookshelf 620ms cover, synchronized slide and rapid retarget',lambda:check_shelf_turn(turn_page,base,out))
        ctx.close()
        for width,height in [(320,720),(360,800),(390,844),(1440,900)]:
            ctx=browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce')
            ctx.set_default_timeout(5000)
            links_page=ctx.new_page()
            check(f'One link at a time {width}x{height}',lambda:check_link_focus(links_page,base,out,width))
            ctx.close()
            ctx=browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce')
            ctx.set_default_timeout(5000)
            delete_page=ctx.new_page()
            check(f'Selection delete {width}x{height} toolbar, undo and persistence',lambda:check_delete_selection(delete_page,base,out))
            ctx.close()
            ctx=browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce')
            ctx.set_default_timeout(5000)
            pages_check=ctx.new_page()
            check(f'Full-size shelf {width}x{height} snaps and reveals selected covers',lambda:check_shelf_swipe(pages_check,base,out))
            ctx.close()
            ctx=browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce')
            ctx.set_default_timeout(5000)
            shelf_page=ctx.new_page()
            check(f'Favorite bookshelf {width}x{height} covers, switching, undo and save',lambda:check_shelf(shelf_page,base,out))
            ctx.close()
            ctx=browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce')
            ctx.set_default_timeout(5000)
            objects=ctx.new_page()
            check(f'Alexandrite objects {width}x{height} art, placement and interactions',lambda:check_objects(objects,base,out))
            ctx.close()
            ctx=browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce')
            ctx.set_default_timeout(5000)
            axpage=ctx.new_page()
            check(f'Alexandrite {width}x{height} non-destructive switch and persisted element',lambda:check_alexandrite(axpage,base,out))
            ctx.close()
            ctx=browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce')
            ctx.set_default_timeout(5000)
            library=ctx.new_page()
            if width in (360,1440):
                library.emulate_media(reduced_motion='no-preference')
            check(f'Content library {width}x{height} empty, create, preview, edit and delete',lambda:check_content_library(library,base,out))
            ctx.close()
            ctx=browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce')
            ctx.set_default_timeout(5000)
            photos=ctx.new_page()
            check(f'Photo layouts {width}x{height} avatar, upload and preview',lambda:check_photo_layouts(photos,base,out))
            ctx.close()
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
