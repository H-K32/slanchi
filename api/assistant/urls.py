from django.urls import path
from .views import AskView, DraftView

urlpatterns = [
    path("ai/ask/", AskView.as_view(), name="ai-ask"),
    path("ai/draft/", DraftView.as_view(), name="ai-draft"),
]
