#!/usr/bin/env python3

import hashlib
import json
import os
import re
import subprocess
import sys
import textwrap
import time
import urllib.error
import urllib.request
from collections import Counter
from http.client import IncompleteRead, InvalidURL
from pathlib import Path


REPOSITORY = "ivLis-Studio/ivLyrics"
TEMPLATE_PATH = Path(".github/release-notes-template.md")


def run_git(args, allow_fail=False):
    result = subprocess.run(
        ["git", *args],
        check=False,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    if result.returncode != 0 and not allow_fail:
        raise RuntimeError(result.stderr.strip() or "git command failed")
    return result.stdout.strip()


def version_key(tag):
    value = tag[1:] if tag.lower().startswith("v") else tag
    parts = []
    for chunk in re.split(r"[^0-9A-Za-z]+", value):
        if not chunk:
            continue
        parts.append((0, int(chunk)) if chunk.isdigit() else (1, chunk.lower()))
    return parts


def read_published_tags():
    repository = os.environ.get("GITHUB_REPOSITORY") or REPOSITORY
    include_prereleases = os.environ.get("PRERELEASE", "").lower() == "true"
    published = ".draft == false"
    if not include_prereleases:
        published += " and .prerelease == false"
    result = subprocess.run(
        ["gh", "api", "--paginate", f"repos/{repository}/releases?per_page=100",
         "--jq", f".[] | select({published}) | .tag_name"],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip() or "Could not read public release history.")
    return set(result.stdout.splitlines())


def previous_tag(current_tag, current_ref):
    current_key = version_key(current_tag)
    published = None
    if os.environ.get("RELEASE_NOTES_USE_RELEASE_HISTORY", "").lower() == "true":
        published = read_published_tags()
    tags = [
        tag
        for tag in run_git(["tag", "--merged", current_ref, "--list", "v*"]).splitlines()
        if tag and tag != current_tag and (published is None or tag in published) and version_key(tag) < current_key
    ]
    return sorted(tags, key=version_key)[-1] if tags else ""


def resolve_ref(tag):
    if run_git(["rev-parse", "--verify", f"{tag}^{{commit}}"], allow_fail=True):
        return tag
    return "HEAD"


def compare_url(current_tag, previous):
    if previous:
        return f"https://github.com/{REPOSITORY}/compare/{previous}...{current_tag}"
    return f"https://github.com/{REPOSITORY}/commits/{current_tag}"


def release_range(previous, current_ref):
    return f"{previous}..{current_ref}" if previous else current_ref


def git_diff_stat(previous, current_ref):
    range_spec = release_range(previous, current_ref)
    if previous:
        return run_git(["diff", "--stat", range_spec], allow_fail=True)
    return run_git(
        ["diff-tree", "--root", "--stat", "--no-commit-id", current_ref],
        allow_fail=True,
    )


def parse_numstat(text):
    files = []
    for line in text.splitlines():
        parts = line.split("\t", 2)
        if len(parts) != 3:
            continue
        added, deleted, path = parts
        files.append(
            {
                "path": path.strip(),
                "added": int(added) if added.isdigit() else None,
                "deleted": int(deleted) if deleted.isdigit() else None,
            }
        )
    return files


def release_commits(previous, current_ref):
    range_spec = release_range(previous, current_ref)
    raw = run_git(
        [
            "log",
            "--no-merges",
            "--pretty=format:%h%x1f%s%x1f%b%x1e",
            range_spec,
        ],
        allow_fail=True,
    )
    commits = []
    for record in raw.split("\x1e"):
        record = record.strip()
        if not record:
            continue
        parts = record.split("\x1f", 2)
        if len(parts) < 2:
            continue
        commit_hash = parts[0].strip()
        subject = parts[1].strip()
        body = parts[2].strip() if len(parts) > 2 else ""
        files = parse_numstat(
            run_git(
                ["show", "--format=", "--numstat", commit_hash],
                allow_fail=True,
            )
        )
        commits.append(
            {
                "hash": commit_hash,
                "subject": subject,
                "body": body,
                "files": files,
            }
        )
    if commits:
        return commits
    return [
        {
            "hash": run_git(["rev-parse", "--short", current_ref], allow_fail=True)
            or "HEAD",
            "subject": "Prepare the ivLyrics release.",
            "body": "",
            "files": [],
        }
    ]


def commit_evidence(commits):
    blocks = []
    for commit in commits:
        files = commit["files"]
        file_lines = []
        for item in files[:40]:
            if item["added"] is None or item["deleted"] is None:
                stats = "binary"
            else:
                stats = f"+{item['added']}/-{item['deleted']}"
            file_lines.append(f"  - {item['path']} ({stats})")
        if len(files) > 40:
            file_lines.append(f"  - ... and {len(files) - 40} more files")
        body = commit["body"][:2000].strip()
        blocks.append(
            "\n".join(
                [
                    f"Commit: {commit['hash']}",
                    f"Subject: {commit['subject']}",
                    f"Body: {body or '(none)'}",
                    "Files:",
                    *(file_lines or ["  - (no file stats)"]),
                ]
            )
        )
    return "\n\n".join(blocks)


def parse_commit_subject(subject):
    match = re.match(
        r"^(?P<type>build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test)"
        r"(?:\([^)]+\))?!?:\s*",
        subject,
        re.IGNORECASE,
    )
    if not match:
        return "", subject.strip()
    return match.group("type").lower(), subject[match.end() :].strip()


def fallback_release_title(entries):
    summary = " ".join(text.lower() for _, text in entries)
    topics = []
    if re.search(
        r"\blyrics?\b|\btranslation\b|\bpronunciation\b|\bcultural\b|open[- ]lyrics|instrumental",
        summary,
    ):
        topics.append("Lyrics")
    if re.search(
        r"\bplayback\b|\bnow playing\b|\bvinyl\b|\blp\b|\bplayer\b|\bvideo background\b",
        summary,
    ):
        topics.append("Playback")
    if re.search(r"\bui\b|\bdialog\b|\bnotice\b|\bpopup\b|\bsettings?\b", summary):
        topics.append("UI")

    if len(topics) == 1:
        return f"{topics[0]} Improvements and Fixes"
    if len(topics) == 2:
        return f"{topics[0]} and {topics[1]} Improvements"
    if len(topics) > 2:
        return f"{', '.join(topics[:-1])}, and {topics[-1]} Improvements"
    return "ivLyrics Improvements and Fixes"


def fallback_category(subject):
    value = subject.lower()
    if re.search(
        r"lyrics?|translation|pronunciation|cultural|provider|open[- ]lyrics|"
        r"instrumental|karaoke|overlay",
        value,
    ):
        return "lyrics"
    if re.search(
        r"playback|now playing|vinyl|\blp\b|player|video|scroll|track|spotify dj",
        value,
    ):
        return "playback"
    if re.search(r"\bui\b|dialog|notice|popup|settings?|layout|design", value):
        return "ui"
    return "maintenance"


def fallback_item(commit, language):
    commit_type, text = parse_commit_subject(commit["subject"])
    title = text or commit["subject"]
    files = commit["files"]
    additions = sum(item["added"] or 0 for item in files)
    deletions = sum(item["deleted"] or 0 for item in files)
    paths = ", ".join(f"`{item['path']}`" for item in files[:4])
    if len(files) > 4:
        paths += f", +{len(files) - 4}"
    if language == "ko":
        details = (
            f"{len(files)}개 파일에서 +{additions}/-{deletions}줄을 변경했습니다."
            + (f" 주요 범위: {paths}." if paths else "")
        )
    else:
        details = (
            f"Changed {len(files)} files with +{additions}/-{deletions} lines."
            + (f" Main scope: {paths}." if paths else "")
        )
    if commit_type in {"build", "chore", "ci", "docs", "style", "test"}:
        details += (
            " 사용자 기능 외의 유지보수 변경입니다."
            if language == "ko"
            else " This is a maintenance change outside the main user features."
        )
    return {
        "title": title,
        "details": details,
        "commits": [commit["hash"]],
    }


def fallback_sections(commits, language):
    labels = {
        "ko": {
            "lyrics": "가사, AI 및 오버레이",
            "playback": "재생, LP 및 영상",
            "ui": "UI 및 설정",
            "maintenance": "안정성 및 유지보수",
        },
        "en": {
            "lyrics": "Lyrics, AI, and Overlay",
            "playback": "Playback, LP, and Video",
            "ui": "UI and Settings",
            "maintenance": "Reliability and Maintenance",
        },
    }
    grouped = {key: [] for key in labels[language]}
    for commit in commits:
        grouped[fallback_category(commit["subject"])].append(
            fallback_item(commit, language)
        )
    return [
        {"title": labels[language][key], "items": grouped[key]}
        for key in labels[language]
        if grouped[key]
    ]


def fallback_content(version, commits):
    entries = [parse_commit_subject(commit["subject"]) for commit in commits]
    count = len(commits)
    return {
        "title": fallback_release_title(entries),
        "ko": {
            "summary": (
                f"ivLyrics {version}은 이전 릴리스 이후의 {count}개 변경을 "
                "기능 영역별로 정리한 업데이트입니다."
            ),
            "sections": fallback_sections(commits, "ko"),
        },
        "en": {
            "summary": (
                f"ivLyrics {version} includes {count} changes since the previous "
                "release, organized by product area."
            ),
            "sections": fallback_sections(commits, "en"),
        },
    }


def normalize_chat_url(base_url):
    base = (base_url or "").strip().rstrip("/")
    if not base:
        return ""
    if base.endswith("/chat/completions"):
        return base
    if base.endswith("/v1"):
        return base + "/chat/completions"
    return base + "/v1/chat/completions"


def normalize_title(value):
    title = re.sub(r"\s+", " ", str(value or "")).strip(" `#-_")
    return title[:80].rstrip() or "Release"


class InvalidAIReply(ValueError):
    def __init__(self, reason, feedback=None):
        super().__init__(reason)
        self.feedback = feedback or reason


def normalize_note_item(item, location):
    if not isinstance(item, dict):
        raise InvalidAIReply(f"{location} is missing title, details, and commits")
    fields = ("title", "details")
    missing = [field for field in fields
               if not isinstance(item.get(field), str) or not item[field].strip()]
    commits = item.get("commits")
    if not isinstance(commits, list) or not commits or any(
        not isinstance(commit, str) or not commit.strip() for commit in commits
    ):
        missing.append("commits")
    if missing:
        raise InvalidAIReply(f"{location} is missing valid {', '.join(missing)}")
    return {
        "title": item["title"].strip(),
        "details": item["details"].strip(),
        "commits": [commit.strip() for commit in commits],
    }


def normalize_note_section(section, language):
    groups = section.get("sections", [])
    if not isinstance(groups, list):
        raise InvalidAIReply(f"{language}: sections must be an array")
    sections = []
    for group_index, group in enumerate(groups, 1):
        location = f"{language} section {group_index}"
        title = group.get("title") if isinstance(group, dict) else None
        if not isinstance(title, str) or not title.strip():
            raise InvalidAIReply(f"{location} is missing a valid title")
        items = group.get("items")
        if not isinstance(items, list) or not items:
            raise InvalidAIReply(f"{location} is missing a non-empty items array")
        sections.append({
            "title": title.strip(),
            "items": [
                normalize_note_item(item, f"{location}, item {item_index}")
                for item_index, item in enumerate(items, 1)
            ],
        })
    return {
        "summary": str(section.get("summary") or "").strip(),
        "sections": sections,
    }


def validate_commit_coverage(content, commits):
    expected = {commit["hash"] for commit in commits}
    reasons = []
    feedback = []
    for language in ("ko", "en"):
        counts = Counter(
            commit
            for group in content[language]["sections"]
            for item in group["items"]
            for commit in item["commits"]
        )
        missing = expected.difference(counts)
        unknown = counts.keys() - expected
        repeated = {commit for commit, count in counts.items() if count > 1}
        for label, hashes in (
            ("missing hashes", missing),
            ("unknown hashes", unknown),
            ("hashes listed more than once", repeated),
        ):
            if hashes:
                # Only trusted Git hashes may appear in logs. Model values can contain secrets.
                logged = ", ".join(sorted(hashes & expected))
                count = len(hashes)
                reasons.append(f"{language}: {label} ({count})" + (f": {logged}" if logged else ""))
                feedback.append(f"{language}: {label}: {json.dumps(sorted(hashes))}")
    if reasons:
        raise InvalidAIReply("; ".join(reasons), "; ".join(feedback))


def parse_ai_json(text, commits):
    value = re.sub(r"^```(?:json)?\s*", "", text.strip(), flags=re.IGNORECASE)
    value = re.sub(r"\s*```$", "", value)
    try:
        data = json.loads(value)
    except (ValueError, RecursionError):
        raise InvalidAIReply("invalid JSON") from None
    if not isinstance(data, dict):
        raise InvalidAIReply("JSON must contain the ko and en objects")
    missing = [language for language in ("ko", "en") if not isinstance(data.get(language), dict)]
    if missing:
        raise InvalidAIReply(f"missing language object(s): {', '.join(missing)}")

    content = {}
    problems = []
    for language in ("ko", "en"):
        try:
            content[language] = normalize_note_section(data[language], language)
        except InvalidAIReply as exc:
            problems.append(str(exc))
    if problems:
        raise InvalidAIReply("; ".join(problems))
    validate_commit_coverage(content, commits)
    return {"title": normalize_title(data.get("title")), **content}


def ai_release_content(version, tag, previous, commits, stat_text):
    api_key = os.environ.get("AI_API_KEY", "").strip()
    api_url = normalize_chat_url(os.environ.get("AI_BASE_URL", ""))
    model = os.environ.get("AI_MODEL", "").strip() or "gpt-4o-mini"
    if not api_key or not api_url:
        return {}

    required_hashes = ", ".join(commit["hash"] for commit in commits)
    prompt = textwrap.dedent(
        f"""
        You write bilingual GitHub release notes for ivLyrics, a Spicetify custom app that displays synchronized lyrics, karaoke effects, translations, and music-player enhancements.
        Return JSON only. Do not return Markdown.

        Release version: {version}
        Current tag: {tag}
        Previous tag: {previous or "(none)"}
        Compare URL: {compare_url(tag, previous)}

        Output JSON schema:
        {{
          "title": "Short English release title without the version number",
          "ko": {{
            "summary": "Korean summary in two to four sentences",
            "sections": [
              {{
                "title": "Korean product-area heading",
                "items": [
                  {{
                    "title": "Short Korean change title",
                    "details": "One to three detailed Korean sentences describing behavior, conditions, and user impact.",
                    "commits": ["short commit hash"]
                  }}
                ]
              }}
            ]
          }},
          "en": {{
            "summary": "Equivalent English summary in two to four sentences",
            "sections": [
              {{
                "title": "Equivalent English product-area heading",
                "items": [
                  {{
                    "title": "Short English change title",
                    "details": "One to three detailed English sentences describing behavior, conditions, and user impact.",
                    "commits": ["same short commit hash"]
                  }}
                ]
              }}
            ]
          }}
        }}

        Requirements:
        - Keep the title under 60 characters and do not include {version} or {tag}.
        - Write Korean and English sections with equivalent meaning.
        - Create descriptive product-area sections like Lyrics and AI, Playback and LP Mode, UI and Settings, or Reliability. Use only sections that fit the supplied changes.
        - Describe user-visible changes first and maintenance changes last.
        - Cover every supplied commit hash exactly once in the Korean items and exactly once in the English items. The two languages must map the same hashes to equivalent items.
        - Combine commits into one item only when they are tightly related parts of the same user-facing change. Otherwise keep separate items.
        - Do not cap the number of sections or items. Completeness is more important than brevity.
        - Make each details field specific enough to explain what changed, when it matters, and what the user will notice. Avoid vague phrases such as "improved stability" unless the evidence provides no more detail.
        - Mention cross-view behavior, defaults, compatibility, localization coverage, cache behavior, or edge cases when the supplied evidence supports them.
        - Use only changes supported by the commit evidence and aggregate diff stat.
        - Do not mention secrets, private URLs, internal tokens, or a Full Changelog link.
        - Do not describe the version-number-only edits as a product feature.
        - Include version bumps, release bookkeeping, and CI-only commits in maintenance items in both languages.
          A release commit may summarize changes already covered by other commits. List its hash with the release bookkeeping.
        - Check both languages against the required hash list before answering. Copy each hash exactly as supplied.

        Required hashes for each language: {required_hashes}

        Commit evidence:
        {commit_evidence(commits)}

        Aggregate diff stat:
        {stat_text or "(no diff stat)"}
        """
    ).strip()
    payload = {
        "model": model,
        "messages": [
            {
                "role": "system",
                "content": (
                    "Generate accurate, detailed, and complete release notes from "
                    "git evidence. Never omit a supplied commit."
                ),
            },
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.15,
    }
    try:
        timeout_seconds = int(os.environ.get("AI_TIMEOUT_SECONDS", "300"))
    except ValueError:
        timeout_seconds = 300
    timeout_seconds = max(60, min(timeout_seconds, 900))
    try:
        attempts = int(os.environ.get("AI_ATTEMPTS", "3"))
    except ValueError:
        attempts = 3
    attempts = max(1, min(attempts, 5))

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "ivLyrics-ReleaseBot/1.0",
    }
    for attempt in range(1, attempts + 1):
        retry = True
        reply = None
        try:
            request = urllib.request.Request(
                api_url, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST"
            )
            with urllib.request.urlopen(request, timeout=timeout_seconds) as response:
                try:
                    data = json.loads(response.read().decode("utf-8"))
                    reply = data["choices"][0]["message"]["content"]
                except (ValueError, RecursionError, KeyError, IndexError, TypeError):
                    raise InvalidAIReply("invalid chat response JSON or missing assistant reply") from None
            if not isinstance(reply, str):
                raise InvalidAIReply("missing assistant text")
            return parse_ai_json(reply, commits)
        except InvalidAIReply as exc:
            reason = str(exc)
            if attempt < attempts and isinstance(reply, str):
                payload["messages"].extend([
                    {"role": "assistant", "content": reply},
                    {"role": "user", "content": (
                        f"The previous reply was rejected. {exc.feedback}. "
                        "Return the complete corrected JSON for both ko and en."
                    )},
                ])
        except urllib.error.HTTPError as exc:
            reason = f"HTTP {exc.code}"
            retry = exc.code == 429 or 500 <= exc.code <= 599
            exc.close()
        except TimeoutError:
            reason = "request timed out"
        except urllib.error.URLError as exc:
            reason = "request timed out" if isinstance(exc.reason, TimeoutError) else "network error"
        except (ConnectionError, IncompleteRead):
            reason = "connection interrupted"
        except (InvalidURL, ValueError):
            reason = "invalid AI request configuration"
            retry = False

        print(f"AI release note generation failed (attempt {attempt}/{attempts}): {reason}", file=sys.stderr)
        if not retry:
            break
        if attempt < attempts:
            time.sleep(2 ** (attempt - 1))
    return {}


def markdown_sections(sections, fallback_title, fallback_text):
    rendered = []
    for section in sections:
        title = str(section.get("title") or "").strip()
        items = section.get("items") or []
        if not title or not items:
            continue
        bullets = []
        for item in items:
            item_title = str(item.get("title") or "").strip()
            details = str(item.get("details") or "").strip()
            if item_title and details:
                bullets.append(f"- **{item_title}**: {details}")
        if bullets:
            rendered.append(f"### {title}\n" + "\n".join(bullets))
    return "\n\n".join(rendered) or f"### {fallback_title}\n- {fallback_text}"


def render_notes(version, tag, previous, content):
    template = TEMPLATE_PATH.read_text(encoding="utf-8")
    ko = content.get("ko") or {}
    en = content.get("en") or {}
    return template.format(
        version=version,
        tag=tag,
        previous_tag=previous or "None",
        compare_url=compare_url(tag, previous),
        ko_summary=ko.get("summary") or f"ivLyrics {version} 릴리스입니다.",
        ko_sections=markdown_sections(
            ko.get("sections") or [],
            "변경 사항",
            "이전 릴리스 이후의 변경 사항을 정리했습니다.",
        ),
        en_summary=en.get("summary") or f"This is the ivLyrics {version} release.",
        en_sections=markdown_sections(
            en.get("sections") or [],
            "Changes",
            "Changes since the previous release are listed here.",
        ),
    )


def write_github_outputs(values):
    output_path = os.environ.get("GITHUB_OUTPUT", "").strip()
    if not output_path:
        return
    with open(output_path, "a", encoding="utf-8") as output:
        for key, value in values.items():
            output.write(f"{key}={value}\n")


def release_notes_require_ai():
    return os.environ.get("RELEASE_NOTES_REQUIRE_AI", "").strip().lower() in {"1", "true", "yes"}


def existing_release_notes(tag):
    # Keep the environment key used by workflows retrying older tagged builds.
    if os.environ.get("RELEASE_NOTES_REUSE_PUBLISHED", "").lower() != "true":
        return None
    result = subprocess.run(
        ["gh", "release", "view", tag, "--json", "isDraft,name,body"],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        error = result.stderr.strip()
        if error == "release not found":
            return None
        raise RuntimeError(error or f"Could not check for existing release notes for {tag}.")
    release = json.loads(result.stdout)
    title = " ".join((release.get("name") or tag).splitlines())
    notes = release.get("body") or ""
    if release.get("isDraft"):
        if not notes.strip():
            return None
        if release_notes_require_ai() and re.search(r"Changed [0-9]+ files with \+[0-9]+/-[0-9]+ lines\.", notes):
            print("Saved draft has fallback release notes. Generating new AI notes.", file=sys.stderr)
            return None
    return title, notes if notes.strip() else f"# {title}"


def main():
    version = os.environ.get("RELEASE_VERSION", "").strip()
    tag = os.environ.get("RELEASE_TAG", "").strip() or f"v{version}"
    if not re.fullmatch(r"[0-9]+[.][0-9]+[.][0-9]+", version):
        raise RuntimeError(f"Invalid RELEASE_VERSION: {version}")
    if tag != f"v{version}":
        raise RuntimeError(f"Release tag {tag} does not match version {version}")

    current_ref = os.environ.get("RELEASE_SHA", "").strip() or resolve_ref(tag)
    commit = run_git(["rev-parse", "--verify", f"{current_ref}^{{commit}}"])
    existing = existing_release_notes(tag)
    history = {}
    if existing:
        release_title, notes = existing
    else:
        previous = previous_tag(tag, commit)
        commits = release_commits(previous, current_ref)
        history = {
            "previousTag": previous,
            "compareUrl": compare_url(tag, previous),
            "commitCount": len(commits),
            "coveredCommits": [commit["hash"] for commit in commits],
        }
        stat_text = git_diff_stat(previous, current_ref)
        content = ai_release_content(version, tag, previous, commits, stat_text)
        if not content and release_notes_require_ai():
            raise RuntimeError(
                "AI release-note generation did not return complete bilingual notes. "
                "Release stopped because RELEASE_NOTES_REQUIRE_AI is enabled. "
                "Check the AI configuration and any attempt errors above."
            )
        content = content or fallback_content(version, commits)
        title = normalize_title(content.get("title"))
        release_title = f"{version} - {title}"
        notes = render_notes(version, tag, previous, content)

    out_dir = Path(os.environ.get("RELEASE_NOTES_DIR", "release-metadata"))
    out_dir.mkdir(parents=True, exist_ok=True)
    notes_path = out_dir / "release-notes.md"
    metadata_path = out_dir / f"ivLyrics-{tag}-release.json"
    notes_bytes = (notes.rstrip("\n") + "\n").encode("utf-8")
    notes_path.write_bytes(notes_bytes)
    metadata_path.write_text(
        json.dumps(
            {
                "version": version,
                "tag": tag,
                "commit": commit,
                "releaseTitle": release_title,
                "releaseNotesSha256": hashlib.sha256(notes_bytes).hexdigest(),
                **history,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    write_github_outputs(
        {
            "release_title": release_title,
            "notes_path": notes_path.resolve(),
            "metadata_path": metadata_path.resolve(),
        }
    )
    if existing:
        print(f"Reused saved release notes for {tag}.")
    else:
        print(f"previous_tag={history['previousTag']}")
    print(f"release_title={release_title}")
    print(f"notes={notes_path}")
    print(f"metadata={metadata_path}")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Release note generation failed: {exc}", file=sys.stderr)
        sys.exit(1)
