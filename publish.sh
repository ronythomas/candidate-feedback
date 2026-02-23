#!/usr/bin/env bash
# Build, tag, and push both images to Docker Hub.
#
# Usage:
#   export DOCKER_USERNAME=yourname
#   ./publish.sh              # pushes :latest
#   TAG=1.0.0 ./publish.sh   # pushes :1.0.0 AND :latest

set -euo pipefail

DOCKER_USERNAME="${DOCKER_USERNAME:-}"
TAG="${TAG:-latest}"

if [[ -z "$DOCKER_USERNAME" ]]; then
  echo "ERROR: DOCKER_USERNAME is not set."
  echo ""
  echo "  export DOCKER_USERNAME=yourname"
  echo "  ./publish.sh"
  exit 1
fi

FRONTEND_IMAGE="$DOCKER_USERNAME/candidate-feedback-frontend"
BACKEND_IMAGE="$DOCKER_USERNAME/candidate-feedback-backend"

echo "==> Building backend: $BACKEND_IMAGE:$TAG"
docker build --platform linux/amd64,linux/arm64 \
  -t "$BACKEND_IMAGE:$TAG" \
  ./backend

echo "==> Building frontend: $FRONTEND_IMAGE:$TAG"
docker build --platform linux/amd64,linux/arm64 \
  -t "$FRONTEND_IMAGE:$TAG" \
  ./frontend

echo "==> Pushing $BACKEND_IMAGE:$TAG"
docker push "$BACKEND_IMAGE:$TAG"

echo "==> Pushing $FRONTEND_IMAGE:$TAG"
docker push "$FRONTEND_IMAGE:$TAG"

# Also tag and push :latest when a specific version was given
if [[ "$TAG" != "latest" ]]; then
  echo "==> Also tagging and pushing :latest"
  docker tag "$BACKEND_IMAGE:$TAG"  "$BACKEND_IMAGE:latest"
  docker tag "$FRONTEND_IMAGE:$TAG" "$FRONTEND_IMAGE:latest"
  docker push "$BACKEND_IMAGE:latest"
  docker push "$FRONTEND_IMAGE:latest"
fi

echo ""
echo "Published:"
echo "  docker.io/$FRONTEND_IMAGE:$TAG"
echo "  docker.io/$BACKEND_IMAGE:$TAG"
