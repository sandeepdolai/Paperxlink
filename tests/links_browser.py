"""Exercise link management with isolated drafts, no external traffic."""
from browser_audit import serve_build
from playwright.sync_api import sync_playwright,expect
from browser_audit import check_concurrent_save
import os

def run(browser,base,w,h):
    ctx=browser.new_context(viewport=dict(width=w,height=h),is_mobile=w<1000,has_touch=True,reduced_motion='reduce')
    ctx.route('https://**',lambda r:r.abort())
    pg=ctx.new_page()
    pg.set_default_timeout(3200)
    errors=[]
    pg.on('pageerror',lambda e:errors.append(str(e)))
    f=pg.locator
    def click(key):
        f('[data-lm="'+key+'"]:visible').first.click()
    def add(url):
        f('[name=newlink]').fill(url)
        f('.lm-compose button').click()
    def start():
        f('[data-nav="My Page"]:visible').first.click()
        f('#myPageView [data-open="links"]:visible').first.click()
        expect(f('.lm')).to_be_visible()
    def screenshot(key):
        if os.environ.get('LINK_SHOTS'):
            pg.screenshot(path='/tmp/links-'+str(w)+key+'.png')
        assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    pg.goto(base+'/index.html')
    start()
    screenshot('empty')
    add('javascript:bad')
    expect(f('.lm-msg')).to_contain_text('Paste a website')
    add('youtube.com/@paperstish')
    expect(f('.lm-copy strong')).to_have_text('YouTube')
    add('https://open.spotify.com/album/demo')
    add('instagram.com/paperstish')
    expect(f('.lm-card')).to_have_count(3)
    screenshot('list')
    pg.goto(base+'/profile-editor.html')
    f('#tb [data-tab="links"]').click()
    f('[data-edit-link]').first.click()
    f('#sb [data-act=lico]').first.click()
    expect(f('#icpk')).to_be_visible()
    f('[data-link-icon=instagram]').click()
    expect(f('[data-link-icon=instagram]')).to_have_attribute('aria-pressed','true')
    f('[data-link-icon=""]').click()
    f('#icq').fill('launch')
    f('[data-ic-star=rocket]').click()
    f('[data-ik=rocket]').click()
    f('#icx').click()
    f('[data-link-section=Layout]').click()
    for layout in ['compact','classic','cover','featured']:
        control=f('#sb [data-act=lfeat][data-v='+layout+']')
        control.click()
        expect(control).to_have_attribute('aria-pressed','true')
    f('#sb [data-act=lfeat][data-v=classic]').scroll_into_view_if_needed()
    screenshot('layouts')
    with pg.expect_file_chooser() as picker:
        f('[data-act=lthumb]').click()
    picker.value.set_files('assets/images/avatar-portrait-male.webp')
    expect(f('#scroll .pl.feat img.th')).to_have_count(1)
    if f('#sx').is_visible():
        f('#sx').click()
    f('#save').click()
    pg.wait_for_function("PaperStishProject.open('editor').state.links[0].thumb")
    design=pg.evaluate("PaperStishProject.open('editor').state.links[0]")
    assert design['ik']=='rocket' and design['feat'] and design['thumb']
    pg.goto(base+'/index.html')
    start()
    f('[data-ref-link="0"]').click()
    expect(f('.lm-form [data-lm=library],.lm-form [data-layout],.lm-form input[type=file],.lm-form [data-lm=upload],.lm-form [data-lm=remove]')).to_have_count(0)
    expect(f('.lm-form input')).to_have_count(4)
    f('#refLabel').fill('Watch my new video')
    f('#refUrl').fill('https://youtube.com/@paperstish2')
    f('.lm-form summary').click()
    screenshot('edit')
    click('save')
    expect(f('.lm-form')).to_have_count(0)
    updated=pg.evaluate("PaperStishProject.open('editor').state.links[0]")
    assert updated=={**design,'label':'Watch my new video','url':'https://youtube.com/@paperstish2'}
    click('preview')
    expect(f('#fullPreview .public-link')).to_have_count(3)
    expect(f('#fullPreview .ps-featured img')).to_have_count(1)
    expect(f('#fullPreview .ps-featured .pic svg')).to_have_count(1)
    assert pg.evaluate("PaperStishProject.open('editor').state.starredIcons.includes('rocket')")
    expect(f('#fullPreview .public-link').first).to_have_attribute('href','https://youtube.com/@paperstish2')
    f('[data-action=close-preview]').click()
    click('down')
    expect(f('.lm-copy strong').first).to_have_text('Spotify')
    click('toggle')
    expect(f('.lm-toggle').first).to_have_attribute('aria-checked','false')
    click('copy')
    expect(f('.lm-card')).to_have_count(4)
    click('archive')
    expect(f('.lm-card')).to_have_count(3)
    click('archive-tab')
    expect(f('.lm-card')).to_have_count(1)
    click('restore')
    click('archive-tab')
    f('[data-action=close]:visible').first.click()
    pg.reload()
    start()
    expect(f('.lm-card')).to_have_count(4)
    assert pg.evaluate("PaperStishProject.open('editor').state.links.some(x=>x.feat && x.thumb && x.label==='Watch my new video')")
    f('[data-link-tab=gallery]').click()
    expect(f('.ref-contentgrid')).to_be_visible()
    f('[data-link-tab=links]').click()
    expect(f('.lm-card')).to_have_count(4)
    assert not errors,errors
    ctx.close()
    print('PASS',w,h,flush=True)

