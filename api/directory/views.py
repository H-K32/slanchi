import json
from pathlib import Path
from rest_framework.views import APIView
from rest_framework.response import Response

_DIR_PATH = Path(__file__).resolve().parent.parent.parent / "data" / "directory.json"


def _load():
    with open(_DIR_PATH, encoding="utf-8") as f:
        return json.load(f)


def _norm(value):
    return (value or "").strip().lower().replace(" ", "_")


class DirectoryView(APIView):
    def get(self, request):
        region = request.query_params.get("region")
        entries = _load()
        if region:
            target = _norm(region)
            entries = [e for e in entries if _norm(e["region"]) in ("national", target)]
        return Response(entries)
