from django.test import TestCase, override_settings
from django.core.cache import cache
from rest_framework.test import APIClient
from .models import Report

FOUR_KEYS = {
    "PROVIDER_KEY_CRISIS_CENTER": "key-crisis",
    "PROVIDER_KEY_LEGAL_AID":     "key-legal",
    "PROVIDER_KEY_HELPLINE":      "key-helpline",
    "PROVIDER_KEY_HEALTH_CLINIC": "key-health",
}


def _override():
    """override_settings decorator with four keys and throttle disabled."""
    return override_settings(
        PROVIDER_KEY_CRISIS_CENTER="key-crisis",
        PROVIDER_KEY_LEGAL_AID="key-legal",
        PROVIDER_KEY_HELPLINE="key-helpline",
        PROVIDER_KEY_HEALTH_CLINIC="key-health",
        REST_FRAMEWORK={"DEFAULT_THROTTLE_RATES": {}},
    )


@_override()
class ProviderAuthTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def test_missing_key_returns_403(self):
        res = self.client.get("/api/provider/reports/")
        self.assertEqual(res.status_code, 403)

    def test_wrong_key_returns_403(self):
        res = self.client.get("/api/provider/reports/", HTTP_X_PROVIDER_KEY="wrong")
        self.assertEqual(res.status_code, 403)

    def test_empty_key_returns_403(self):
        res = self.client.get("/api/provider/reports/", HTTP_X_PROVIDER_KEY="")
        self.assertEqual(res.status_code, 403)

    def test_correct_key_returns_200(self):
        res = self.client.get("/api/provider/reports/", HTTP_X_PROVIDER_KEY="key-crisis")
        self.assertEqual(res.status_code, 200)

    def test_patch_missing_key_returns_403(self):
        res = self.client.patch("/api/provider/reports/BE-ZZZ-ZZZ/", {}, format="json")
        self.assertEqual(res.status_code, 403)

    def test_me_missing_key_returns_403(self):
        res = self.client.get("/api/provider/me/")
        self.assertEqual(res.status_code, 403)

    def test_me_wrong_key_returns_403(self):
        res = self.client.get("/api/provider/me/", HTTP_X_PROVIDER_KEY="wrong")
        self.assertEqual(res.status_code, 403)


@_override()
class ProviderMeTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def test_crisis_center_key_returns_correct_receiver(self):
        res = self.client.get("/api/provider/me/", HTTP_X_PROVIDER_KEY="key-crisis")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["receiver"], "crisis_center")
        self.assertEqual(res.data["label"], "Crisis Center")

    def test_legal_aid_key_returns_correct_receiver(self):
        res = self.client.get("/api/provider/me/", HTTP_X_PROVIDER_KEY="key-legal")
        self.assertEqual(res.data["receiver"], "legal_aid")
        self.assertEqual(res.data["label"], "Legal Aid")

    def test_helpline_key_returns_correct_receiver(self):
        res = self.client.get("/api/provider/me/", HTTP_X_PROVIDER_KEY="key-helpline")
        self.assertEqual(res.data["receiver"], "helpline")
        self.assertEqual(res.data["label"], "Helpline")

    def test_health_clinic_key_returns_correct_receiver(self):
        res = self.client.get("/api/provider/me/", HTTP_X_PROVIDER_KEY="key-health")
        self.assertEqual(res.data["receiver"], "health_clinic")
        self.assertEqual(res.data["label"], "Health Clinic")


@_override()
class ProviderReportListTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.crisis_report = Report.objects.create(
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
        self.legal_report = Report.objects.create(
            case_code="BE-BBB-333",
            types=["economic"],
            needs=["legal"],
            anonymous=False,
            contact="+251911000000",
            receiver="legal_aid",
            evidence_ids=[],
            region="adama",
            under_18=True,
        )

    def test_crisis_key_sees_only_crisis_reports(self):
        res = self.client.get("/api/provider/reports/", HTTP_X_PROVIDER_KEY="key-crisis")
        self.assertEqual(res.status_code, 200)
        codes = [r["case_code"] for r in res.data]
        self.assertIn("BE-AAA-222", codes)
        self.assertNotIn("BE-BBB-333", codes)

    def test_legal_key_sees_only_legal_reports(self):
        res = self.client.get("/api/provider/reports/", HTTP_X_PROVIDER_KEY="key-legal")
        codes = [r["case_code"] for r in res.data]
        self.assertIn("BE-BBB-333", codes)
        self.assertNotIn("BE-AAA-222", codes)

    def test_anonymous_contact_is_null(self):
        res = self.client.get("/api/provider/reports/", HTTP_X_PROVIDER_KEY="key-crisis")
        row = next(r for r in res.data if r["case_code"] == "BE-AAA-222")
        self.assertIsNone(row["contact"])

    def test_named_contact_is_returned(self):
        res = self.client.get("/api/provider/reports/", HTTP_X_PROVIDER_KEY="key-legal")
        row = next(r for r in res.data if r["case_code"] == "BE-BBB-333")
        self.assertEqual(row["contact"], "+251911000000")

    def test_has_evidence_flag(self):
        res = self.client.get("/api/provider/reports/", HTTP_X_PROVIDER_KEY="key-crisis")
        row = next(r for r in res.data if r["case_code"] == "BE-AAA-222")
        self.assertTrue(row["has_evidence"])

    def test_cache_control_no_store(self):
        res = self.client.get("/api/provider/reports/", HTTP_X_PROVIDER_KEY="key-crisis")
        self.assertEqual(res["Cache-Control"], "no-store")

    def test_helpline_key_sees_empty_list(self):
        res = self.client.get("/api/provider/reports/", HTTP_X_PROVIDER_KEY="key-helpline")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data, [])


