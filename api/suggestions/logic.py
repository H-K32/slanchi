import json
from pathlib import Path

_DIR_PATH = Path(__file__).resolve().parent.parent.parent / "data" / "directory.json"

_ENTRIES = None


def _load_directory():
    global _ENTRIES
    if _ENTRIES is None:
        with open(_DIR_PATH, encoding="utf-8") as f:
            _ENTRIES = json.load(f)
    return _ENTRIES


def _norm(value):
    return (value or "").strip().lower().replace(" ", "_")


def _by_phone(phone):
    return next((e for e in _load_directory() if e.get("phone") == phone), None)


def _centres_for(region):
    target = _norm(region)
    return [e for e in _load_directory() if e["kind"] == "one_stop_centre" and _norm(e["region"]) == target]


def build_suggestions(types, needs, region, under_18, in_danger, within_72h):
    types = set(types or [])
    needs = set(needs or [])

    contacts = []        # ordered, deduped by id
    messages = []
    seen_ids = set()

    def add(phone=None, entry=None, reason=""):
        e = entry or _by_phone(phone)
        if e and e["id"] not in seen_ids:
            seen_ids.add(e["id"])
            contacts.append({**e, "reason": reason})

    def add_centres(reason=""):
        centres = _centres_for(region) if region else []
        if centres:
            for c in centres:
                add(entry=c, reason=reason)
        else:
            messages.append(
                "No One Stop Centre is listed for your area. "
                "Call a hotline and ask them for the nearest centre."
            )

    centre_wanted = False

    # in_danger
    if in_danger:
        add("991", reason="Emergency police line")
        add("907", reason="Emergency ambulance")

    # sexual
    if "sexual" in types:
        centre_wanted = True
        add_centres(reason="One Stop Centre — medical and support services")
        add("8044", reason="MSI Ethiopia — health and survivor support")
        if within_72h:
            messages.append(
                "Some medicines (such as emergency contraception and HIV post-exposure "
                "prophylaxis) work best within 72 hours. Please seek health care as soon "
                "as possible. Care is still available after 72 hours."
            )

    # needs health
    if "health" in needs:
        centre_wanted = True
        add_centres(reason="One Stop Centre — health services")
        add("8044", reason="MSI Ethiopia — health and survivor support")

    # needs safety
    if "safety" in needs:
        centre_wanted = True
        add("991", reason="Emergency police line")
        add_centres(reason="One Stop Centre — safe space")

    # needs legal or economic/online/stalking/sextortion types
    if "legal" in needs or types & {"economic", "online", "stalking", "sextortion"}:
        add("7711", reason="Ethiopian Women Lawyers Association — free legal advice")

    # needs psychosocial
    if "psychosocial" in needs:
        add("8044", reason="MSI Ethiopia — psychosocial support")
        centre_wanted = True
        add_centres(reason="One Stop Centre — psychosocial support")

    # nothing matched
    if not contacts:
        add("7711", reason="Ethiopian Women Lawyers Association — free legal advice")
        add("8044", reason="MSI Ethiopia — health and survivor support")

    # under_18 (always appended last)
    if under_18:
        add("991", reason="Emergency police line — child protection")
        messages.append(
            "Because you are under 18, an adult responsible for protecting children "
            "may need to be informed."
        )

    # suggested_receiver — first match wins
    if "sexual" in types:
        suggested_receiver = "health_clinic"
    elif in_danger or "safety" in needs:
        suggested_receiver = "crisis_center"
    elif "legal" in needs or types & {"economic", "online", "stalking", "sextortion"}:
        suggested_receiver = "legal_aid"
    elif "health" in needs:
        suggested_receiver = "health_clinic"
    elif "psychosocial" in needs:
        suggested_receiver = "helpline"
    else:
        suggested_receiver = "crisis_center"

    return {
        "suggested_receiver": suggested_receiver,
        "messages": messages,
        "contacts": contacts,
    }
