"""Aggregate all v1 API routers."""

from fastapi import APIRouter

from app.api.v1 import (
    analytics,
    auth,
    campaigns,
    channels,
    dashboard,
    health,
    insights,
    reports,
    segmentation,
    settings,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(dashboard.router)
api_router.include_router(campaigns.router)
api_router.include_router(analytics.router)
api_router.include_router(channels.router)
api_router.include_router(segmentation.router)
api_router.include_router(insights.router)
api_router.include_router(reports.router)
api_router.include_router(settings.router)
