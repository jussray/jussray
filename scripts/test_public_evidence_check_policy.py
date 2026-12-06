import unittest
import public_evidence_check_policy as policy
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

class SnapshotTests(unittest.TestCase):
    def green(self, run_id, name, **extra):
        return dict(id=run_id, head_sha=SHA, name=name, app={'slug':'github-actions'}, status='completed', conclusion='success') | extra

    def required(self):
        return [self.green(1, 'Juss & Co Site Browser Proof'), self.green(2, 'Repo Reality / exact-head')]

    def gate(self, runs, total=None):
        return policy.require_green_checks(dict(total_count=len(runs) if total is None else total, check_runs=runs), REPO, SHA, '999', lambda _: META)

    def test_complete_green(self):
        self.gate(self.required())
    def test_queued_replacement_cannot_be_hidden_by_old_green(self):
        with self.assertRaisesRegex(ValueError, 'non-green'):
            self.gate(self.required() + [self.green(3, 'Juss & Co Site Browser Proof', status='queued', conclusion=None, started_at=None)])
    def test_same_name_other_app_does_not_mask_failure(self):
        with self.assertRaisesRegex(ValueError, 'non-green'):
            self.gate(self.required() + [self.green(3, 'Repo Reality / exact-head', app={'slug':'external'}, conclusion='failure')])
    def test_wrong_head_blocks(self):
        with self.assertRaisesRegex(ValueError, 'identity'):
            self.gate(self.required() + [self.green(3, 'other', head_sha='b'*40)])
    def test_duplicate_id_blocks(self):
        with self.assertRaisesRegex(ValueError, 'identity'):
            self.gate(self.required() + [self.green(2, 'other')])
    def test_incomplete_count_blocks(self):
        with self.assertRaisesRegex(ValueError, 'incomplete'):
            self.gate(self.required(), total=3)
    def test_missing_required_blocks(self):
        with self.assertRaisesRegex(ValueError, 'missing independent'):
            self.gate(self.required()[:1])
    def test_untrusted_self_url_does_not_hide_failure(self):
        with self.assertRaisesRegex(ValueError, 'non-green'):
            self.gate(self.required() + [self.green(3, 'other', conclusion='failure', details_url='https://other.example/actions/runs/999/job/3')])
    def test_proven_main_observation_skip(self):
        self.gate(self.required() + [dict(BASE, id=3, head_sha=SHA)])
    def test_actual_self_job_is_excluded(self):
        self.gate(self.required() + [self.green(3, 'publish-public-source-evidence', status='in_progress', conclusion=None, details_url=f'https://github.com/{REPO}/actions/runs/999/job/3')])

if __name__ == '__main__': unittest.main()
