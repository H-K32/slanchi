from rest_framework import serializers
from .models import Report
from .utils import generate_case_code

VALID_TYPES = {"physical", "sexual", "emotional", "economic", "online", "stalking", "sextortion"}
VALID_NEEDS = {"health", "psychosocial", "legal", "safety"}
VALID_RECEIVERS = {"crisis_center", "legal_aid", "helpline", "health_clinic"}
VALID_REGIONS = {"addis_ababa", "adama", "mekelle", "other"}


def _validate_list_field(values, allowed, field_name):
    if not isinstance(values, list) or len(values) == 0:
        raise serializers.ValidationError(f"{field_name} must be a non-empty list.")
    unknown = set(values) - allowed
    if unknown:
        raise serializers.ValidationError(
            f"Unknown {field_name}: {sorted(unknown)}. Allowed: {sorted(allowed)}"
        )
    return values


class ReportCreateSerializer(serializers.ModelSerializer):
    consent = serializers.BooleanField(write_only=True)

    class Meta:
        model = Report
        fields = [
            "types", "when", "where", "needs", "details",
            "anonymous", "contact", "receiver", "consent", "evidence_ids",
            "region", "under_18",
        ]
        extra_kwargs = {
            "when": {"required": False, "allow_null": True},
            "where": {"required": False, "allow_null": True},
            "details": {"required": False, "allow_null": True},
            "anonymous": {"required": False, "default": True},
            "contact": {"required": False, "allow_null": True},
            "evidence_ids": {"required": False, "default": list},
            "region": {"required": False, "default": "other"},
            "under_18": {"required": False, "default": False},
        }

    def validate_consent(self, value):
        if value is not True:
            raise serializers.ValidationError("consent must be true.")
        return value

    def validate_types(self, value):
        return _validate_list_field(value, VALID_TYPES, "types")

    def validate_needs(self, value):
        return _validate_list_field(value, VALID_NEEDS, "needs")

    def validate_receiver(self, value):
        if value not in VALID_RECEIVERS:
            raise serializers.ValidationError(
                f"Unknown receiver '{value}'. Allowed: {sorted(VALID_RECEIVERS)}"
            )
        return value

    def validate_region(self, value):
        if value not in VALID_REGIONS:
            raise serializers.ValidationError(
                f"Unknown region '{value}'. Allowed: {sorted(VALID_REGIONS)}"
            )
        return value

    def create(self, validated_data):
        validated_data.pop("consent")
        anonymous = validated_data.get("anonymous", True)
        if anonymous:
            validated_data["contact"] = None
        validated_data["case_code"] = generate_case_code()
        return super().create(validated_data)


class ProviderReportSerializer(serializers.ModelSerializer):
    has_evidence = serializers.SerializerMethodField()
    contact = serializers.SerializerMethodField()

    class Meta:
        model = Report
        fields = [
            "case_code",
            "types",
            "needs",
            "when",
            "where",
            "details",
            "region",
            "under_18",
            "receiver",
            "created_at",
            "status",
            "reply",
            "has_evidence",
            "contact",
        ]

    def get_has_evidence(self, obj):
        return bool(obj.evidence_ids)

    def get_contact(self, obj):
        return None if obj.anonymous else obj.contact


class ProviderReportUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Report
        fields = ["status", "reply"]
        extra_kwargs = {
            "status": {"required": False},
            "reply": {"required": False, "allow_null": True, "allow_blank": True},
        }
