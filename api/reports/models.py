from django.db import models


class Report(models.Model):
    STATUS_CHOICES = [
        ("received", "Received"),
        ("in_review", "In Review"),
        ("replied", "Replied"),
    ]
    REGION_CHOICES = [
        ("addis_ababa", "Addis Ababa"),
        ("adama", "Adama"),
        ("mekelle", "Mekelle"),
        ("other", "Other"),
    ]

    case_code = models.CharField(max_length=10, unique=True, db_index=True)
    types = models.JSONField()
    when = models.TextField(null=True, blank=True)
    where = models.TextField(null=True, blank=True)
    needs = models.JSONField()
    details = models.TextField(null=True, blank=True)
    anonymous = models.BooleanField(default=True)
    contact = models.TextField(null=True, blank=True)
    receiver = models.CharField(max_length=50)
    evidence_ids = models.JSONField(default=list)
    region = models.CharField(max_length=20, choices=REGION_CHOICES, default="other")
    under_18 = models.BooleanField(default=False)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="received")
    reply = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
