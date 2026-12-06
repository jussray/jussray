import re


def is_not_applicable(run, repository, target_sha, lookup):
    if (run.get('status') != 'completed' or run.get('conclusion') != 'skipped'
            or (run.get('app') or {}).get('slug') != 'github-actions'):
        return False
    expected = {
        'Historical workflow job observation': ('.github/workflows/repo-reality.yml', 'push'),
        'publish-public-source-evidence': ('.github/workflows/public-evidence-release.yml', 'workflow_run'),
    }.get(run.get('name'))
    if not expected:
        return False
    match = re.fullmatch(r'https://github\.com/' + re.escape(repository) + r'/actions/runs/(\d+)/job/\d+/?', run.get('details_url') or '')
    if not match:
        return False
    metadata = lookup(match.group(1))
    return (metadata.get('path', '').split('@', 1)[0] == expected[0]
            and metadata.get('event') == expected[1]
            and metadata.get('head_sha') == target_sha
            and metadata.get('head_branch') == 'main'
            and (metadata.get('head_repository') or {}).get('full_name') == repository)


def require_green_checks(payload, repository, target_sha, own_run_id, lookup):
    runs = payload.get('check_runs')
    total = payload.get('total_count')
    if not isinstance(runs, list) or not runs or type(total) is not int or total != len(runs):
        raise ValueError('incomplete or missing check evidence')
    ids = set()
    applicable = []
    own = re.compile(r'https://github\.com/' + re.escape(repository) + r'/actions/runs/' + re.escape(own_run_id) + r'/job/\d+/?')
    for run in runs:
        app = (run.get('app') or {}).get('slug')
        name = run.get('name')
        run_id = run.get('id')
        if (type(run_id) is not int or run_id <= 0 or run_id in ids
                or run.get('head_sha') != target_sha or not app or not name):
            raise ValueError('invalid or duplicate check identity')
        ids.add(run_id)
        if (app == 'github-actions' and name == 'publish-public-source-evidence'
                and own.fullmatch(run.get('details_url') or '')):
            continue
        if not is_not_applicable(run, repository, target_sha, lookup):
            applicable.append(run)
    required = {'Juss & Co Site Browser Proof', 'Repo Reality / exact-head'}
    present = {r['name'] for r in applicable if r['app']['slug'] == 'github-actions'}
    if required - present:
        raise ValueError('missing independent check evidence: ' + ', '.join(sorted(required - present)))
    # The provider's latest-filtered snapshot can still contain same-name lanes.
    # Do not collapse them by timestamp or assume one lane supersedes another.
    failures = [f"{r['app']['slug']}/{r['name']}#{r['id']}" for r in applicable
                if r.get('status') != 'completed' or r.get('conclusion') != 'success']
    if failures:
        raise ValueError('non-green exact-head check runs: ' + ', '.join(failures))
