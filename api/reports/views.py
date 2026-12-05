import hmac
from decouple import config
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.throttling import AnonRateThrottle
from .models import Report
from .serializers import (
    ReportCreateSerializer,
    ProviderReportSerializer,
    ProviderReportUpdateSerializer,
)

RECEIVER_ENV_KEYS = {
    "crisis_center": "PROVIDER_KEY_CRISIS_CENTER",
    "legal_aid":     "PROVIDER_KEY_LEGAL_AID",
    "helpline":      "PROVIDER_KEY_HELPLINE",
    "health_clinic": "PROVIDER_KEY_HEALTH_CLINIC",
}

RECEIVER_LABELS = {
    "crisis_center": "Crisis Center",
    "legal_aid":     "Legal Aid",
    "helpline":      "Helpline",
    "health_clinic": "Health Clinic",
}


def _get_receiver_for_key(provided: str):
    """Return the receiver name if the key matches, else None.
    An empty configured key never grants access.
    Reads from Django settings so override_settings works in tests."""
    if not provided:
        return None
    from django.conf import settings as django_settings
    for receiver, env_var in RECEIVER_ENV_KEYS.items():
        # Try Django settings first (set by override_settings in tests),
        # fall back to decouple config (reads .env in production).
        expected = getattr(django_settings, env_var, None)
        if expected is None:
            expected = config(env_var, default="")
        expected = expected.strip()
        if expected and hmac.compare_digest(provided, expected):
            return receiver
    return None


class ProviderKeyThrottle(AnonRateThrottle):
    scope = "provider_auth"

    def get_rate(self):
        from django.conf import settings
        rates = getattr(settings, "REST_FRAMEWORK", {}).get("DEFAULT_THROTTLE_RATES", {})
        return rates.get(self.scope, "20/min")


def _auth(request):
    """Return (receiver, None) on success or (None, 403 Response) on failure."""
    provided = (request.headers.get("X-Provider-Key") or "").strip()
    receiver = _get_receiver_for_key(provided)
    if receiver is None:
        return None, Response(
            {"detail": "Invalid or missing provider key."},
            status=status.HTTP_403_FORBIDDEN,
        )
    return receiver, None


class ReportCreateView(APIView):
    def post(self, request):
        serializer = ReportCreateSerializer(data=request.data)
        if serializer.is_valid():
            report = serializer.save()
            return Response({"case_code": report.case_code}, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class StatusThrottle(AnonRateThrottle):
    scope = "status"

    def get_rate(self):
        from django.conf import settings
        rates = getattr(settings, "REST_FRAMEWORK", {}).get("DEFAULT_THROTTLE_RATES", {})
        return rates.get(self.scope, "10/min")


class ReportStatusView(APIView):
    throttle_classes = [StatusThrottle]

    def get(self, request, case_code):
        try:
            report = Report.objects.get(case_code=case_code)
        except Report.DoesNotExist:
            return Response(
                {"case_code": case_code, "status": None, "reply": None},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response({
            "case_code": report.case_code,
            "status": report.status,
            "reply": report.reply,
        })


class ProviderMeView(APIView):
    throttle_classes = [ProviderKeyThrottle]

    def get(self, request):
        receiver, err = _auth(request)
        if err:
            return err
        return Response({
            "receiver": receiver,
            "label": RECEIVER_LABELS[receiver],
        })


class ProviderReportListView(APIView):
    throttle_classes = [ProviderKeyThrottle]

    def get(self, request):
        receiver, err = _auth(request)
        if err:
            return err

        qs = Report.objects.filter(receiver=receiver)
        status_filter = request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)

        ser = ProviderReportSerializer(qs, many=True)
        response = Response(ser.data, status=status.HTTP_200_OK)
        response["Cache-Control"] = "no-store"
        return response


class ProviderReportDetailView(APIView):
    throttle_classes = [ProviderKeyThrottle]

    def patch(self, request, case_code):
        receiver, err = _auth(request)
        if err:
            return err

        try:
            report = Report.objects.get(case_code=case_code, receiver=receiver)
        except Report.DoesNotExist:
            return Response(
                {"detail": "Report not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        ser = ProviderReportUpdateSerializer(report, data=request.data, partial=True)
        if not ser.is_valid():
            return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

        ser.save()
        out = ProviderReportSerializer(report)
        response = Response(out.data, status=status.HTTP_200_OK)
        response["Cache-Control"] = "no-store"
        return response
