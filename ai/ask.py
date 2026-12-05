import json
import os
import urllib.error
import urllib.request
from pathlib import Path
from ai.redact import redact_pii

_ROOT_DIR = Path(__file__).resolve().parent.parent
_CARDS_PATH = Path(__file__).resolve().parent / "qa_cards.json"
_DIRECTORY_PATH = _ROOT_DIR / "data" / "directory.json"

_CARDS = None
_DIRECTORY = None

DANGER_WORDS_AM = (
    "ይገድለኛል",
    "መግደል",
    "ሊገድለኝ",
    "ደም",
    "አደጋ",
    "ቢላዋ",
    "ሽጉጥ",
    "ራሴን",
    "ድረሱልኝ",
    "እየደበደበኝ",
    "አሁን",
)

DANGER_WORDS_EN = (
    "kill",
    "killing",
    "weapon",
    "knife",
    "gun",
    "bleeding",
    "hurt me",
    "hitting me",
    "right now",
    "in danger",
    "suicide",
    "end my life",
    "emergency",
    "threaten",
)


def _load_cards():
    global _CARDS
    if _CARDS is None:
        with open(_CARDS_PATH, encoding="utf-8") as f:
            _CARDS = json.load(f)
    return _CARDS


def _load_directory():
    global _DIRECTORY
    if _DIRECTORY is None:
        with open(_DIRECTORY_PATH, encoding="utf-8") as f:
            _DIRECTORY = json.load(f)
    return _DIRECTORY


def _hotlines_by_phone(phones):
    directory = _load_directory()
    result = []
    for phone in phones:
        entry = next((e for e in directory if e.get("phone") == phone), None)
        if entry:
            result.append(entry)
    return result


def detect_danger(question: str) -> bool:
    q = question.lower()
    return any(w in q for w in DANGER_WORDS_EN) or any(w in question for w in DANGER_WORDS_AM)


def _match_card_keywords(question: str):
    """Return the best-matching vetted Q&A card by keyword overlap, or None."""
    q_lower = question.lower()
    best_card = None
    best_score = 0

    for card in _load_cards():
        score = 0
        for kw in card.get("keywords_am", []):
            if kw in question:
                score += 1
        for kw in card.get("keywords_en", []):
            if kw in q_lower:
                score += 1
        if score > best_score:
            best_score = score
            best_card = card

    return best_card


def _match_card_llm(question: str):
    """
    Optionally use an OpenAI-compatible LLM endpoint (if LLM_API_KEY is set)
    strictly to pick one vetted card_id or 'none'. Never generates freeform text.
    Returns a card dict or None.
    """
    api_key = os.environ.get("LLM_API_KEY", "").strip()
    if not api_key:
        return None

    cards = _load_cards()
    card_summaries = "\n".join(
        f"- {c['id']}: {c['answer_en']}" for c in cards
    )
    safe_question = redact_pii(question)
    prompt = (
        "You are a classifier for a survivor support app. "
        "Pick the single best matching card_id from the list below for the user's question, "
        "or reply 'none' if none fit. Reply with ONLY the card_id or 'none'.\n\n"
        f"Cards:\n{card_summaries}\n\nQuestion: {safe_question}"
    )
    endpoint = os.environ.get("LLM_API_URL", "https://api.openai.com/v1/chat/completions")
    model = os.environ.get("LLM_MODEL", "gpt-4o-mini")
    payload = json.dumps({
        "model": model,
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0,
        "max_tokens": 20,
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
        with urllib.request.urlopen(req, timeout=5) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        choice = body["choices"][0]["message"]["content"].strip().lower()
        return next((c for c in cards if c["id"] == choice), None)
    except (urllib.error.URLError, KeyError, IndexError, ValueError, TimeoutError):
        return None


def match_card(question: str):
    """Match a vetted card: keyword match first, then optional LLM classification."""
    card = _match_card_keywords(question)
    if card is not None:
        return card
    return _match_card_llm(question)


def answer_question(question: str, lang: str = "am") -> dict:
    """
    Match a survivor question against vetted Q&A cards and check for danger words.
    Never invents answers outside vetted cards; always surfaces hotlines on danger
    or when no vetted card matches.
    """
    danger = detect_danger(question)
    card = match_card(question)

    hotline_phones = []
    if danger:
        hotline_phones.extend(["991", "907"])
    if card is None:
        for p in ("7711", "8044"):
            if p not in hotline_phones:
                hotline_phones.append(p)

    answer_key = "answer_en" if lang == "en" else "answer_am"

    return {
        "matched": card is not None,
        "card_id": card["id"] if card else None,
        "answer": card[answer_key] if card else None,
        "danger": danger,
        "hotlines": _hotlines_by_phone(hotline_phones),
    }
