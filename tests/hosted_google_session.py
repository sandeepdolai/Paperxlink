"""Collect hosted Google sign-in evidence with the operator using their own browser window."""

import argparse
import json
from pathlib import Path
from tempfile import mkdtemp
from urllib.parse import urljoin, urlsplit

from playwright.sync_api import expect, sync_playwright

from browser_audit import VIEWPORTS


def verify(browser_type, base, output):
    browser = browser_type.launch(headless=False)
    try:
        context = browser.new_context(viewport={'width': 390, 'height': 844})
        page = context.new_page()
        page.goto(urljoin(base, 'auth.html'))
        google = page.get_by_role('button', name='Continue with Google')
        page.get_by_role('heading', level=1).first.wait_for()
        if not google.is_visible():
            page.get_by_role('button', name='Create my page, free', exact=False).first.click()
        if not page.evaluate("!!window.PaperStishCloud?.auth"):
            raise RuntimeError('This deployment needs a configured Supabase build.')
        with page.expect_request(lambda req: req.is_navigation_request() and
                                 urlsplit(req.url).hostname == 'accounts.google.com', timeout=30000):
            google.click()
        print(f'{browser_type.name}: finish Google sign-in in the browser window.', flush=True)
        page.wait_for_url(urljoin(base, 'index.html'), timeout=300000)
        rows = []
        for width, height in VIEWPORTS:
            page.set_viewport_size({'width': width, 'height': height})
            page.reload()
            expect(page.locator('#homeAddress')).to_have_text('Private cloud draft', timeout=30000)
            verified = page.evaluate("""async () => {
                const {data, error} = await PaperStishCloud.auth.getUser();
                return !error && data.user?.id === PaperStishCloud.owner &&
                    data.user.identities?.some(identity => identity.provider === 'google');
            }""")
            if not verified:
                raise RuntimeError('The configured project did not confirm the Google account.')
            rows.append({'test': f'auth.html-{width}x{height} Google login connected',
                         'category': 'release', 'status': 'PASS',
                         'detail': 'Google sign-in and private dashboard verified on reload.'})
        target = output / browser_type.name
        target.mkdir()
        (target / 'report.json').write_text(json.dumps(rows, indent=2) + '\n')
    finally:
        browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('app_url', help='Hosted HTTPS application directory, including any project subdirectory')
    args = parser.parse_args()
    url = urlsplit(args.app_url)
    if url.scheme != 'https' or not url.hostname or url.username or url.password or url.query or url.fragment:
        parser.error('Use the HTTPS directory URL of the configured PaperStish deployment.')
    base = args.app_url.rstrip('/') + '/'
    root = Path('audit-results')
    root.mkdir(exist_ok=True)
    output = Path(mkdtemp(prefix='hosted-google-', dir=root))
    print(f'Writing session results to {output}', flush=True)
    with sync_playwright() as playwright:
        for name in ('chromium', 'firefox', 'webkit'):
            verify(getattr(playwright, name), base, output)
    print(f'Verify these reports with: python tests/release_readiness.py {output}')


if __name__ == '__main__':
    main()
