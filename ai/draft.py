import json
import os
import urllib.error
import urllib.request
import uuid
from ai.ask import _hotlines_by_phone, detect_danger
from ai.redact import redact_pii

VALID_TYPES = ("physical", "sexual", "emotional", "economic", "online", "stalking", "sextortion")
VALID_NEEDS = ("health", "psychosocial", "legal", "safety")

TYPE_KEYWORDS = {
    "physical": (
        "hit", "beat", "slap", "kick", "punch", "choke", "push", "bruise", "burn",
        "physical", "violence", "attacked", "ደበደበ", "መታ", "አካላዊ",
    ),
    "sexual": (
        "rape", "sexual", "assault", "force me", "forced me", "touched me",
        "ወሲባዊ", "አስገድዶ", "መደፈር",
    ),
    "emotional": (
        "insult", "humiliate", "threaten", "yell", "control", "emotional", "verbal",
        "ስድብ", "ማስፈራራት", "ስነ-ልቦና",
    ),
    "economic": (
        "money", "salary", "bank", "financial", "economic", "took my pay", "won't let me work",
        "ገንዘብ", "ደሞዝ", "ኢኮኖሚያዊ",
    ),
    "online": (
        "online", "facebook", "telegram", "tiktok", "instagram", "hacked", "cyber",
        "ኦንላይን", "ቴሌግራም", "ፌስቡክ",
    ),
    "stalking": (
        "follow", "following", "stalk", "waiting outside", "tracking",
        "ይከተለኛል", "መከታተል",
    ),
    "sextortion": (
        "nude", "photos", "videos", "blackmail", "share my picture", "sextortion",
        "ፎቶ", "ቪዲዮ", "ማስፈራራት",
    ),
}

NEED_KEYWORDS = {
    "health": (
        "hospital", "doctor", "medical", "clinic", "medicine", "bleeding", "injured", "pep",
        "ህክምና", "ሆስፒታል", "መድሃኒት", "ጤና",
    ),
    "psychosocial": (
        "counsel", "talk", "scared", "afraid", "trauma", "psychosocial", "support",
        "ምክር", "ስነ-ልቦና", "ጭንቀት",
    ),
    "legal": (
        "lawyer", "legal", "police", "court", "divorce", "report to police",
        "ጠበቃ", "ህግ", "ፍርድ ቤት", "ፖሊስ",
    ),
    "safety": (
        "safe", "shelter", "protect", "escape", "leave", "danger", "hide",
        "ደህንነት", "መጠለያ", "አደጋ",
    ),
}

WHEN_PHRASES = (
    "last night", "yesterday", "today", "this morning", "this afternoon",
    "last week", "two days ago", "tonight",
    "ትላንት", "ትናንት", "ዛሬ", "ማታ", "ዛሬ ጠዋት", "ባለፈው ሳምንት",
)

WHERE_PHRASES = (
    "at home", "at work", "at school", "on the street", "in my house",
    "addis ababa", "adama", "mekelle",
    "ቤት", "ስራ ቦታ", "ትምህርት ቤት", "አዲስ አበባ", "አዳማ", "መቀሌ",
)


class AudioTranscriptionUnavailable(Exception):
    """Raised when audio is uploaded without HASAB_API_KEY configured."""


