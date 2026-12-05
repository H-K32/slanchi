import re

_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(
    r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,4}\d{2,4}"
)
_LONG_DIGITS_RE = re.compile(r"\b\d{6,}\b")


def redact_pii(text: str) -> str:
    """
    Best-effort redaction of emails, phone numbers, and long digit strings
    before sending user text to any external AI/LLM service.
    """
    if not text:
        return text
    cleaned = _EMAIL_RE.sub("[EMAIL]", text)
    cleaned = _PHONE_RE.sub(
        lambda m: "[PHONE]" if sum(c.isdigit() for c in m.group(0)) >= 7 else m.group(0),
        cleaned,
    )
    cleaned = _LONG_DIGITS_RE.sub("[NUMBER]", cleaned)
    return cleaned
