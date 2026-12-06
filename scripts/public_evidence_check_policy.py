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
