from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.throttling import AnonRateThrottle
from .models import Report
from .serializers import ReportCreateSerializer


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
