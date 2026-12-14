"""Browser integration checks against a disposable local Supabase stack."""

import csv
import hashlib
import json
import os
import re
import secrets
import subprocess
import time
from urllib.error import HTTPError
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from uuid import UUID, uuid4

from playwright.sync_api import expect, sync_playwright
from browser_audit import ROOT, serve_build


def api(url, payload=None, headers=None):
    data = None if payload is None else json.dumps(payload).encode()
    request = Request(url, data=data, headers={'Content-Type':'application/json', **(headers or {})})
    with urlopen(request, timeout=10) as response:
        return json.load(response)


def mail_code(mail, address):
    for _ in range(30):
        for item in api(mail + '/api/v1/messages')['messages']:
            if any(to['Address'] == address for to in item['To']):
                message = api(mail + '/api/v1/message/' + item['ID'])
                match = re.search(r'\b[0-9]{6}\b', message['Text'] or message['HTML'])
                if match:
                    return match.group()
        time.sleep(1)
    raise RuntimeError('No matching email code arrived in the local test inbox')


def login(page, base, email, password):
    page.goto(base + '/auth.html')
    page.get_by_role('button', name='Log in', exact=True).click()
    page.get_by_role('textbox', name='Email address').fill(email)
    page.get_by_label('Password', exact=True).fill(password)
    page.get_by_role('button', name='Log in →').click()
    expect(page.locator('#homeAddress')).to_have_text('Private cloud draft')


def sign_out(page, base):
    page.locator('[data-open="account"]:visible').first.click()
    page.locator('[data-ps-page="signout"]').click()
    expect(page).to_have_url(base + '/auth.html')


def verify_code(page, mail, email):
    field = page.get_by_label('Email code')
    expect(field).to_be_visible()
    field.fill(mail_code(mail, email))
    page.get_by_role('button', name='Continue', exact=True).click()


def edit_name(page, base, name):
    page.goto(base + '/profile-editor.html')
    coach = page.locator('#coachx')
    if coach.is_visible():
        coach.click()
    page.locator('#scroll .nm').click()
    page.locator('#inm').fill(name)


def verify_cleanup(page, base, user_id, read_row, original_avatar):
    # Age only this disposable test account's files so the 24-hour upload grace period elapses.
    subprocess.run(
        ['docker', 'exec', '-i', 'supabase_db_paperstish', 'psql', '-U', 'postgres', '-d', 'postgres',
         '-v', 'ON_ERROR_STOP=1', '-v', 'owner=' + str(UUID(user_id))],
        input="update storage.objects set created_at = now() - interval '2 days' "
              "where bucket_id = 'draft-assets' and split_part(name, '/', 1) = :'owner';",
        text=True, check=True, capture_output=True)
    with page.expect_response(lambda r: r.url.endswith('/rpc/retire_unused_draft_assets')) as sweep:
        edit_name(page, base, 'Saved on device one')
    assert sweep.value.ok and sweep.value.json() == []

    def upload_avatar(filename):
        field = page.locator('#f1')
        field.set_input_files(ROOT / 'assets/images' / filename)
        page.wait_for_function("document.getElementById('f1').files.length === 0")
        page.locator('#save').click()
        expect(page.locator('#toast')).to_have_text('Saved')

    with page.expect_response(lambda r: r.request.method == 'DELETE' and
                              r.url.endswith('/object/draft-assets')) as deletion:
        upload_avatar('dashboard-2.jpg')
    response = deletion.value
    assert response.ok and [obj['name'] for obj in response.json()] == [user_id + '/' + original_avatar[9:]]
    assert read_row()['document']['dashboard']['avatar'] != original_avatar

    upload_avatar('dashboard-1.jpg')
    expected = original_avatar.removesuffix('.jpg') + '.1.jpg'
    for _ in range(20):
        if read_row()['document']['dashboard']['avatar'] == expected:
            break
        time.sleep(0.2)
    assert read_row()['document']['dashboard']['avatar'] == expected
    page.reload()
    expect(page.locator('#scroll .nm')).to_have_text('Saved on device one')
    assert page.evaluate("PaperStishProject.open('editor').state.image.startsWith('data:image/jpeg;base64,')")
    page.wait_for_function("Array.from(document.fonts).some(f => f.family === 'UserFont' && f.status === 'loaded')")


