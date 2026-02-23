DOCKER_USERNAME ?= $(shell echo $$DOCKER_USERNAME)
TAG             ?= latest

.PHONY: build up down publish login

## Build images locally (no push)
build:
	docker compose build

## Start the stack (local build)
up:
	docker compose up --build

## Stop the stack
down:
	docker compose down

## Log in to Docker Hub (interactive)
login:
	docker login

## Build + push both images to Docker Hub
##   make publish DOCKER_USERNAME=yourname
##   make publish DOCKER_USERNAME=yourname TAG=1.0.0
publish:
	@if [ -z "$(DOCKER_USERNAME)" ]; then \
		echo "ERROR: set DOCKER_USERNAME. Example: make publish DOCKER_USERNAME=yourname"; \
		exit 1; \
	fi
	DOCKER_USERNAME=$(DOCKER_USERNAME) TAG=$(TAG) ./publish.sh
