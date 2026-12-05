
from pathlib import Path
from decouple import config, Csv

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = config("DJANGO_SECRET_KEY")
DEBUG = config("DEBUG", default=False, cast=bool)
ALLOWED_HOSTS = config("ALLOWED_HOSTS", cast=Csv())

INSTALLED_APPS = [
    "django.contrib.contenttypes",
    "django.contrib.auth",
    "corsheaders",
    "rest_framework",
    "reports",
    "directory",
    "suggestions",
    "assistant",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    "config.middleware.ContentSecurityPolicyMiddleware",
]

CORS_ALLOWED_ORIGINS = config("CORS_ALLOWED_ORIGINS", cast=Csv())

CORS_ALLOW_HEADERS = [
    "accept",
    "content-type",
    "x-provider-key",
]

ROOT_URLCONF = "config.urls"

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "db.sqlite3",
    }
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REST_FRAMEWORK = {
    "DEFAULT_THROTTLE_RATES": {
        "status": "10/min",
        "provider_auth": "20/min",
    }
}

# Per-provider keys — each scopes to its own receiver type.
PROVIDER_KEY_CRISIS_CENTER = config(
    "PROVIDER_KEY_CRISIS_CENTER",
    default=""
)

PROVIDER_KEY_LEGAL_AID = config(
    "PROVIDER_KEY_LEGAL_AID",
    default=""
)

PROVIDER_KEY_HELPLINE = config(
    "PROVIDER_KEY_HELPLINE",
    default=""
)

PROVIDER_KEY_HEALTH_CLINIC = config(
    "PROVIDER_KEY_HEALTH_CLINIC",
    default=""
)

# Master key — sees all reports from all receiver types.
PROVIDER_DEMO_KEY = config(
    "PROVIDER_DEMO_KEY",
    default=""
)

# Never log request bodies or survivor content on server errors.
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
        },
    },
    "loggers": {
        "django.request": {
            "handlers": ["console"],
            "level": "WARNING",
            "propagate": False,
        },
    },
}
