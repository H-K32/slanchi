from django.urls import path
from .views import ReportCreateView, ReportStatusView

urlpatterns = [
    path("reports/", ReportCreateView.as_view()),
    path("reports/<str:case_code>/status/", ReportStatusView.as_view()),
]