def check_saves(browser,base):
    context=browser.new_context(viewport={'width':1280,'height':860})
    context.route('https://**',lambda r:r.abort())
    p=context.new_page()
    f=p.locator
    p.set_default_timeout(5000)
    errors=[]
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.goto(base+'/index.html')
    p.evaluate("""()=>{
      window.paperStishConfig={url:location.origin,cleanRoutes:true};
      window.PaperStishCloud={owner:'test',analytics:async()=>({links:[{key:'link:123',count:7}]}),publication:{status:async()=>null}};
      PaperStishProject.connect(null,async(rev,doc)=>{
       document.body.inert=true;
       await new Promise(r=>setTimeout(r,120));
       document.body.inert=false;
       if(window.fail)throw Error('Could not save');
       window.saved=doc;
       return rev+1
      })
    }""")
    f('[data-nav="My Page"]:visible').first.click()
    f('#myPageView [data-open="links"]:visible').first.click()
    f('[name=newlink]').fill('test@example.com')
    f('.lm-compose button').click()
    expect(f('.lm-card')).to_have_count(1)
    expect(f('.lm-preview .public-link')).to_have_attribute('href','mailto:test@example.com')
    f('.lm-edit').click()
    f('#refLabel').fill('Contact me')
    expect(f('.lm-preview .public-link')).to_contain_text('Contact me')
    p.wait_for_function("window.saved.editor.links[0].label==='Contact me'")
    expect(f('#refLabel')).to_be_focused()
    p.evaluate('window.fail=true')
    f('#refLabel').fill('Please retry')
    f('[data-lm=save]').click()
    expect(f('.lm-error')).to_contain_text('Could not save')
    assert p.evaluate("window.saved.editor.links[0].label")== 'Contact me'
    p.evaluate('window.fail=false')
    f('[data-lm=save]').click()
    expect(f('.lm-form')).to_have_count(0)
    assert p.evaluate("window.saved.editor.links[0].label")== 'Please retry'
    p.route('**/api/link-info?*',lambda r:r.fulfill(json={'title':'New release'}))
    f('[name=newlink]').fill('youtu.be/abcdefghijk')
    f('.lm-compose button').click()
    expect(f('.lm-copy strong').last).to_have_text('New release')
    f('.lm-drag').last.drag_to(f('.lm-drag').first)
    expect(f('.lm-copy strong').first).to_have_text('New release')
    f('.lm-edit').first.click()
    f('summary:visible').first.click()
    f('[name=from]').fill('2099-01-01T00:00')
    f('[data-lm=save]').click()
    expect(f('.lm-meta').first).to_contain_text('Scheduled')
    expect(f('.lm-preview .public-link')).to_have_count(1)
    f('[data-link-tab=more]').click()
    f('.card-action[data-ref-content=Text]').first.click()
    f('#refLabel').fill('News')
    f('#refUrl').fill('New show this week')
    f('[data-ref=save-detail]').click()
    expect(f('.ref-contentgrid')).to_be_visible()
    assert p.evaluate("window.saved.editor.links.length===2&&window.saved.dashboard.content.length===1")
    assert not errors,errors
    context.close()
    print('PASS delayed write, failure/retry, metadata, drag, visibility',flush=True)

