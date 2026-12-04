# JSON Editor

Офлайн-десктопное приложение для просмотра, редактирования, валидации и сравнения JSON.

Собрано на **Tauri 2**, **Vite** и **vanilla-jsoneditor**. Приложение работает локально: JSON-файлы не отправляются на внешние серверы.

## Возможности

- Открытие и сохранение локальных `.json` файлов
- Два JSON-редактора с подсветкой синтаксиса, поиском, свёрткой и автодополнением
- Валидация JSON и JSON Schema
- Форматирование, минификация и сортировка ключей
- Дерево JSON
- Сравнение текущего документа с другим JSON-файлом
- Работа без интернета
- Сборка для Windows, macOS, Linux и Android
- Автоматический выпуск версий через Makefile и GitHub Actions

## Технологии

- [Tauri 2](https://tauri.app/)
- [Vite](https://vitejs.dev/)
- [vanilla-jsoneditor](https://github.com/josdejong/svelte-jsoneditor)
- JavaScript
- Rust
- Node.js 26
- GitHub Actions

## Требования

Для разработки и локальной сборки нужны:

- Node.js 26
- npm
- Rust
- Tauri CLI
- Для macOS: Xcode Command Line Tools
- Для Linux: WebKitGTK и связанные системные зависимости
- Для Windows: Rust toolchain и Visual Studio Build Tools
- Для Android: Android Studio, Android SDK, JDK 17 и переменная `ANDROID_HOME`

Проверьте версии:

```bash
node -v
npm -v
rustc --version
cargo --version
```

## Установка

Клонируйте репозиторий:

```bash
git clone https://github.com/dimaverh/JsonEditor.git
cd JsonEditor
```

Установите зависимости:

```bash
npm install
```

## Запуск в разработке

Запустить приложение в режиме разработки:

```bash
npm run tauri:dev
```

Или через Makefile:

```bash
make dev
```

Во время разработки Vite следит за изменениями в `src/`, а Tauri открывает нативное окно приложения.

## Локальная сборка

Собрать приложение для текущей операционной системы:

```bash
npm run tauri:build
```

Или:

```bash
make build
```

Готовые установщики находятся здесь:

```text
src-tauri/target/release/bundle/
```

## Сборка macOS

Собрать DMG для Apple Silicon:

```bash
make build-mac
```

Собрать DMG для Intel:

```bash
make build-mac-intel
```

Собрать универсальную macOS-версию:

```bash
make build-mac-universal
```

Готовые DMG-файлы:

```text
src-tauri/target/release/bundle/dmg/
```

## Релизы через Makefile

Makefile автоматизирует выпуск новой версии:

- повышает версию;
- обновляет `package.json`;
- обновляет `src-tauri/tauri.conf.json`;
- создаёт коммит;
- создаёт git-тег;
- отправляет ветку и тег на GitHub;
- запускает GitHub Actions;
- собирает приложение для macOS, Windows и Linux;
- создаёт GitHub Release с установочными файлами.

### Patch-релиз

Для исправлений и небольших изменений:

```bash
make release-patch MESSAGE="fix: исправление ошибки"
```

Пример:

```text
1.0.1 -> 1.0.2
```

### Minor-релиз

Для новых функций:

```bash
make release-minor MESSAGE="feat: добавлена новая функция"
```

Пример:

```text
1.0.2 -> 1.1.0
```

### Major-релиз

Для крупных или несовместимых изменений:

```bash
make release-major MESSAGE="feat: новое поколение редактора"
```

Пример:

```text
1.1.0 -> 2.0.0
```

Если `MESSAGE` не указан, будет создан коммит:

```text
release v1.0.2
```

## Ручной релиз текущей версии

Если нужно создать релиз для текущей версии без её повышения:

```bash
make release-all
```

Команда создаст git-тег для текущей версии и отправит его на GitHub.

## Локальный GitHub Release

Если DMG уже собран локально, можно создать Release вручную:

```bash
make release-local VERSION=v1.0.2
```

Требуется GitHub CLI:

```bash
brew install gh
gh auth login
```

## GitHub Actions

Workflow находится здесь:

```text
.github/workflows/release.yml
```

Он запускается при отправке тега, начинающегося с `v`:

```yaml
on:
  push:
    tags:
      - "v*"
```

Сборка выполняется для:

- macOS Apple Silicon (`aarch64-apple-darwin`);
- macOS Intel (`x86_64-apple-darwin`);
- Linux (`ubuntu-22.04`);
- Windows (`windows-latest`).

После успешной сборки GitHub создаёт Release и добавляет установочные файлы.

Страница Actions:

```text
https://github.com/dimaverh/JsonEditor/actions
```

Страница Releases:

```text
https://github.com/dimaverh/JsonEditor/releases
```

## Если сборка отменена

Иногда GitHub-hosted runner, особенно macOS, может быть временно недоступен. В этом случае job может получить статус `Cancelled` без ошибки в коде проекта.

Посмотрите последний запуск:

```bash
gh run list --limit 1
```

Перезапустите неудачные или отменённые задачи:

```bash
gh run rerun <RUN_ID> --failed
```

Не нужно создавать новую версию только из-за отменённой job.

## Android

Установите Android Studio, Android SDK, JDK 17 и задайте переменную `ANDROID_HOME`.

Инициализация Android-проекта:

```bash
npm run tauri:android:init
```

Запуск на устройстве или эмуляторе:

```bash
npm run tauri:android:dev
```

Сборка Android-приложения:

```bash
npm run tauri:android:build
```

## Иконки

Замените файлы в `src-tauri/icons/` и выполните:

```bash
npm run tauri icon path/to/your-icon.png
```

## Безопасность

В `src-tauri/capabilities/default.json` доступ к файлам временно разрешён для всех путей (`**`) для удобства разработки.

Для публичного релиза ограничьте scope выбранными пользователем каталогами.

## Полезные команды

Показать все команды Makefile:

```bash
make help
```

Показать текущую версию:

```bash
make current-version
```

Проверить Makefile без выполнения релиза:

```bash
make -n release-patch
```

Очистить результаты сборки:

```bash
make clean
```

Удалить `node_modules` и результаты сборки:

```bash
make clean-all
```

## Структура проекта

```text
.
├── src/                       # Интерфейс приложения
├── src-tauri/                 # Tauri и Rust-часть
│   ├── src/
│   ├── icons/
│   ├── capabilities/
│   └── tauri.conf.json
├── .github/workflows/         # GitHub Actions
├── package.json
├── vite.config.js
└── Makefile
```

## Лицензия

Добавьте информацию о лицензии, если она используется.
