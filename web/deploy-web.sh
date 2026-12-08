#!/bin/bash
# Builds the web version and puts it on Cloudflare Pages by direct upload (no git, nothing is pushed).
# One-time setup: install Node (https://nodejs.org), then run   npx wrangler login   and sign in to Cloudflare.
# Usage:  ./deploy-web.sh [project-name]      (the project name is the one you gave Cloudflare; default: scriptorium)
set -e
cd "$(dirname "$0")"
python3 app-src/build.py --web
npx wrangler pages deploy web --project-name "${1:-scriptorium}" --branch main
