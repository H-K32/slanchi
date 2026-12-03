from django.urls import path
from .views import DirectoryView

urlpatterns = [
    path("directory/", DirectoryView.as_view()),
]
