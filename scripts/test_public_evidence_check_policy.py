import unittest
from public_evidence_check_policy import is_not_applicable

REPO = 'jussray/jussray'
SHA = 'a' * 40
BASE = dict(status='completed', conclusion='skipped', app={'slug':'github-actions'}, name='Historical workflow job observation', details_url=f'https://github.com/{REPO}/actions/runs/123/job/456')
META = dict(path='.github/workflows/repo-reality.yml', event='push', head_sha=SHA, head_branch='main', head_repository={'full_name': REPO})

class GateTests(unittest.TestCase):
    def check(self, run=BASE, meta=META):
        return is_not_applicable(run, REPO, SHA, lambda _: meta)
    def test_main_observer_skip(self): self.assertTrue(self.check())
    def test_release_skip(self): self.assertTrue(self.check(dict(BASE, name='publish-public-source-evidence'), dict(META, path='.github/workflows/public-evidence-release.yml', event='workflow_run')))
    def test_failed(self): self.assertFalse(self.check(dict(BASE, conclusion='failure')))
    def test_queued(self): self.assertFalse(self.check(dict(BASE, status='queued', conclusion=None)))
    def test_unrelated_skip(self): self.assertFalse(self.check(dict(BASE, name='verify')))
    def test_wrong_app(self): self.assertFalse(self.check(dict(BASE, app={'slug':'other'})))
    def test_wrong_sha(self): self.assertFalse(self.check(meta=dict(META, head_sha='b'*40)))
    def test_wrong_workflow(self): self.assertFalse(self.check(meta=dict(META, path='.github/workflows/other.yml')))
    def test_wrong_event(self): self.assertFalse(self.check(meta=dict(META, event='pull_request')))
    def test_wrong_repo(self): self.assertFalse(self.check(meta=dict(META, head_repository={'full_name':'other/repo'})))
    def test_bad_link(self): self.assertFalse(self.check(dict(BASE, details_url='https://other.example/actions/runs/123/job/456')))
    def test_wrong_branch(self): self.assertFalse(self.check(meta=dict(META, head_branch='feature')))

if __name__ == '__main__': unittest.main()