def transcribe_audio(audio_file) -> str:
    """
    Transcribe an uploaded audio file via Hasab AI when HASAB_API_KEY is set.
    Raises AudioTranscriptionUnavailable if HASAB_API_KEY is blank.
    """
    api_key = os.environ.get("HASAB_API_KEY", "").strip()
    if not api_key:
        raise AudioTranscriptionUnavailable(
            "Audio transcription is not configured yet (HASAB_API_KEY is missing). "
            "Please type your report instead."
        )

    endpoint = os.environ.get("HASAB_API_URL", "https://api.hasab.ai/v1/transcribe")
    boundary = uuid.uuid4().hex
    filename = getattr(audio_file, "name", "audio.webm") or "audio.webm"
    content_type = getattr(audio_file, "content_type", "application/octet-stream") or "application/octet-stream"
    audio_bytes = audio_file.read()

    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="audio"; filename="{filename}"\r\n'
        f"Content-Type: {content_type}\r\n\r\n"
    ).encode("utf-8") + audio_bytes + f"\r\n--{boundary}--\r\n".encode("utf-8")

    req = urllib.request.Request(
        endpoint,
        data=body,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": f"multipart/form-data; boundary={boundary}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return (data.get("text") or data.get("transcript") or "").strip()
    except (urllib.error.URLError, ValueError, TimeoutError) as exc:
        raise AudioTranscriptionUnavailable(
            "Could not transcribe audio right now. Please type your report instead."
        ) from exc


def _extract_rules(text: str) -> dict:
    q_lower = text.lower()

    types = [
        t for t in VALID_TYPES
        if any((kw in text if any(ord(c) > 127 for c in kw) else kw in q_lower) for kw in TYPE_KEYWORDS[t])
    ]
    needs = [
        n for n in VALID_NEEDS
        if any((kw in text if any(ord(c) > 127 for c in kw) else kw in q_lower) for kw in NEED_KEYWORDS[n])
    ]
    when = next(
        (p for p in WHEN_PHRASES if (p in text if any(ord(c) > 127 for c in p) else p in q_lower)),
        None,
    )
    where = next(
        (p for p in WHERE_PHRASES if (p in text if any(ord(c) > 127 for c in p) else p in q_lower)),
        None,
    )

    return {
        "types": types,
        "when": when,
        "where": where,
        "needs": needs,
        "details": text.strip() or None,
    }


def _extract_llm(text: str):
    """Optionally use LLM_API_KEY to extract structured draft JSON without inventing facts."""
    api_key = os.environ.get("LLM_API_KEY", "").strip()
    if not api_key:
        return None

    safe_text = redact_pii(text)
    prompt = (
        "Extract ONLY facts explicitly stated in the text into JSON with keys: "
        f"types (subset of {list(VALID_TYPES)}), "
        f"needs (subset of {list(VALID_NEEDS)}), "
        "when (string or null), where (string or null), details (string or null). "
        "Never invent or guess facts; use null or [] when not mentioned.\n\n"
        f"Text: {safe_text}"
    )
    endpoint = os.environ.get("LLM_API_URL", "https://api.openai.com/v1/chat/completions")
    model = os.environ.get("LLM_MODEL", "gpt-4o-mini")
    payload = json.dumps({
        "model": model,
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0,
        "response_format": {"type": "json_object"},
    }).encode("utf-8")

    req = urllib.request.Request(
        endpoint,
        data=payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        raw = json.loads(body["choices"][0]["message"]["content"])
        return {
            "types": [t for t in raw.get("types", []) if t in VALID_TYPES],
            "when": raw.get("when") or None,
            "where": raw.get("where") or None,
            "needs": [n for n in raw.get("needs", []) if n in VALID_NEEDS],
            "details": raw.get("details") or text.strip() or None,
        }
    except (urllib.error.URLError, KeyError, IndexError, ValueError, TypeError, TimeoutError):
        return None


def build_draft(text: str) -> dict:
    """
    Build a structured report draft from free text without inventing facts.
    Runs deterministic danger detection first; unknown fields remain null / []
    and are listed in `missing`.
    """
    cleaned = text.strip()
    danger = detect_danger(cleaned)
    hotlines = _hotlines_by_phone(["991", "907"]) if danger else []
    draft = _extract_llm(cleaned) or _extract_rules(cleaned)

    missing = []
    if not draft["types"]:
        missing.append("types")
    if not draft["when"]:
        missing.append("when")
    if not draft["where"]:
        missing.append("where")
    if not draft["needs"]:
        missing.append("needs")

    return {
        "transcript": cleaned,
        "draft": draft,
        "missing": missing,
        "danger": danger,
        "hotlines": hotlines,
    }
