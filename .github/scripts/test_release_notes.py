"""Offline release-note generation checks with fixture HTTP responses."""
import contextlib
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest import mock

import generate_release_notes as release


REPOSITORY = Path(__file__).resolve().parents[2]


class AIReleaseNotesTest(unittest.TestCase):
    api_url = "https://private-provider.example.test/api"
    api_key = "private-fixture-key"
    hashes = ("abc1234", "def5678")

    def setUp(self):
        stack = contextlib.ExitStack()
        self.addCleanup(stack.close)
        directory = stack.enter_context(tempfile.TemporaryDirectory())
        self.out_dir = Path(directory) / "metadata"
        stack.enter_context(mock.patch.dict(os.environ, {
            "RELEASE_TAG": "v1.2.3",
            "RELEASE_VERSION": "1.2.3",
            "RELEASE_NOTES_DIR": str(self.out_dir),
            "RELEASE_NOTES_REQUIRE_AI": "true",
            "AI_BASE_URL": self.api_url,
            "AI_API_KEY": self.api_key,
        }, clear=True))
        commits = [
            {"hash": sha, "subject": subject, "body": "", "files": []}
            for sha, subject in zip(self.hashes, ("fix: restore lyrics timing", "chore: bump release version"))
        ]
        stack.enter_context(mock.patch.multiple(
            release,
            previous_tag=mock.Mock(return_value="v1.2.2"),
            git_diff_stat=mock.Mock(return_value=""),
            release_commits=mock.Mock(return_value=commits),
            resolve_ref=mock.Mock(return_value="v1.2.3"),
            run_git=mock.Mock(return_value="a" * 40),
        ))
        stack.enter_context(mock.patch.object(release, "TEMPLATE_PATH", REPOSITORY / ".github/release-notes-template.md"))
        self.urlopen = stack.enter_context(mock.patch.object(release.urllib.request, "urlopen"))
        self.sleep = stack.enter_context(mock.patch.object(release.time, "sleep"))
        self.stderr = stack.enter_context(contextlib.redirect_stderr(io.StringIO()))
        stack.enter_context(contextlib.redirect_stdout(io.StringIO()))

    def notes_payload(self, ko_hashes=None):
        payload = {"title": "Lyrics timing"}
        for language, title, details, hashes in (
            ("ko", "가사 타이밍 복원", "재생 중 가사 타이밍이 정확하게 표시됩니다.",
             self.hashes if ko_hashes is None else ko_hashes),
            ("en", "Restore lyrics timing", "Lyrics stay in time during playback.", self.hashes),
        ):
            payload[language] = {
                "summary": title,
                "sections": [{"title": title, "items": [
                    {"title": title, "details": details, "commits": list(hashes)},
                ]}],
            }
        return payload

    def response(self, reply):
        return io.BytesIO(json.dumps({"choices": [{"message": {"content": reply}}]}).encode())

    def http_error(self, status):
        body = io.BytesIO(self.api_key.encode())
        return release.urllib.error.HTTPError(self.api_url, status, self.api_key, {}, body)

    def messages(self, call_index):
        request = self.urlopen.call_args_list[call_index].args[0]
        return json.loads(request.data)["messages"]

    def assert_ai_notes(self):
        notes = (self.out_dir / "release-notes.md").read_text(encoding="utf-8")
        self.assertIn("Lyrics stay in time during playback.", notes)
        self.assertIn("재생 중 가사 타이밍이 정확하게 표시됩니다.", notes)
        self.assertNotIn("Main scope:", notes)

    def assert_safe_logs(self):
        self.assertNotIn(self.api_key, self.stderr.getvalue())
        self.assertNotIn(self.api_url, self.stderr.getvalue())

    def test_retry_names_missing_hash_and_preserves_conversation(self):
        incomplete = json.dumps(self.notes_payload(self.hashes[:1]))
        complete = json.dumps(self.notes_payload())
        self.urlopen.side_effect = [self.response(incomplete), self.response(complete)]

        release.main()

        self.assert_ai_notes()
        initial, retry = self.messages(0), self.messages(1)
        self.assertIn("Required hashes for each language: abc1234, def5678", initial[-1]["content"])
        self.assertEqual(initial, retry[:-2])
        self.assertEqual({"role": "assistant", "content": incomplete}, retry[-2])
        self.assertEqual("user", retry[-1]["role"])
        self.assertIn('ko: missing hashes: ["def5678"]', retry[-1]["content"])
        self.assertIn("complete corrected JSON", retry[-1]["content"])
        self.assertIn("ko: missing hashes (1): def5678", self.stderr.getvalue())
        self.sleep.assert_called_once_with(1)

    def test_three_bad_replies_stop_without_writing_metadata(self):
        broken_item = self.notes_payload()
        # A surplus malformed item must be rejected even if valid items cover every hash.
        broken_item["en"]["sections"][0]["items"].append({"title": "Incomplete item"})
        replies = [self.api_key, '{"ko": {}}', json.dumps(broken_item)]
        self.urlopen.side_effect = [self.response(reply) for reply in replies]

        with self.assertRaisesRegex(RuntimeError, "RELEASE_NOTES_REQUIRE_AI"):
            release.main()

        self.assertFalse(self.out_dir.exists())
        self.assertEqual(3, self.urlopen.call_count)
        for attempt, reason in enumerate((
            "invalid JSON", "missing language object(s): en", "en section 1, item 2 is missing valid details, commits",
        ), 1):
            self.assertIn(f"attempt {attempt}/3): {reason}", self.stderr.getvalue())
        self.assertEqual(replies[:2], [
            message["content"] for message in self.messages(2) if message["role"] == "assistant"
        ])
        self.assertEqual([mock.call(1), mock.call(2)], self.sleep.call_args_list)
        self.assert_safe_logs()

    def test_retry_identifies_unknown_and_repeated_hashes_by_language(self):
        broken = self.notes_payload((*self.hashes, self.api_key))
        broken["en"]["sections"][0]["items"][0]["commits"].append(self.hashes[0])
        self.urlopen.side_effect = [
            self.response(json.dumps(broken)), self.response(json.dumps(self.notes_payload())),
        ]

        release.main()

        feedback = self.messages(1)[-1]["content"]
        self.assertIn(f'ko: unknown hashes: ["{self.api_key}"]', feedback)
        self.assertIn('en: hashes listed more than once: ["abc1234"]', feedback)
        self.assertIn("ko: unknown hashes (1)", self.stderr.getvalue())
        self.assertIn("en: hashes listed more than once (1): abc1234", self.stderr.getvalue())
        self.assert_safe_logs()
        self.assert_ai_notes()

    def test_permanent_http_errors_do_not_retry(self):
        for status in (400, 401, 403):
            with self.subTest(status=status):
                self.urlopen.reset_mock()
                self.urlopen.side_effect = self.http_error(status)

                with self.assertRaisesRegex(RuntimeError, "RELEASE_NOTES_REQUIRE_AI"):
                    release.main()

                self.assertFalse(self.out_dir.exists())
                self.urlopen.assert_called_once()
                self.sleep.assert_not_called()
                self.assertIn(f"HTTP {status}", self.stderr.getvalue())
        self.assert_safe_logs()

    def test_transient_errors_retry_then_generate_notes(self):
        for error, reason in (
            (self.http_error(503), "HTTP 503"),
            (self.http_error(429), "HTTP 429"),
            (TimeoutError(self.api_url), "request timed out"),
            (release.urllib.error.URLError(self.api_url), "network error"),
        ):
            with self.subTest(reason=reason):
                self.urlopen.reset_mock()
                self.sleep.reset_mock()
                self.urlopen.side_effect = [error, self.response(json.dumps(self.notes_payload()))]

                release.main()

                self.assert_ai_notes()
                self.assertEqual(2, self.urlopen.call_count)
                self.assertEqual(self.messages(0), self.messages(1))
                self.sleep.assert_called_once_with(1)
                self.assertIn(f"attempt 1/3): {reason}", self.stderr.getvalue())
        self.assert_safe_logs()

    def test_attempt_count_is_clamped_and_fallback_is_available_for_dry_runs(self):
        for setting, attempts in (("0", 1), ("99", 5), ("invalid", 3)):
            with self.subTest(setting=setting), mock.patch.dict(os.environ, {
                "AI_ATTEMPTS": setting, "RELEASE_NOTES_REQUIRE_AI": "false",
            }):
                self.urlopen.reset_mock()
                self.urlopen.side_effect = [self.response("bad JSON") for _ in range(attempts)]

                release.main()

                self.assertEqual(attempts, self.urlopen.call_count)
                notes = (self.out_dir / "release-notes.md").read_text(encoding="utf-8")
                self.assertIn("Changed 0 files with +0/-0 lines.", notes)


if __name__ == "__main__":
    unittest.main()
