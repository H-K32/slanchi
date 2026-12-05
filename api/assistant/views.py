import sys
from pathlib import Path
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import serializers, status

_REPO_ROOT = str(Path(__file__).resolve().parent.parent.parent)
if _REPO_ROOT not in sys.path:
    sys.path.insert(0, _REPO_ROOT)

from ai.ask import answer_question  # noqa: E402
from ai.draft import AudioTranscriptionUnavailable, build_draft, transcribe_audio  # noqa: E402

VALID_LANGS = {"am", "en"}


class AskInputSerializer(serializers.Serializer):
    question = serializers.CharField(max_length=1000, allow_blank=False, trim_whitespace=True)
    lang = serializers.CharField(required=False, default="am")

    def validate_lang(self, value):
        if value not in VALID_LANGS:
            raise serializers.ValidationError(
                f"Unknown lang '{value}'. Allowed: {sorted(VALID_LANGS)}"
            )
        return value


class AskView(APIView):
    def post(self, request):
        # Never log request.data or question text
        ser = AskInputSerializer(data=request.data)
        if not ser.is_valid():
            return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

        result = answer_question(
            question=ser.validated_data["question"],
            lang=ser.validated_data["lang"],
        )
        response = Response(result, status=status.HTTP_200_OK)
        response["Cache-Control"] = "no-store"
        return response


class DraftView(APIView):
    def post(self, request):
        # Never log request.data, audio, or transcript
        audio_file = request.FILES.get("audio")
        text = (request.data.get("text") or "").strip() if hasattr(request.data, "get") else ""

        if audio_file is not None:
            try:
                transcript = transcribe_audio(audio_file)
            except AudioTranscriptionUnavailable as exc:
                return Response(
                    {"detail": str(exc)},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            text = f"{text} {transcript}".strip() if text else transcript

        if not text:
            return Response(
                {"detail": "Provide 'text' or an 'audio' file."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(text) > 5000:
            return Response(
                {"detail": "Text must be 5000 characters or fewer."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        result = build_draft(text)
        response = Response(result, status=status.HTTP_200_OK)
        response["Cache-Control"] = "no-store"
        return response
