# Makefile для JSON Editor

SHELL := /bin/bash
.DEFAULT_GOAL := help

APP_NAME := JSON Editor
BUNDLE_DIR := src-tauri/target/release/bundle
DMG_DIR := $(BUNDLE_DIR)/dmg
MACOS_DIR := $(BUNDLE_DIR)/macos

.PHONY: help install dev build build-mac build-mac-intel build-mac-universal \
	bump-version patch minor major current-version \
	release-patch release-minor release-major \
	version tag push-tag release release-local release-all \
	clean clean-all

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
	@echo "  make patch MESSAGE=\"...\"           1.0.1 -> 1.0.2, один коммит, тег и push"
	@echo "  make minor MESSAGE=\"...\"           1.0.2 -> 1.1.0, один коммит, тег и push"
	@echo "  make major MESSAGE=\"...\"           1.1.0 -> 2.0.0, один коммит, тег и push"
	@echo "  make release-patch MESSAGE=\"...\"   patch-релиз всех платформ"
	@echo "  make release-minor MESSAGE=\"...\"   minor-релиз всех платформ"
	@echo "  make release-major MESSAGE=\"...\"   major-релиз всех платформ"
	@echo "  make release-all                   Создать релиз для текущей версии"
	@echo "  make version VERSION=v1.0.2        Создать и отправить git-тег версии"
	@echo "  make release VERSION=v1.0.2        Собрать macOS и создать GitHub Release с DMG"
	@echo "  make release-local VERSION=v1.0.2  Создать GitHub Release из уже собранного DMG"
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

# Обновляет версию в package.json и src-tauri/tauri.conf.json
# Использование:
#   make bump-version BUMP=patch
bump-version:
	@if [ -z "$(BUMP)" ]; then \
		echo "Ошибка: укажите BUMP=patch, minor или major."; \
		exit 1; \
	fi
	@node -e "const fs=require('fs');const bump=process.env.BUMP;if(!['patch','minor','major'].includes(bump)){throw new Error('BUMP должен быть patch, minor или major')};const packagePath='package.json';const tauriPath='src-tauri/tauri.conf.json';const pkg=JSON.parse(fs.readFileSync(packagePath,'utf8'));const version=pkg.version;const parts=version.split('.').map(Number);if(parts.length!==3||parts.some(Number.isNaN)){throw new Error('Некорректная версия: '+version)};if(bump==='patch'){parts[2]+=1}if(bump==='minor'){parts[1]+=1;parts[2]=0}if(bump==='major'){parts[0]+=1;parts[1]=0;parts[2]=0}const nextVersion=parts.join('.');pkg.version=nextVersion;fs.writeFileSync(packagePath,JSON.stringify(pkg,null,2)+'\n');const tauri=JSON.parse(fs.readFileSync(tauriPath,'utf8'));tauri.version=nextVersion;fs.writeFileSync(tauriPath,JSON.stringify(tauri,null,2)+'\n');console.log('Версия обновлена: '+version+' -> '+nextVersion)"

# 1.0.0 -> 1.0.1
# Пример: make patch MESSAGE="feat: добавил новую функцию"
patch:
	@$(MAKE) bump-version BUMP=patch
	@version=$$(node -p "require('./package.json').version"); \
	message="$(MESSAGE)"; \
	if [ -z "$$message" ]; then \
		message="release v$$version"; \
	fi; \
	git add .; \
	if git diff --cached --quiet; then \
		echo "Нет изменений для коммита."; \
		exit 1; \
	fi; \
	git commit -m "$$message"; \
	git tag "v$$version"; \
	git push origin HEAD; \
	git push origin "v$$version"; \
	echo "Коммит создан: $$message"; \
	echo "Тег v$$version создан и отправлен."; \
	echo "GitHub Actions начал сборку для macOS, Windows и Linux."

# 1.0.1 -> 1.1.0
# Пример: make minor MESSAGE="feat: добавил новую функцию"
minor:
	@$(MAKE) bump-version BUMP=minor
	@version=$$(node -p "require('./package.json').version"); \
	message="$(MESSAGE)"; \
	if [ -z "$$message" ]; then \
		message="release v$$version"; \
	fi; \
	git add .; \
	if git diff --cached --quiet; then \
		echo "Нет изменений для коммита."; \
		exit 1; \
	fi; \
	git commit -m "$$message"; \
	git tag "v$$version"; \
	git push origin HEAD; \
	git push origin "v$$version"; \
	echo "Коммит создан: $$message"; \
	echo "Тег v$$version создан и отправлен."; \
	echo "GitHub Actions начал сборку для macOS, Windows и Linux."

# 1.1.0 -> 2.0.0
# Пример: make major MESSAGE="feat: новое поколение редактора"
major:
	@$(MAKE) bump-version BUMP=major
	@version=$$(node -p "require('./package.json').version"); \
	message="$(MESSAGE)"; \
	if [ -z "$$message" ]; then \
		message="release v$$version"; \
	fi; \
	git add .; \
	if git diff --cached --quiet; then \
		echo "Нет изменений для коммита."; \
		exit 1; \
	fi; \
	git commit -m "$$message"; \
	git tag "v$$version"; \
	git push origin HEAD; \
	git push origin "v$$version"; \
	echo "Коммит создан: $$message"; \
	echo "Тег v$$version создан и отправлен."; \
	echo "GitHub Actions начал сборку для macOS, Windows и Linux."

# 1.0.0 -> 1.0.1, один финальный коммит, тег и релиз всех платформ
release-patch:
	@$(MAKE) patch

# 1.0.1 -> 1.1.0, один финальный коммит, тег и релиз всех платформ
release-minor:
	@$(MAKE) minor

# 1.1.0 -> 2.0.0, один финальный коммит, тег и релиз всех платформ
release-major:
	@$(MAKE) major

version:
	@if [ -z "$(VERSION)" ]; then \
		echo "Ошибка: укажите версию. Пример: make version VERSION=v1.0.2"; \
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
		echo "Ошибка: укажите версию. Пример: make release VERSION=v1.0.2"; \
		exit 1; \
	fi
	@$(MAKE) build-mac
	@$(MAKE) release-local VERSION=$(VERSION)

release-local:
	@if [ -z "$(VERSION)" ]; then \
		echo "Ошибка: укажите версию. Пример: make release-local VERSION=v1.0.2"; \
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

# Создаёт релиз для текущей версии без её изменения.
release-all:
	@current=$$(node -p "require('./package.json').version"); \
	tag="v$$current"; \
	if git rev-parse "$$tag" >/dev/null 2>&1; then \
		echo "Ошибка: тег $$tag уже существует."; \
		echo "Используйте make release-patch, make release-minor или make release-major."; \
		exit 1; \
	fi; \
	echo "Создаю и отправляю тег $$tag"; \
	git tag "$$tag"; \
	git push origin HEAD; \
	git push origin "$$tag"; \
	echo "GitHub Actions начал сборку для macOS, Windows и Linux."; \
	echo "Следите за сборкой: https://github.com/dimaverh/JsonEditor/actions"; \
	echo "Готовые файлы появятся: https://github.com/dimaverh/JsonEditor/releases"

clean:
	rm -rf src-tauri/target

clean-all:
	rm -rf node_modules src-tauri/target
