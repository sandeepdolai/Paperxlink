"""Check the Google sign-in evidence from all three browser reports."""

import argparse
import json
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path, nargs='?', default=Path('audit-results'))
    directory = parser.parse_args().directory
    failed = False
    for browser in ('chromium', 'firefox', 'webkit'):
        report = directory / browser / 'report.json'
        try:
            rows = json.loads(report.read_text())
            evidence = {row['test']: row for row in rows if row.get('category') == 'release'}
        except (OSError, ValueError, TypeError, KeyError) as error:
            print(f'{browser}: missing or unreadable report ({error})')
            failed = True
            continue
        for viewport in ('320x720', '390x844', '768x1024', '1440x900'):
            name = f'auth.html-{viewport} Google login connected'
            row = evidence.get(name, {'status':'MISSING', 'detail':'No sign-in result.'})
            print(f"{browser} {viewport}: {row['status']} — {row['detail']}")
            if row['status'] != 'PASS':
                failed = True
    return int(failed)


if __name__ == '__main__':
    raise SystemExit(main())
