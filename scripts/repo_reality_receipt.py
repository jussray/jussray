"""Scoped evidence receipt; never a merge or deployment authorization."""
import json
import os
import re
import subprocess
from pathlib import Path


def build_receipt(*, repository, event, expected, observed, run_id, attempt, missing, preflight, metadata_source="PR event body and evidence preflight step outcome"):
    def valid_sha(value):
        return isinstance(value, str) and re.fullmatch(r'[0-9a-f]{40}', value) and value != '0' * 40

    if not (isinstance(repository, str) and re.fullmatch(r'[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+', repository)
            and event in ('pull_request', 'push', 'workflow_dispatch')
            and valid_sha(expected) and (observed is None or valid_sha(observed))
            and isinstance(run_id, str) and re.fullmatch(r'[1-9][0-9]*', run_id)
            and isinstance(attempt, str) and re.fullmatch(r'[1-9][0-9]*', attempt)):
        raise ValueError('invalid evidence identity')
    exact = observed == expected
    checkout = 'VERIFIED' if exact else ('FAILED' if observed else 'UNKNOWN')
    is_pr = event == 'pull_request'
    allowed = ('Scope', 'Verification', 'Evidence', 'Limits', 'Rollback')
    missing = [name for name in allowed if name in missing]
    format_status = ('NOT_APPLICABLE' if not is_pr else 'UNKNOWN' if not exact else 'FAILED' if missing or preflight == 'failure' else 'VERIFIED' if preflight == 'success' else 'UNKNOWN')
    return {
        'contract': 'juss/repo-reality-receipt@v1',
        'repository': repository, 'event': event, 'expectedHead': expected,
        'observedHead': observed, 'runId': int(run_id), 'runAttempt': int(attempt),
        'checks': {
            'checkout': {'status': checkout, 'classification': 'OBSERVED', 'source': 'git rev-parse HEAD', 'criterion': 'observed HEAD equals event-bound expected SHA'},
            'pr_evidence': {'status': format_status, 'classification': 'OBSERVED', 'source': metadata_source, 'criterion': 'five visible non-placeholder sections and successful validator', 'missingSections': missing},
            'pr_claims': {'status': 'USER-REPORTED' if is_pr else 'NOT_APPLICABLE', 'source': 'PR description; not independently established'},
            'app_tests': {'status': 'UNKNOWN', 'criterion': 'separate exact-head test observations required'},
            'runtime': {'status': 'UNKNOWN', 'criterion': 'separate production readback required'},
            'required_rules': {'status': 'UNKNOWN', 'criterion': 'separate live provider policy observation required'},
        },
        'receiptClassification': 'AUTHORED',
        'authorizesMerge': False, 'authorizesDeployment': False,
    }


def main():
    from scripts.pr_evidence_preflight import missing_sections, current_pr_body
    env = os.environ
    event = env['GITHUB_EVENT_NAME']
    preflight = env.get('EVIDENCE_PREFLIGHT_OUTCOME', '')
    missing = []
    event_error = None
    checkout_error = None
    source = "PR event body and evidence preflight step outcome"
    if event == 'pull_request':
        try:
            metadata_path = env.get("PR_METADATA_PATH")
            if metadata_path:
                source = "exact-head current PR metadata and evidence preflight step outcome"
                payload = json.loads(Path(metadata_path).read_text(encoding="utf-8"))
                body = current_pr_body(payload, repository=env['GITHUB_REPOSITORY'],
                                       number=env['PR_NUMBER'], expected_head=env['EXPECTED_HEAD_SHA'])
            else:
                payload = json.loads(Path(env['GITHUB_EVENT_PATH']).read_text(encoding='utf-8'))
                pull = payload.get('pull_request') if isinstance(payload, dict) else None
                if not isinstance(pull, dict) or 'body' not in pull or (pull['body'] is not None and not isinstance(pull['body'], str)):
                    raise ValueError('invalid pull request event')
                body = pull['body'] or ''
            missing = missing_sections(body)
        except (OSError, ValueError, KeyError):
            event_error = 'PR_METADATA_UNAVAILABLE' if env.get("PR_METADATA_PATH") else 'PR_EVENT_UNAVAILABLE'
            preflight = 'failure'
    try:
        observed = subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True, check=False, timeout=10)
        head = observed.stdout.strip() if observed.returncode == 0 else None
        if not head or not re.fullmatch(r'[0-9a-f]{40}', head) or head == '0' * 40:
            head = None
            checkout_error = 'CHECKOUT_OBSERVATION_UNAVAILABLE'
    except (OSError, subprocess.TimeoutExpired, UnicodeError):
        head = None
        checkout_error = 'CHECKOUT_OBSERVATION_UNAVAILABLE'
    receipt = build_receipt(repository=env['GITHUB_REPOSITORY'], event=event, expected=env['EXPECTED_HEAD_SHA'], observed=head, run_id=env['GITHUB_RUN_ID'], attempt=env['GITHUB_RUN_ATTEMPT'], missing=missing, preflight=preflight, metadata_source=source)
    if checkout_error:
        receipt['checks']['checkout']['observationError'] = checkout_error
    if event_error:
        receipt['checks']['pr_evidence']['observationError'] = event_error
        receipt['checks']['pr_claims']['status'] = 'UNKNOWN'
    path = Path('artifacts/repo-reality-receipt.json')
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(receipt, indent=2) + '\n', encoding='utf-8')
    if receipt['checks']['checkout']['status'] != 'VERIFIED' or (event == 'pull_request' and receipt['checks']['pr_evidence']['status'] != 'VERIFIED'):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