def check_publication(browser,base):
    context=browser.new_context()
    context.route('https://**',lambda r:r.abort())
    p=context.new_page()
    p.set_default_timeout(4000)
    f=p.locator
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(base+'/index.html')
    p.evaluate("""()=>{
      const {state,revision}=PaperStishProject.open('editor');
      state.set.slug='sample';
      state.links=[{id:123,url:'https://example.org',label:'Live',type:'website',bg:'#acde22',psLayout:'cover',ik:'rocket',feat:true},
       {id:124,url:'https://example.com',label:'Future',type:'website',from:'2099-01-01T00:00'},
       {id:125,url:'https://example.net',label:'Private',type:'website',hide:true,from:'2099-01-01T00:00'},
       {id:126,url:'',label:'Incomplete',type:'website'},
       {id:127,url:'https://example.org',label:'Ended',type:'website',to:'2020-01-01T00:00'}];
      PaperStishProject.save('editor',state,revision);
    }""")
    p.reload()
    p.evaluate("""()=>{
      window.PaperStishCloud={owner:'test',analytics:async()=>({links:[{key:'link:123',count:7}]}),publication:{status:async()=>null}};
      window.paperStishConfig={url:location.origin}
    }""")
    f('[data-nav="My Page"]:visible').first.click()
    f('#myPageView [data-open="links"]:visible').first.click()
    expect(f('.lm-meta').first).to_contain_text('7 clicks')
    f('[name=newlink]').fill('new.example.com')
    f('.lm-compose button').click()
    expect(f('.lm-card')).to_have_count(6)
    assert p.evaluate("PaperStishProject.open('editor').state.links[0].bg")== '#acde22'
    p.goto(base+'/profile-editor.html')
    assert check_concurrent_save(p,base)
    p.add_init_script("""window.paperStishConfig={url:location.origin,cleanRoutes:true};
     window.PaperStishCloud={owner:'test',publication:{status:async()=>null,publish:async(rev,snapshot)=>{window.result=snapshot;return 'sample'}}}""")
    p.on('dialog',lambda d:d.accept())
    p.goto(base+'/profile-editor.html?publish=1')
    p.get_by_role('button',name='Publish profile',exact=True).click()
    p.wait_for_function('!!window.result')
    html=p.evaluate('window.result.markup')
    assert 'Saved from the dashboard' in html and 'Future' in html and 'new.example.com' in html
    assert '<!--ps-time--><!--window:' in html and html.count('<!--ps-time-->')==2
    assert 'ps-clock-' not in html
    start=p.evaluate("Date.parse('2099-01-01T00:00')")
    assert f'<!--window:{start}:8640000000000000-->' in html
    assert '175px' in html
    assert 'Private' not in html and 'Incomplete' not in html and 'Ended' not in html
    assert p.evaluate("PaperStishProject.open('editor').state.links[1].from")== '2099-01-01T00:00'
    assert not errors,errors
    context.close()
    print('PASS click counts, incomplete row, snapshot windows, private data exclusion',flush=True)

def check_creator_time(browser,base):
    # Save a link in one device zone, then publish the identical draft in two others.
    for zone,when,using_editor in [
        ('Asia/Kolkata','2099-01-14T03:30Z',False),
        ('America/New_York','2099-01-14T14:00Z',True),
        ('Asia/Tokyo','2099-01-14T00:00Z',False),
    ]:
        ctx=browser.new_context(timezone_id=zone)
        ctx.route('https://**',lambda r:r.abort())
        p=ctx.new_page()
        p.set_default_timeout(4500)
        f=p.locator
        p.goto(base+'/index.html')
        p.evaluate("""()=>{
          const {state,revision}=PaperStishProject.open('editor');
          state.set.slug='sample';
          state.links=[{id:131,url:'https://example.org',label:'Launch',type:'website'}];
          PaperStishProject.save('editor',state,revision);
        }""")
        if using_editor:
            p.goto(base+'/profile-editor.html')
            f('#tb [data-tab="links"]').click()
            f('[data-edit-link]').first.click()
            f('[data-link-section=More]').click()
            f('[data-f=from]').fill('2099-01-14T09:00')
            f('[data-f=to]').fill('2099-01-14T10:00')
            f('#save').click()
        else:
            p.reload()
            f('[data-nav="My Page"]:visible').first.click()
            f('#myPageView [data-open="links"]:visible').first.click()
            f('.lm-edit').click()
            f('.lm-form summary').click()
            f('[name=from]').fill('2099-01-14T09:00')
            f('[name=to]').fill('2099-01-14T10:00')
            f('[data-lm=save]').click()
        p.wait_for_function("PaperStishProject.open('editor').state.links[0].to==='2099-01-14T10:00'")
        actual=p.evaluate("Intl.DateTimeFormat().resolvedOptions().timeZone")
        assert p.evaluate("PaperStishProject.open('editor').state.links[0].psTimeZone")==actual
        start=p.evaluate("d=>Date.parse(d)",when)
        state=ctx.storage_state()
        ctx.close()
        for other in ['Europe/London','Pacific/Honolulu']:
            ctx=browser.new_context(timezone_id=other,storage_state=state)
            ctx.route('https://**',lambda r:r.abort())
            p=ctx.new_page()
            p.set_default_timeout(4500)
            p.add_init_script("""window.paperStishConfig={url:location.origin,cleanRoutes:true};
              window.PaperStishCloud={owner:'test',publication:{status:async()=>null,publish:async(rev,snapshot)=>{window.result=snapshot;return 'sample'}}}""")
            prompts=[]
            def confirm(d):
                prompts.append(d.message)
                d.accept()
            p.on('dialog',confirm)
            p.goto(base+'/profile-editor.html?publish=1')
            p.get_by_role('button',name='Publish profile',exact=True).click()
            p.wait_for_function('!!window.result')
            html=p.evaluate('window.result.markup')
            assert f'<!--window:{start}:{start+3600000}-->' in html, (zone,other)
            assert 'ps-clock-' not in html
            assert actual.replace('_',' ') in prompts[0]
            ctx.close()
        print('PASS creator time',zone,when,'same release from London and Honolulu',flush=True)

if __name__=='__main__':
    with sync_playwright() as p,serve_build() as base:
        b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None,args=['--no-sandbox'])
        check_creator_time(b,base)
        check_saves(b,base)
        check_publication(b,base)
        for w,h in [(390,844),(980,1150),(1440,900),(320,650)]:
            run(b,base,w,h)
