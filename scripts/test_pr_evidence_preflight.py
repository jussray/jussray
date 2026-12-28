import unittest
from scripts import pr_evidence_preflight
from scripts.pr_evidence_preflight import missing_sections

class EvidenceTests(unittest.TestCase):
    def test_goalfix_headings_satisfy_the_evidence_contract(self):
        body = "\n\n".join((
            "## REALITY\nCurrent repository scope and observed state.",
            "## FIX\nThe focused source repair is recorded here.",
            "## PROOF\nExact-head tests and supporting evidence are recorded here.",
            "## RISK\nOutstanding runtime and approval risks remain explicit.",
            "## ROLLBACK\nThe focused changes can be reverted safely.",
        ))
        self.assertEqual(missing_sections(body), [])

    def test_goalfix_requires_proof_for_verification_and_evidence(self):
        body = "## REALITY\nCurrent repository scope and observed state.\n## FIX\nThe focused source repair is recorded here.\n## RISK\nOutstanding risks remain explicit.\n## ROLLBACK\nThe focused changes can be reverted safely."
        self.assertEqual(missing_sections(body), ["Verification", "Evidence"])


    def test_current_pr198_section_names_satisfy_the_existing_evidence_contract(self):
        body = "\n\n".join((
            "## Root cause\nThe original gate needs repository identity and trusted native-ruleset evidence.",
            "## Focused repair on this existing PR\nThe focused candidate changes are recorded here.",
            "## Current exact-head evidence\nThe current SHA and exact workflow outcomes are recorded here.",
            "## Bootstrap boundary\nThe trusted-main checker remains the authority and must not be bypassed.",
            "## Rollback\nThe focused changes can be reverted safely.",
        ))
        self.assertEqual(missing_sections(body), [])

    def test_original_failure(self):
        self.assertEqual(missing_sections("Documentation only."), ["Scope", "Verification", "Evidence", "Limits", "Rollback"])

    def test_level_two_sections_are_accepted(self):
        body = "\n\n".join("## " + label + "\nSubstantive scope-specific explanation." for label in ("Scope", "Verification", "Evidence", "Limits", "Rollback"))
        self.assertEqual(missing_sections(body), [])

    def test_complete_body(self):
        body = "\n\n".join("### " + label + "\nSubstantive scope-specific explanation." for label in ("Scope", "Verification", "Evidence", "Limits", "Rollback"))
        self.assertEqual(missing_sections(body), [])

    def test_empty_section_cannot_borrow_prose_from_parent_section(self):
        for heading in ("# Parent topic", "## Parent topic", "### Unrelated topic"):
            with self.subTest(heading=heading):
                body = f"### Verification\n\n{heading}\nUnrelated substantive prose."
                self.assertIn("Verification", missing_sections(body))

    def test_section_can_contain_subheadings(self):
        body = "### Verification\n\n#### Local tests\nObserved exact-head test output."
        self.assertNotIn("Verification", missing_sections(body))

    def test_placeholder(self):
        self.assertIn("Verification", missing_sections("### Verification\nPending"))

    def test_commented_headings_are_not_evidence(self):
        body = "\n\n".join("### " + label + "\nSubstantive scope-specific explanation." for label in ("Scope", "Verification", "Evidence", "Limits", "Rollback"))
        self.assertEqual(missing_sections("<!--\n" + body + "\n-->"), ["Scope", "Verification", "Evidence", "Limits", "Rollback"])

    def test_hidden_text_cannot_satisfy_visible_section(self):
        self.assertIn("Verification", missing_sections("### Verification\n<!-- substantive but hidden verification text -->"))

    def test_hidden_heading_does_not_shadow_visible_evidence(self):
        body = "<!--\n### Verification\nPending\n-->\n### Verification\nObserved exact-head test output."
        self.assertNotIn("Verification", missing_sections(body))

    def test_fenced_example_headings_are_not_sections(self):
        body = "\n\n".join("### " + label + "\nSubstantive scope-specific explanation." for label in ("Scope", "Verification", "Evidence", "Limits", "Rollback"))
        for fence in ("```", "~~~", "````"):
            with self.subTest(fence=fence):
                self.assertEqual(missing_sections(fence + "markdown\n" + body + "\n" + fence), ["Scope", "Verification", "Evidence", "Limits", "Rollback"])

    def test_fenced_heading_does_not_shadow_real_section(self):
        body = "```markdown\n### Verification\nPending\n```\n### Verification\nObserved exact-head test output."
        self.assertNotIn("Verification", missing_sections(body))

    def test_fenced_log_does_not_end_evidence_section(self):
        body = "### Evidence\n```text\n### Log heading\nObserved exact-head output.\n```\n### Limits\nRuntime remains unverified."
        self.assertNotIn("Evidence", missing_sections(body))

    def test_shorter_fence_cannot_close_longer_fence(self):
        body = "````markdown\n```\n### Verification\nThis is only a template.\n````"
        self.assertIn("Verification", missing_sections(body))

    def test_current_metadata_requires_exact_pr_identity(self):
        head = "a" * 40
        body = "\n\n".join("### " + label + "\nSubstantive scoped explanation."
                           for label in ("Scope", "Verification", "Evidence", "Limits", "Rollback"))
        payload = {"number": 160, "state": "open", "head": {"sha": head},
                   "base": {"repo": {"full_name": "jussray/jussray"}}, "body": body}
        args = {"repository": "jussray/jussray", "number": "160", "expected_head": head}
        self.assertEqual(missing_sections(pr_evidence_preflight.current_pr_body(payload, **args)), [])
        for variant in ({"number": 161}, {"number": True}, {"state": "closed"},
                        {"head": {"sha": "b" * 40}}, {"base": {"repo": {"full_name": "other/repo"}}},
                        {"body": 42}, {"head": None}):
            with self.subTest(variant=variant), self.assertRaises(ValueError):
                pr_evidence_preflight.current_pr_body({**payload, **variant}, **args)

if __name__ == "__main__":
    unittest.main()
