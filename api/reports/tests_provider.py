from unittest.mock import patch
from django.test import TestCase
from rest_framework.test import APIClient
from .models import Report


class ProviderDashboardTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.anon_report = Report.objects.create(
            case_code="BE-AAA-222",
            types=["physical"],
            needs=["safety"],
            anonymous=True,
            contact=None,
            receiver="crisis_center",
            evidence_ids=["ev-1"],
            region="addis_ababa",
            under_18=False,
        )
        self.named_report = Report.objects.create(
            case_code="BE-BBB-333",
            types=["legal", "economic"] if False else ["economic"],
            needs=["legal"],
            anonymous=False,
            contact="+251911000000",
            receiver="legal_aid",
            evidence_ids=[],
            region="adama",
            under_18=True,
        )

    def test_missing_key_returns_401(self):
        with patch("reports.views.config", return_value="secret-demo-key"):
            res = self.client.get("/api/provider/reports/")
        self.assertEqual(res.status_code, 401)

    def test_wrong_key_returns_401(self):
        with patch("reports.views.config", return_value="secret-demo-key"):
            res = self.client.get(
                "/api/provider/reports/",
                HTTP_X_PROVIDER_KEY="wrong-key",
            )
        self.assertEqual(res.status_code, 401)

    def test_list_reports_with_valid_key(self):
        with patch("reports.views.config", return_value="secret-demo-key"):
            res = self.client.get(
                "/api/provider/reports/",
                HTTP_X_PROVIDER_KEY="secret-demo-key",
            )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res["Cache-Control"], "no-store")
        data = res.json()
        self.assertEqual(len(data), 2)
        by_code = {r["case_code"]: r for r in data}
        self.assertIsNone(by_code["BE-AAA-222"]["contact"])
        self.assertTrue(by_code["BE-AAA-222"]["has_evidence"])
        self.assertEqual(by_code["BE-BBB-333"]["contact"], "+251911000000")
        self.assertFalse(by_code["BE-BBB-333"]["has_evidence"])

    def test_patch_status_and_reply(self):
        with patch("reports.views.config", return_value="secret-demo-key"):
            res = self.client.patch(
                "/api/provider/reports/BE-AAA-222/",
                {"status": "replied", "reply": "We are ready to help. Call 7711."},
                format="json",
                HTTP_X_PROVIDER_KEY="secret-demo-key",
            )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res["Cache-Control"], "no-store")
        data = res.json()
        self.assertEqual(data["status"], "replied")
        self.assertEqual(data["reply"], "We are ready to help. Call 7711.")

        # Confirm Check Status endpoint reflects the update
        status_res = self.client.get("/api/reports/BE-AAA-222/status/")
        self.assertEqual(status_res.status_code, 200)
        self.assertEqual(status_res.json()["status"], "replied")
        self.assertEqual(status_res.json()["reply"], "We are ready to help. Call 7711.")

    def test_patch_invalid_status_returns_400(self):
        with patch("reports.views.config", return_value="secret-demo-key"):
            res = self.client.patch(
                "/api/provider/reports/BE-AAA-222/",
                {"status": "closed"},
                format="json",
                HTTP_X_PROVIDER_KEY="secret-demo-key",
            )
        self.assertEqual(res.status_code, 400)

    def test_patch_unknown_case_code_returns_404(self):
        with patch("reports.views.config", return_value="secret-demo-key"):
            res = self.client.patch(
                "/api/provider/reports/BE-ZZZ-999/",
                {"status": "in_review"},
                format="json",
                HTTP_X_PROVIDER_KEY="secret-demo-key",
            )
        self.assertEqual(res.status_code, 404)
