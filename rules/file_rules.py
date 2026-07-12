"""
File Validation Rules
──────────────────────
Two independent helpers used by the ``POST /api/upload`` endpoint to
reject unsupported or oversized files **before** any processing occurs.

check_file_type(filename)
    Rejects files whose extension is in BLOCKED_EXTENSIONS or not in
    ALLOWED_EXTENSIONS.

check_file_size(size_bytes)
    Rejects files that exceed MAX_FILE_SIZE_BYTES (20 MB).

Both functions return a ``RuleResult`` — callers raise HTTPException(400)
when ``result.action == RuleAction.BLOCK``.
"""

from __future__ import annotations

from pathlib import Path

from .models import RuleResult
from .constants import (
    ALLOWED_EXTENSIONS,
    BLOCKED_EXTENSIONS,
    MAX_FILE_SIZE_BYTES,
    UNSUPPORTED_FILE_RESPONSE,
    FILE_TOO_LARGE_RESPONSE,
)


def check_file_type(filename: str) -> RuleResult:
    """
    Validate the file extension against the allow/block lists.

    Args:
        filename: Original filename from the upload (e.g. "report.pdf").

    Returns:
        RuleResult with action BLOCK if the extension is disallowed,
        or a no-match result if the file is acceptable.
    """
    if not filename:
        return RuleResult.block(
            rule_name="File Type Validation",
            message="No filename provided. Please upload a valid file.",
        )

    suffix = Path(filename).suffix.lower()

    if suffix in BLOCKED_EXTENSIONS:
        return RuleResult.block(
            rule_name="File Type Validation",
            message=(
                f"❌ **File type `{suffix}` is not allowed.**\n\n"
                + UNSUPPORTED_FILE_RESPONSE
            ),
        )

    if suffix not in ALLOWED_EXTENSIONS:
        return RuleResult.block(
            rule_name="File Type Validation",
            message=UNSUPPORTED_FILE_RESPONSE,
        )

    return RuleResult.no_match()


def check_file_size(size_bytes: int) -> RuleResult:
    """
    Validate that the uploaded file does not exceed the size limit.

    Args:
        size_bytes: File size in bytes.

    Returns:
        RuleResult with action BLOCK if the file is too large,
        or a no-match result if the size is acceptable.
    """
    if size_bytes > MAX_FILE_SIZE_BYTES:
        max_mb = MAX_FILE_SIZE_BYTES / (1024 * 1024)
        actual_mb = size_bytes / (1024 * 1024)
        return RuleResult.block(
            rule_name="File Size Validation",
            message=(
                f"❌ **File too large ({actual_mb:.1f} MB).**\n\n"
                f"Maximum allowed upload size is **{max_mb:.0f} MB**.\n\n"
                "Please compress your file or split it into smaller parts."
            ),
        )

    return RuleResult.no_match()
