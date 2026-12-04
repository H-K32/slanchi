import json
from pathlib import Path
from rest_framework.views import APIView
from rest_framework.response import Response

_DIR_PATH = Path(__file__).resolve().parent.parent.parent / "data" / "directory.json"


def _load():
    with open(_DIR_PATH) as f:
        return json.load(f)


class DirectoryView(APIView):
    def get(self, request):
        region = request.query_params.get("region")
        entries = _load()
        if region:
            entries = [e for e in entries if e["region"] in ("national", region)]
        return Response(entries)
