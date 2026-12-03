import re
from django.test import TestCase
from rest_framework.test import APIClient
from .models import Report

URL = "/api/reports/"

VALID = {
    "types": ["physical"],
    "needs": ["legal"],
    "receiver": "crisis_center",
    "consent": True,
}


class ReportCreateTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    # --- consent ---

    def test_consent_false_returns_400(self):
        res = self.client.post(URL, {**VALID, "consent": False}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_consent_missing_returns_400(self):
        payload = {k: v for k, v in VALID.items() if k != "consent"}
        res = self.client.post(URL, payload, format="json")
        self.assertEqual(res.status_code, 400)

    # --- anonymous default ---

    def test_anonymous_omitted_defaults_to_true_no_contact_stored(self):
        payload = {**VALID, "contact": "0911000000"}
        payload.pop("anonymous", None)
        res = self.client.post(URL, payload, format="json")
        self.assertEqual(res.status_code, 201)
        report = Report.objects.get(case_code=res.data["case_code"])
        self.assertTrue(report.anonymous)
        self.assertIsNone(report.contact)

    # --- anonymous=true ---

    def test_anonymous_true_contact_not_stored(self):
        res = self.client.post(URL, {**VALID, "anonymous": True, "contact": "0911000000"}, format="json")
        self.assertEqual(res.status_code, 201)
        report = Report.objects.get(case_code=res.data["case_code"])
        self.assertIsNone(report.contact)

    # --- anonymous=false ---

    def test_anonymous_false_contact_stored(self):
        res = self.client.post(URL, {**VALID, "anonymous": False, "contact": "0911000000"}, format="json")
        self.assertEqual(res.status_code, 201)
        report = Report.objects.get(case_code=res.data["case_code"])
        self.assertEqual(report.contact, "0911000000")

    # --- case code format ---

    def test_case_code_format(self):
        res = self.client.post(URL, VALID, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertRegex(res.data["case_code"], r"^BE-[A-Z2-9]{3}-[A-Z2-9]{3}$")

    def test_case_code_no_lookalike_chars(self):
        res = self.client.post(URL, VALID, format="json")
        code = res.data["case_code"]
        for bad in ("0", "O", "1", "I"):
            self.assertNotIn(bad, code)

    # --- field validation ---

    def test_invalid_type_returns_400(self):
        res = self.client.post(URL, {**VALID, "types": ["torture"]}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_invalid_need_returns_400(self):
        res = self.client.post(URL, {**VALID, "needs": ["food"]}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_invalid_receiver_returns_400(self):
        res = self.client.post(URL, {**VALID, "receiver": "unknown_org"}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_all_valid_types_accepted(self):
        for t in ["physical", "sexual", "emotional", "economic", "online", "stalking", "sextortion"]:
            res = self.client.post(URL, {**VALID, "types": [t]}, format="json")
            self.assertEqual(res.status_code, 201, f"type '{t}' was rejected")

    def test_all_valid_needs_accepted(self):
        for n in ["health", "psychosocial", "legal", "safety"]:
            res = self.client.post(URL, {**VALID, "needs": [n]}, format="json")
            self.assertEqual(res.status_code, 201, f"need '{n}' was rejected")

    def test_all_valid_receivers_accepted(self):
        for r in ["crisis_center", "legal_aid", "helpline", "health_clinic"]:
            res = self.client.post(URL, {**VALID, "receiver": r}, format="json")
            self.assertEqual(res.status_code, 201, f"receiver '{r}' was rejected")


class ReportStatusTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.report = Report.objects.create(
            case_code="BE-7KQ-2XP",
            types=["physical"],
            needs=["legal"],
            receiver="crisis_center",
        )

    def test_existing_case_returns_status_without_report_details(self):
        response = self.client.get(f"/api/reports/{self.report.case_code}/status/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "received")
        self.assertIsNone(response.data["message"])
        self.assertIsNotNone(response.data["updated_at"])
        self.assertEqual(set(response.data), {"status", "updated_at", "message"})

    def test_case_code_lookup_is_case_insensitive(self):
        response = self.client.get("/api/reports/be-7kq-2xp/status/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "received")

    def test_unknown_codes_return_same_not_found_shape(self):
        first = self.client.get("/api/reports/BE-AAA-AAA/status/")
        second = self.client.get("/api/reports/BE-BBB-BBB/status/")

        self.assertEqual(first.status_code, 404)
        self.assertEqual(second.status_code, 404)
        self.assertEqual(set(first.data), {"detail"})
        self.assertEqual(set(second.data), {"detail"})
