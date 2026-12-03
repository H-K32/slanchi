from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import serializers, status
from .logic import build_suggestions

VALID_TYPES = {"physical", "sexual", "emotional", "economic", "online", "stalking", "sextortion"}
VALID_NEEDS = {"health", "psychosocial", "legal", "safety"}
VALID_REGIONS = {"addis_ababa", "adama", "mekelle", "other"}


class SuggestionInputSerializer(serializers.Serializer):
    types = serializers.ListField(child=serializers.CharField(), required=False, default=list)
    needs = serializers.ListField(child=serializers.CharField(), required=False, default=list)
    region = serializers.CharField(required=False, allow_null=True, default=None)
    under_18 = serializers.BooleanField(required=False, default=False)
    in_danger = serializers.BooleanField(required=False, default=False)
    within_72h = serializers.BooleanField(required=False, default=False)

    def validate_types(self, value):
        unknown = set(value) - VALID_TYPES
        if unknown:
            raise serializers.ValidationError(
                f"Unknown types: {sorted(unknown)}. Allowed: {sorted(VALID_TYPES)}"
            )
        return value

    def validate_needs(self, value):
        unknown = set(value) - VALID_NEEDS
        if unknown:
            raise serializers.ValidationError(
                f"Unknown needs: {sorted(unknown)}. Allowed: {sorted(VALID_NEEDS)}"
            )
        return value

    def validate_region(self, value):
        if value is not None and value not in VALID_REGIONS:
            raise serializers.ValidationError(
                f"Unknown region '{value}'. Allowed: {sorted(VALID_REGIONS)}"
            )
        return value


class SuggestionsView(APIView):
    def post(self, request):
        ser = SuggestionInputSerializer(data=request.data)
        if not ser.is_valid():
            return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)
        d = ser.validated_data
        result = build_suggestions(
            types=d["types"],
            needs=d["needs"],
            region=d["region"],
            under_18=d["under_18"],
            in_danger=d["in_danger"],
            within_72h=d["within_72h"],
        )
        response = Response(result, status=status.HTTP_200_OK)
        response["Cache-Control"] = "no-store"
        return response
