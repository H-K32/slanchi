from django.urls import path
from .views import (
    ReportCreateView,
    ReportStatusView,
    ProviderReportListView,
    ProviderReportDetailView,
)

urlpatterns = [
    path("reports/", ReportCreateView.as_view()),
    path("reports/<str:case_code>/status/", ReportStatusView.as_view()),
    path("provider/reports/", ProviderReportListView.as_view()),
    path("provider/reports/<str:case_code>/", ProviderReportDetailView.as_view()),
]