def main():
    config = json.loads(subprocess.check_output(['supabase','status','-o','json'], text=True))
    endpoint = config['API_URL'].rstrip('/')
    mail = (config.get('MAILPIT_URL') or config.get('INBUCKET_URL') or 'http://127.0.0.1:54324').rstrip('/')
    if any(urlparse(url).hostname not in {'localhost','127.0.0.1'} for url in [endpoint,mail]):
        raise RuntimeError('Cloud integration tests require a disposable local Supabase stack')
    public_key = config.get('ANON_KEY') or config['PUBLISHABLE_KEY']
    secret = config.get('SERVICE_ROLE_KEY') or config['SECRET_KEY']
    env = {**os.environ, 'PAPERSTISH_SUPABASE_URL': endpoint, 'PAPERSTISH_SUPABASE_PUBLIC_KEY': public_key}
    subprocess.run(['npm','test'], cwd=ROOT, env=env, check=True)
    password = secrets.token_urlsafe(20)
    owner, other, signup = [f'qa-{uuid4().hex}@example.com' for _ in range(3)]
    for email in [owner, other]:
        api(endpoint + '/auth/v1/admin/users', {'email':email,'password':password,'email_confirm':True},
            {'apikey': secret, 'Authorization':'Bearer '+secret})

    with serve_build() as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        first, second, third = [browser.new_context() for _ in range(3)]
        a, b, c = [ctx.new_page() for ctx in (first, second, third)]
        a.goto(base + '/index.html')
        expect(a).to_have_url(base + '/auth.html')
        a.goto(base + '/auth.html?error=access_denied')
        expect(a.locator('#message')).to_contain_text('Sign-in was canceled')
        expect(a).to_have_url(base + '/auth.html')
        # Both providers are disabled in the disposable stack. Email remains available.
        for provider in ['Google', 'Apple']:
            a.get_by_role('button', name=provider, exact=True).click()
            expect(a.locator('#message')).to_contain_text(provider + ' sign-in is unavailable')
        login(a, base, owner, password)
        # Reopen in a new browser context with only persisted browser storage,
        # not the old tab's sessionStorage or JavaScript memory.
        reopened = browser.new_context(storage_state=first.storage_state())
        reopened_page = reopened.new_page()
        reopened_page.goto(base + '/index.html')
        expect(reopened_page.locator('#homeAddress')).to_have_text('Private cloud draft')
        reopened_page.goto(base + '/profile-editor.html')
        expect(reopened_page.locator('#page')).to_be_visible()
        reopened_page.goto(base + '/auth.html')
        expect(reopened_page).to_have_url(base + '/index.html')
        expect(reopened_page.locator('#homeAddress')).to_have_text('Private cloud draft')
        reopened.close()
        a.reload()
        expect(a.locator('#homeAddress')).to_have_text('Private cloud draft')
        # Opening the editor may read its saved state; edits must not write it.
        edit_writes = []
        def observe_edit_write(request):
            if request.method in ('POST', 'PUT', 'PATCH', 'DELETE') and (
                    '/storage/v1/object/draft-assets/' in request.url or
                    '/rest/v1/rpc/save_profile_draft' in request.url or
                    '/rest/v1/rpc/save_additional_profile' in request.url):
                edit_writes.append(request.url)
        a.on('request', observe_edit_write)
        edit_name(a, base, 'First cloud save')
        font = ROOT / 'assets/fonts/manrope-variable.woff2'
        a.locator('#f1').set_input_files(ROOT / 'assets/images/dashboard-1.jpg')
        a.wait_for_function("document.getElementById('f1').files.length === 0")
        a.locator('#f5').set_input_files(font)
        a.wait_for_function("Array.from(document.fonts).some(f => f.family === 'UserFont' && f.status === 'loaded')")
        # Sticker library stays inside the live editor; built-ins and uploads are staged locally.
        a.locator('[data-tab="stickers"]').click()
        expect(a.locator('#sheet')).to_have_class(re.compile('ps-sticker-sheet'))
        expect(a.locator('#page')).to_be_visible()
        a.get_by_role('searchbox', name='Search stickers').fill('Liquid heart')
        a.get_by_role('button', name='Star Liquid heart', exact=True).click()
        a.get_by_role('button', name='Starred', exact=True).click()
        a.get_by_role('button', name='Add Liquid heart', exact=True).click()
        expect(a.locator('#scroll .ps-sticker')).to_have_count(1)
        a.get_by_role('button', name='Duplicate', exact=True).click()
        expect(a.locator('#scroll .ps-sticker')).to_have_count(2)
        a.get_by_role('button', name='Delete', exact=True).click()
        expect(a.locator('#scroll .ps-sticker')).to_have_count(1)
        a.get_by_role('button', name='‹ Library', exact=True).click()
        a.locator('input[type=file][accept="image/png,image/jpeg,image/gif,image/webp"]').set_input_files(ROOT / 'assets/images/dashboard-3.jpg')
        expect(a.locator('#scroll .ps-sticker')).to_have_count(2)
        a.wait_for_timeout(700)
        assert not edit_writes, f'Cloud write before Save: {edit_writes}'
        a.locator('#save').click()
        expect(a.locator('#toast')).to_have_text('Saved')
        assert any('/storage/v1/object/draft-assets/' in u for u in edit_writes)
        assert any('/rest/v1/rpc/save_profile_draft' in u for u in edit_writes)
        a.remove_listener('request', observe_edit_write)
        user_id = a.evaluate('PaperStishCloud.owner')
        def read_owner_row():
            return api(endpoint + '/rest/v1/profile_drafts?select=document&owner_id=eq.' + user_id,
                       headers={'apikey': secret, 'Authorization': 'Bearer ' + secret})[0]
        draft = read_owner_row()['document']
        avatar = draft['dashboard']['avatar']
        assert avatar == draft['editor']['image']
        assert avatar == 'ps-asset:' + hashlib.sha256((ROOT / 'assets/images/dashboard-1.jpg').read_bytes()).hexdigest() + '.jpg'
        assert draft['editor']['cfont'] == 'ps-asset:' + hashlib.sha256(font.read_bytes()).hexdigest() + '.woff2'
        assert len(draft['editor']['stickers']) == 2
        assert draft['editor']['stickers'][0]['asset'] == 'heart'
        assert draft['editor']['stickers'][0]['src'] == ''
        assert draft['editor']['stickers'][1]['src'] == 'ps-asset:' + hashlib.sha256((ROOT / 'assets/images/dashboard-3.jpg').read_bytes()).hexdigest() + '.jpg'
        assert draft['editor']['starredStickers'] == ['heart']
        assert 'data:image/' not in json.dumps(draft)
        path = '/storage/v1/object/authenticated/draft-assets/' + user_id + '/' + avatar.removeprefix('ps-asset:')
        try:
            urlopen(Request(endpoint + path, headers={'apikey': public_key}), timeout=10)
        except HTTPError as err:
            assert err.code in (400, 401, 403, 404)
        else:
            raise AssertionError('An anonymous request could read a private avatar')
        login(b, base, owner, password)
        expect(b.locator('#homeName')).to_have_text('First cloud save')
        assert b.evaluate("PaperStishProject.open('dashboard').state.avatar.startsWith('data:image/jpeg;base64,')")
        edit_name(b, base, 'Older unsaved edit')
        expect(b.locator('#scroll .ps-sticker')).to_have_count(2)
        assert b.evaluate("PaperStishProject.open('editor').state.stickers[1].src.startsWith('data:image/jpeg;base64,')")
        b.wait_for_function("Array.from(document.fonts).some(f => f.family === 'UserFont' && f.status === 'loaded')")
        edit_name(a, base, 'Saved on device one')
        a.locator('#save').click()
        expect(a.locator('#toast')).to_have_text('Saved')
        b.locator('#save').click()
        dialog = b.get_by_role('dialog', name='Review changes')
        expect(dialog).to_contain_text('Saved on device one')
        dialog.get_by_role('button', name='Keep editing').click()
        expect(b.locator('#inm')).to_have_value('Older unsaved edit')
        b.locator('#save').click()
        expect(dialog).to_be_visible()
        edit_name(a, base, 'Newer change during review')
        a.locator('#save').click()
        expect(a.locator('#toast')).to_have_text('Saved')
        dialog.get_by_role('radio', name=re.compile('Saved version')).check()
        dialog.get_by_role('button', name='Apply choices').click()
        expect(b.locator('#toast')).to_contain_text('Another session saved again')
        expect(b.locator('#inm')).to_have_value('Older unsaved edit')
        b.locator('#save').click()
        expect(dialog).to_contain_text('Newer change during review')
        dialog.get_by_role('radio', name=re.compile('My edit')).check()
        with b.expect_navigation(wait_until='domcontentloaded'):
            dialog.get_by_role('button', name='Apply choices').click()
        expect(b.locator('#scroll .nm')).to_have_text('Older unsaved edit')
        assert read_owner_row()['document']['dashboard']['name'] == 'Older unsaved edit'

        # Independently edit the dashboard bio and editor name. Both must survive the second save.
        b.goto(base + '/index.html')
        b.locator('[data-nav="My Page"]:visible').first.click()
        b.locator('#idName').click()
        b.locator('[data-field="bio"]').fill('Bio from the dashboard')
        edit_name(a, base, 'Saved on device one')
        a.locator('#save').click()
        expect(a.locator('#toast')).to_have_text('Saved')
        b.locator('.pf-save').click()
        expect(b.locator('#homeName')).to_be_visible()
        expect(b.locator('#homeName')).to_have_text('Saved on device one')
        recovered = read_owner_row()['document']
        assert all(recovered[v]['bio'] == 'Bio from the dashboard' for v in ('dashboard', 'editor'))
        login(c, base, other, password)
        expect(c.locator('#homeName')).to_have_text('My page')
        status = c.evaluate('''async path => {
          const {data} = await PaperStishCloud.auth.getSession();
          const response = await fetch(paperStishConfig.url + path, {headers: {
            apikey: paperStishConfig.key, Authorization: 'Bearer ' + data.session.access_token
          }});
          return response.status;
        }''', path)
        assert status in (400, 401, 403, 404), f'Unexpected private asset response {status}'
        # Test the dashboard write path in the second account, then sign out.
        c.locator('[data-nav="My Page"]:visible').first.click()
        c.locator('#idName').click()
        expect(c.locator('[data-account-identity] dl')).to_contain_text(other)
        expect(c.locator('[data-account-identity] dl')).to_contain_text('Verified')
        c.locator('[data-field="name"]').fill('Separate account')
        c.get_by_role('button', name='Male avatar', exact=True).click()
        expect(c.get_by_role('button', name='Male avatar', exact=True)).to_have_attribute('aria-pressed','true')
        c.locator('.pf-save').click()
        expect(c.locator('#idName')).to_have_text('Separate account')
        c.reload()
        expect(c.locator('#homeName')).to_have_text('Separate account')
        expect(c.locator('#livePreview .p-avatar')).to_have_attribute('src',re.compile('avatar-portrait-male.webp
        c.goto(base + '/profile-editor.html')
        expect(c.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-male.webp$'))
        if c.locator('#coachx').is_visible():
            c.locator('#coachx').click()
        c.locator('#scroll .hero').click()
        c.get_by_role('button',name='Female avatar',exact=True).click()
        expect(c.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        other_id=c.evaluate('PaperStishCloud.owner')
        portrait_row=api(endpoint + '/rest/v1/profile_drafts?select=document&owner_id=eq.' + other_id,
                         headers={'apikey':secret,'Authorization':'Bearer '+secret})[0]['document']
        assert portrait_row['dashboard']['avatar'] == portrait_row['editor']['image'] == 'assets/images/avatar-portrait-female.webp'
        c.goto(base+'/index.html')
        expect(c.locator('#livePreview .p-avatar')).to_have_attribute('src',re.compile('avatar-portrait-female.webp
        expect(c.locator('#homeName')).to_have_text('Separate account')
        a.goto(base + '/index.html')
        expect(a.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        c.goto(base + '/profile-editor.html')
        expect(c).to_have_url(base + '/auth.html')
        c.get_by_label('Your email').fill(signup)
        c.get_by_role('button', name='Continue →', exact=True).click()
        verify_code(c, mail, signup)
        expect(c.locator('#homeName')).to_have_text('My page')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(other)
        c.get_by_role('button', name='Log in with an email code').click()
        verify_code(c, mail, other)
        expect(c.locator('#homeName')).to_have_text('Separate account')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(owner)
        c.get_by_role('button', name='Forgot password?').click()
        field = c.get_by_label('Email code')
        expect(field).to_be_visible()
        with c.expect_request(lambda req: '/auth/v1/verify' in req.url and req.method == 'POST') as verification:
            verify_code(c, mail, owner)
        assert verification.value.post_data_json['type'] == 'recovery'
        new_password = secrets.token_urlsafe(22)
        c.get_by_label('New password').fill(new_password)
        c.get_by_role('button', name='Continue', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        login(c, base, owner, new_password)
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        verify_cleanup(c, base, user_id, read_owner_row, avatar)
        # Verify creation and switching in the real account UI.
        c.goto(base + '/index.html')
        c.locator('[data-open="account"]:visible').first.click()
        expect(c.get_by_role('button', name='Connected Accounts')).to_have_count(0)
        c.get_by_role('button', name='Create New Profile', exact=True).click()
        c.get_by_label('Profile name').fill('Writing')
        c.get_by_label('Username').fill('writing-test')
        c.get_by_role('button', name='Create Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing', timeout=30000)
        created_id = c.evaluate('PaperStishCloud.profileId')
        assert created_id
        edit_name(c, base, 'Writing project')
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        c.goto(base + '/index.html')
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        expect(c.locator('[data-profile-select="default"]')).to_contain_text('Saved on device one')
        c.locator('[data-profile-select="default"]').click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        assert read_owner_row()['document']['dashboard']['name'] == 'Saved on device one'
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        c.locator(f'[data-profile-select="{created_id}"]').click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.reload()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        # Profile management: rename the private label, copy the draft, cancel
        # deletion, then remove only the copied profile.
        def profiles():
            c.locator('[data-open="account"]:visible').first.click()
            c.get_by_role('button', name='My Profiles', exact=True).click()

        profiles()
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Rename', exact=True).click()
        c.get_by_label('Profile label').fill('Writing archive')
        c.get_by_role('button', name='Rename Profile', exact=True).click()
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Duplicate', exact=True).click()
        c.get_by_label('Profile label').fill('Writing copy')
        c.get_by_role('button', name='Duplicate Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        expect(c.locator('#homeDashboard')).to_be_visible()
        copied_id = c.evaluate('PaperStishCloud.profileId')
        assert copied_id and copied_id != created_id
        copied = c.evaluate("PaperStishProject.open('dashboard').state")
        assert copied['username'] == '' and copied['domain'] == ''
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_contain_text('Writing copy')
        c.locator(f'[data-profile-menu="{copied_id}"]').click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Cancel', exact=True).click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_be_visible()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_have_count(0)
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator('[data-profile-menu="default"]').click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_have_count(0)
        browser.close()
    # Check the hosted root-domain build using the actual generated rewrite rules.
    subprocess.run(['npm','run','build'], cwd=ROOT, env={**env, 'PAPERSTISH_CLEAN_ROUTES':'1'}, check=True)
    with serve_build(clean_routes=True) as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={'width':390,'height':844}, reduced_motion='reduce')
        page.goto(base + '/index.html/editor')
        expect(page).to_have_url(base + '/login')
        page.get_by_role('textbox', name='Email address').fill(other)
        page.get_by_label('Password', exact=True).fill(password)
        page.get_by_role('button', name='Log in →').click()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.reload()
        expect(page.locator('#page')).to_be_visible()
        for route, selector in [('/home','#homeDashboard'),('/home/analytics','#analyticsView'),('/home/settings','#editor'),('/home/my-page','#myPageView')]:
            page.goto(base + route)
            expect(page.locator(selector)).to_be_visible()
            expect(page).to_have_url(base + route)
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.locator('nav [data-nav="My Page"]:visible').first.click()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.locator('nav [data-nav="Analytics"]:visible').first.click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        page.go_back()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.go_forward()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        # Verify protected Settings destinations in the root-domain build.
        settings = '/home/settings'
        settings_pages = [
            ('account','Account Details','Profile'),
            ('security','Security','Security'),
            ('subscription-info','Subscription Information','Subscription Information'),
            ('profiles','My Profiles','My Profiles'),
            ('create-profile','Create New Profile','Create New Profile'),
            ('domain','Custom Domain','Custom Domain'),
            ('qr-code','QR Code','QR Code'),
            ('embed','Embed','Embed'),
            ('appearance','Appearance','Appearance'),
            ('language','Language','Language'),
            ('support','Help & Support','Help & Support'),
            ('privacy','Privacy Policy','Privacy Policy'),
            ('terms','Terms of Service','Terms of Service'),
        ]
        for slug, label, title in settings_pages:
            page.goto(base + settings)
            expect(page.locator('#panelTitle')).to_have_text('Settings')
            key = {'account':'profile','qr-code':'qr'}.get(slug,slug)
            page.locator(f'button[data-ps-page="{key}"]').click()
            expect(page).to_have_url(base + settings + '/' + slug)
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page.locator('#mobileNav [data-nav="Account"]')).to_have_attribute('aria-current','page')
            page.reload()
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page).to_have_url(base + settings + '/' + slug)
        page.goto(base + settings)
        page.get_by_role('button',name='Security',exact=True).click()
        page.go_back()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(page.locator('#panelTitle')).to_have_text('Security')
        expect(page).to_have_url(base + settings + '/security')
        expect(page.locator('[data-security-info]')).to_contain_text('Signed in')
        expect(page.locator('[data-method-summary]')).to_have_text('Email and password')
        page.locator('[data-password-reset]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).to_be_visible()
        page.locator('[data-reset-cancel]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        expect(page.locator('[data-security-confirm]')).to_be_visible()
        page.locator('[data-security-cancel]').click()
        expect(page.locator('[data-security-confirm]')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        page.locator('[data-security-revoke]').click()
        expect(page.locator('[data-security-result]')).to_contain_text('Other sessions have been revoked')
        assert page.evaluate("async()=>!!(await PaperStishCloud.auth.getUser()).data.user")
        page.goto(base + settings)
        page.get_by_role('button',name='Subscription',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        modal=page.locator('#ps-subscription-dialog')
        frame=page.frame_locator('#ps-subscription-dialog iframe')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.go_back()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        expect(page).to_have_url(base + settings + '/subscription')
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.goto(base + settings + '/subscription-info')
        page.get_by_role('button',name='View plans',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings + '/subscription-info')
        expect(page.locator('#panelTitle')).to_have_text('Subscription Information')
        page.goto(base + settings + '/subscription/')
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings)
        # Warm reopen must render the previously confirmed save even while
        # revalidation is blocked; tab changes must not mount a skeleton.
        cache_key = 'paperstish-dashboard-cache-v1:' + endpoint
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.wait_for_function("(key) => !!localStorage.getItem(key)", arg=cache_key)
        pending_refresh = []
        warm_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def hold_refresh(route):
            pending_refresh.append(route)
        page.route(warm_pattern, hold_refresh)
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#homeName')).to_have_text('Separate account')
        expect(page.locator('#ps-boot')).to_have_count(0)
        for _ in range(100):
            if pending_refresh:
                break
            page.wait_for_timeout(50)
        assert pending_refresh, 'Expected background revalidation'
        page.locator('#mobileNav [data-nav="My Page"]').click()
        expect(page.locator('#myPageView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        with page.expect_response(lambda response: warm_pattern.search(response.url) is not None):
            pending_refresh[0].continue_()
        page.unroute(warm_pattern)
        # Cold boot: clear only the test snapshot, not auth or actual saved data.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        # Hold the first private draft fetch; navigation must still be usable
        # while loading, and switching routes must not render stale content.
        pending_reads = []
        read_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def delay_first_read(route):
            if not pending_reads:
                pending_reads.append(route)
            else:
                route.continue_()
        page.route(read_pattern, delay_first_read)
        page.goto(base + '/home', wait_until='domcontentloaded')
        expect(page.locator('#ps-boot')).to_be_visible()
        expect(page.locator('#ps-boot')).not_to_have_attribute('data-ps-pending','')
        expect(page.locator('#ps-boot .ps-boot-home .ps-boot-hero')).to_be_visible()
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','true')
        expect(page.locator('#homeDashboard')).to_be_hidden()
        for _ in range(100):
            if pending_reads:
                break
            page.wait_for_timeout(50)
        assert pending_reads, 'Expected a pending private draft read'
        # Verify actual approved mobile navigation and Home geometry, not just
        # visibility. Compare the four card positions and exact icon markup.
        def bounds(selectors):
            return [page.locator(selector).first.bounding_box() for selector in selectors]
        loading_boxes = bounds(['#ps-boot .ps-approved-brand','#ps-boot .ps-boot-hero',
            '#ps-boot .ps-boot-home .ps-boot-grid','#ps-boot .ps-boot-nav'])
        loading_icons = page.locator('#ps-boot .ps-boot-nav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        page.locator('#ps-boot [data-boot-route="analytics"]').click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.unroute(read_pattern)
        # A failed request removes the pulsing placeholders, offers retry,
        # and leaves the safe navigation shell available.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        page.route(read_pattern, lambda route: route.abort())
        page.goto(base + '/home')
        expect(page.locator('#ps-boot')).to_contain_text('Could not load PaperStish')
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','false')
        expect(page.locator('#ps-boot .ps-skeleton')).to_have_count(0)
        page.unroute(read_pattern)
        page.locator('#ps-boot').get_by_role('button',name='Retry',exact=True).click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        loaded_boxes = bounds(['#homeDashboard .ps-approved-brand','#homeDashboard .home-hero',
            '#homeDashboard .home-middle','#mobileNav'])
        for loading, loaded in zip(loading_boxes, loaded_boxes):
            assert loading and loaded
            assert all(abs(loading[k]-loaded[k]) <= 3 for k in ['x','y','width','height']), (loading,loaded)
        loaded_icons = page.locator('#mobileNav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        assert loading_icons == loaded_icons
        expect(page.locator('#mobileNav button')).to_have_count(4)
        expect(page.locator('#homeDashboard .home-shortcut')).to_have_count(3)
        page.locator('#mobileNav [data-nav="Account"]').click()
        expect(page).to_have_url(base + '/home/settings')
        expect(page.locator('#mobileNav')).to_be_visible()
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        # Editor startup must never show a dashboard skeleton, even on slow data.
        editor_reads = []
        def hold_editor_read(route):
            editor_reads.append(route)
        page.route(read_pattern, hold_editor_read)
        page.goto(base + '/profile-editor.html', wait_until='domcontentloaded')
        for _ in range(100):
            if editor_reads:
                break
            page.wait_for_timeout(50)
        assert editor_reads, 'Expected a pending editor draft read'
        expect(page.locator('#ps-boot')).to_have_count(0)
        expect(page.locator('link[href="assets/css/skeleton.css"]')).to_have_count(0)
        editor_reads[0].continue_()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.unroute(read_pattern)
        page.goto(base + '/auth.html')
        expect(page).to_have_url(base + '/home')
        # Publication runs against a synthetic profile in this disposable stack.
        # Saving never changes public state, and a guest can read only the
        # explicit snapshot, not the source draft or account metadata.
        slug = 'pub-' + uuid4().hex[:20]
        def public_snapshot():
            headers={'apikey':public_key}
            if public_key.count('.') == 2:
                headers['Authorization']='Bearer '+public_key
            return api(endpoint+'/rest/v1/rpc/get_published_profile',{'p_username':slug},headers)
        page.goto(base+'/home/settings/account')
        expect(page.locator('#pfUsername')).to_be_visible()
        page.locator('#pfUsername').fill(slug)
        page.locator('.pf-save').click()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        assert public_snapshot() is None
        page.goto(base+'/home/my-page')
        page.locator('[data-action="publish"]:visible').first.click()
        expect(page).to_have_url(base+'/home/editor?publish=1')
        expect(page.locator('#vsh')).to_be_visible()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Publish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        expect(page.locator('#publication-controls a')).to_have_attribute('href',base+'/'+slug)
        snapshot=public_snapshot()
        assert snapshot and 'Separate account' in snapshot['markup']
        assert set(snapshot)=={'markup','title','css','font','noindex'}
        assert 'id="sheet"' not in snapshot['markup'] and 'id="tb"' not in snapshot['markup']
        # Ingest synthetic events only against the disposable local stack.
        token = 'local-analytics-fixture'
        subprocess.run(['docker','exec','-i','supabase_db_paperstish','psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],
            input="insert into paperstish_private.analytics_secret(singleton,token_hash) values(true,sha256(convert_to('local-analytics-fixture','UTF8'))) on conflict(singleton) do update set token_hash=excluded.token_hash;",
            text=True,check=True,capture_output=True)
        headers={'apikey':public_key}
        if public_key.count('.') == 2:
            headers['Authorization']='Bearer '+public_key
        visit=str(uuid4())
        assert api(endpoint+'/rest/v1/rpc/record_analytics_view',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_source':'Instagram','p_country':'IN','p_device':'Mobile','p_visitor':'A'*43},headers)
        assert api(endpoint+'/rest/v1/rpc/record_analytics_click',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_link_key':'outbound:1','p_label':'Analytics test link'},headers)
        page.goto(base+'/home/analytics')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        expect(page.locator('#clickedVisits')).to_have_text('1 clicked visit')
        page.locator('[data-analytics-tab="unique_visitors"]').click()
        expect(page.locator('.analytics-chart-value')).to_contain_text('1 estimated visitor')
        with page.expect_download() as export:
            page.locator('#analyticsExport').click()
        with export.value.path().open(encoding='utf-8-sig', newline='') as report:
            rows = list(csv.reader(report))
        assert rows[1][2:] == ['1','1','1','1','1','100.0']
        assert len([r for r in rows if r[0]=='Daily (UTC)']) == 7
        assert any(r[0]=='Link' and r[1]=='Analytics test link' and r[5]=='1' for r in rows)
        expect(page.locator('#analyticsSources')).to_contain_text('Instagram')
        expect(page.locator('#analyticsVisitors')).to_contain_text('India')
        expect(page.locator('#analyticsLinks')).to_contain_text('Analytics test link')
        page.locator('[data-analytics-tab="devices"]').click()
        expect(page.locator('#analyticsVisitors')).to_contain_text('Mobile')
        page.locator('#analyticsRange').select_option('90')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        page.goto(base+'/home/editor?publish=1')
        page.reload()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Unpublish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        assert public_snapshot() is None
        guest = browser.new_page()
        guest.goto(base + '/home/settings/subscription')
        expect(guest).to_have_url(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        guest.goto(base + '/signup')
        expect(guest.locator('#app')).to_have_class('signup')
        guest.goto(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        browser.close()
    print('PASS: password sessions, email signup and login codes, password recovery, private image and font storage, automatic cleanup and image restoration, both save screens, cross-device reads, cross-device conflict recovery in both editors, account isolation and sign-out.')


if __name__ == '__main__':
    main()
))
        expect(c.locator('#accountThumb')).to_have_attribute('src',re.compile('avatar-portrait-male.webp
        c.goto(base + '/profile-editor.html')
        expect(c.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-male.webp$'))
        if c.locator('#coachx').is_visible():
            c.locator('#coachx').click()
        c.locator('#scroll .hero').click()
        c.get_by_role('button',name='Female avatar',exact=True).click()
        expect(c.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        other_id=c.evaluate('PaperStishCloud.owner')
        portrait_row=api(endpoint + '/rest/v1/profile_drafts?select=document&owner_id=eq.' + other_id,
                         headers={'apikey':secret,'Authorization':'Bearer '+secret})[0]['document']
        assert portrait_row['dashboard']['avatar'] == portrait_row['editor']['image'] == 'assets/images/avatar-portrait-female.webp'
        c.goto(base+'/index.html')
        expect(c.locator('#livePreview .p-avatar')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        expect(c.locator('#homeName')).to_have_text('Separate account')
        a.goto(base + '/index.html')
        expect(a.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        c.goto(base + '/profile-editor.html')
        expect(c).to_have_url(base + '/auth.html')
        c.get_by_label('Your email').fill(signup)
        c.get_by_role('button', name='Continue →', exact=True).click()
        verify_code(c, mail, signup)
        expect(c.locator('#homeName')).to_have_text('My page')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(other)
        c.get_by_role('button', name='Log in with an email code').click()
        verify_code(c, mail, other)
        expect(c.locator('#homeName')).to_have_text('Separate account')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(owner)
        c.get_by_role('button', name='Forgot password?').click()
        field = c.get_by_label('Email code')
        expect(field).to_be_visible()
        with c.expect_request(lambda req: '/auth/v1/verify' in req.url and req.method == 'POST') as verification:
            verify_code(c, mail, owner)
        assert verification.value.post_data_json['type'] == 'recovery'
        new_password = secrets.token_urlsafe(22)
        c.get_by_label('New password').fill(new_password)
        c.get_by_role('button', name='Continue', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        login(c, base, owner, new_password)
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        verify_cleanup(c, base, user_id, read_owner_row, avatar)
        # Verify creation and switching in the real account UI.
        c.goto(base + '/index.html')
        c.locator('[data-open="account"]:visible').first.click()
        expect(c.get_by_role('button', name='Connected Accounts')).to_have_count(0)
        c.get_by_role('button', name='Create New Profile', exact=True).click()
        c.get_by_label('Profile name').fill('Writing')
        c.get_by_label('Username').fill('writing-test')
        c.get_by_role('button', name='Create Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing', timeout=30000)
        created_id = c.evaluate('PaperStishCloud.profileId')
        assert created_id
        edit_name(c, base, 'Writing project')
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        c.goto(base + '/index.html')
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        expect(c.locator('[data-profile-select="default"]')).to_contain_text('Saved on device one')
        c.locator('[data-profile-select="default"]').click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        assert read_owner_row()['document']['dashboard']['name'] == 'Saved on device one'
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        c.locator(f'[data-profile-select="{created_id}"]').click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.reload()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        # Profile management: rename the private label, copy the draft, cancel
        # deletion, then remove only the copied profile.
        def profiles():
            c.locator('[data-open="account"]:visible').first.click()
            c.get_by_role('button', name='My Profiles', exact=True).click()

        profiles()
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Rename', exact=True).click()
        c.get_by_label('Profile label').fill('Writing archive')
        c.get_by_role('button', name='Rename Profile', exact=True).click()
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Duplicate', exact=True).click()
        c.get_by_label('Profile label').fill('Writing copy')
        c.get_by_role('button', name='Duplicate Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        expect(c.locator('#homeDashboard')).to_be_visible()
        copied_id = c.evaluate('PaperStishCloud.profileId')
        assert copied_id and copied_id != created_id
        copied = c.evaluate("PaperStishProject.open('dashboard').state")
        assert copied['username'] == '' and copied['domain'] == ''
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_contain_text('Writing copy')
        c.locator(f'[data-profile-menu="{copied_id}"]').click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Cancel', exact=True).click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_be_visible()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_have_count(0)
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator('[data-profile-menu="default"]').click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_have_count(0)
        browser.close()
    # Check the hosted root-domain build using the actual generated rewrite rules.
    subprocess.run(['npm','run','build'], cwd=ROOT, env={**env, 'PAPERSTISH_CLEAN_ROUTES':'1'}, check=True)
    with serve_build(clean_routes=True) as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={'width':390,'height':844}, reduced_motion='reduce')
        page.goto(base + '/index.html/editor')
        expect(page).to_have_url(base + '/login')
        page.get_by_role('textbox', name='Email address').fill(other)
        page.get_by_label('Password', exact=True).fill(password)
        page.get_by_role('button', name='Log in →').click()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.reload()
        expect(page.locator('#page')).to_be_visible()
        for route, selector in [('/home','#homeDashboard'),('/home/analytics','#analyticsView'),('/home/settings','#editor'),('/home/my-page','#myPageView')]:
            page.goto(base + route)
            expect(page.locator(selector)).to_be_visible()
            expect(page).to_have_url(base + route)
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.locator('nav [data-nav="My Page"]:visible').first.click()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.locator('nav [data-nav="Analytics"]:visible').first.click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        page.go_back()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.go_forward()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        # Verify protected Settings destinations in the root-domain build.
        settings = '/home/settings'
        settings_pages = [
            ('account','Account Details','Profile'),
            ('security','Security','Security'),
            ('subscription-info','Subscription Information','Subscription Information'),
            ('profiles','My Profiles','My Profiles'),
            ('create-profile','Create New Profile','Create New Profile'),
            ('domain','Custom Domain','Custom Domain'),
            ('qr-code','QR Code','QR Code'),
            ('embed','Embed','Embed'),
            ('appearance','Appearance','Appearance'),
            ('language','Language','Language'),
            ('support','Help & Support','Help & Support'),
            ('privacy','Privacy Policy','Privacy Policy'),
            ('terms','Terms of Service','Terms of Service'),
        ]
        for slug, label, title in settings_pages:
            page.goto(base + settings)
            expect(page.locator('#panelTitle')).to_have_text('Settings')
            key = {'account':'profile','qr-code':'qr'}.get(slug,slug)
            page.locator(f'button[data-ps-page="{key}"]').click()
            expect(page).to_have_url(base + settings + '/' + slug)
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page.locator('#mobileNav [data-nav="Account"]')).to_have_attribute('aria-current','page')
            page.reload()
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page).to_have_url(base + settings + '/' + slug)
        page.goto(base + settings)
        page.get_by_role('button',name='Security',exact=True).click()
        page.go_back()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(page.locator('#panelTitle')).to_have_text('Security')
        expect(page).to_have_url(base + settings + '/security')
        expect(page.locator('[data-security-info]')).to_contain_text('Signed in')
        expect(page.locator('[data-method-summary]')).to_have_text('Email and password')
        page.locator('[data-password-reset]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).to_be_visible()
        page.locator('[data-reset-cancel]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        expect(page.locator('[data-security-confirm]')).to_be_visible()
        page.locator('[data-security-cancel]').click()
        expect(page.locator('[data-security-confirm]')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        page.locator('[data-security-revoke]').click()
        expect(page.locator('[data-security-result]')).to_contain_text('Other sessions have been revoked')
        assert page.evaluate("async()=>!!(await PaperStishCloud.auth.getUser()).data.user")
        page.goto(base + settings)
        page.get_by_role('button',name='Subscription',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        modal=page.locator('#ps-subscription-dialog')
        frame=page.frame_locator('#ps-subscription-dialog iframe')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.go_back()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        expect(page).to_have_url(base + settings + '/subscription')
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.goto(base + settings + '/subscription-info')
        page.get_by_role('button',name='View plans',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings + '/subscription-info')
        expect(page.locator('#panelTitle')).to_have_text('Subscription Information')
        page.goto(base + settings + '/subscription/')
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings)
        # Warm reopen must render the previously confirmed save even while
        # revalidation is blocked; tab changes must not mount a skeleton.
        cache_key = 'paperstish-dashboard-cache-v1:' + endpoint
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.wait_for_function("(key) => !!localStorage.getItem(key)", arg=cache_key)
        pending_refresh = []
        warm_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def hold_refresh(route):
            pending_refresh.append(route)
        page.route(warm_pattern, hold_refresh)
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#homeName')).to_have_text('Separate account')
        expect(page.locator('#ps-boot')).to_have_count(0)
        for _ in range(100):
            if pending_refresh:
                break
            page.wait_for_timeout(50)
        assert pending_refresh, 'Expected background revalidation'
        page.locator('#mobileNav [data-nav="My Page"]').click()
        expect(page.locator('#myPageView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        with page.expect_response(lambda response: warm_pattern.search(response.url) is not None):
            pending_refresh[0].continue_()
        page.unroute(warm_pattern)
        # Cold boot: clear only the test snapshot, not auth or actual saved data.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        # Hold the first private draft fetch; navigation must still be usable
        # while loading, and switching routes must not render stale content.
        pending_reads = []
        read_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def delay_first_read(route):
            if not pending_reads:
                pending_reads.append(route)
            else:
                route.continue_()
        page.route(read_pattern, delay_first_read)
        page.goto(base + '/home', wait_until='domcontentloaded')
        expect(page.locator('#ps-boot')).to_be_visible()
        expect(page.locator('#ps-boot')).not_to_have_attribute('data-ps-pending','')
        expect(page.locator('#ps-boot .ps-boot-home .ps-boot-hero')).to_be_visible()
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','true')
        expect(page.locator('#homeDashboard')).to_be_hidden()
        for _ in range(100):
            if pending_reads:
                break
            page.wait_for_timeout(50)
        assert pending_reads, 'Expected a pending private draft read'
        # Verify actual approved mobile navigation and Home geometry, not just
        # visibility. Compare the four card positions and exact icon markup.
        def bounds(selectors):
            return [page.locator(selector).first.bounding_box() for selector in selectors]
        loading_boxes = bounds(['#ps-boot .ps-approved-brand','#ps-boot .ps-boot-hero',
            '#ps-boot .ps-boot-home .ps-boot-grid','#ps-boot .ps-boot-nav'])
        loading_icons = page.locator('#ps-boot .ps-boot-nav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        page.locator('#ps-boot [data-boot-route="analytics"]').click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.unroute(read_pattern)
        # A failed request removes the pulsing placeholders, offers retry,
        # and leaves the safe navigation shell available.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        page.route(read_pattern, lambda route: route.abort())
        page.goto(base + '/home')
        expect(page.locator('#ps-boot')).to_contain_text('Could not load PaperStish')
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','false')
        expect(page.locator('#ps-boot .ps-skeleton')).to_have_count(0)
        page.unroute(read_pattern)
        page.locator('#ps-boot').get_by_role('button',name='Retry',exact=True).click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        loaded_boxes = bounds(['#homeDashboard .ps-approved-brand','#homeDashboard .home-hero',
            '#homeDashboard .home-middle','#mobileNav'])
        for loading, loaded in zip(loading_boxes, loaded_boxes):
            assert loading and loaded
            assert all(abs(loading[k]-loaded[k]) <= 3 for k in ['x','y','width','height']), (loading,loaded)
        loaded_icons = page.locator('#mobileNav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        assert loading_icons == loaded_icons
        expect(page.locator('#mobileNav button')).to_have_count(4)
        expect(page.locator('#homeDashboard .home-shortcut')).to_have_count(3)
        page.locator('#mobileNav [data-nav="Account"]').click()
        expect(page).to_have_url(base + '/home/settings')
        expect(page.locator('#mobileNav')).to_be_visible()
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        # Editor startup must never show a dashboard skeleton, even on slow data.
        editor_reads = []
        def hold_editor_read(route):
            editor_reads.append(route)
        page.route(read_pattern, hold_editor_read)
        page.goto(base + '/profile-editor.html', wait_until='domcontentloaded')
        for _ in range(100):
            if editor_reads:
                break
            page.wait_for_timeout(50)
        assert editor_reads, 'Expected a pending editor draft read'
        expect(page.locator('#ps-boot')).to_have_count(0)
        expect(page.locator('link[href="assets/css/skeleton.css"]')).to_have_count(0)
        editor_reads[0].continue_()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.unroute(read_pattern)
        page.goto(base + '/auth.html')
        expect(page).to_have_url(base + '/home')
        # Publication runs against a synthetic profile in this disposable stack.
        # Saving never changes public state, and a guest can read only the
        # explicit snapshot, not the source draft or account metadata.
        slug = 'pub-' + uuid4().hex[:20]
        def public_snapshot():
            headers={'apikey':public_key}
            if public_key.count('.') == 2:
                headers['Authorization']='Bearer '+public_key
            return api(endpoint+'/rest/v1/rpc/get_published_profile',{'p_username':slug},headers)
        page.goto(base+'/home/settings/account')
        expect(page.locator('#pfUsername')).to_be_visible()
        page.locator('#pfUsername').fill(slug)
        page.locator('.pf-save').click()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        assert public_snapshot() is None
        page.goto(base+'/home/my-page')
        page.locator('[data-action="publish"]:visible').first.click()
        expect(page).to_have_url(base+'/home/editor?publish=1')
        expect(page.locator('#vsh')).to_be_visible()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Publish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        expect(page.locator('#publication-controls a')).to_have_attribute('href',base+'/'+slug)
        snapshot=public_snapshot()
        assert snapshot and 'Separate account' in snapshot['markup']
        assert set(snapshot)=={'markup','title','css','font','noindex'}
        assert 'id="sheet"' not in snapshot['markup'] and 'id="tb"' not in snapshot['markup']
        # Ingest synthetic events only against the disposable local stack.
        token = 'local-analytics-fixture'
        subprocess.run(['docker','exec','-i','supabase_db_paperstish','psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],
            input="insert into paperstish_private.analytics_secret(singleton,token_hash) values(true,sha256(convert_to('local-analytics-fixture','UTF8'))) on conflict(singleton) do update set token_hash=excluded.token_hash;",
            text=True,check=True,capture_output=True)
        headers={'apikey':public_key}
        if public_key.count('.') == 2:
            headers['Authorization']='Bearer '+public_key
        visit=str(uuid4())
        assert api(endpoint+'/rest/v1/rpc/record_analytics_view',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_source':'Instagram','p_country':'IN','p_device':'Mobile','p_visitor':'A'*43},headers)
        assert api(endpoint+'/rest/v1/rpc/record_analytics_click',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_link_key':'outbound:1','p_label':'Analytics test link'},headers)
        page.goto(base+'/home/analytics')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        expect(page.locator('#clickedVisits')).to_have_text('1 clicked visit')
        page.locator('[data-analytics-tab="unique_visitors"]').click()
        expect(page.locator('.analytics-chart-value')).to_contain_text('1 estimated visitor')
        with page.expect_download() as export:
            page.locator('#analyticsExport').click()
        with export.value.path().open(encoding='utf-8-sig', newline='') as report:
            rows = list(csv.reader(report))
        assert rows[1][2:] == ['1','1','1','1','1','100.0']
        assert len([r for r in rows if r[0]=='Daily (UTC)']) == 7
        assert any(r[0]=='Link' and r[1]=='Analytics test link' and r[5]=='1' for r in rows)
        expect(page.locator('#analyticsSources')).to_contain_text('Instagram')
        expect(page.locator('#analyticsVisitors')).to_contain_text('India')
        expect(page.locator('#analyticsLinks')).to_contain_text('Analytics test link')
        page.locator('[data-analytics-tab="devices"]').click()
        expect(page.locator('#analyticsVisitors')).to_contain_text('Mobile')
        page.locator('#analyticsRange').select_option('90')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        page.goto(base+'/home/editor?publish=1')
        page.reload()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Unpublish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        assert public_snapshot() is None
        guest = browser.new_page()
        guest.goto(base + '/home/settings/subscription')
        expect(guest).to_have_url(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        guest.goto(base + '/signup')
        expect(guest.locator('#app')).to_have_class('signup')
        guest.goto(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        browser.close()
    print('PASS: password sessions, email signup and login codes, password recovery, private image and font storage, automatic cleanup and image restoration, both save screens, cross-device reads, cross-device conflict recovery in both editors, account isolation and sign-out.')


if __name__ == '__main__':
    main()
))
        assert c.locator('#accountThumb').evaluate("img => img.src === document.querySelector('#livePreview .p-avatar').src")
        c.goto(base + '/profile-editor.html')
        expect(c.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-male.webp$'))
        if c.locator('#coachx').is_visible():
            c.locator('#coachx').click()
        c.locator('#scroll .hero').click()
        c.get_by_role('button',name='Female avatar',exact=True).click()
        expect(c.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        other_id=c.evaluate('PaperStishCloud.owner')
        portrait_row=api(endpoint + '/rest/v1/profile_drafts?select=document&owner_id=eq.' + other_id,
                         headers={'apikey':secret,'Authorization':'Bearer '+secret})[0]['document']
        assert portrait_row['dashboard']['avatar'] == portrait_row['editor']['image'] == 'assets/images/avatar-portrait-female.webp'
        c.goto(base+'/index.html')
        expect(c.locator('#livePreview .p-avatar')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        expect(c.locator('#homeName')).to_have_text('Separate account')
        a.goto(base + '/index.html')
        expect(a.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        c.goto(base + '/profile-editor.html')
        expect(c).to_have_url(base + '/auth.html')
        c.get_by_label('Your email').fill(signup)
        c.get_by_role('button', name='Continue →', exact=True).click()
        verify_code(c, mail, signup)
        expect(c.locator('#homeName')).to_have_text('My page')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(other)
        c.get_by_role('button', name='Log in with an email code').click()
        verify_code(c, mail, other)
        expect(c.locator('#homeName')).to_have_text('Separate account')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(owner)
        c.get_by_role('button', name='Forgot password?').click()
        field = c.get_by_label('Email code')
        expect(field).to_be_visible()
        with c.expect_request(lambda req: '/auth/v1/verify' in req.url and req.method == 'POST') as verification:
            verify_code(c, mail, owner)
        assert verification.value.post_data_json['type'] == 'recovery'
        new_password = secrets.token_urlsafe(22)
        c.get_by_label('New password').fill(new_password)
        c.get_by_role('button', name='Continue', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        login(c, base, owner, new_password)
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        verify_cleanup(c, base, user_id, read_owner_row, avatar)
        # Verify creation and switching in the real account UI.
        c.goto(base + '/index.html')
        c.locator('[data-open="account"]:visible').first.click()
        expect(c.get_by_role('button', name='Connected Accounts')).to_have_count(0)
        c.get_by_role('button', name='Create New Profile', exact=True).click()
        c.get_by_label('Profile name').fill('Writing')
        c.get_by_label('Username').fill('writing-test')
        c.get_by_role('button', name='Create Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing', timeout=30000)
        created_id = c.evaluate('PaperStishCloud.profileId')
        assert created_id
        edit_name(c, base, 'Writing project')
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        c.goto(base + '/index.html')
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        expect(c.locator('[data-profile-select="default"]')).to_contain_text('Saved on device one')
        c.locator('[data-profile-select="default"]').click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        assert read_owner_row()['document']['dashboard']['name'] == 'Saved on device one'
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        c.locator(f'[data-profile-select="{created_id}"]').click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.reload()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        # Profile management: rename the private label, copy the draft, cancel
        # deletion, then remove only the copied profile.
        def profiles():
            c.locator('[data-open="account"]:visible').first.click()
            c.get_by_role('button', name='My Profiles', exact=True).click()

        profiles()
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Rename', exact=True).click()
        c.get_by_label('Profile label').fill('Writing archive')
        c.get_by_role('button', name='Rename Profile', exact=True).click()
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Duplicate', exact=True).click()
        c.get_by_label('Profile label').fill('Writing copy')
        c.get_by_role('button', name='Duplicate Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        expect(c.locator('#homeDashboard')).to_be_visible()
        copied_id = c.evaluate('PaperStishCloud.profileId')
        assert copied_id and copied_id != created_id
        copied = c.evaluate("PaperStishProject.open('dashboard').state")
        assert copied['username'] == '' and copied['domain'] == ''
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_contain_text('Writing copy')
        c.locator(f'[data-profile-menu="{copied_id}"]').click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Cancel', exact=True).click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_be_visible()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_have_count(0)
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator('[data-profile-menu="default"]').click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_have_count(0)
        browser.close()
    # Check the hosted root-domain build using the actual generated rewrite rules.
    subprocess.run(['npm','run','build'], cwd=ROOT, env={**env, 'PAPERSTISH_CLEAN_ROUTES':'1'}, check=True)
    with serve_build(clean_routes=True) as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={'width':390,'height':844}, reduced_motion='reduce')
        page.goto(base + '/index.html/editor')
        expect(page).to_have_url(base + '/login')
        page.get_by_role('textbox', name='Email address').fill(other)
        page.get_by_label('Password', exact=True).fill(password)
        page.get_by_role('button', name='Log in →').click()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.reload()
        expect(page.locator('#page')).to_be_visible()
        for route, selector in [('/home','#homeDashboard'),('/home/analytics','#analyticsView'),('/home/settings','#editor'),('/home/my-page','#myPageView')]:
            page.goto(base + route)
            expect(page.locator(selector)).to_be_visible()
            expect(page).to_have_url(base + route)
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.locator('nav [data-nav="My Page"]:visible').first.click()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.locator('nav [data-nav="Analytics"]:visible').first.click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        page.go_back()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.go_forward()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        # Verify protected Settings destinations in the root-domain build.
        settings = '/home/settings'
        settings_pages = [
            ('account','Account Details','Profile'),
            ('security','Security','Security'),
            ('subscription-info','Subscription Information','Subscription Information'),
            ('profiles','My Profiles','My Profiles'),
            ('create-profile','Create New Profile','Create New Profile'),
            ('domain','Custom Domain','Custom Domain'),
            ('qr-code','QR Code','QR Code'),
            ('embed','Embed','Embed'),
            ('appearance','Appearance','Appearance'),
            ('language','Language','Language'),
            ('support','Help & Support','Help & Support'),
            ('privacy','Privacy Policy','Privacy Policy'),
            ('terms','Terms of Service','Terms of Service'),
        ]
        for slug, label, title in settings_pages:
            page.goto(base + settings)
            expect(page.locator('#panelTitle')).to_have_text('Settings')
            key = {'account':'profile','qr-code':'qr'}.get(slug,slug)
            page.locator(f'button[data-ps-page="{key}"]').click()
            expect(page).to_have_url(base + settings + '/' + slug)
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page.locator('#mobileNav [data-nav="Account"]')).to_have_attribute('aria-current','page')
            page.reload()
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page).to_have_url(base + settings + '/' + slug)
        page.goto(base + settings)
        page.get_by_role('button',name='Security',exact=True).click()
        page.go_back()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(page.locator('#panelTitle')).to_have_text('Security')
        expect(page).to_have_url(base + settings + '/security')
        expect(page.locator('[data-security-info]')).to_contain_text('Signed in')
        expect(page.locator('[data-method-summary]')).to_have_text('Email and password')
        page.locator('[data-password-reset]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).to_be_visible()
        page.locator('[data-reset-cancel]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        expect(page.locator('[data-security-confirm]')).to_be_visible()
        page.locator('[data-security-cancel]').click()
        expect(page.locator('[data-security-confirm]')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        page.locator('[data-security-revoke]').click()
        expect(page.locator('[data-security-result]')).to_contain_text('Other sessions have been revoked')
        assert page.evaluate("async()=>!!(await PaperStishCloud.auth.getUser()).data.user")
        page.goto(base + settings)
        page.get_by_role('button',name='Subscription',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        modal=page.locator('#ps-subscription-dialog')
        frame=page.frame_locator('#ps-subscription-dialog iframe')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.go_back()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        expect(page).to_have_url(base + settings + '/subscription')
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.goto(base + settings + '/subscription-info')
        page.get_by_role('button',name='View plans',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings + '/subscription-info')
        expect(page.locator('#panelTitle')).to_have_text('Subscription Information')
        page.goto(base + settings + '/subscription/')
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings)
        # Warm reopen must render the previously confirmed save even while
        # revalidation is blocked; tab changes must not mount a skeleton.
        cache_key = 'paperstish-dashboard-cache-v1:' + endpoint
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.wait_for_function("(key) => !!localStorage.getItem(key)", arg=cache_key)
        pending_refresh = []
        warm_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def hold_refresh(route):
            pending_refresh.append(route)
        page.route(warm_pattern, hold_refresh)
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#homeName')).to_have_text('Separate account')
        expect(page.locator('#ps-boot')).to_have_count(0)
        for _ in range(100):
            if pending_refresh:
                break
            page.wait_for_timeout(50)
        assert pending_refresh, 'Expected background revalidation'
        page.locator('#mobileNav [data-nav="My Page"]').click()
        expect(page.locator('#myPageView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        with page.expect_response(lambda response: warm_pattern.search(response.url) is not None):
            pending_refresh[0].continue_()
        page.unroute(warm_pattern)
        # Cold boot: clear only the test snapshot, not auth or actual saved data.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        # Hold the first private draft fetch; navigation must still be usable
        # while loading, and switching routes must not render stale content.
        pending_reads = []
        read_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def delay_first_read(route):
            if not pending_reads:
                pending_reads.append(route)
            else:
                route.continue_()
        page.route(read_pattern, delay_first_read)
        page.goto(base + '/home', wait_until='domcontentloaded')
        expect(page.locator('#ps-boot')).to_be_visible()
        expect(page.locator('#ps-boot')).not_to_have_attribute('data-ps-pending','')
        expect(page.locator('#ps-boot .ps-boot-home .ps-boot-hero')).to_be_visible()
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','true')
        expect(page.locator('#homeDashboard')).to_be_hidden()
        for _ in range(100):
            if pending_reads:
                break
            page.wait_for_timeout(50)
        assert pending_reads, 'Expected a pending private draft read'
        # Verify actual approved mobile navigation and Home geometry, not just
        # visibility. Compare the four card positions and exact icon markup.
        def bounds(selectors):
            return [page.locator(selector).first.bounding_box() for selector in selectors]
        loading_boxes = bounds(['#ps-boot .ps-approved-brand','#ps-boot .ps-boot-hero',
            '#ps-boot .ps-boot-home .ps-boot-grid','#ps-boot .ps-boot-nav'])
        loading_icons = page.locator('#ps-boot .ps-boot-nav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        page.locator('#ps-boot [data-boot-route="analytics"]').click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.unroute(read_pattern)
        # A failed request removes the pulsing placeholders, offers retry,
        # and leaves the safe navigation shell available.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        page.route(read_pattern, lambda route: route.abort())
        page.goto(base + '/home')
        expect(page.locator('#ps-boot')).to_contain_text('Could not load PaperStish')
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','false')
        expect(page.locator('#ps-boot .ps-skeleton')).to_have_count(0)
        page.unroute(read_pattern)
        page.locator('#ps-boot').get_by_role('button',name='Retry',exact=True).click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        loaded_boxes = bounds(['#homeDashboard .ps-approved-brand','#homeDashboard .home-hero',
            '#homeDashboard .home-middle','#mobileNav'])
        for loading, loaded in zip(loading_boxes, loaded_boxes):
            assert loading and loaded
            assert all(abs(loading[k]-loaded[k]) <= 3 for k in ['x','y','width','height']), (loading,loaded)
        loaded_icons = page.locator('#mobileNav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        assert loading_icons == loaded_icons
        expect(page.locator('#mobileNav button')).to_have_count(4)
        expect(page.locator('#homeDashboard .home-shortcut')).to_have_count(3)
        page.locator('#mobileNav [data-nav="Account"]').click()
        expect(page).to_have_url(base + '/home/settings')
        expect(page.locator('#mobileNav')).to_be_visible()
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        # Editor startup must never show a dashboard skeleton, even on slow data.
        editor_reads = []
        def hold_editor_read(route):
            editor_reads.append(route)
        page.route(read_pattern, hold_editor_read)
        page.goto(base + '/profile-editor.html', wait_until='domcontentloaded')
        for _ in range(100):
            if editor_reads:
                break
            page.wait_for_timeout(50)
        assert editor_reads, 'Expected a pending editor draft read'
        expect(page.locator('#ps-boot')).to_have_count(0)
        expect(page.locator('link[href="assets/css/skeleton.css"]')).to_have_count(0)
        editor_reads[0].continue_()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.unroute(read_pattern)
        page.goto(base + '/auth.html')
        expect(page).to_have_url(base + '/home')
        # Publication runs against a synthetic profile in this disposable stack.
        # Saving never changes public state, and a guest can read only the
        # explicit snapshot, not the source draft or account metadata.
        slug = 'pub-' + uuid4().hex[:20]
        def public_snapshot():
            headers={'apikey':public_key}
            if public_key.count('.') == 2:
                headers['Authorization']='Bearer '+public_key
            return api(endpoint+'/rest/v1/rpc/get_published_profile',{'p_username':slug},headers)
        page.goto(base+'/home/settings/account')
        expect(page.locator('#pfUsername')).to_be_visible()
        page.locator('#pfUsername').fill(slug)
        page.locator('.pf-save').click()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        assert public_snapshot() is None
        page.goto(base+'/home/my-page')
        page.locator('[data-action="publish"]:visible').first.click()
        expect(page).to_have_url(base+'/home/editor?publish=1')
        expect(page.locator('#vsh')).to_be_visible()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Publish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        expect(page.locator('#publication-controls a')).to_have_attribute('href',base+'/'+slug)
        snapshot=public_snapshot()
        assert snapshot and 'Separate account' in snapshot['markup']
        assert set(snapshot)=={'markup','title','css','font','noindex'}
        assert 'id="sheet"' not in snapshot['markup'] and 'id="tb"' not in snapshot['markup']
        # Ingest synthetic events only against the disposable local stack.
        token = 'local-analytics-fixture'
        subprocess.run(['docker','exec','-i','supabase_db_paperstish','psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],
            input="insert into paperstish_private.analytics_secret(singleton,token_hash) values(true,sha256(convert_to('local-analytics-fixture','UTF8'))) on conflict(singleton) do update set token_hash=excluded.token_hash;",
            text=True,check=True,capture_output=True)
        headers={'apikey':public_key}
        if public_key.count('.') == 2:
            headers['Authorization']='Bearer '+public_key
        visit=str(uuid4())
        assert api(endpoint+'/rest/v1/rpc/record_analytics_view',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_source':'Instagram','p_country':'IN','p_device':'Mobile','p_visitor':'A'*43},headers)
        assert api(endpoint+'/rest/v1/rpc/record_analytics_click',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_link_key':'outbound:1','p_label':'Analytics test link'},headers)
        page.goto(base+'/home/analytics')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        expect(page.locator('#clickedVisits')).to_have_text('1 clicked visit')
        page.locator('[data-analytics-tab="unique_visitors"]').click()
        expect(page.locator('.analytics-chart-value')).to_contain_text('1 estimated visitor')
        with page.expect_download() as export:
            page.locator('#analyticsExport').click()
        with export.value.path().open(encoding='utf-8-sig', newline='') as report:
            rows = list(csv.reader(report))
        assert rows[1][2:] == ['1','1','1','1','1','100.0']
        assert len([r for r in rows if r[0]=='Daily (UTC)']) == 7
        assert any(r[0]=='Link' and r[1]=='Analytics test link' and r[5]=='1' for r in rows)
        expect(page.locator('#analyticsSources')).to_contain_text('Instagram')
        expect(page.locator('#analyticsVisitors')).to_contain_text('India')
        expect(page.locator('#analyticsLinks')).to_contain_text('Analytics test link')
        page.locator('[data-analytics-tab="devices"]').click()
        expect(page.locator('#analyticsVisitors')).to_contain_text('Mobile')
        page.locator('#analyticsRange').select_option('90')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        page.goto(base+'/home/editor?publish=1')
        page.reload()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Unpublish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        assert public_snapshot() is None
        guest = browser.new_page()
        guest.goto(base + '/home/settings/subscription')
        expect(guest).to_have_url(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        guest.goto(base + '/signup')
        expect(guest.locator('#app')).to_have_class('signup')
        guest.goto(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        browser.close()
    print('PASS: password sessions, email signup and login codes, password recovery, private image and font storage, automatic cleanup and image restoration, both save screens, cross-device reads, cross-device conflict recovery in both editors, account isolation and sign-out.')


if __name__ == '__main__':
    main()
))
        expect(c.locator('#accountThumb')).to_have_attribute('src',re.compile('avatar-portrait-female.webp
        expect(c.locator('#homeName')).to_have_text('Separate account')
        a.goto(base + '/index.html')
        expect(a.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        c.goto(base + '/profile-editor.html')
        expect(c).to_have_url(base + '/auth.html')
        c.get_by_label('Your email').fill(signup)
        c.get_by_role('button', name='Continue →', exact=True).click()
        verify_code(c, mail, signup)
        expect(c.locator('#homeName')).to_have_text('My page')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(other)
        c.get_by_role('button', name='Log in with an email code').click()
        verify_code(c, mail, other)
        expect(c.locator('#homeName')).to_have_text('Separate account')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(owner)
        c.get_by_role('button', name='Forgot password?').click()
        field = c.get_by_label('Email code')
        expect(field).to_be_visible()
        with c.expect_request(lambda req: '/auth/v1/verify' in req.url and req.method == 'POST') as verification:
            verify_code(c, mail, owner)
        assert verification.value.post_data_json['type'] == 'recovery'
        new_password = secrets.token_urlsafe(22)
        c.get_by_label('New password').fill(new_password)
        c.get_by_role('button', name='Continue', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        login(c, base, owner, new_password)
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        verify_cleanup(c, base, user_id, read_owner_row, avatar)
        # Verify creation and switching in the real account UI.
        c.goto(base + '/index.html')
        c.locator('[data-open="account"]:visible').first.click()
        expect(c.get_by_role('button', name='Connected Accounts')).to_have_count(0)
        c.get_by_role('button', name='Create New Profile', exact=True).click()
        c.get_by_label('Profile name').fill('Writing')
        c.get_by_label('Username').fill('writing-test')
        c.get_by_role('button', name='Create Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing', timeout=30000)
        created_id = c.evaluate('PaperStishCloud.profileId')
        assert created_id
        edit_name(c, base, 'Writing project')
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        c.goto(base + '/index.html')
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        expect(c.locator('[data-profile-select="default"]')).to_contain_text('Saved on device one')
        c.locator('[data-profile-select="default"]').click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        assert read_owner_row()['document']['dashboard']['name'] == 'Saved on device one'
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        c.locator(f'[data-profile-select="{created_id}"]').click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.reload()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        # Profile management: rename the private label, copy the draft, cancel
        # deletion, then remove only the copied profile.
        def profiles():
            c.locator('[data-open="account"]:visible').first.click()
            c.get_by_role('button', name='My Profiles', exact=True).click()

        profiles()
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Rename', exact=True).click()
        c.get_by_label('Profile label').fill('Writing archive')
        c.get_by_role('button', name='Rename Profile', exact=True).click()
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Duplicate', exact=True).click()
        c.get_by_label('Profile label').fill('Writing copy')
        c.get_by_role('button', name='Duplicate Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        expect(c.locator('#homeDashboard')).to_be_visible()
        copied_id = c.evaluate('PaperStishCloud.profileId')
        assert copied_id and copied_id != created_id
        copied = c.evaluate("PaperStishProject.open('dashboard').state")
        assert copied['username'] == '' and copied['domain'] == ''
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_contain_text('Writing copy')
        c.locator(f'[data-profile-menu="{copied_id}"]').click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Cancel', exact=True).click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_be_visible()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_have_count(0)
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator('[data-profile-menu="default"]').click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_have_count(0)
        browser.close()
    # Check the hosted root-domain build using the actual generated rewrite rules.
    subprocess.run(['npm','run','build'], cwd=ROOT, env={**env, 'PAPERSTISH_CLEAN_ROUTES':'1'}, check=True)
    with serve_build(clean_routes=True) as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={'width':390,'height':844}, reduced_motion='reduce')
        page.goto(base + '/index.html/editor')
        expect(page).to_have_url(base + '/login')
        page.get_by_role('textbox', name='Email address').fill(other)
        page.get_by_label('Password', exact=True).fill(password)
        page.get_by_role('button', name='Log in →').click()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.reload()
        expect(page.locator('#page')).to_be_visible()
        for route, selector in [('/home','#homeDashboard'),('/home/analytics','#analyticsView'),('/home/settings','#editor'),('/home/my-page','#myPageView')]:
            page.goto(base + route)
            expect(page.locator(selector)).to_be_visible()
            expect(page).to_have_url(base + route)
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.locator('nav [data-nav="My Page"]:visible').first.click()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.locator('nav [data-nav="Analytics"]:visible').first.click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        page.go_back()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.go_forward()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        # Verify protected Settings destinations in the root-domain build.
        settings = '/home/settings'
        settings_pages = [
            ('account','Account Details','Profile'),
            ('security','Security','Security'),
            ('subscription-info','Subscription Information','Subscription Information'),
            ('profiles','My Profiles','My Profiles'),
            ('create-profile','Create New Profile','Create New Profile'),
            ('domain','Custom Domain','Custom Domain'),
            ('qr-code','QR Code','QR Code'),
            ('embed','Embed','Embed'),
            ('appearance','Appearance','Appearance'),
            ('language','Language','Language'),
            ('support','Help & Support','Help & Support'),
            ('privacy','Privacy Policy','Privacy Policy'),
            ('terms','Terms of Service','Terms of Service'),
        ]
        for slug, label, title in settings_pages:
            page.goto(base + settings)
            expect(page.locator('#panelTitle')).to_have_text('Settings')
            key = {'account':'profile','qr-code':'qr'}.get(slug,slug)
            page.locator(f'button[data-ps-page="{key}"]').click()
            expect(page).to_have_url(base + settings + '/' + slug)
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page.locator('#mobileNav [data-nav="Account"]')).to_have_attribute('aria-current','page')
            page.reload()
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page).to_have_url(base + settings + '/' + slug)
        page.goto(base + settings)
        page.get_by_role('button',name='Security',exact=True).click()
        page.go_back()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(page.locator('#panelTitle')).to_have_text('Security')
        expect(page).to_have_url(base + settings + '/security')
        expect(page.locator('[data-security-info]')).to_contain_text('Signed in')
        expect(page.locator('[data-method-summary]')).to_have_text('Email and password')
        page.locator('[data-password-reset]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).to_be_visible()
        page.locator('[data-reset-cancel]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        expect(page.locator('[data-security-confirm]')).to_be_visible()
        page.locator('[data-security-cancel]').click()
        expect(page.locator('[data-security-confirm]')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        page.locator('[data-security-revoke]').click()
        expect(page.locator('[data-security-result]')).to_contain_text('Other sessions have been revoked')
        assert page.evaluate("async()=>!!(await PaperStishCloud.auth.getUser()).data.user")
        page.goto(base + settings)
        page.get_by_role('button',name='Subscription',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        modal=page.locator('#ps-subscription-dialog')
        frame=page.frame_locator('#ps-subscription-dialog iframe')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.go_back()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        expect(page).to_have_url(base + settings + '/subscription')
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.goto(base + settings + '/subscription-info')
        page.get_by_role('button',name='View plans',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings + '/subscription-info')
        expect(page.locator('#panelTitle')).to_have_text('Subscription Information')
        page.goto(base + settings + '/subscription/')
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings)
        # Warm reopen must render the previously confirmed save even while
        # revalidation is blocked; tab changes must not mount a skeleton.
        cache_key = 'paperstish-dashboard-cache-v1:' + endpoint
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.wait_for_function("(key) => !!localStorage.getItem(key)", arg=cache_key)
        pending_refresh = []
        warm_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def hold_refresh(route):
            pending_refresh.append(route)
        page.route(warm_pattern, hold_refresh)
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#homeName')).to_have_text('Separate account')
        expect(page.locator('#ps-boot')).to_have_count(0)
        for _ in range(100):
            if pending_refresh:
                break
            page.wait_for_timeout(50)
        assert pending_refresh, 'Expected background revalidation'
        page.locator('#mobileNav [data-nav="My Page"]').click()
        expect(page.locator('#myPageView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        with page.expect_response(lambda response: warm_pattern.search(response.url) is not None):
            pending_refresh[0].continue_()
        page.unroute(warm_pattern)
        # Cold boot: clear only the test snapshot, not auth or actual saved data.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        # Hold the first private draft fetch; navigation must still be usable
        # while loading, and switching routes must not render stale content.
        pending_reads = []
        read_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def delay_first_read(route):
            if not pending_reads:
                pending_reads.append(route)
            else:
                route.continue_()
        page.route(read_pattern, delay_first_read)
        page.goto(base + '/home', wait_until='domcontentloaded')
        expect(page.locator('#ps-boot')).to_be_visible()
        expect(page.locator('#ps-boot')).not_to_have_attribute('data-ps-pending','')
        expect(page.locator('#ps-boot .ps-boot-home .ps-boot-hero')).to_be_visible()
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','true')
        expect(page.locator('#homeDashboard')).to_be_hidden()
        for _ in range(100):
            if pending_reads:
                break
            page.wait_for_timeout(50)
        assert pending_reads, 'Expected a pending private draft read'
        # Verify actual approved mobile navigation and Home geometry, not just
        # visibility. Compare the four card positions and exact icon markup.
        def bounds(selectors):
            return [page.locator(selector).first.bounding_box() for selector in selectors]
        loading_boxes = bounds(['#ps-boot .ps-approved-brand','#ps-boot .ps-boot-hero',
            '#ps-boot .ps-boot-home .ps-boot-grid','#ps-boot .ps-boot-nav'])
        loading_icons = page.locator('#ps-boot .ps-boot-nav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        page.locator('#ps-boot [data-boot-route="analytics"]').click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.unroute(read_pattern)
        # A failed request removes the pulsing placeholders, offers retry,
        # and leaves the safe navigation shell available.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        page.route(read_pattern, lambda route: route.abort())
        page.goto(base + '/home')
        expect(page.locator('#ps-boot')).to_contain_text('Could not load PaperStish')
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','false')
        expect(page.locator('#ps-boot .ps-skeleton')).to_have_count(0)
        page.unroute(read_pattern)
        page.locator('#ps-boot').get_by_role('button',name='Retry',exact=True).click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        loaded_boxes = bounds(['#homeDashboard .ps-approved-brand','#homeDashboard .home-hero',
            '#homeDashboard .home-middle','#mobileNav'])
        for loading, loaded in zip(loading_boxes, loaded_boxes):
            assert loading and loaded
            assert all(abs(loading[k]-loaded[k]) <= 3 for k in ['x','y','width','height']), (loading,loaded)
        loaded_icons = page.locator('#mobileNav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        assert loading_icons == loaded_icons
        expect(page.locator('#mobileNav button')).to_have_count(4)
        expect(page.locator('#homeDashboard .home-shortcut')).to_have_count(3)
        page.locator('#mobileNav [data-nav="Account"]').click()
        expect(page).to_have_url(base + '/home/settings')
        expect(page.locator('#mobileNav')).to_be_visible()
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        # Editor startup must never show a dashboard skeleton, even on slow data.
        editor_reads = []
        def hold_editor_read(route):
            editor_reads.append(route)
        page.route(read_pattern, hold_editor_read)
        page.goto(base + '/profile-editor.html', wait_until='domcontentloaded')
        for _ in range(100):
            if editor_reads:
                break
            page.wait_for_timeout(50)
        assert editor_reads, 'Expected a pending editor draft read'
        expect(page.locator('#ps-boot')).to_have_count(0)
        expect(page.locator('link[href="assets/css/skeleton.css"]')).to_have_count(0)
        editor_reads[0].continue_()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.unroute(read_pattern)
        page.goto(base + '/auth.html')
        expect(page).to_have_url(base + '/home')
        # Publication runs against a synthetic profile in this disposable stack.
        # Saving never changes public state, and a guest can read only the
        # explicit snapshot, not the source draft or account metadata.
        slug = 'pub-' + uuid4().hex[:20]
        def public_snapshot():
            headers={'apikey':public_key}
            if public_key.count('.') == 2:
                headers['Authorization']='Bearer '+public_key
            return api(endpoint+'/rest/v1/rpc/get_published_profile',{'p_username':slug},headers)
        page.goto(base+'/home/settings/account')
        expect(page.locator('#pfUsername')).to_be_visible()
        page.locator('#pfUsername').fill(slug)
        page.locator('.pf-save').click()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        assert public_snapshot() is None
        page.goto(base+'/home/my-page')
        page.locator('[data-action="publish"]:visible').first.click()
        expect(page).to_have_url(base+'/home/editor?publish=1')
        expect(page.locator('#vsh')).to_be_visible()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Publish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        expect(page.locator('#publication-controls a')).to_have_attribute('href',base+'/'+slug)
        snapshot=public_snapshot()
        assert snapshot and 'Separate account' in snapshot['markup']
        assert set(snapshot)=={'markup','title','css','font','noindex'}
        assert 'id="sheet"' not in snapshot['markup'] and 'id="tb"' not in snapshot['markup']
        # Ingest synthetic events only against the disposable local stack.
        token = 'local-analytics-fixture'
        subprocess.run(['docker','exec','-i','supabase_db_paperstish','psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],
            input="insert into paperstish_private.analytics_secret(singleton,token_hash) values(true,sha256(convert_to('local-analytics-fixture','UTF8'))) on conflict(singleton) do update set token_hash=excluded.token_hash;",
            text=True,check=True,capture_output=True)
        headers={'apikey':public_key}
        if public_key.count('.') == 2:
            headers['Authorization']='Bearer '+public_key
        visit=str(uuid4())
        assert api(endpoint+'/rest/v1/rpc/record_analytics_view',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_source':'Instagram','p_country':'IN','p_device':'Mobile','p_visitor':'A'*43},headers)
        assert api(endpoint+'/rest/v1/rpc/record_analytics_click',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_link_key':'outbound:1','p_label':'Analytics test link'},headers)
        page.goto(base+'/home/analytics')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        expect(page.locator('#clickedVisits')).to_have_text('1 clicked visit')
        page.locator('[data-analytics-tab="unique_visitors"]').click()
        expect(page.locator('.analytics-chart-value')).to_contain_text('1 estimated visitor')
        with page.expect_download() as export:
            page.locator('#analyticsExport').click()
        with export.value.path().open(encoding='utf-8-sig', newline='') as report:
            rows = list(csv.reader(report))
        assert rows[1][2:] == ['1','1','1','1','1','100.0']
        assert len([r for r in rows if r[0]=='Daily (UTC)']) == 7
        assert any(r[0]=='Link' and r[1]=='Analytics test link' and r[5]=='1' for r in rows)
        expect(page.locator('#analyticsSources')).to_contain_text('Instagram')
        expect(page.locator('#analyticsVisitors')).to_contain_text('India')
        expect(page.locator('#analyticsLinks')).to_contain_text('Analytics test link')
        page.locator('[data-analytics-tab="devices"]').click()
        expect(page.locator('#analyticsVisitors')).to_contain_text('Mobile')
        page.locator('#analyticsRange').select_option('90')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        page.goto(base+'/home/editor?publish=1')
        page.reload()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Unpublish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        assert public_snapshot() is None
        guest = browser.new_page()
        guest.goto(base + '/home/settings/subscription')
        expect(guest).to_have_url(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        guest.goto(base + '/signup')
        expect(guest.locator('#app')).to_have_class('signup')
        guest.goto(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        browser.close()
    print('PASS: password sessions, email signup and login codes, password recovery, private image and font storage, automatic cleanup and image restoration, both save screens, cross-device reads, cross-device conflict recovery in both editors, account isolation and sign-out.')


if __name__ == '__main__':
    main()
))
        expect(c.locator('#accountThumb')).to_have_attribute('src',re.compile('avatar-portrait-male.webp
        c.goto(base + '/profile-editor.html')
        expect(c.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-male.webp$'))
        if c.locator('#coachx').is_visible():
            c.locator('#coachx').click()
        c.locator('#scroll .hero').click()
        c.get_by_role('button',name='Female avatar',exact=True).click()
        expect(c.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        other_id=c.evaluate('PaperStishCloud.owner')
        portrait_row=api(endpoint + '/rest/v1/profile_drafts?select=document&owner_id=eq.' + other_id,
                         headers={'apikey':secret,'Authorization':'Bearer '+secret})[0]['document']
        assert portrait_row['dashboard']['avatar'] == portrait_row['editor']['image'] == 'assets/images/avatar-portrait-female.webp'
        c.goto(base+'/index.html')
        expect(c.locator('#livePreview .p-avatar')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        expect(c.locator('#homeName')).to_have_text('Separate account')
        a.goto(base + '/index.html')
        expect(a.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        c.goto(base + '/profile-editor.html')
        expect(c).to_have_url(base + '/auth.html')
        c.get_by_label('Your email').fill(signup)
        c.get_by_role('button', name='Continue →', exact=True).click()
        verify_code(c, mail, signup)
        expect(c.locator('#homeName')).to_have_text('My page')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(other)
        c.get_by_role('button', name='Log in with an email code').click()
        verify_code(c, mail, other)
        expect(c.locator('#homeName')).to_have_text('Separate account')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(owner)
        c.get_by_role('button', name='Forgot password?').click()
        field = c.get_by_label('Email code')
        expect(field).to_be_visible()
        with c.expect_request(lambda req: '/auth/v1/verify' in req.url and req.method == 'POST') as verification:
            verify_code(c, mail, owner)
        assert verification.value.post_data_json['type'] == 'recovery'
        new_password = secrets.token_urlsafe(22)
        c.get_by_label('New password').fill(new_password)
        c.get_by_role('button', name='Continue', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        login(c, base, owner, new_password)
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        verify_cleanup(c, base, user_id, read_owner_row, avatar)
        # Verify creation and switching in the real account UI.
        c.goto(base + '/index.html')
        c.locator('[data-open="account"]:visible').first.click()
        expect(c.get_by_role('button', name='Connected Accounts')).to_have_count(0)
        c.get_by_role('button', name='Create New Profile', exact=True).click()
        c.get_by_label('Profile name').fill('Writing')
        c.get_by_label('Username').fill('writing-test')
        c.get_by_role('button', name='Create Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing', timeout=30000)
        created_id = c.evaluate('PaperStishCloud.profileId')
        assert created_id
        edit_name(c, base, 'Writing project')
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        c.goto(base + '/index.html')
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        expect(c.locator('[data-profile-select="default"]')).to_contain_text('Saved on device one')
        c.locator('[data-profile-select="default"]').click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        assert read_owner_row()['document']['dashboard']['name'] == 'Saved on device one'
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        c.locator(f'[data-profile-select="{created_id}"]').click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.reload()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        # Profile management: rename the private label, copy the draft, cancel
        # deletion, then remove only the copied profile.
        def profiles():
            c.locator('[data-open="account"]:visible').first.click()
            c.get_by_role('button', name='My Profiles', exact=True).click()

        profiles()
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Rename', exact=True).click()
        c.get_by_label('Profile label').fill('Writing archive')
        c.get_by_role('button', name='Rename Profile', exact=True).click()
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Duplicate', exact=True).click()
        c.get_by_label('Profile label').fill('Writing copy')
        c.get_by_role('button', name='Duplicate Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        expect(c.locator('#homeDashboard')).to_be_visible()
        copied_id = c.evaluate('PaperStishCloud.profileId')
        assert copied_id and copied_id != created_id
        copied = c.evaluate("PaperStishProject.open('dashboard').state")
        assert copied['username'] == '' and copied['domain'] == ''
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_contain_text('Writing copy')
        c.locator(f'[data-profile-menu="{copied_id}"]').click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Cancel', exact=True).click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_be_visible()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_have_count(0)
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator('[data-profile-menu="default"]').click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_have_count(0)
        browser.close()
    # Check the hosted root-domain build using the actual generated rewrite rules.
    subprocess.run(['npm','run','build'], cwd=ROOT, env={**env, 'PAPERSTISH_CLEAN_ROUTES':'1'}, check=True)
    with serve_build(clean_routes=True) as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={'width':390,'height':844}, reduced_motion='reduce')
        page.goto(base + '/index.html/editor')
        expect(page).to_have_url(base + '/login')
        page.get_by_role('textbox', name='Email address').fill(other)
        page.get_by_label('Password', exact=True).fill(password)
        page.get_by_role('button', name='Log in →').click()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.reload()
        expect(page.locator('#page')).to_be_visible()
        for route, selector in [('/home','#homeDashboard'),('/home/analytics','#analyticsView'),('/home/settings','#editor'),('/home/my-page','#myPageView')]:
            page.goto(base + route)
            expect(page.locator(selector)).to_be_visible()
            expect(page).to_have_url(base + route)
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.locator('nav [data-nav="My Page"]:visible').first.click()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.locator('nav [data-nav="Analytics"]:visible').first.click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        page.go_back()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.go_forward()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        # Verify protected Settings destinations in the root-domain build.
        settings = '/home/settings'
        settings_pages = [
            ('account','Account Details','Profile'),
            ('security','Security','Security'),
            ('subscription-info','Subscription Information','Subscription Information'),
            ('profiles','My Profiles','My Profiles'),
            ('create-profile','Create New Profile','Create New Profile'),
            ('domain','Custom Domain','Custom Domain'),
            ('qr-code','QR Code','QR Code'),
            ('embed','Embed','Embed'),
            ('appearance','Appearance','Appearance'),
            ('language','Language','Language'),
            ('support','Help & Support','Help & Support'),
            ('privacy','Privacy Policy','Privacy Policy'),
            ('terms','Terms of Service','Terms of Service'),
        ]
        for slug, label, title in settings_pages:
            page.goto(base + settings)
            expect(page.locator('#panelTitle')).to_have_text('Settings')
            key = {'account':'profile','qr-code':'qr'}.get(slug,slug)
            page.locator(f'button[data-ps-page="{key}"]').click()
            expect(page).to_have_url(base + settings + '/' + slug)
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page.locator('#mobileNav [data-nav="Account"]')).to_have_attribute('aria-current','page')
            page.reload()
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page).to_have_url(base + settings + '/' + slug)
        page.goto(base + settings)
        page.get_by_role('button',name='Security',exact=True).click()
        page.go_back()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(page.locator('#panelTitle')).to_have_text('Security')
        expect(page).to_have_url(base + settings + '/security')
        expect(page.locator('[data-security-info]')).to_contain_text('Signed in')
        expect(page.locator('[data-method-summary]')).to_have_text('Email and password')
        page.locator('[data-password-reset]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).to_be_visible()
        page.locator('[data-reset-cancel]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        expect(page.locator('[data-security-confirm]')).to_be_visible()
        page.locator('[data-security-cancel]').click()
        expect(page.locator('[data-security-confirm]')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        page.locator('[data-security-revoke]').click()
        expect(page.locator('[data-security-result]')).to_contain_text('Other sessions have been revoked')
        assert page.evaluate("async()=>!!(await PaperStishCloud.auth.getUser()).data.user")
        page.goto(base + settings)
        page.get_by_role('button',name='Subscription',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        modal=page.locator('#ps-subscription-dialog')
        frame=page.frame_locator('#ps-subscription-dialog iframe')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.go_back()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        expect(page).to_have_url(base + settings + '/subscription')
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.goto(base + settings + '/subscription-info')
        page.get_by_role('button',name='View plans',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings + '/subscription-info')
        expect(page.locator('#panelTitle')).to_have_text('Subscription Information')
        page.goto(base + settings + '/subscription/')
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings)
        # Warm reopen must render the previously confirmed save even while
        # revalidation is blocked; tab changes must not mount a skeleton.
        cache_key = 'paperstish-dashboard-cache-v1:' + endpoint
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.wait_for_function("(key) => !!localStorage.getItem(key)", arg=cache_key)
        pending_refresh = []
        warm_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def hold_refresh(route):
            pending_refresh.append(route)
        page.route(warm_pattern, hold_refresh)
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#homeName')).to_have_text('Separate account')
        expect(page.locator('#ps-boot')).to_have_count(0)
        for _ in range(100):
            if pending_refresh:
                break
            page.wait_for_timeout(50)
        assert pending_refresh, 'Expected background revalidation'
        page.locator('#mobileNav [data-nav="My Page"]').click()
        expect(page.locator('#myPageView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        with page.expect_response(lambda response: warm_pattern.search(response.url) is not None):
            pending_refresh[0].continue_()
        page.unroute(warm_pattern)
        # Cold boot: clear only the test snapshot, not auth or actual saved data.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        # Hold the first private draft fetch; navigation must still be usable
        # while loading, and switching routes must not render stale content.
        pending_reads = []
        read_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def delay_first_read(route):
            if not pending_reads:
                pending_reads.append(route)
            else:
                route.continue_()
        page.route(read_pattern, delay_first_read)
        page.goto(base + '/home', wait_until='domcontentloaded')
        expect(page.locator('#ps-boot')).to_be_visible()
        expect(page.locator('#ps-boot')).not_to_have_attribute('data-ps-pending','')
        expect(page.locator('#ps-boot .ps-boot-home .ps-boot-hero')).to_be_visible()
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','true')
        expect(page.locator('#homeDashboard')).to_be_hidden()
        for _ in range(100):
            if pending_reads:
                break
            page.wait_for_timeout(50)
        assert pending_reads, 'Expected a pending private draft read'
        # Verify actual approved mobile navigation and Home geometry, not just
        # visibility. Compare the four card positions and exact icon markup.
        def bounds(selectors):
            return [page.locator(selector).first.bounding_box() for selector in selectors]
        loading_boxes = bounds(['#ps-boot .ps-approved-brand','#ps-boot .ps-boot-hero',
            '#ps-boot .ps-boot-home .ps-boot-grid','#ps-boot .ps-boot-nav'])
        loading_icons = page.locator('#ps-boot .ps-boot-nav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        page.locator('#ps-boot [data-boot-route="analytics"]').click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.unroute(read_pattern)
        # A failed request removes the pulsing placeholders, offers retry,
        # and leaves the safe navigation shell available.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        page.route(read_pattern, lambda route: route.abort())
        page.goto(base + '/home')
        expect(page.locator('#ps-boot')).to_contain_text('Could not load PaperStish')
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','false')
        expect(page.locator('#ps-boot .ps-skeleton')).to_have_count(0)
        page.unroute(read_pattern)
        page.locator('#ps-boot').get_by_role('button',name='Retry',exact=True).click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        loaded_boxes = bounds(['#homeDashboard .ps-approved-brand','#homeDashboard .home-hero',
            '#homeDashboard .home-middle','#mobileNav'])
        for loading, loaded in zip(loading_boxes, loaded_boxes):
            assert loading and loaded
            assert all(abs(loading[k]-loaded[k]) <= 3 for k in ['x','y','width','height']), (loading,loaded)
        loaded_icons = page.locator('#mobileNav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        assert loading_icons == loaded_icons
        expect(page.locator('#mobileNav button')).to_have_count(4)
        expect(page.locator('#homeDashboard .home-shortcut')).to_have_count(3)
        page.locator('#mobileNav [data-nav="Account"]').click()
        expect(page).to_have_url(base + '/home/settings')
        expect(page.locator('#mobileNav')).to_be_visible()
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        # Editor startup must never show a dashboard skeleton, even on slow data.
        editor_reads = []
        def hold_editor_read(route):
            editor_reads.append(route)
        page.route(read_pattern, hold_editor_read)
        page.goto(base + '/profile-editor.html', wait_until='domcontentloaded')
        for _ in range(100):
            if editor_reads:
                break
            page.wait_for_timeout(50)
        assert editor_reads, 'Expected a pending editor draft read'
        expect(page.locator('#ps-boot')).to_have_count(0)
        expect(page.locator('link[href="assets/css/skeleton.css"]')).to_have_count(0)
        editor_reads[0].continue_()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.unroute(read_pattern)
        page.goto(base + '/auth.html')
        expect(page).to_have_url(base + '/home')
        # Publication runs against a synthetic profile in this disposable stack.
        # Saving never changes public state, and a guest can read only the
        # explicit snapshot, not the source draft or account metadata.
        slug = 'pub-' + uuid4().hex[:20]
        def public_snapshot():
            headers={'apikey':public_key}
            if public_key.count('.') == 2:
                headers['Authorization']='Bearer '+public_key
            return api(endpoint+'/rest/v1/rpc/get_published_profile',{'p_username':slug},headers)
        page.goto(base+'/home/settings/account')
        expect(page.locator('#pfUsername')).to_be_visible()
        page.locator('#pfUsername').fill(slug)
        page.locator('.pf-save').click()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        assert public_snapshot() is None
        page.goto(base+'/home/my-page')
        page.locator('[data-action="publish"]:visible').first.click()
        expect(page).to_have_url(base+'/home/editor?publish=1')
        expect(page.locator('#vsh')).to_be_visible()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Publish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        expect(page.locator('#publication-controls a')).to_have_attribute('href',base+'/'+slug)
        snapshot=public_snapshot()
        assert snapshot and 'Separate account' in snapshot['markup']
        assert set(snapshot)=={'markup','title','css','font','noindex'}
        assert 'id="sheet"' not in snapshot['markup'] and 'id="tb"' not in snapshot['markup']
        # Ingest synthetic events only against the disposable local stack.
        token = 'local-analytics-fixture'
        subprocess.run(['docker','exec','-i','supabase_db_paperstish','psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],
            input="insert into paperstish_private.analytics_secret(singleton,token_hash) values(true,sha256(convert_to('local-analytics-fixture','UTF8'))) on conflict(singleton) do update set token_hash=excluded.token_hash;",
            text=True,check=True,capture_output=True)
        headers={'apikey':public_key}
        if public_key.count('.') == 2:
            headers['Authorization']='Bearer '+public_key
        visit=str(uuid4())
        assert api(endpoint+'/rest/v1/rpc/record_analytics_view',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_source':'Instagram','p_country':'IN','p_device':'Mobile','p_visitor':'A'*43},headers)
        assert api(endpoint+'/rest/v1/rpc/record_analytics_click',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_link_key':'outbound:1','p_label':'Analytics test link'},headers)
        page.goto(base+'/home/analytics')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        expect(page.locator('#clickedVisits')).to_have_text('1 clicked visit')
        page.locator('[data-analytics-tab="unique_visitors"]').click()
        expect(page.locator('.analytics-chart-value')).to_contain_text('1 estimated visitor')
        with page.expect_download() as export:
            page.locator('#analyticsExport').click()
        with export.value.path().open(encoding='utf-8-sig', newline='') as report:
            rows = list(csv.reader(report))
        assert rows[1][2:] == ['1','1','1','1','1','100.0']
        assert len([r for r in rows if r[0]=='Daily (UTC)']) == 7
        assert any(r[0]=='Link' and r[1]=='Analytics test link' and r[5]=='1' for r in rows)
        expect(page.locator('#analyticsSources')).to_contain_text('Instagram')
        expect(page.locator('#analyticsVisitors')).to_contain_text('India')
        expect(page.locator('#analyticsLinks')).to_contain_text('Analytics test link')
        page.locator('[data-analytics-tab="devices"]').click()
        expect(page.locator('#analyticsVisitors')).to_contain_text('Mobile')
        page.locator('#analyticsRange').select_option('90')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        page.goto(base+'/home/editor?publish=1')
        page.reload()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Unpublish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        assert public_snapshot() is None
        guest = browser.new_page()
        guest.goto(base + '/home/settings/subscription')
        expect(guest).to_have_url(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        guest.goto(base + '/signup')
        expect(guest.locator('#app')).to_have_class('signup')
        guest.goto(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        browser.close()
    print('PASS: password sessions, email signup and login codes, password recovery, private image and font storage, automatic cleanup and image restoration, both save screens, cross-device reads, cross-device conflict recovery in both editors, account isolation and sign-out.')


if __name__ == '__main__':
    main()
))
        assert c.locator('#accountThumb').evaluate("img => img.src === document.querySelector('#livePreview .p-avatar').src")
        c.goto(base + '/profile-editor.html')
        expect(c.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-male.webp$'))
        if c.locator('#coachx').is_visible():
            c.locator('#coachx').click()
        c.locator('#scroll .hero').click()
        c.get_by_role('button',name='Female avatar',exact=True).click()
        expect(c.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        other_id=c.evaluate('PaperStishCloud.owner')
        portrait_row=api(endpoint + '/rest/v1/profile_drafts?select=document&owner_id=eq.' + other_id,
                         headers={'apikey':secret,'Authorization':'Bearer '+secret})[0]['document']
        assert portrait_row['dashboard']['avatar'] == portrait_row['editor']['image'] == 'assets/images/avatar-portrait-female.webp'
        c.goto(base+'/index.html')
        expect(c.locator('#livePreview .p-avatar')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        expect(c.locator('#homeName')).to_have_text('Separate account')
        a.goto(base + '/index.html')
        expect(a.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        c.goto(base + '/profile-editor.html')
        expect(c).to_have_url(base + '/auth.html')
        c.get_by_label('Your email').fill(signup)
        c.get_by_role('button', name='Continue →', exact=True).click()
        verify_code(c, mail, signup)
        expect(c.locator('#homeName')).to_have_text('My page')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(other)
        c.get_by_role('button', name='Log in with an email code').click()
        verify_code(c, mail, other)
        expect(c.locator('#homeName')).to_have_text('Separate account')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(owner)
        c.get_by_role('button', name='Forgot password?').click()
        field = c.get_by_label('Email code')
        expect(field).to_be_visible()
        with c.expect_request(lambda req: '/auth/v1/verify' in req.url and req.method == 'POST') as verification:
            verify_code(c, mail, owner)
        assert verification.value.post_data_json['type'] == 'recovery'
        new_password = secrets.token_urlsafe(22)
        c.get_by_label('New password').fill(new_password)
        c.get_by_role('button', name='Continue', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        login(c, base, owner, new_password)
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        verify_cleanup(c, base, user_id, read_owner_row, avatar)
        # Verify creation and switching in the real account UI.
        c.goto(base + '/index.html')
        c.locator('[data-open="account"]:visible').first.click()
        expect(c.get_by_role('button', name='Connected Accounts')).to_have_count(0)
        c.get_by_role('button', name='Create New Profile', exact=True).click()
        c.get_by_label('Profile name').fill('Writing')
        c.get_by_label('Username').fill('writing-test')
        c.get_by_role('button', name='Create Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing', timeout=30000)
        created_id = c.evaluate('PaperStishCloud.profileId')
        assert created_id
        edit_name(c, base, 'Writing project')
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        c.goto(base + '/index.html')
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        expect(c.locator('[data-profile-select="default"]')).to_contain_text('Saved on device one')
        c.locator('[data-profile-select="default"]').click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        assert read_owner_row()['document']['dashboard']['name'] == 'Saved on device one'
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        c.locator(f'[data-profile-select="{created_id}"]').click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.reload()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        # Profile management: rename the private label, copy the draft, cancel
        # deletion, then remove only the copied profile.
        def profiles():
            c.locator('[data-open="account"]:visible').first.click()
            c.get_by_role('button', name='My Profiles', exact=True).click()

        profiles()
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Rename', exact=True).click()
        c.get_by_label('Profile label').fill('Writing archive')
        c.get_by_role('button', name='Rename Profile', exact=True).click()
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Duplicate', exact=True).click()
        c.get_by_label('Profile label').fill('Writing copy')
        c.get_by_role('button', name='Duplicate Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        expect(c.locator('#homeDashboard')).to_be_visible()
        copied_id = c.evaluate('PaperStishCloud.profileId')
        assert copied_id and copied_id != created_id
        copied = c.evaluate("PaperStishProject.open('dashboard').state")
        assert copied['username'] == '' and copied['domain'] == ''
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_contain_text('Writing copy')
        c.locator(f'[data-profile-menu="{copied_id}"]').click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Cancel', exact=True).click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_be_visible()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_have_count(0)
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator('[data-profile-menu="default"]').click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_have_count(0)
        browser.close()
    # Check the hosted root-domain build using the actual generated rewrite rules.
    subprocess.run(['npm','run','build'], cwd=ROOT, env={**env, 'PAPERSTISH_CLEAN_ROUTES':'1'}, check=True)
    with serve_build(clean_routes=True) as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={'width':390,'height':844}, reduced_motion='reduce')
        page.goto(base + '/index.html/editor')
        expect(page).to_have_url(base + '/login')
        page.get_by_role('textbox', name='Email address').fill(other)
        page.get_by_label('Password', exact=True).fill(password)
        page.get_by_role('button', name='Log in →').click()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.reload()
        expect(page.locator('#page')).to_be_visible()
        for route, selector in [('/home','#homeDashboard'),('/home/analytics','#analyticsView'),('/home/settings','#editor'),('/home/my-page','#myPageView')]:
            page.goto(base + route)
            expect(page.locator(selector)).to_be_visible()
            expect(page).to_have_url(base + route)
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.locator('nav [data-nav="My Page"]:visible').first.click()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.locator('nav [data-nav="Analytics"]:visible').first.click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        page.go_back()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.go_forward()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        # Verify protected Settings destinations in the root-domain build.
        settings = '/home/settings'
        settings_pages = [
            ('account','Account Details','Profile'),
            ('security','Security','Security'),
            ('subscription-info','Subscription Information','Subscription Information'),
            ('profiles','My Profiles','My Profiles'),
            ('create-profile','Create New Profile','Create New Profile'),
            ('domain','Custom Domain','Custom Domain'),
            ('qr-code','QR Code','QR Code'),
            ('embed','Embed','Embed'),
            ('appearance','Appearance','Appearance'),
            ('language','Language','Language'),
            ('support','Help & Support','Help & Support'),
            ('privacy','Privacy Policy','Privacy Policy'),
            ('terms','Terms of Service','Terms of Service'),
        ]
        for slug, label, title in settings_pages:
            page.goto(base + settings)
            expect(page.locator('#panelTitle')).to_have_text('Settings')
            key = {'account':'profile','qr-code':'qr'}.get(slug,slug)
            page.locator(f'button[data-ps-page="{key}"]').click()
            expect(page).to_have_url(base + settings + '/' + slug)
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page.locator('#mobileNav [data-nav="Account"]')).to_have_attribute('aria-current','page')
            page.reload()
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page).to_have_url(base + settings + '/' + slug)
        page.goto(base + settings)
        page.get_by_role('button',name='Security',exact=True).click()
        page.go_back()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(page.locator('#panelTitle')).to_have_text('Security')
        expect(page).to_have_url(base + settings + '/security')
        expect(page.locator('[data-security-info]')).to_contain_text('Signed in')
        expect(page.locator('[data-method-summary]')).to_have_text('Email and password')
        page.locator('[data-password-reset]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).to_be_visible()
        page.locator('[data-reset-cancel]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        expect(page.locator('[data-security-confirm]')).to_be_visible()
        page.locator('[data-security-cancel]').click()
        expect(page.locator('[data-security-confirm]')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        page.locator('[data-security-revoke]').click()
        expect(page.locator('[data-security-result]')).to_contain_text('Other sessions have been revoked')
        assert page.evaluate("async()=>!!(await PaperStishCloud.auth.getUser()).data.user")
        page.goto(base + settings)
        page.get_by_role('button',name='Subscription',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        modal=page.locator('#ps-subscription-dialog')
        frame=page.frame_locator('#ps-subscription-dialog iframe')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.go_back()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        expect(page).to_have_url(base + settings + '/subscription')
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.goto(base + settings + '/subscription-info')
        page.get_by_role('button',name='View plans',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings + '/subscription-info')
        expect(page.locator('#panelTitle')).to_have_text('Subscription Information')
        page.goto(base + settings + '/subscription/')
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings)
        # Warm reopen must render the previously confirmed save even while
        # revalidation is blocked; tab changes must not mount a skeleton.
        cache_key = 'paperstish-dashboard-cache-v1:' + endpoint
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.wait_for_function("(key) => !!localStorage.getItem(key)", arg=cache_key)
        pending_refresh = []
        warm_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def hold_refresh(route):
            pending_refresh.append(route)
        page.route(warm_pattern, hold_refresh)
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#homeName')).to_have_text('Separate account')
        expect(page.locator('#ps-boot')).to_have_count(0)
        for _ in range(100):
            if pending_refresh:
                break
            page.wait_for_timeout(50)
        assert pending_refresh, 'Expected background revalidation'
        page.locator('#mobileNav [data-nav="My Page"]').click()
        expect(page.locator('#myPageView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        with page.expect_response(lambda response: warm_pattern.search(response.url) is not None):
            pending_refresh[0].continue_()
        page.unroute(warm_pattern)
        # Cold boot: clear only the test snapshot, not auth or actual saved data.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        # Hold the first private draft fetch; navigation must still be usable
        # while loading, and switching routes must not render stale content.
        pending_reads = []
        read_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def delay_first_read(route):
            if not pending_reads:
                pending_reads.append(route)
            else:
                route.continue_()
        page.route(read_pattern, delay_first_read)
        page.goto(base + '/home', wait_until='domcontentloaded')
        expect(page.locator('#ps-boot')).to_be_visible()
        expect(page.locator('#ps-boot')).not_to_have_attribute('data-ps-pending','')
        expect(page.locator('#ps-boot .ps-boot-home .ps-boot-hero')).to_be_visible()
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','true')
        expect(page.locator('#homeDashboard')).to_be_hidden()
        for _ in range(100):
            if pending_reads:
                break
            page.wait_for_timeout(50)
        assert pending_reads, 'Expected a pending private draft read'
        # Verify actual approved mobile navigation and Home geometry, not just
        # visibility. Compare the four card positions and exact icon markup.
        def bounds(selectors):
            return [page.locator(selector).first.bounding_box() for selector in selectors]
        loading_boxes = bounds(['#ps-boot .ps-approved-brand','#ps-boot .ps-boot-hero',
            '#ps-boot .ps-boot-home .ps-boot-grid','#ps-boot .ps-boot-nav'])
        loading_icons = page.locator('#ps-boot .ps-boot-nav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        page.locator('#ps-boot [data-boot-route="analytics"]').click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.unroute(read_pattern)
        # A failed request removes the pulsing placeholders, offers retry,
        # and leaves the safe navigation shell available.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        page.route(read_pattern, lambda route: route.abort())
        page.goto(base + '/home')
        expect(page.locator('#ps-boot')).to_contain_text('Could not load PaperStish')
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','false')
        expect(page.locator('#ps-boot .ps-skeleton')).to_have_count(0)
        page.unroute(read_pattern)
        page.locator('#ps-boot').get_by_role('button',name='Retry',exact=True).click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        loaded_boxes = bounds(['#homeDashboard .ps-approved-brand','#homeDashboard .home-hero',
            '#homeDashboard .home-middle','#mobileNav'])
        for loading, loaded in zip(loading_boxes, loaded_boxes):
            assert loading and loaded
            assert all(abs(loading[k]-loaded[k]) <= 3 for k in ['x','y','width','height']), (loading,loaded)
        loaded_icons = page.locator('#mobileNav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        assert loading_icons == loaded_icons
        expect(page.locator('#mobileNav button')).to_have_count(4)
        expect(page.locator('#homeDashboard .home-shortcut')).to_have_count(3)
        page.locator('#mobileNav [data-nav="Account"]').click()
        expect(page).to_have_url(base + '/home/settings')
        expect(page.locator('#mobileNav')).to_be_visible()
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        # Editor startup must never show a dashboard skeleton, even on slow data.
        editor_reads = []
        def hold_editor_read(route):
            editor_reads.append(route)
        page.route(read_pattern, hold_editor_read)
        page.goto(base + '/profile-editor.html', wait_until='domcontentloaded')
        for _ in range(100):
            if editor_reads:
                break
            page.wait_for_timeout(50)
        assert editor_reads, 'Expected a pending editor draft read'
        expect(page.locator('#ps-boot')).to_have_count(0)
        expect(page.locator('link[href="assets/css/skeleton.css"]')).to_have_count(0)
        editor_reads[0].continue_()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.unroute(read_pattern)
        page.goto(base + '/auth.html')
        expect(page).to_have_url(base + '/home')
        # Publication runs against a synthetic profile in this disposable stack.
        # Saving never changes public state, and a guest can read only the
        # explicit snapshot, not the source draft or account metadata.
        slug = 'pub-' + uuid4().hex[:20]
        def public_snapshot():
            headers={'apikey':public_key}
            if public_key.count('.') == 2:
                headers['Authorization']='Bearer '+public_key
            return api(endpoint+'/rest/v1/rpc/get_published_profile',{'p_username':slug},headers)
        page.goto(base+'/home/settings/account')
        expect(page.locator('#pfUsername')).to_be_visible()
        page.locator('#pfUsername').fill(slug)
        page.locator('.pf-save').click()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        assert public_snapshot() is None
        page.goto(base+'/home/my-page')
        page.locator('[data-action="publish"]:visible').first.click()
        expect(page).to_have_url(base+'/home/editor?publish=1')
        expect(page.locator('#vsh')).to_be_visible()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Publish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        expect(page.locator('#publication-controls a')).to_have_attribute('href',base+'/'+slug)
        snapshot=public_snapshot()
        assert snapshot and 'Separate account' in snapshot['markup']
        assert set(snapshot)=={'markup','title','css','font','noindex'}
        assert 'id="sheet"' not in snapshot['markup'] and 'id="tb"' not in snapshot['markup']
        # Ingest synthetic events only against the disposable local stack.
        token = 'local-analytics-fixture'
        subprocess.run(['docker','exec','-i','supabase_db_paperstish','psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],
            input="insert into paperstish_private.analytics_secret(singleton,token_hash) values(true,sha256(convert_to('local-analytics-fixture','UTF8'))) on conflict(singleton) do update set token_hash=excluded.token_hash;",
            text=True,check=True,capture_output=True)
        headers={'apikey':public_key}
        if public_key.count('.') == 2:
            headers['Authorization']='Bearer '+public_key
        visit=str(uuid4())
        assert api(endpoint+'/rest/v1/rpc/record_analytics_view',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_source':'Instagram','p_country':'IN','p_device':'Mobile','p_visitor':'A'*43},headers)
        assert api(endpoint+'/rest/v1/rpc/record_analytics_click',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_link_key':'outbound:1','p_label':'Analytics test link'},headers)
        page.goto(base+'/home/analytics')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        expect(page.locator('#clickedVisits')).to_have_text('1 clicked visit')
        page.locator('[data-analytics-tab="unique_visitors"]').click()
        expect(page.locator('.analytics-chart-value')).to_contain_text('1 estimated visitor')
        with page.expect_download() as export:
            page.locator('#analyticsExport').click()
        with export.value.path().open(encoding='utf-8-sig', newline='') as report:
            rows = list(csv.reader(report))
        assert rows[1][2:] == ['1','1','1','1','1','100.0']
        assert len([r for r in rows if r[0]=='Daily (UTC)']) == 7
        assert any(r[0]=='Link' and r[1]=='Analytics test link' and r[5]=='1' for r in rows)
        expect(page.locator('#analyticsSources')).to_contain_text('Instagram')
        expect(page.locator('#analyticsVisitors')).to_contain_text('India')
        expect(page.locator('#analyticsLinks')).to_contain_text('Analytics test link')
        page.locator('[data-analytics-tab="devices"]').click()
        expect(page.locator('#analyticsVisitors')).to_contain_text('Mobile')
        page.locator('#analyticsRange').select_option('90')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        page.goto(base+'/home/editor?publish=1')
        page.reload()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Unpublish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        assert public_snapshot() is None
        guest = browser.new_page()
        guest.goto(base + '/home/settings/subscription')
        expect(guest).to_have_url(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        guest.goto(base + '/signup')
        expect(guest.locator('#app')).to_have_class('signup')
        guest.goto(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        browser.close()
    print('PASS: password sessions, email signup and login codes, password recovery, private image and font storage, automatic cleanup and image restoration, both save screens, cross-device reads, cross-device conflict recovery in both editors, account isolation and sign-out.')


if __name__ == '__main__':
    main()
))
        assert c.locator('#accountThumb').evaluate("img => img.src === document.querySelector('#livePreview .p-avatar').src")
        expect(c.locator('#homeName')).to_have_text('Separate account')
        a.goto(base + '/index.html')
        expect(a.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        c.goto(base + '/profile-editor.html')
        expect(c).to_have_url(base + '/auth.html')
        c.get_by_label('Your email').fill(signup)
        c.get_by_role('button', name='Continue →', exact=True).click()
        verify_code(c, mail, signup)
        expect(c.locator('#homeName')).to_have_text('My page')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(other)
        c.get_by_role('button', name='Log in with an email code').click()
        verify_code(c, mail, other)
        expect(c.locator('#homeName')).to_have_text('Separate account')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(owner)
        c.get_by_role('button', name='Forgot password?').click()
        field = c.get_by_label('Email code')
        expect(field).to_be_visible()
        with c.expect_request(lambda req: '/auth/v1/verify' in req.url and req.method == 'POST') as verification:
            verify_code(c, mail, owner)
        assert verification.value.post_data_json['type'] == 'recovery'
        new_password = secrets.token_urlsafe(22)
        c.get_by_label('New password').fill(new_password)
        c.get_by_role('button', name='Continue', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        login(c, base, owner, new_password)
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        verify_cleanup(c, base, user_id, read_owner_row, avatar)
        # Verify creation and switching in the real account UI.
        c.goto(base + '/index.html')
        c.locator('[data-open="account"]:visible').first.click()
        expect(c.get_by_role('button', name='Connected Accounts')).to_have_count(0)
        c.get_by_role('button', name='Create New Profile', exact=True).click()
        c.get_by_label('Profile name').fill('Writing')
        c.get_by_label('Username').fill('writing-test')
        c.get_by_role('button', name='Create Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing', timeout=30000)
        created_id = c.evaluate('PaperStishCloud.profileId')
        assert created_id
        edit_name(c, base, 'Writing project')
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        c.goto(base + '/index.html')
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        expect(c.locator('[data-profile-select="default"]')).to_contain_text('Saved on device one')
        c.locator('[data-profile-select="default"]').click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        assert read_owner_row()['document']['dashboard']['name'] == 'Saved on device one'
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        c.locator(f'[data-profile-select="{created_id}"]').click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.reload()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        # Profile management: rename the private label, copy the draft, cancel
        # deletion, then remove only the copied profile.
        def profiles():
            c.locator('[data-open="account"]:visible').first.click()
            c.get_by_role('button', name='My Profiles', exact=True).click()

        profiles()
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Rename', exact=True).click()
        c.get_by_label('Profile label').fill('Writing archive')
        c.get_by_role('button', name='Rename Profile', exact=True).click()
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Duplicate', exact=True).click()
        c.get_by_label('Profile label').fill('Writing copy')
        c.get_by_role('button', name='Duplicate Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        expect(c.locator('#homeDashboard')).to_be_visible()
        copied_id = c.evaluate('PaperStishCloud.profileId')
        assert copied_id and copied_id != created_id
        copied = c.evaluate("PaperStishProject.open('dashboard').state")
        assert copied['username'] == '' and copied['domain'] == ''
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_contain_text('Writing copy')
        c.locator(f'[data-profile-menu="{copied_id}"]').click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Cancel', exact=True).click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_be_visible()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_have_count(0)
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator('[data-profile-menu="default"]').click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_have_count(0)
        browser.close()
    # Check the hosted root-domain build using the actual generated rewrite rules.
    subprocess.run(['npm','run','build'], cwd=ROOT, env={**env, 'PAPERSTISH_CLEAN_ROUTES':'1'}, check=True)
    with serve_build(clean_routes=True) as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={'width':390,'height':844}, reduced_motion='reduce')
        page.goto(base + '/index.html/editor')
        expect(page).to_have_url(base + '/login')
        page.get_by_role('textbox', name='Email address').fill(other)
        page.get_by_label('Password', exact=True).fill(password)
        page.get_by_role('button', name='Log in →').click()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.reload()
        expect(page.locator('#page')).to_be_visible()
        for route, selector in [('/home','#homeDashboard'),('/home/analytics','#analyticsView'),('/home/settings','#editor'),('/home/my-page','#myPageView')]:
            page.goto(base + route)
            expect(page.locator(selector)).to_be_visible()
            expect(page).to_have_url(base + route)
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.locator('nav [data-nav="My Page"]:visible').first.click()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.locator('nav [data-nav="Analytics"]:visible').first.click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        page.go_back()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.go_forward()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        # Verify protected Settings destinations in the root-domain build.
        settings = '/home/settings'
        settings_pages = [
            ('account','Account Details','Profile'),
            ('security','Security','Security'),
            ('subscription-info','Subscription Information','Subscription Information'),
            ('profiles','My Profiles','My Profiles'),
            ('create-profile','Create New Profile','Create New Profile'),
            ('domain','Custom Domain','Custom Domain'),
            ('qr-code','QR Code','QR Code'),
            ('embed','Embed','Embed'),
            ('appearance','Appearance','Appearance'),
            ('language','Language','Language'),
            ('support','Help & Support','Help & Support'),
            ('privacy','Privacy Policy','Privacy Policy'),
            ('terms','Terms of Service','Terms of Service'),
        ]
        for slug, label, title in settings_pages:
            page.goto(base + settings)
            expect(page.locator('#panelTitle')).to_have_text('Settings')
            key = {'account':'profile','qr-code':'qr'}.get(slug,slug)
            page.locator(f'button[data-ps-page="{key}"]').click()
            expect(page).to_have_url(base + settings + '/' + slug)
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page.locator('#mobileNav [data-nav="Account"]')).to_have_attribute('aria-current','page')
            page.reload()
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page).to_have_url(base + settings + '/' + slug)
        page.goto(base + settings)
        page.get_by_role('button',name='Security',exact=True).click()
        page.go_back()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(page.locator('#panelTitle')).to_have_text('Security')
        expect(page).to_have_url(base + settings + '/security')
        expect(page.locator('[data-security-info]')).to_contain_text('Signed in')
        expect(page.locator('[data-method-summary]')).to_have_text('Email and password')
        page.locator('[data-password-reset]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).to_be_visible()
        page.locator('[data-reset-cancel]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        expect(page.locator('[data-security-confirm]')).to_be_visible()
        page.locator('[data-security-cancel]').click()
        expect(page.locator('[data-security-confirm]')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        page.locator('[data-security-revoke]').click()
        expect(page.locator('[data-security-result]')).to_contain_text('Other sessions have been revoked')
        assert page.evaluate("async()=>!!(await PaperStishCloud.auth.getUser()).data.user")
        page.goto(base + settings)
        page.get_by_role('button',name='Subscription',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        modal=page.locator('#ps-subscription-dialog')
        frame=page.frame_locator('#ps-subscription-dialog iframe')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.go_back()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        expect(page).to_have_url(base + settings + '/subscription')
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.goto(base + settings + '/subscription-info')
        page.get_by_role('button',name='View plans',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings + '/subscription-info')
        expect(page.locator('#panelTitle')).to_have_text('Subscription Information')
        page.goto(base + settings + '/subscription/')
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings)
        # Warm reopen must render the previously confirmed save even while
        # revalidation is blocked; tab changes must not mount a skeleton.
        cache_key = 'paperstish-dashboard-cache-v1:' + endpoint
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.wait_for_function("(key) => !!localStorage.getItem(key)", arg=cache_key)
        pending_refresh = []
        warm_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def hold_refresh(route):
            pending_refresh.append(route)
        page.route(warm_pattern, hold_refresh)
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#homeName')).to_have_text('Separate account')
        expect(page.locator('#ps-boot')).to_have_count(0)
        for _ in range(100):
            if pending_refresh:
                break
            page.wait_for_timeout(50)
        assert pending_refresh, 'Expected background revalidation'
        page.locator('#mobileNav [data-nav="My Page"]').click()
        expect(page.locator('#myPageView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        with page.expect_response(lambda response: warm_pattern.search(response.url) is not None):
            pending_refresh[0].continue_()
        page.unroute(warm_pattern)
        # Cold boot: clear only the test snapshot, not auth or actual saved data.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        # Hold the first private draft fetch; navigation must still be usable
        # while loading, and switching routes must not render stale content.
        pending_reads = []
        read_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def delay_first_read(route):
            if not pending_reads:
                pending_reads.append(route)
            else:
                route.continue_()
        page.route(read_pattern, delay_first_read)
        page.goto(base + '/home', wait_until='domcontentloaded')
        expect(page.locator('#ps-boot')).to_be_visible()
        expect(page.locator('#ps-boot')).not_to_have_attribute('data-ps-pending','')
        expect(page.locator('#ps-boot .ps-boot-home .ps-boot-hero')).to_be_visible()
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','true')
        expect(page.locator('#homeDashboard')).to_be_hidden()
        for _ in range(100):
            if pending_reads:
                break
            page.wait_for_timeout(50)
        assert pending_reads, 'Expected a pending private draft read'
        # Verify actual approved mobile navigation and Home geometry, not just
        # visibility. Compare the four card positions and exact icon markup.
        def bounds(selectors):
            return [page.locator(selector).first.bounding_box() for selector in selectors]
        loading_boxes = bounds(['#ps-boot .ps-approved-brand','#ps-boot .ps-boot-hero',
            '#ps-boot .ps-boot-home .ps-boot-grid','#ps-boot .ps-boot-nav'])
        loading_icons = page.locator('#ps-boot .ps-boot-nav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        page.locator('#ps-boot [data-boot-route="analytics"]').click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.unroute(read_pattern)
        # A failed request removes the pulsing placeholders, offers retry,
        # and leaves the safe navigation shell available.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        page.route(read_pattern, lambda route: route.abort())
        page.goto(base + '/home')
        expect(page.locator('#ps-boot')).to_contain_text('Could not load PaperStish')
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','false')
        expect(page.locator('#ps-boot .ps-skeleton')).to_have_count(0)
        page.unroute(read_pattern)
        page.locator('#ps-boot').get_by_role('button',name='Retry',exact=True).click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        loaded_boxes = bounds(['#homeDashboard .ps-approved-brand','#homeDashboard .home-hero',
            '#homeDashboard .home-middle','#mobileNav'])
        for loading, loaded in zip(loading_boxes, loaded_boxes):
            assert loading and loaded
            assert all(abs(loading[k]-loaded[k]) <= 3 for k in ['x','y','width','height']), (loading,loaded)
        loaded_icons = page.locator('#mobileNav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        assert loading_icons == loaded_icons
        expect(page.locator('#mobileNav button')).to_have_count(4)
        expect(page.locator('#homeDashboard .home-shortcut')).to_have_count(3)
        page.locator('#mobileNav [data-nav="Account"]').click()
        expect(page).to_have_url(base + '/home/settings')
        expect(page.locator('#mobileNav')).to_be_visible()
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        # Editor startup must never show a dashboard skeleton, even on slow data.
        editor_reads = []
        def hold_editor_read(route):
            editor_reads.append(route)
        page.route(read_pattern, hold_editor_read)
        page.goto(base + '/profile-editor.html', wait_until='domcontentloaded')
        for _ in range(100):
            if editor_reads:
                break
            page.wait_for_timeout(50)
        assert editor_reads, 'Expected a pending editor draft read'
        expect(page.locator('#ps-boot')).to_have_count(0)
        expect(page.locator('link[href="assets/css/skeleton.css"]')).to_have_count(0)
        editor_reads[0].continue_()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.unroute(read_pattern)
        page.goto(base + '/auth.html')
        expect(page).to_have_url(base + '/home')
        # Publication runs against a synthetic profile in this disposable stack.
        # Saving never changes public state, and a guest can read only the
        # explicit snapshot, not the source draft or account metadata.
        slug = 'pub-' + uuid4().hex[:20]
        def public_snapshot():
            headers={'apikey':public_key}
            if public_key.count('.') == 2:
                headers['Authorization']='Bearer '+public_key
            return api(endpoint+'/rest/v1/rpc/get_published_profile',{'p_username':slug},headers)
        page.goto(base+'/home/settings/account')
        expect(page.locator('#pfUsername')).to_be_visible()
        page.locator('#pfUsername').fill(slug)
        page.locator('.pf-save').click()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        assert public_snapshot() is None
        page.goto(base+'/home/my-page')
        page.locator('[data-action="publish"]:visible').first.click()
        expect(page).to_have_url(base+'/home/editor?publish=1')
        expect(page.locator('#vsh')).to_be_visible()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Publish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        expect(page.locator('#publication-controls a')).to_have_attribute('href',base+'/'+slug)
        snapshot=public_snapshot()
        assert snapshot and 'Separate account' in snapshot['markup']
        assert set(snapshot)=={'markup','title','css','font','noindex'}
        assert 'id="sheet"' not in snapshot['markup'] and 'id="tb"' not in snapshot['markup']
        # Ingest synthetic events only against the disposable local stack.
        token = 'local-analytics-fixture'
        subprocess.run(['docker','exec','-i','supabase_db_paperstish','psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],
            input="insert into paperstish_private.analytics_secret(singleton,token_hash) values(true,sha256(convert_to('local-analytics-fixture','UTF8'))) on conflict(singleton) do update set token_hash=excluded.token_hash;",
            text=True,check=True,capture_output=True)
        headers={'apikey':public_key}
        if public_key.count('.') == 2:
            headers['Authorization']='Bearer '+public_key
        visit=str(uuid4())
        assert api(endpoint+'/rest/v1/rpc/record_analytics_view',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_source':'Instagram','p_country':'IN','p_device':'Mobile','p_visitor':'A'*43},headers)
        assert api(endpoint+'/rest/v1/rpc/record_analytics_click',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_link_key':'outbound:1','p_label':'Analytics test link'},headers)
        page.goto(base+'/home/analytics')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        expect(page.locator('#clickedVisits')).to_have_text('1 clicked visit')
        page.locator('[data-analytics-tab="unique_visitors"]').click()
        expect(page.locator('.analytics-chart-value')).to_contain_text('1 estimated visitor')
        with page.expect_download() as export:
            page.locator('#analyticsExport').click()
        with export.value.path().open(encoding='utf-8-sig', newline='') as report:
            rows = list(csv.reader(report))
        assert rows[1][2:] == ['1','1','1','1','1','100.0']
        assert len([r for r in rows if r[0]=='Daily (UTC)']) == 7
        assert any(r[0]=='Link' and r[1]=='Analytics test link' and r[5]=='1' for r in rows)
        expect(page.locator('#analyticsSources')).to_contain_text('Instagram')
        expect(page.locator('#analyticsVisitors')).to_contain_text('India')
        expect(page.locator('#analyticsLinks')).to_contain_text('Analytics test link')
        page.locator('[data-analytics-tab="devices"]').click()
        expect(page.locator('#analyticsVisitors')).to_contain_text('Mobile')
        page.locator('#analyticsRange').select_option('90')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        page.goto(base+'/home/editor?publish=1')
        page.reload()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Unpublish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        assert public_snapshot() is None
        guest = browser.new_page()
        guest.goto(base + '/home/settings/subscription')
        expect(guest).to_have_url(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        guest.goto(base + '/signup')
        expect(guest.locator('#app')).to_have_class('signup')
        guest.goto(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        browser.close()
    print('PASS: password sessions, email signup and login codes, password recovery, private image and font storage, automatic cleanup and image restoration, both save screens, cross-device reads, cross-device conflict recovery in both editors, account isolation and sign-out.')


if __name__ == '__main__':
    main()
))
        expect(c.locator('#accountThumb')).to_have_attribute('src',re.compile('avatar-portrait-male.webp
        c.goto(base + '/profile-editor.html')
        expect(c.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-male.webp$'))
        if c.locator('#coachx').is_visible():
            c.locator('#coachx').click()
        c.locator('#scroll .hero').click()
        c.get_by_role('button',name='Female avatar',exact=True).click()
        expect(c.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        other_id=c.evaluate('PaperStishCloud.owner')
        portrait_row=api(endpoint + '/rest/v1/profile_drafts?select=document&owner_id=eq.' + other_id,
                         headers={'apikey':secret,'Authorization':'Bearer '+secret})[0]['document']
        assert portrait_row['dashboard']['avatar'] == portrait_row['editor']['image'] == 'assets/images/avatar-portrait-female.webp'
        c.goto(base+'/index.html')
        expect(c.locator('#livePreview .p-avatar')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        expect(c.locator('#homeName')).to_have_text('Separate account')
        a.goto(base + '/index.html')
        expect(a.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        c.goto(base + '/profile-editor.html')
        expect(c).to_have_url(base + '/auth.html')
        c.get_by_label('Your email').fill(signup)
        c.get_by_role('button', name='Continue →', exact=True).click()
        verify_code(c, mail, signup)
        expect(c.locator('#homeName')).to_have_text('My page')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(other)
        c.get_by_role('button', name='Log in with an email code').click()
        verify_code(c, mail, other)
        expect(c.locator('#homeName')).to_have_text('Separate account')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(owner)
        c.get_by_role('button', name='Forgot password?').click()
        field = c.get_by_label('Email code')
        expect(field).to_be_visible()
        with c.expect_request(lambda req: '/auth/v1/verify' in req.url and req.method == 'POST') as verification:
            verify_code(c, mail, owner)
        assert verification.value.post_data_json['type'] == 'recovery'
        new_password = secrets.token_urlsafe(22)
        c.get_by_label('New password').fill(new_password)
        c.get_by_role('button', name='Continue', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        login(c, base, owner, new_password)
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        verify_cleanup(c, base, user_id, read_owner_row, avatar)
        # Verify creation and switching in the real account UI.
        c.goto(base + '/index.html')
        c.locator('[data-open="account"]:visible').first.click()
        expect(c.get_by_role('button', name='Connected Accounts')).to_have_count(0)
        c.get_by_role('button', name='Create New Profile', exact=True).click()
        c.get_by_label('Profile name').fill('Writing')
        c.get_by_label('Username').fill('writing-test')
        c.get_by_role('button', name='Create Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing', timeout=30000)
        created_id = c.evaluate('PaperStishCloud.profileId')
        assert created_id
        edit_name(c, base, 'Writing project')
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        c.goto(base + '/index.html')
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        expect(c.locator('[data-profile-select="default"]')).to_contain_text('Saved on device one')
        c.locator('[data-profile-select="default"]').click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        assert read_owner_row()['document']['dashboard']['name'] == 'Saved on device one'
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        c.locator(f'[data-profile-select="{created_id}"]').click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.reload()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        # Profile management: rename the private label, copy the draft, cancel
        # deletion, then remove only the copied profile.
        def profiles():
            c.locator('[data-open="account"]:visible').first.click()
            c.get_by_role('button', name='My Profiles', exact=True).click()

        profiles()
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Rename', exact=True).click()
        c.get_by_label('Profile label').fill('Writing archive')
        c.get_by_role('button', name='Rename Profile', exact=True).click()
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Duplicate', exact=True).click()
        c.get_by_label('Profile label').fill('Writing copy')
        c.get_by_role('button', name='Duplicate Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        expect(c.locator('#homeDashboard')).to_be_visible()
        copied_id = c.evaluate('PaperStishCloud.profileId')
        assert copied_id and copied_id != created_id
        copied = c.evaluate("PaperStishProject.open('dashboard').state")
        assert copied['username'] == '' and copied['domain'] == ''
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_contain_text('Writing copy')
        c.locator(f'[data-profile-menu="{copied_id}"]').click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Cancel', exact=True).click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_be_visible()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_have_count(0)
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator('[data-profile-menu="default"]').click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_have_count(0)
        browser.close()
    # Check the hosted root-domain build using the actual generated rewrite rules.
    subprocess.run(['npm','run','build'], cwd=ROOT, env={**env, 'PAPERSTISH_CLEAN_ROUTES':'1'}, check=True)
    with serve_build(clean_routes=True) as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={'width':390,'height':844}, reduced_motion='reduce')
        page.goto(base + '/index.html/editor')
        expect(page).to_have_url(base + '/login')
        page.get_by_role('textbox', name='Email address').fill(other)
        page.get_by_label('Password', exact=True).fill(password)
        page.get_by_role('button', name='Log in →').click()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.reload()
        expect(page.locator('#page')).to_be_visible()
        for route, selector in [('/home','#homeDashboard'),('/home/analytics','#analyticsView'),('/home/settings','#editor'),('/home/my-page','#myPageView')]:
            page.goto(base + route)
            expect(page.locator(selector)).to_be_visible()
            expect(page).to_have_url(base + route)
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.locator('nav [data-nav="My Page"]:visible').first.click()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.locator('nav [data-nav="Analytics"]:visible').first.click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        page.go_back()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.go_forward()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        # Verify protected Settings destinations in the root-domain build.
        settings = '/home/settings'
        settings_pages = [
            ('account','Account Details','Profile'),
            ('security','Security','Security'),
            ('subscription-info','Subscription Information','Subscription Information'),
            ('profiles','My Profiles','My Profiles'),
            ('create-profile','Create New Profile','Create New Profile'),
            ('domain','Custom Domain','Custom Domain'),
            ('qr-code','QR Code','QR Code'),
            ('embed','Embed','Embed'),
            ('appearance','Appearance','Appearance'),
            ('language','Language','Language'),
            ('support','Help & Support','Help & Support'),
            ('privacy','Privacy Policy','Privacy Policy'),
            ('terms','Terms of Service','Terms of Service'),
        ]
        for slug, label, title in settings_pages:
            page.goto(base + settings)
            expect(page.locator('#panelTitle')).to_have_text('Settings')
            key = {'account':'profile','qr-code':'qr'}.get(slug,slug)
            page.locator(f'button[data-ps-page="{key}"]').click()
            expect(page).to_have_url(base + settings + '/' + slug)
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page.locator('#mobileNav [data-nav="Account"]')).to_have_attribute('aria-current','page')
            page.reload()
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page).to_have_url(base + settings + '/' + slug)
        page.goto(base + settings)
        page.get_by_role('button',name='Security',exact=True).click()
        page.go_back()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(page.locator('#panelTitle')).to_have_text('Security')
        expect(page).to_have_url(base + settings + '/security')
        expect(page.locator('[data-security-info]')).to_contain_text('Signed in')
        expect(page.locator('[data-method-summary]')).to_have_text('Email and password')
        page.locator('[data-password-reset]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).to_be_visible()
        page.locator('[data-reset-cancel]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        expect(page.locator('[data-security-confirm]')).to_be_visible()
        page.locator('[data-security-cancel]').click()
        expect(page.locator('[data-security-confirm]')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        page.locator('[data-security-revoke]').click()
        expect(page.locator('[data-security-result]')).to_contain_text('Other sessions have been revoked')
        assert page.evaluate("async()=>!!(await PaperStishCloud.auth.getUser()).data.user")
        page.goto(base + settings)
        page.get_by_role('button',name='Subscription',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        modal=page.locator('#ps-subscription-dialog')
        frame=page.frame_locator('#ps-subscription-dialog iframe')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.go_back()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        expect(page).to_have_url(base + settings + '/subscription')
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.goto(base + settings + '/subscription-info')
        page.get_by_role('button',name='View plans',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings + '/subscription-info')
        expect(page.locator('#panelTitle')).to_have_text('Subscription Information')
        page.goto(base + settings + '/subscription/')
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings)
        # Warm reopen must render the previously confirmed save even while
        # revalidation is blocked; tab changes must not mount a skeleton.
        cache_key = 'paperstish-dashboard-cache-v1:' + endpoint
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.wait_for_function("(key) => !!localStorage.getItem(key)", arg=cache_key)
        pending_refresh = []
        warm_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def hold_refresh(route):
            pending_refresh.append(route)
        page.route(warm_pattern, hold_refresh)
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#homeName')).to_have_text('Separate account')
        expect(page.locator('#ps-boot')).to_have_count(0)
        for _ in range(100):
            if pending_refresh:
                break
            page.wait_for_timeout(50)
        assert pending_refresh, 'Expected background revalidation'
        page.locator('#mobileNav [data-nav="My Page"]').click()
        expect(page.locator('#myPageView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        with page.expect_response(lambda response: warm_pattern.search(response.url) is not None):
            pending_refresh[0].continue_()
        page.unroute(warm_pattern)
        # Cold boot: clear only the test snapshot, not auth or actual saved data.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        # Hold the first private draft fetch; navigation must still be usable
        # while loading, and switching routes must not render stale content.
        pending_reads = []
        read_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def delay_first_read(route):
            if not pending_reads:
                pending_reads.append(route)
            else:
                route.continue_()
        page.route(read_pattern, delay_first_read)
        page.goto(base + '/home', wait_until='domcontentloaded')
        expect(page.locator('#ps-boot')).to_be_visible()
        expect(page.locator('#ps-boot')).not_to_have_attribute('data-ps-pending','')
        expect(page.locator('#ps-boot .ps-boot-home .ps-boot-hero')).to_be_visible()
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','true')
        expect(page.locator('#homeDashboard')).to_be_hidden()
        for _ in range(100):
            if pending_reads:
                break
            page.wait_for_timeout(50)
        assert pending_reads, 'Expected a pending private draft read'
        # Verify actual approved mobile navigation and Home geometry, not just
        # visibility. Compare the four card positions and exact icon markup.
        def bounds(selectors):
            return [page.locator(selector).first.bounding_box() for selector in selectors]
        loading_boxes = bounds(['#ps-boot .ps-approved-brand','#ps-boot .ps-boot-hero',
            '#ps-boot .ps-boot-home .ps-boot-grid','#ps-boot .ps-boot-nav'])
        loading_icons = page.locator('#ps-boot .ps-boot-nav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        page.locator('#ps-boot [data-boot-route="analytics"]').click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.unroute(read_pattern)
        # A failed request removes the pulsing placeholders, offers retry,
        # and leaves the safe navigation shell available.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        page.route(read_pattern, lambda route: route.abort())
        page.goto(base + '/home')
        expect(page.locator('#ps-boot')).to_contain_text('Could not load PaperStish')
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','false')
        expect(page.locator('#ps-boot .ps-skeleton')).to_have_count(0)
        page.unroute(read_pattern)
        page.locator('#ps-boot').get_by_role('button',name='Retry',exact=True).click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        loaded_boxes = bounds(['#homeDashboard .ps-approved-brand','#homeDashboard .home-hero',
            '#homeDashboard .home-middle','#mobileNav'])
        for loading, loaded in zip(loading_boxes, loaded_boxes):
            assert loading and loaded
            assert all(abs(loading[k]-loaded[k]) <= 3 for k in ['x','y','width','height']), (loading,loaded)
        loaded_icons = page.locator('#mobileNav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        assert loading_icons == loaded_icons
        expect(page.locator('#mobileNav button')).to_have_count(4)
        expect(page.locator('#homeDashboard .home-shortcut')).to_have_count(3)
        page.locator('#mobileNav [data-nav="Account"]').click()
        expect(page).to_have_url(base + '/home/settings')
        expect(page.locator('#mobileNav')).to_be_visible()
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        # Editor startup must never show a dashboard skeleton, even on slow data.
        editor_reads = []
        def hold_editor_read(route):
            editor_reads.append(route)
        page.route(read_pattern, hold_editor_read)
        page.goto(base + '/profile-editor.html', wait_until='domcontentloaded')
        for _ in range(100):
            if editor_reads:
                break
            page.wait_for_timeout(50)
        assert editor_reads, 'Expected a pending editor draft read'
        expect(page.locator('#ps-boot')).to_have_count(0)
        expect(page.locator('link[href="assets/css/skeleton.css"]')).to_have_count(0)
        editor_reads[0].continue_()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.unroute(read_pattern)
        page.goto(base + '/auth.html')
        expect(page).to_have_url(base + '/home')
        # Publication runs against a synthetic profile in this disposable stack.
        # Saving never changes public state, and a guest can read only the
        # explicit snapshot, not the source draft or account metadata.
        slug = 'pub-' + uuid4().hex[:20]
        def public_snapshot():
            headers={'apikey':public_key}
            if public_key.count('.') == 2:
                headers['Authorization']='Bearer '+public_key
            return api(endpoint+'/rest/v1/rpc/get_published_profile',{'p_username':slug},headers)
        page.goto(base+'/home/settings/account')
        expect(page.locator('#pfUsername')).to_be_visible()
        page.locator('#pfUsername').fill(slug)
        page.locator('.pf-save').click()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        assert public_snapshot() is None
        page.goto(base+'/home/my-page')
        page.locator('[data-action="publish"]:visible').first.click()
        expect(page).to_have_url(base+'/home/editor?publish=1')
        expect(page.locator('#vsh')).to_be_visible()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Publish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        expect(page.locator('#publication-controls a')).to_have_attribute('href',base+'/'+slug)
        snapshot=public_snapshot()
        assert snapshot and 'Separate account' in snapshot['markup']
        assert set(snapshot)=={'markup','title','css','font','noindex'}
        assert 'id="sheet"' not in snapshot['markup'] and 'id="tb"' not in snapshot['markup']
        # Ingest synthetic events only against the disposable local stack.
        token = 'local-analytics-fixture'
        subprocess.run(['docker','exec','-i','supabase_db_paperstish','psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],
            input="insert into paperstish_private.analytics_secret(singleton,token_hash) values(true,sha256(convert_to('local-analytics-fixture','UTF8'))) on conflict(singleton) do update set token_hash=excluded.token_hash;",
            text=True,check=True,capture_output=True)
        headers={'apikey':public_key}
        if public_key.count('.') == 2:
            headers['Authorization']='Bearer '+public_key
        visit=str(uuid4())
        assert api(endpoint+'/rest/v1/rpc/record_analytics_view',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_source':'Instagram','p_country':'IN','p_device':'Mobile','p_visitor':'A'*43},headers)
        assert api(endpoint+'/rest/v1/rpc/record_analytics_click',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_link_key':'outbound:1','p_label':'Analytics test link'},headers)
        page.goto(base+'/home/analytics')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        expect(page.locator('#clickedVisits')).to_have_text('1 clicked visit')
        page.locator('[data-analytics-tab="unique_visitors"]').click()
        expect(page.locator('.analytics-chart-value')).to_contain_text('1 estimated visitor')
        with page.expect_download() as export:
            page.locator('#analyticsExport').click()
        with export.value.path().open(encoding='utf-8-sig', newline='') as report:
            rows = list(csv.reader(report))
        assert rows[1][2:] == ['1','1','1','1','1','100.0']
        assert len([r for r in rows if r[0]=='Daily (UTC)']) == 7
        assert any(r[0]=='Link' and r[1]=='Analytics test link' and r[5]=='1' for r in rows)
        expect(page.locator('#analyticsSources')).to_contain_text('Instagram')
        expect(page.locator('#analyticsVisitors')).to_contain_text('India')
        expect(page.locator('#analyticsLinks')).to_contain_text('Analytics test link')
        page.locator('[data-analytics-tab="devices"]').click()
        expect(page.locator('#analyticsVisitors')).to_contain_text('Mobile')
        page.locator('#analyticsRange').select_option('90')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        page.goto(base+'/home/editor?publish=1')
        page.reload()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Unpublish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        assert public_snapshot() is None
        guest = browser.new_page()
        guest.goto(base + '/home/settings/subscription')
        expect(guest).to_have_url(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        guest.goto(base + '/signup')
        expect(guest.locator('#app')).to_have_class('signup')
        guest.goto(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        browser.close()
    print('PASS: password sessions, email signup and login codes, password recovery, private image and font storage, automatic cleanup and image restoration, both save screens, cross-device reads, cross-device conflict recovery in both editors, account isolation and sign-out.')


if __name__ == '__main__':
    main()
))
        assert c.locator('#accountThumb').evaluate("img => img.src === document.querySelector('#livePreview .p-avatar').src")
        c.goto(base + '/profile-editor.html')
        expect(c.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-male.webp$'))
        if c.locator('#coachx').is_visible():
            c.locator('#coachx').click()
        c.locator('#scroll .hero').click()
        c.get_by_role('button',name='Female avatar',exact=True).click()
        expect(c.locator('#scroll .hero img')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        other_id=c.evaluate('PaperStishCloud.owner')
        portrait_row=api(endpoint + '/rest/v1/profile_drafts?select=document&owner_id=eq.' + other_id,
                         headers={'apikey':secret,'Authorization':'Bearer '+secret})[0]['document']
        assert portrait_row['dashboard']['avatar'] == portrait_row['editor']['image'] == 'assets/images/avatar-portrait-female.webp'
        c.goto(base+'/index.html')
        expect(c.locator('#livePreview .p-avatar')).to_have_attribute('src',re.compile('avatar-portrait-female.webp$'))
        expect(c.locator('#homeName')).to_have_text('Separate account')
        a.goto(base + '/index.html')
        expect(a.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        c.goto(base + '/profile-editor.html')
        expect(c).to_have_url(base + '/auth.html')
        c.get_by_label('Your email').fill(signup)
        c.get_by_role('button', name='Continue →', exact=True).click()
        verify_code(c, mail, signup)
        expect(c.locator('#homeName')).to_have_text('My page')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(other)
        c.get_by_role('button', name='Log in with an email code').click()
        verify_code(c, mail, other)
        expect(c.locator('#homeName')).to_have_text('Separate account')
        sign_out(c, base)

        c.get_by_role('button', name='Log in', exact=True).click()
        c.get_by_label('Email address').fill(owner)
        c.get_by_role('button', name='Forgot password?').click()
        field = c.get_by_label('Email code')
        expect(field).to_be_visible()
        with c.expect_request(lambda req: '/auth/v1/verify' in req.url and req.method == 'POST') as verification:
            verify_code(c, mail, owner)
        assert verification.value.post_data_json['type'] == 'recovery'
        new_password = secrets.token_urlsafe(22)
        c.get_by_label('New password').fill(new_password)
        c.get_by_role('button', name='Continue', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        sign_out(c, base)
        login(c, base, owner, new_password)
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        verify_cleanup(c, base, user_id, read_owner_row, avatar)
        # Verify creation and switching in the real account UI.
        c.goto(base + '/index.html')
        c.locator('[data-open="account"]:visible').first.click()
        expect(c.get_by_role('button', name='Connected Accounts')).to_have_count(0)
        c.get_by_role('button', name='Create New Profile', exact=True).click()
        c.get_by_label('Profile name').fill('Writing')
        c.get_by_label('Username').fill('writing-test')
        c.get_by_role('button', name='Create Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing', timeout=30000)
        created_id = c.evaluate('PaperStishCloud.profileId')
        assert created_id
        edit_name(c, base, 'Writing project')
        c.locator('#save').click()
        expect(c.locator('#toast')).to_have_text('Saved')
        c.goto(base + '/index.html')
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        expect(c.locator('[data-profile-select="default"]')).to_contain_text('Saved on device one')
        c.locator('[data-profile-select="default"]').click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        assert read_owner_row()['document']['dashboard']['name'] == 'Saved on device one'
        c.locator('[data-open="account"]:visible').first.click()
        c.get_by_role('button', name='My Profiles', exact=True).click()
        c.locator(f'[data-profile-select="{created_id}"]').click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        c.reload()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        # Profile management: rename the private label, copy the draft, cancel
        # deletion, then remove only the copied profile.
        def profiles():
            c.locator('[data-open="account"]:visible').first.click()
            c.get_by_role('button', name='My Profiles', exact=True).click()

        profiles()
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Rename', exact=True).click()
        c.get_by_label('Profile label').fill('Writing archive')
        c.get_by_role('button', name='Rename Profile', exact=True).click()
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator(f'[data-profile-menu="{created_id}"]').click()
        c.get_by_role('button', name='Duplicate', exact=True).click()
        c.get_by_label('Profile label').fill('Writing copy')
        c.get_by_role('button', name='Duplicate Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Writing project')
        expect(c.locator('#homeDashboard')).to_be_visible()
        copied_id = c.evaluate('PaperStishCloud.profileId')
        assert copied_id and copied_id != created_id
        copied = c.evaluate("PaperStishProject.open('dashboard').state")
        assert copied['username'] == '' and copied['domain'] == ''
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_contain_text('Writing copy')
        c.locator(f'[data-profile-menu="{copied_id}"]').click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Cancel', exact=True).click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_be_visible()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        c.get_by_role('button', name='Delete Profile', exact=True).click()
        expect(c.locator('#homeName')).to_have_text('Saved on device one')
        assert c.evaluate('PaperStishCloud.profileId') is None
        profiles()
        expect(c.locator(f'[data-profile-select="{copied_id}"]')).to_have_count(0)
        expect(c.locator(f'[data-profile-select="{created_id}"]')).to_contain_text('Writing archive')
        c.locator('[data-profile-menu="default"]').click()
        expect(c.get_by_role('button', name='Delete Profile', exact=True)).to_have_count(0)
        browser.close()
    # Check the hosted root-domain build using the actual generated rewrite rules.
    subprocess.run(['npm','run','build'], cwd=ROOT, env={**env, 'PAPERSTISH_CLEAN_ROUTES':'1'}, check=True)
    with serve_build(clean_routes=True) as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={'width':390,'height':844}, reduced_motion='reduce')
        page.goto(base + '/index.html/editor')
        expect(page).to_have_url(base + '/login')
        page.get_by_role('textbox', name='Email address').fill(other)
        page.get_by_label('Password', exact=True).fill(password)
        page.get_by_role('button', name='Log in →').click()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.reload()
        expect(page.locator('#page')).to_be_visible()
        for route, selector in [('/home','#homeDashboard'),('/home/analytics','#analyticsView'),('/home/settings','#editor'),('/home/my-page','#myPageView')]:
            page.goto(base + route)
            expect(page.locator(selector)).to_be_visible()
            expect(page).to_have_url(base + route)
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.locator('nav [data-nav="My Page"]:visible').first.click()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.locator('nav [data-nav="Analytics"]:visible').first.click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        page.go_back()
        expect(page).to_have_url(base + '/home/my-page')
        expect(page.locator('#myPageView')).to_be_visible()
        page.go_forward()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        # Verify protected Settings destinations in the root-domain build.
        settings = '/home/settings'
        settings_pages = [
            ('account','Account Details','Profile'),
            ('security','Security','Security'),
            ('subscription-info','Subscription Information','Subscription Information'),
            ('profiles','My Profiles','My Profiles'),
            ('create-profile','Create New Profile','Create New Profile'),
            ('domain','Custom Domain','Custom Domain'),
            ('qr-code','QR Code','QR Code'),
            ('embed','Embed','Embed'),
            ('appearance','Appearance','Appearance'),
            ('language','Language','Language'),
            ('support','Help & Support','Help & Support'),
            ('privacy','Privacy Policy','Privacy Policy'),
            ('terms','Terms of Service','Terms of Service'),
        ]
        for slug, label, title in settings_pages:
            page.goto(base + settings)
            expect(page.locator('#panelTitle')).to_have_text('Settings')
            key = {'account':'profile','qr-code':'qr'}.get(slug,slug)
            page.locator(f'button[data-ps-page="{key}"]').click()
            expect(page).to_have_url(base + settings + '/' + slug)
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page.locator('#mobileNav [data-nav="Account"]')).to_have_attribute('aria-current','page')
            page.reload()
            expect(page.locator('#panelTitle')).to_have_text(title)
            expect(page).to_have_url(base + settings + '/' + slug)
        page.goto(base + settings)
        page.get_by_role('button',name='Security',exact=True).click()
        page.go_back()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(page.locator('#panelTitle')).to_have_text('Security')
        expect(page).to_have_url(base + settings + '/security')
        expect(page.locator('[data-security-info]')).to_contain_text('Signed in')
        expect(page.locator('[data-method-summary]')).to_have_text('Email and password')
        page.locator('[data-password-reset]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).to_be_visible()
        page.locator('[data-reset-cancel]').click()
        expect(page.get_by_role('button',name='Sign out to reset password')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        expect(page.locator('[data-security-confirm]')).to_be_visible()
        page.locator('[data-security-cancel]').click()
        expect(page.locator('[data-security-confirm]')).not_to_be_visible()
        page.locator('[data-security-others]').click()
        page.locator('[data-security-revoke]').click()
        expect(page.locator('[data-security-result]')).to_contain_text('Other sessions have been revoked')
        assert page.evaluate("async()=>!!(await PaperStishCloud.auth.getUser()).data.user")
        page.goto(base + settings)
        page.get_by_role('button',name='Subscription',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        modal=page.locator('#ps-subscription-dialog')
        frame=page.frame_locator('#ps-subscription-dialog iframe')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.go_back()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.go_forward()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        expect(page).to_have_url(base + settings + '/subscription')
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(modal).to_have_count(0)
        expect(page).to_have_url(base + settings)
        page.goto(base + settings + '/subscription-info')
        page.get_by_role('button',name='View plans',exact=True).click()
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        page.reload()
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings + '/subscription-info')
        expect(page.locator('#panelTitle')).to_have_text('Subscription Information')
        page.goto(base + settings + '/subscription/')
        expect(page).to_have_url(base + settings + '/subscription')
        expect(frame.locator('#screen-upgrade')).to_be_visible()
        frame.locator('#btn-close-upgrade').click()
        expect(page).to_have_url(base + settings)
        # Warm reopen must render the previously confirmed save even while
        # revalidation is blocked; tab changes must not mount a skeleton.
        cache_key = 'paperstish-dashboard-cache-v1:' + endpoint
        page.goto(base + '/home')
        expect(page.locator('#homeDashboard')).to_be_visible()
        page.wait_for_function("(key) => !!localStorage.getItem(key)", arg=cache_key)
        pending_refresh = []
        warm_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def hold_refresh(route):
            pending_refresh.append(route)
        page.route(warm_pattern, hold_refresh)
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#homeName')).to_have_text('Separate account')
        expect(page.locator('#ps-boot')).to_have_count(0)
        for _ in range(100):
            if pending_refresh:
                break
            page.wait_for_timeout(50)
        assert pending_refresh, 'Expected background revalidation'
        page.locator('#mobileNav [data-nav="My Page"]').click()
        expect(page.locator('#myPageView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        with page.expect_response(lambda response: warm_pattern.search(response.url) is not None):
            pending_refresh[0].continue_()
        page.unroute(warm_pattern)
        # Cold boot: clear only the test snapshot, not auth or actual saved data.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        # Hold the first private draft fetch; navigation must still be usable
        # while loading, and switching routes must not render stale content.
        pending_reads = []
        read_pattern = re.compile(r'/rest/v1/profile_drafts\?select=document')
        def delay_first_read(route):
            if not pending_reads:
                pending_reads.append(route)
            else:
                route.continue_()
        page.route(read_pattern, delay_first_read)
        page.goto(base + '/home', wait_until='domcontentloaded')
        expect(page.locator('#ps-boot')).to_be_visible()
        expect(page.locator('#ps-boot')).not_to_have_attribute('data-ps-pending','')
        expect(page.locator('#ps-boot .ps-boot-home .ps-boot-hero')).to_be_visible()
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','true')
        expect(page.locator('#homeDashboard')).to_be_hidden()
        for _ in range(100):
            if pending_reads:
                break
            page.wait_for_timeout(50)
        assert pending_reads, 'Expected a pending private draft read'
        # Verify actual approved mobile navigation and Home geometry, not just
        # visibility. Compare the four card positions and exact icon markup.
        def bounds(selectors):
            return [page.locator(selector).first.bounding_box() for selector in selectors]
        loading_boxes = bounds(['#ps-boot .ps-approved-brand','#ps-boot .ps-boot-hero',
            '#ps-boot .ps-boot-home .ps-boot-grid','#ps-boot .ps-boot-nav'])
        loading_icons = page.locator('#ps-boot .ps-boot-nav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        page.locator('#ps-boot [data-boot-route="analytics"]').click()
        expect(page).to_have_url(base + '/home/analytics')
        expect(page.locator('#analyticsView')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        page.unroute(read_pattern)
        # A failed request removes the pulsing placeholders, offers retry,
        # and leaves the safe navigation shell available.
        page.evaluate("(key) => localStorage.removeItem(key)", cache_key)
        page.route(read_pattern, lambda route: route.abort())
        page.goto(base + '/home')
        expect(page.locator('#ps-boot')).to_contain_text('Could not load PaperStish')
        expect(page.locator('#ps-boot main')).to_have_attribute('aria-busy','false')
        expect(page.locator('#ps-boot .ps-skeleton')).to_have_count(0)
        page.unroute(read_pattern)
        page.locator('#ps-boot').get_by_role('button',name='Retry',exact=True).click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        expect(page.locator('#ps-boot')).to_have_count(0)
        loaded_boxes = bounds(['#homeDashboard .ps-approved-brand','#homeDashboard .home-hero',
            '#homeDashboard .home-middle','#mobileNav'])
        for loading, loaded in zip(loading_boxes, loaded_boxes):
            assert loading and loaded
            assert all(abs(loading[k]-loaded[k]) <= 3 for k in ['x','y','width','height']), (loading,loaded)
        loaded_icons = page.locator('#mobileNav svg').evaluate_all('(els) => els.map(e => e.outerHTML)')
        assert loading_icons == loaded_icons
        expect(page.locator('#mobileNav button')).to_have_count(4)
        expect(page.locator('#homeDashboard .home-shortcut')).to_have_count(3)
        page.locator('#mobileNav [data-nav="Account"]').click()
        expect(page).to_have_url(base + '/home/settings')
        expect(page.locator('#mobileNav')).to_be_visible()
        page.locator('#mobileNav [data-nav="Home"]').click()
        expect(page.locator('#homeDashboard')).to_be_visible()
        # Editor startup must never show a dashboard skeleton, even on slow data.
        editor_reads = []
        def hold_editor_read(route):
            editor_reads.append(route)
        page.route(read_pattern, hold_editor_read)
        page.goto(base + '/profile-editor.html', wait_until='domcontentloaded')
        for _ in range(100):
            if editor_reads:
                break
            page.wait_for_timeout(50)
        assert editor_reads, 'Expected a pending editor draft read'
        expect(page.locator('#ps-boot')).to_have_count(0)
        expect(page.locator('link[href="assets/css/skeleton.css"]')).to_have_count(0)
        editor_reads[0].continue_()
        expect(page).to_have_url(base + '/home/editor')
        expect(page.locator('#page')).to_be_visible()
        page.unroute(read_pattern)
        page.goto(base + '/auth.html')
        expect(page).to_have_url(base + '/home')
        # Publication runs against a synthetic profile in this disposable stack.
        # Saving never changes public state, and a guest can read only the
        # explicit snapshot, not the source draft or account metadata.
        slug = 'pub-' + uuid4().hex[:20]
        def public_snapshot():
            headers={'apikey':public_key}
            if public_key.count('.') == 2:
                headers['Authorization']='Bearer '+public_key
            return api(endpoint+'/rest/v1/rpc/get_published_profile',{'p_username':slug},headers)
        page.goto(base+'/home/settings/account')
        expect(page.locator('#pfUsername')).to_be_visible()
        page.locator('#pfUsername').fill(slug)
        page.locator('.pf-save').click()
        expect(page.locator('#panelTitle')).to_have_text('Settings')
        assert public_snapshot() is None
        page.goto(base+'/home/my-page')
        page.locator('[data-action="publish"]:visible').first.click()
        expect(page).to_have_url(base+'/home/editor?publish=1')
        expect(page.locator('#vsh')).to_be_visible()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Publish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        expect(page.locator('#publication-controls a')).to_have_attribute('href',base+'/'+slug)
        snapshot=public_snapshot()
        assert snapshot and 'Separate account' in snapshot['markup']
        assert set(snapshot)=={'markup','title','css','font','noindex'}
        assert 'id="sheet"' not in snapshot['markup'] and 'id="tb"' not in snapshot['markup']
        # Ingest synthetic events only against the disposable local stack.
        token = 'local-analytics-fixture'
        subprocess.run(['docker','exec','-i','supabase_db_paperstish','psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],
            input="insert into paperstish_private.analytics_secret(singleton,token_hash) values(true,sha256(convert_to('local-analytics-fixture','UTF8'))) on conflict(singleton) do update set token_hash=excluded.token_hash;",
            text=True,check=True,capture_output=True)
        headers={'apikey':public_key}
        if public_key.count('.') == 2:
            headers['Authorization']='Bearer '+public_key
        visit=str(uuid4())
        assert api(endpoint+'/rest/v1/rpc/record_analytics_view',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_source':'Instagram','p_country':'IN','p_device':'Mobile','p_visitor':'A'*43},headers)
        assert api(endpoint+'/rest/v1/rpc/record_analytics_click',{'p_token':token,'p_slug':slug,'p_visit':visit,'p_link_key':'outbound:1','p_label':'Analytics test link'},headers)
        page.goto(base+'/home/analytics')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        expect(page.locator('#clickedVisits')).to_have_text('1 clicked visit')
        page.locator('[data-analytics-tab="unique_visitors"]').click()
        expect(page.locator('.analytics-chart-value')).to_contain_text('1 estimated visitor')
        with page.expect_download() as export:
            page.locator('#analyticsExport').click()
        with export.value.path().open(encoding='utf-8-sig', newline='') as report:
            rows = list(csv.reader(report))
        assert rows[1][2:] == ['1','1','1','1','1','100.0']
        assert len([r for r in rows if r[0]=='Daily (UTC)']) == 7
        assert any(r[0]=='Link' and r[1]=='Analytics test link' and r[5]=='1' for r in rows)
        expect(page.locator('#analyticsSources')).to_contain_text('Instagram')
        expect(page.locator('#analyticsVisitors')).to_contain_text('India')
        expect(page.locator('#analyticsLinks')).to_contain_text('Analytics test link')
        page.locator('[data-analytics-tab="devices"]').click()
        expect(page.locator('#analyticsVisitors')).to_contain_text('Mobile')
        page.locator('#analyticsRange').select_option('90')
        expect(page.locator('#analyticsView .analytics-metric b')).to_have_text(['1','1','1','100.0%'])
        page.goto(base+'/home/editor?publish=1')
        page.reload()
        expect(page.locator('#share-status')).to_contain_text('Your saved profile is published')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Unpublish profile',exact=True).click()
        expect(page.locator('#share-status')).to_contain_text('Your profile is private')
        assert public_snapshot() is None
        guest = browser.new_page()
        guest.goto(base + '/home/settings/subscription')
        expect(guest).to_have_url(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        guest.goto(base + '/signup')
        expect(guest.locator('#app')).to_have_class('signup')
        guest.goto(base + '/login')
        expect(guest.locator('#app')).to_have_class('login')
        browser.close()
    print('PASS: password sessions, email signup and login codes, password recovery, private image and font storage, automatic cleanup and image restoration, both save screens, cross-device reads, cross-device conflict recovery in both editors, account isolation and sign-out.')


if __name__ == '__main__':
    main()
