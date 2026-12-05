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


def _check_provider_key(request):
    expected = config("PROVIDER_DEMO_KEY", default="").strip()
    provided = (request.headers.get("X-Provider-Key") or "").strip()
    if not expected or not provided or not hmac.compare_digest(provided, expected):
        return Response(
            {"detail": "Invalid or missing provider key."},
            status=status.HTTP_401_UNAUTHORIZED,
        )
    return None


class ProviderReportListView(APIView):
    def get(self, request):
        auth_err = _check_provider_key(request)
        if auth_err is not None:
            return auth_err

        qs = Report.objects.all()
        status_filter = request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)

        ser = ProviderReportSerializer(qs, many=True)
        response = Response(ser.data, status=status.HTTP_200_OK)
        response["Cache-Control"] = "no-store"
        return response


class ProviderReportDetailView(APIView):
    def patch(self, request, case_code):
        auth_err = _check_provider_key(request)
        if auth_err is not None:
            return auth_err

        try:
            report = Report.objects.get(case_code=case_code)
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
