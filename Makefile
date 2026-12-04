# Makefile для JSON Editor
# Использование:
#   make help
#   make dev
#   make build-mac
#   make build-mac-intel
#   make build-mac-universal
#   make patch
#   make minor
#   make major
#   make release VERSION=v1.0.0
#   make release-local VERSION=v1.0.0
#   make release-all
#   make release-patch
#   make release-minor
#   make release-major

SHELL := /bin/bash
.DEFAULT_GOAL := help

APP_NAME := JSON Editor
BUNDLE_DIR := src-tauri/target/release/bundle
DMG_DIR := $(BUNDLE_DIR)/dmg
MACOS_DIR := $(BUNDLE_DIR)/macos

.PHONY: help install dev build build-mac build-mac-intel build-mac-universal \
        version tag push-tag release release-local clean clean-all \
        patch minor major current-version \
        release-all release-patch release-minor release-major

help:
	@echo "JSON Editor — команды Makefile"
	@echo ""
	@echo "  make install                       Установить npm-зависимости"
	@echo "  make dev                           Запустить приложение в режиме разработки"
	@echo "  make build                         Собрать macOS для текущего Mac"
	@echo "  make build-mac                     Собрать macOS для Apple Silicon"
	@echo "  make build-mac-intel               Собрать macOS для Intel"
	@echo "  make build-mac-universal           Собрать универсальную macOS-версию"
	@echo "  make current-version               Показать текущую версию"
	@echo "  make patch                         1.0.0 -> 1.0.1, коммит, тег и push"
	@echo "  make minor                         1.0.1 -> 1.1.0, коммит, тег и push"
	@echo "  make major                         1.1.0 -> 2.0.0, коммит, тег и push"
	@echo "  make release-patch                 1.0.0 -> 1.0.1 и релиз всех платформ"
	@echo "  make release-minor                 1.0.1 -> 1.1.0 и релиз всех платформ"
	@echo "  make release-major                 1.1.0 -> 2.0.0 и релиз всех платформ"
	@echo "  make release-all                   Создать релиз для текущей версии"
	@echo "  make version VERSION=v1.0.0        Создать и отправить git-тег версии"
	@echo "  make release VERSION=v1.0.0        Собрать macOS и создать GitHub Release с DMG"
	@echo "  make release-local VERSION=v1.0.0  Создать GitHub Release из уже собранного DMG"
	@echo "  make clean                         Удалить результаты сборки"
	@echo "  make clean-all                     Удалить node_modules и результаты сборки"
	@echo ""

install:
	npm install

dev:
	npm run tauri dev

build:
	npm run tauri build

build-mac:
	npm run tauri build -- --target aarch64-apple-darwin

build-mac-intel:
	npm run tauri build -- --target x86_64-apple-darwin

build-mac-universal:
	rustup target add aarch64-apple-darwin
	rustup target add x86_64-apple-darwin
	npm run tauri build -- --target universal-apple-darwin

current-version:
	@node -p "require('./package.json').version"

patch:
	@current=$$(node -p "require('./package.json').version"); \
	next=$$(node -e "const v=require('./package.json').version.split('.');v[2]=String(Number(v[2])+1);console.log(v.join('.'))"); \
	echo "Обновляю версию: $$current -> $$next"; \
	npm version patch --no-git-tag-version; \
	git add package.json package-lock.json; \
	git commit -m "chore: release $$next"; \
	git tag "v$$next"; \
	git push origin HEAD; \
	git push origin "v$$next"; \
	echo "Готово: создан тег v$$next"

minor:
	@current=$$(node -p "require('./package.json').version"); \
	next=$$(node -e "const v=require('./package.json').version.split('.');v[1]=String(Number(v[1])+1);v[2]='0';console.log(v.join('.'))"); \
	echo "Обновляю версию: $$current -> $$next"; \
	npm version minor --no-git-tag-version; \
	git add package.json package-lock.json; \
	git commit -m "chore: release $$next"; \
	git tag "v$$next"; \
	git push origin HEAD; \
	git push origin "v$$next"; \
	echo "Готово: создан тег v$$next"

major:
	@current=$$(node -p "require('./package.json').version"); \
	next=$$(node -e "const v=require('./package.json').version.split('.');v[0]=String(Number(v[0])+1);v[1]='0';v[2]='0';console.log(v.join('.'))"); \
	echo "Обновляю версию: $$current -> $$next"; \
	npm version major --no-git-tag-version; \
	git add package.json package-lock.json; \
	git commit -m "chore: release $$next"; \
	git tag "v$$next"; \
	git push origin HEAD; \
	git push origin "v$$next"; \
	echo "Готово: создан тег v$$next"

version:
	@if [ -z "$(VERSION)" ]; then \
		echo "Ошибка: укажите версию. Пример: make version VERSION=v1.0.0"; \
		exit 1; \
	fi
	@git tag "$(VERSION)"
	@git push origin "$(VERSION)"
	@echo "Тег $(VERSION) создан и отправлен."

tag:
	@$(MAKE) version VERSION=$(VERSION)

push-tag:
	@$(MAKE) version VERSION=$(VERSION)

release:
	@if [ -z "$(VERSION)" ]; then \
		echo "Ошибка: укажите версию. Пример: make release VERSION=v1.0.0"; \
		exit 1; \
	fi
	@$(MAKE) build-mac
	@$(MAKE) release-local VERSION=$(VERSION)

release-local:
	@if [ -z "$(VERSION)" ]; then \
		echo "Ошибка: укажите версию. Пример: make release-local VERSION=v1.0.0"; \
		exit 1; \
	fi
	@if ! command -v gh >/dev/null 2>&1; then \
		echo "Ошибка: GitHub CLI не установлен."; \
		echo "Установите: brew install gh"; \
		echo "Затем выполните: gh auth login"; \
		exit 1; \
	fi
	@if [ ! -d "$(DMG_DIR)" ]; then \
		echo "Ошибка: папка с DMG не найдена: $(DMG_DIR)"; \
		echo "Сначала выполните: make build-mac"; \
		exit 1; \
	fi
	@files=$$(find "$(DMG_DIR)" -maxdepth 1 -type f -name "*.dmg" | sort); \
	if [ -z "$$files" ]; then \
		echo "Ошибка: в $(DMG_DIR) нет .dmg файлов."; \
		exit 1; \
	fi; \
	echo "Создаю GitHub Release $(VERSION) с файлами:"; \
	echo "$$files"; \
	gh release create "$(VERSION)" $$files \
		--title "$(APP_NAME) $(VERSION)" \
		--notes "Сборка $(APP_NAME) $(VERSION) для macOS."

release-all:
	@current=$$(node -p "require('./package.json').version"); \
	tag="v$$current"; \
	if git rev-parse "$$tag" >/dev/null 2>&1; then \
		echo "Ошибка: тег $$tag уже существует."; \
		echo "Используйте make patch, make minor или make major."; \
		exit 1; \
	fi; \
	echo "Создаю и отправляю тег $$tag"; \
	git tag "$$tag"; \
	git push origin HEAD; \
	git push origin "$$tag"; \
	echo "GitHub Actions начал сборку для macOS, Windows и Linux."; \
	echo "Следите за сборкой: https://github.com/dimaverh/JsonEditor/actions"; \
	echo "Готовые файлы появятся: https://github.com/dimaverh/JsonEditor/releases"
