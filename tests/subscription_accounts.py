"""Exercise the account view without using a real session or opening checkout."""
import os
from playwright.sync_api import sync_playwright,expect
from browser_audit import serve_build

def run():
    with sync_playwright() as pw, serve_build() as base:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None)
        page=browser.new_page(viewport={'width':360,'height':740})
        page.route('https://**',lambda route:route.abort())
        page.goto(base+'/index.html')
        page.locator('[data-nav="Account"]:visible').first.click()
        page.evaluate("""()=>{
           window.paperStishConfig={url:location.origin,key:'test'};
           window.PaperStishCloud={owner:'test',auth:{getSession:async()=>({data:{session:{user:{id:'test'},access_token:'test'}}})}};
        }""")
        payload={'status':'free','plan':'Free','payments':[]}
        endpoint='**/rest/v1/rpc/billing_overview'
        def read(route):
            assert route.request.method=='POST'
            assert route.request.post_data_json=={}
            assert route.request.headers['authorization']=='Bearer test'
            route.fulfill(json=payload)
        page.route(endpoint,read)
        page.get_by_role('button',name='Subscription Information',exact=True).click()
        info=page.locator('.ps-billing-info')
        expect(info).to_contain_text('You’re on Free')
        expect(info).to_contain_text('No payments yet')
        expect(info.locator('dd')).to_have_text(['Free','Active','—','—'])
        page.route(endpoint,lambda r:r.fulfill(status=503),times=1)
        page.evaluate('psSubscriptionInfo()')
        expect(info.get_by_role('alert')).to_be_visible()
        expect(info).not_to_contain_text('Free')
        payload.update(plan='Plus',status='ending',period_end='2030-03-19T12:00:00Z',
            verified_at='2030-03-09T12:00:00Z',payments=[dict(status='paid',amount_paise=528000,paid_at='2029-03-19T12:00:00Z')])
        page.get_by_role('button',name='Try again').click()
        expect(info).to_contain_text('Access ends on')
        expect(info).to_contain_text('₹5,280.00')
        expect(info).not_to_contain_text('No payments yet')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.get_by_role('button',name='View plans').click()
        frame=page.frame_locator('#ps-subscription-dialog iframe')
        expect(frame.locator('#btn-subscribe-pro')).to_have_text('Current Plan (Plus)')
        expect(frame.locator('#ps-preloader')).to_be_hidden(timeout=5500)
        frame.locator('#btn-close-upgrade').click()
        expect(info).to_contain_text('You’re on Plus')
        payload.update(plan=None,status='unconfirmed')
        page.evaluate('psSubscriptionInfo()')
        expect(info).to_contain_text('Renewal unconfirmed')
        expect(info).not_to_contain_text('You’re on')
        page.evaluate("window.PaperStishCloud.owner='other'")
        page.evaluate('psSubscriptionInfo()')
        expect(info.get_by_role('alert')).to_be_visible()
        browser.close()
        print('Account display, recovery, payment history and session change passed')

if __name__=='__main__':
    run()
