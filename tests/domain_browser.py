"""Domain panel regression tests with simulated authentication and DNS responses."""
import os
from playwright.sync_api import sync_playwright, expect
from browser_audit import serve_build

def run(browser,base,width):
    page=browser.new_page(viewport={'width':width,'height':800})
    page.set_default_timeout(6500)
    page.route('https://**',lambda route:route.abort())
    domain=None
    errors=[]
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    def api(route):
        nonlocal domain
        req=route.request.post_data_json
        assert req['profile']=='example-profile'
        assert route.request.headers['authorization']=='Bearer example'
        if req['action']=='start':
            if req.get('root'):
                assert req['hostname']=='example.com'
                domain=dict(hostname='example.com',id='root',username='profile',state='pending',delivery='rewrite',
                            txtName='_paperstish.example.com',txtValue='paperstish=12345678-1234-1234-1234-123456789012',
                            target='https://paperstish.online/api/domains/root/321a0a00-0000-4000-8000-000000000001')
                return route.fulfill(json={'domain':domain})
            assert req['hostname']=='www.example.com'
            domain=dict(hostname=req['hostname'],id='test',username='profile',state='pending',
                        txtName='_paperstish.www.example.com',txtValue='paperstish=12345678-1234-1234-1234-123456789012',
                        target='paperstish-domains.pages.dev')
        if req['action']=='check':
            domain['state']='reserved' if domain['state']=='pending' else 'connected'
        if req['action']=='disconnect':
            domain=None
        route.fulfill(json={'domain':domain})
    page.route('**/api/domains',api)
    page.goto(base+'/index.html')
    page.locator('[data-nav="Account"]:visible').first.click()
    page.evaluate("""()=>{window.PaperStishCloud={owner:'demo',profileId:'example-profile',
      auth:{getSession:async()=>({data:{session:{user:{id:'demo'},access_token:'example'}}})}}}""")
    page.locator('[data-ps-page="domain"]:visible').first.click()
    panel=page.locator('[data-domain-panel]')
    field=page.get_by_label('Domain name')
    field.fill('bad/path')
    panel.get_by_text('Continue').click()
    expect(panel.get_by_role('alert')).to_contain_text('valid domain')
    field.fill('https://Example.com/')
    panel.get_by_text('Continue').click()
    expect(panel).to_contain_text('_paperstish.www.example.com')
    panel.get_by_role('button',name='Verify ownership').click()
    expect(panel).to_contain_text('paperstish-domains.pages.dev')
    assert panel.evaluate('(p)=>p.scrollWidth<=p.clientWidth+1')
    panel.get_by_role('button',name='Check DNS and HTTPS').click()
    expect(panel.get_by_role('link')).to_have_attribute('href','https://www.example.com/')
    expect(panel).to_contain_text('Forward example.com')
    page.on('dialog',lambda d:d.accept())
    panel.get_by_text('Disconnect domain').click()
    expect(field).to_be_visible()
    panel.get_by_role('button',name='Root domain').click()
    field.fill('www.example.com')
    panel.get_by_text('Continue').click()
    expect(panel.get_by_role('alert')).to_contain_text('Remove www')
    field.fill('https://Example.com/')
    panel.get_by_text('Continue').click()
    expect(panel).to_contain_text('_paperstish.example.com')
    panel.get_by_role('button',name='Verify ownership').click()
    expect(panel).to_contain_text('https://paperstish.online/api/domains/root/')
    expect(panel).not_to_contain_text('CNAME')
    panel.get_by_text('Set up on Vercel').click()
    assert panel.evaluate('(p)=>p.scrollWidth<=p.clientWidth+1')
    panel.get_by_role('button',name='Check rewrite and HTTPS').click()
    expect(panel.get_by_role('link')).to_have_attribute('href','https://example.com/')
    panel.get_by_text('Disconnect domain').click()
    expect(field).to_be_visible()
    assert not errors,errors
    print(width,'passed')
    page.close()

if __name__=='__main__':
    with sync_playwright() as p,serve_build() as base:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None)
        for width in [320,390,768,1440]:
            run(browser,base,width)
        browser.close()
