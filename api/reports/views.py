from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Report
from .serializers import ReportCreateSerializer


class ReportCreateView(APIView):
    def post(self, request):
        serializer = ReportCreateSerializer(data=request.data)
        if serializer.is_valid():
            report = serializer.save()
            return Response({"case_code": report.case_code}, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class ReportStatusView(APIView):
    def get(self, request, case_code):
        report = get_object_or_404(Report, case_code=case_code.upper())
        return Response({
            "status": report.status,
            "updated_at": report.updated_at,
            "message": None,
        })
