from django.urls import path, include

urlpatterns = [
    path("api/", include("reports.urls")),
    path("api/", include("directory.urls")),
    path("api/", include("suggestions.urls")),
    path("api/", include("assistant.urls")),
]
