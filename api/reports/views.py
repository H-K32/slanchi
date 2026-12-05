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

MASTER_KEY_LABEL = "All providers"


def _get_receiver_for_key(provided: str):
    """Return the receiver name (or None for master) if the key matches.

    Returns:
        (receiver, label)  — receiver is None for master/all-access key
        None               — key is invalid
    """
    if not provided:
        return None
    from django.conf import settings as django_settings

    # Check master key first (all-access).
    master = getattr(django_settings, "PROVIDER_DEMO_KEY", None)
    if master is None:
        master = config("PROVIDER_DEMO_KEY", default="")
    master = master.strip()
    if master and hmac.compare_digest(provided, master):
        return ("__all__", MASTER_KEY_LABEL)

    # Check per-provider keys.
    for receiver, env_var in RECEIVER_ENV_KEYS.items():
        expected = getattr(django_settings, env_var, None)
        if expected is None:
            expected = config(env_var, default="")
        expected = expected.strip()
        if expected and hmac.compare_digest(provided, expected):
            return (receiver, RECEIVER_LABELS[receiver])
    return None


class ProviderKeyThrottle(AnonRateThrottle):
    scope = "provider_auth"

    def get_rate(self):
        from django.conf import settings
        rates = getattr(settings, "REST_FRAMEWORK", {}).get("DEFAULT_THROTTLE_RATES", {})
        return rates.get(self.scope, "20/min")


def _auth(request):
    """Return (receiver, label, None) on success or (None, None, 403 Response)."""
    provided = (request.headers.get("X-Provider-Key") or "").strip()
    result = _get_receiver_for_key(provided)
    if result is None:
        return None, None, Response(
            {"detail": "Invalid or missing provider key."},
            status=status.HTTP_403_FORBIDDEN,
        )
    receiver, label = result
    return receiver, label, None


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
        receiver, label, err = _auth(request)
        if err:
            return err
        return Response({"receiver": receiver, "label": label})


class ProviderReportListView(APIView):
    throttle_classes = [ProviderKeyThrottle]

    def get(self, request):
        receiver, label, err = _auth(request)
        if err:
            return err

        qs = Report.objects.all() if receiver == "__all__" else Report.objects.filter(receiver=receiver)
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
        receiver, label, err = _auth(request)
        if err:
            return err

        try:
            report = (
                Report.objects.get(case_code=case_code)
                if receiver == "__all__"
                else Report.objects.get(case_code=case_code, receiver=receiver)
            )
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
