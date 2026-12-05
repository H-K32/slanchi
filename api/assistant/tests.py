from unittest.mock import patch
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework.test import APIClient


class AskEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_matches_amharic_legal_card(self):
        res = self.client.post(
            "/api/ai/ask/",
            {"question": "ነፃ የህግ ድጋፍ እንዴት ማግኘት እችላለሁ?", "lang": "am"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res["Cache-Control"], "no-store")
        data = res.json()
        self.assertTrue(data["matched"])
        self.assertEqual(data["card_id"], "legal-free")
        self.assertIn("7711", data["answer"])
        self.assertFalse(data["danger"])
        self.assertEqual(data["hotlines"], [])

    def test_matches_english_medical_card(self):
        res = self.client.post(
            "/api/ai/ask/",
            {"question": "I need medical help within 72 hours", "lang": "en"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["matched"])
        self.assertEqual(data["card_id"], "medical-72h")
        self.assertIn("8044", data["answer"])
        self.assertFalse(data["danger"])

    def test_defaults_lang_to_amharic(self):
        res = self.client.post(
            "/api/ai/ask/",
            {"question": "anonymous report"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["matched"])
        self.assertEqual(data["card_id"], "anonymous-report")
        self.assertIn("BE-XXX-XXX", data["answer"])

    def test_danger_words_amharic_return_emergency_hotlines(self):
        res = self.client.post(
            "/api/ai/ask/",
            {"question": "አሁን ይገድለኛል ድረሱልኝ", "lang": "am"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["danger"])
        phones = [h["phone"] for h in data["hotlines"]]
        self.assertIn("991", phones)
        self.assertIn("907", phones)
        self.assertEqual(phones[:2], ["991", "907"])

    def test_danger_words_english_with_card_match(self):
        res = self.client.post(
            "/api/ai/ask/",
            {"question": "He has a knife and is hitting me right now, I need a lawyer", "lang": "en"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["danger"])
        self.assertTrue(data["matched"])
        self.assertEqual(data["card_id"], "legal-free")
        phones = [h["phone"] for h in data["hotlines"]]
        self.assertEqual(phones, ["991", "907"])

    def test_unmatched_question_returns_hotlines(self):
        res = self.client.post(
            "/api/ai/ask/",
            {"question": "What is the weather today?", "lang": "en"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertFalse(data["matched"])
        self.assertIsNone(data["card_id"])
        self.assertIsNone(data["answer"])
        self.assertFalse(data["danger"])
        phones = [h["phone"] for h in data["hotlines"]]
        self.assertEqual(phones, ["7711", "8044"])

    def test_blank_or_missing_question_returns_400(self):
        res1 = self.client.post("/api/ai/ask/", {}, format="json")
        self.assertEqual(res1.status_code, 400)
        res2 = self.client.post("/api/ai/ask/", {"question": "   "}, format="json")
        self.assertEqual(res2.status_code, 400)

    def test_invalid_lang_returns_400(self):
        res = self.client.post(
            "/api/ai/ask/",
            {"question": "hello", "lang": "fr"},
            format="json",
        )
        self.assertEqual(res.status_code, 400)


class DraftEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_draft_extracts_english_fields_and_lists_missing(self):
        res = self.client.post(
            "/api/ai/draft/",
            {"text": "He hit me last night and I need a lawyer."},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res["Cache-Control"], "no-store")
        data = res.json()
        self.assertEqual(data["transcript"], "He hit me last night and I need a lawyer.")
        self.assertIn("physical", data["draft"]["types"])
        self.assertIn("legal", data["draft"]["needs"])
        self.assertEqual(data["draft"]["when"], "last night")
        self.assertIsNone(data["draft"]["where"])
        self.assertEqual(data["missing"], ["where"])

    def test_draft_extracts_amharic_fields(self):
        res = self.client.post(
            "/api/ai/draft/",
            {"text": "ትላንት ቤት ውስጥ ደበደበኝ ህክምና እፈልጋለሁ"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("physical", data["draft"]["types"])
        self.assertIn("health", data["draft"]["needs"])
        self.assertEqual(data["draft"]["when"], "ትላንት")
        self.assertEqual(data["draft"]["where"], "ቤት")
        self.assertEqual(data["missing"], [])

    def test_draft_empty_returns_400(self):
        res = self.client.post("/api/ai/draft/", {"text": "   "}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_draft_audio_without_hasab_key_returns_503(self):
        audio = SimpleUploadedFile("note.webm", b"fake-audio", content_type="audio/webm")
        with patch.dict("os.environ", {"HASAB_API_KEY": ""}, clear=False):
            res = self.client.post("/api/ai/draft/", {"audio": audio}, format="multipart")
        self.assertEqual(res.status_code, 503)
