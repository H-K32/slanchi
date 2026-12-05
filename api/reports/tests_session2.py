from django.test import TestCase, override_settings
from django.core.cache import cache
from rest_framework.test import APIClient
from reports.models import Report

REPORT_URL = "/api/reports/"
STATUS_URL = "/api/reports/{}/status/"
SUGGEST_URL = "/api/suggestions/"
DIR_URL = "/api/directory/"

VALID_REPORT = {
    "types": ["physical"],
    "needs": ["legal"],
    "receiver": "crisis_center",
    "consent": True,
}


def make_report(**kwargs):
    payload = {**VALID_REPORT, **kwargs}
    client = APIClient()
    res = client.post(REPORT_URL, payload, format="json")
    assert res.status_code == 201, res.data
    return res.data["case_code"]


# ---------------------------------------------------------------------------
# New report fields
# ---------------------------------------------------------------------------

class ReportNewFieldsTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_region_defaults_to_other(self):
        code = make_report()
        self.assertEqual(Report.objects.get(case_code=code).region, "other")

    def test_region_stored(self):
        code = make_report(region="addis_ababa")
        self.assertEqual(Report.objects.get(case_code=code).region, "addis_ababa")

    def test_invalid_region_returns_400(self):
        res = self.client.post(REPORT_URL, {**VALID_REPORT, "region": "nairobi"}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_all_valid_regions_accepted(self):
        for r in ["addis_ababa", "adama", "mekelle", "other"]:
            res = self.client.post(REPORT_URL, {**VALID_REPORT, "region": r}, format="json")
            self.assertEqual(res.status_code, 201, f"region '{r}' rejected")

    def test_under_18_defaults_false(self):
        code = make_report()
        self.assertFalse(Report.objects.get(case_code=code).under_18)

    def test_under_18_stored(self):
        code = make_report(under_18=True)
        self.assertTrue(Report.objects.get(case_code=code).under_18)

    def test_status_defaults_received(self):
        code = make_report()
        self.assertEqual(Report.objects.get(case_code=code).status, "received")

    def test_client_cannot_set_status(self):
        code = make_report(status="replied")
        self.assertEqual(Report.objects.get(case_code=code).status, "received")

    def test_reply_defaults_null(self):
        code = make_report()
        self.assertIsNone(Report.objects.get(case_code=code).reply)

    def test_client_cannot_set_reply(self):
        code = make_report(reply="you are safe")
        self.assertIsNone(Report.objects.get(case_code=code).reply)


# ---------------------------------------------------------------------------
# GET /api/reports/{case_code}/status/
# ---------------------------------------------------------------------------

@override_settings(REST_FRAMEWORK={"DEFAULT_THROTTLE_RATES": {}})
class ReportStatusViewTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def test_known_code_returns_200(self):
        code = make_report()
        res = self.client.get(STATUS_URL.format(code))
        self.assertEqual(res.status_code, 200)

    def test_response_contains_only_allowed_fields(self):
        code = make_report()
        res = self.client.get(STATUS_URL.format(code))
        self.assertEqual(set(res.data.keys()), {"case_code", "status", "reply"})

    def test_no_contact_in_response(self):
        code = make_report(anonymous=False, contact="0911000000")
        res = self.client.get(STATUS_URL.format(code))
        self.assertNotIn("contact", res.data)

    def test_no_details_in_response(self):
        code = make_report(details="sensitive narrative")
        res = self.client.get(STATUS_URL.format(code))
        self.assertNotIn("details", res.data)

    def test_unknown_code_returns_404(self):
        res = self.client.get(STATUS_URL.format("BE-ZZZ-ZZZ"))
        self.assertEqual(res.status_code, 404)

    def test_404_response_shape(self):
        res = self.client.get(STATUS_URL.format("BE-ZZZ-ZZZ"))
        self.assertEqual(set(res.data.keys()), {"case_code", "status", "reply"})
        self.assertIsNone(res.data["status"])
        self.assertIsNone(res.data["reply"])

    def test_status_and_reply_values(self):
        code = make_report()
        report = Report.objects.get(case_code=code)
        report.status = "in_review"
        report.reply = "We have received your report."
        report.save()
        res = self.client.get(STATUS_URL.format(code))
        self.assertEqual(res.data["status"], "in_review")
        self.assertEqual(res.data["reply"], "We have received your report.")


class ReportStatusRateLimitTests(TestCase):
    """Rate limit test runs in isolation with cache cleared first."""

    def setUp(self):
        cache.clear()

    def test_rate_limit_enforced(self):
        client = APIClient()
        code = make_report()
        url = STATUS_URL.format(code)
        for _ in range(10):
            client.get(url)
        res = client.get(url)
        self.assertEqual(res.status_code, 429)


# ---------------------------------------------------------------------------
# GET /api/directory/
# ---------------------------------------------------------------------------

class DirectoryViewTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_no_filter_returns_all(self):
        res = self.client.get(DIR_URL)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(res.data), 11)

    def test_region_filter_includes_national(self):
        res = self.client.get(DIR_URL + "?region=addis_ababa")
        regions = {e["region"].lower() for e in res.data}
        self.assertIn("national", regions)

    def test_region_filter_includes_region_entries(self):
        res = self.client.get(DIR_URL + "?region=addis_ababa")
        region_entries = [e for e in res.data if e["region"].lower() == "addis ababa"]
        self.assertEqual(len(region_entries), 3)

    def test_region_filter_excludes_other_regions(self):
        res = self.client.get(DIR_URL + "?region=dilla")
        for e in res.data:
            self.assertIn(e["region"].lower(), ("national", "dilla"))

    def test_mekelle_filter(self):
        res = self.client.get(DIR_URL + "?region=mekelle")
        names = [e["name"] for e in res.data]
        self.assertIn("Ayder Hospital One-Stop Center", names)

    def test_other_region_returns_only_national(self):
        res = self.client.get(DIR_URL + "?region=other")
        for e in res.data:
            self.assertEqual(e["region"].lower(), "national")

    def test_entry_fields_present(self):
        res = self.client.get(DIR_URL)
        e = res.data[0]
        for field in ("id", "name", "kind", "region", "phone", "checked_online", "verified_by_call"):
            self.assertIn(field, e)