@_override()
class ProviderReportPatchTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.crisis_report = Report.objects.create(
            case_code="BE-AAA-222",
            types=["physical"],
            needs=["safety"],
            anonymous=True,
            contact=None,
            receiver="crisis_center",
            evidence_ids=[],
            region="addis_ababa",
            under_18=False,
        )
        self.legal_report = Report.objects.create(
            case_code="BE-BBB-333",
            types=["economic"],
            needs=["legal"],
            anonymous=False,
            contact="+251911000000",
            receiver="legal_aid",
            evidence_ids=[],
            region="adama",
            under_18=False,
        )

    def test_patch_own_report_updates_status_and_reply(self):
        res = self.client.patch(
            "/api/provider/reports/BE-AAA-222/",
            {"status": "replied", "reply": "We are ready to help. Call 7711."},
            format="json",
            HTTP_X_PROVIDER_KEY="key-crisis",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["status"], "replied")
        self.assertEqual(res.data["reply"], "We are ready to help. Call 7711.")

    def test_patch_reflects_on_status_endpoint(self):
        self.client.patch(
            "/api/provider/reports/BE-AAA-222/",
            {"status": "replied", "reply": "We are ready to help. Call 7711."},
            format="json",
            HTTP_X_PROVIDER_KEY="key-crisis",
        )
        status_res = self.client.get("/api/reports/BE-AAA-222/status/")
        self.assertEqual(status_res.json()["status"], "replied")
        self.assertEqual(status_res.json()["reply"], "We are ready to help. Call 7711.")

    def test_patch_another_receivers_report_returns_404(self):
        res = self.client.patch(
            "/api/provider/reports/BE-BBB-333/",
            {"status": "in_review"},
            format="json",
            HTTP_X_PROVIDER_KEY="key-crisis",
        )
        self.assertEqual(res.status_code, 404)

    def test_patch_invalid_status_returns_400(self):
        res = self.client.patch(
            "/api/provider/reports/BE-AAA-222/",
            {"status": "closed"},
            format="json",
            HTTP_X_PROVIDER_KEY="key-crisis",
        )
        self.assertEqual(res.status_code, 400)

    def test_patch_unknown_case_code_returns_404(self):
        res = self.client.patch(
            "/api/provider/reports/BE-ZZZ-999/",
            {"status": "in_review"},
            format="json",
            HTTP_X_PROVIDER_KEY="key-crisis",
        )
        self.assertEqual(res.status_code, 404)

    def test_patch_cache_control_no_store(self):
        res = self.client.patch(
            "/api/provider/reports/BE-AAA-222/",
            {"status": "in_review"},
            format="json",
            HTTP_X_PROVIDER_KEY="key-crisis",
        )
        self.assertEqual(res["Cache-Control"], "no-store")


class ProviderRateLimitTests(TestCase):
    """Throttle test in isolation — cache cleared, throttle active."""

    def setUp(self):
        cache.clear()

    @override_settings(
        PROVIDER_KEY_CRISIS_CENTER="key-crisis",
        PROVIDER_KEY_LEGAL_AID="key-legal",
        PROVIDER_KEY_HELPLINE="key-helpline",
        PROVIDER_KEY_HEALTH_CLINIC="key-health",
        REST_FRAMEWORK={"DEFAULT_THROTTLE_RATES": {"provider_auth": "5/min"}},
    )
    def test_wrong_key_rate_limited(self):
        client = APIClient()
        for _ in range(5):
            client.get("/api/provider/reports/", HTTP_X_PROVIDER_KEY="wrong")
        res = client.get("/api/provider/reports/", HTTP_X_PROVIDER_KEY="wrong")
        self.assertEqual(res.status_code, 429)
