import secrets

ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O, 1/I


def generate_case_code():
    from reports.models import Report

    for _ in range(10):
        segment = lambda: "".join(secrets.choice(ALPHABET) for _ in range(3))
        code = f"BE-{segment()}-{segment()}"
        if not Report.objects.filter(case_code=code).exists():
            return code
    raise RuntimeError("Could not generate a unique case code")