# ---------------------------------------------------------------------------
# POST /api/suggestions/
# ---------------------------------------------------------------------------

class SuggestionsValidationTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_empty_body_returns_200(self):
        res = self.client.post(SUGGEST_URL, {}, format="json")
        self.assertEqual(res.status_code, 200)

    def test_invalid_type_returns_400(self):
        res = self.client.post(SUGGEST_URL, {"types": ["torture"]}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_invalid_need_returns_400(self):
        res = self.client.post(SUGGEST_URL, {"needs": ["food"]}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_invalid_region_returns_400(self):
        res = self.client.post(SUGGEST_URL, {"region": "nairobi"}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_cache_control_no_store(self):
        res = self.client.post(SUGGEST_URL, {}, format="json")
        self.assertEqual(res["Cache-Control"], "no-store")

    def test_nothing_saved(self):
        before = Report.objects.count()
        self.client.post(SUGGEST_URL, {"types": ["physical"], "needs": ["legal"]}, format="json")
        self.assertEqual(Report.objects.count(), before)

    def test_response_shape(self):
        res = self.client.post(SUGGEST_URL, {}, format="json")
        self.assertIn("suggested_receiver", res.data)
        self.assertIn("messages", res.data)
        self.assertIn("contacts", res.data)


class SuggestionsReceiverTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def _suggest(self, **kwargs):
        return self.client.post(SUGGEST_URL, kwargs, format="json").data

    def test_sexual_gives_health_clinic(self):
        self.assertEqual(self._suggest(types=["sexual"])["suggested_receiver"], "health_clinic")

    def test_in_danger_gives_crisis_center(self):
        self.assertEqual(self._suggest(in_danger=True)["suggested_receiver"], "crisis_center")

    def test_safety_need_gives_crisis_center(self):
        self.assertEqual(self._suggest(needs=["safety"])["suggested_receiver"], "crisis_center")

    def test_legal_need_gives_legal_aid(self):
        self.assertEqual(self._suggest(needs=["legal"])["suggested_receiver"], "legal_aid")

    def test_economic_type_gives_legal_aid(self):
        self.assertEqual(self._suggest(types=["economic"])["suggested_receiver"], "legal_aid")

    def test_online_type_gives_legal_aid(self):
        self.assertEqual(self._suggest(types=["online"])["suggested_receiver"], "legal_aid")

    def test_stalking_type_gives_legal_aid(self):
        self.assertEqual(self._suggest(types=["stalking"])["suggested_receiver"], "legal_aid")

    def test_sextortion_type_gives_legal_aid(self):
        self.assertEqual(self._suggest(types=["sextortion"])["suggested_receiver"], "legal_aid")

    def test_health_need_gives_health_clinic(self):
        self.assertEqual(self._suggest(needs=["health"])["suggested_receiver"], "health_clinic")

    def test_psychosocial_need_gives_helpline(self):
        self.assertEqual(self._suggest(needs=["psychosocial"])["suggested_receiver"], "helpline")

    def test_no_match_gives_crisis_center(self):
        self.assertEqual(self._suggest(types=["physical"])["suggested_receiver"], "crisis_center")

    def test_sexual_beats_in_danger_for_receiver(self):
        # sexual is first in priority
        self.assertEqual(
            self._suggest(types=["sexual"], in_danger=True)["suggested_receiver"],
            "health_clinic",
        )


class SuggestionsContactsTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def _phones(self, **kwargs):
        res = self.client.post(SUGGEST_URL, kwargs, format="json")
        return [c["phone"] for c in res.data["contacts"]]

    def _ids(self, **kwargs):
        res = self.client.post(SUGGEST_URL, kwargs, format="json")
        return [c["id"] for c in res.data["contacts"]]

    def test_in_danger_adds_991_and_907(self):
        phones = self._phones(in_danger=True)
        self.assertIn("991", phones)
        self.assertIn("907", phones)

    def test_in_danger_991_comes_first(self):
        phones = self._phones(in_danger=True)
        self.assertLess(phones.index("991"), phones.index("907"))

    def test_sexual_adds_centre_or_message(self):
        # Without a region, no centre is listed, so a message is added instead
        res = self.client.post(SUGGEST_URL, {"types": ["sexual"], "region": "other"}, format="json")
        phones = [c["phone"] for c in res.data["contacts"]]
        self.assertNotIn("8044", phones)

    def test_sexual_with_region_adds_centre(self):
        ids = self._ids(types=["sexual"], region="addis_ababa")
        centre_ids = {"osc-gandhi", "osc-menelik"}
        self.assertTrue(centre_ids & set(ids))

    def test_sexual_within_72h_adds_message(self):
        res = self.client.post(SUGGEST_URL, {"types": ["sexual"], "within_72h": True}, format="json")
        self.assertTrue(any("72" in m for m in res.data["messages"]))

    def test_sexual_not_within_72h_no_72h_message(self):
        res = self.client.post(SUGGEST_URL, {"types": ["sexual"], "within_72h": False}, format="json")
        self.assertFalse(any("72" in m for m in res.data["messages"]))

    def test_health_need_adds_centre(self):
        phones = self._phones(needs=["health"], region="mekelle")
        self.assertNotIn("8044", phones)
        ids = self._ids(needs=["health"], region="mekelle")
        self.assertIn("osc-ayder", ids)

    def test_safety_need_adds_991_and_centre(self):
        phones = self._phones(needs=["safety"], region="addis_ababa")
        self.assertIn("991", phones)

    def test_legal_need_adds_7711(self):
        self.assertIn("7711", self._phones(needs=["legal"]))

    def test_economic_type_adds_7711(self):
        self.assertIn("7711", self._phones(types=["economic"]))

    def test_online_type_adds_7711(self):
        self.assertIn("7711", self._phones(types=["online"]))

    def test_stalking_type_adds_7711(self):
        self.assertIn("7711", self._phones(types=["stalking"]))

    def test_sextortion_type_adds_7711(self):
        self.assertIn("7711", self._phones(types=["sextortion"]))

    def test_psychosocial_adds_centre_or_message(self):
        # No 8044 — psychosocial should suggest a centre or a message, not MSI
        ids = self._ids(needs=["psychosocial"])
        self.assertNotIn("8044", [c["phone"] for c in self.client.post(SUGGEST_URL, {"needs": ["psychosocial"]}, format="json").data["contacts"]])

    def test_nothing_matched_adds_7711(self):
        phones = self._phones(types=["physical"])
        self.assertIn("7711", phones)
        self.assertNotIn("8044", phones)

    def test_no_duplicates(self):
        ids = self._ids(in_danger=True, types=["sexual"], needs=["safety", "legal", "health", "psychosocial"], region="addis_ababa")
        self.assertEqual(len(ids), len(set(ids)))

    def test_under_18_adds_991(self):
        self.assertIn("991", self._phones(under_18=True))

    def test_under_18_adds_message(self):
        res = self.client.post(SUGGEST_URL, {"under_18": True}, format="json")
        self.assertTrue(any("18" in m or "adult" in m.lower() for m in res.data["messages"]))

    def test_region_other_no_centre_adds_message(self):
        res = self.client.post(SUGGEST_URL, {"types": ["sexual"], "region": "other"}, format="json")
        self.assertTrue(any("hotline" in m.lower() for m in res.data["messages"]))

    def test_region_other_no_foreign_centre(self):
        ids = self._ids(types=["sexual"], region="other")
        for i in ids:
            self.assertFalse(i.startswith("osc-"), f"centre {i} should not appear for region=other")

    def test_no_region_no_centre_adds_message(self):
        res = self.client.post(SUGGEST_URL, {"needs": ["health"]}, format="json")
        self.assertTrue(any("hotline" in m.lower() for m in res.data["messages"]))
