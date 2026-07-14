"""
wsgi.py — Gunicorn entry point.
Runs init_db() once on startup so indexes and seed data exist.
"""
from app import app, init_db

init_db()
