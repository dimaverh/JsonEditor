# JSON Editor

Офлайн-десктопное приложение для просмотра, редактирования, валидации и сравнения JSON.

## Возможности

- Открытие и сохранение локальных `.json` файлов
- Редактор Monaco с подсветкой, поиском, свёрткой и автодополнением
- Валидация JSON и JSON Schema
- Форматирование, минификация и сортировка ключей
- Дерево JSON
- Сравнение текущего документа с другим JSON-файлом
- Работа без интернета
- Сборка для Windows, macOS, Linux и Android

## Запуск в разработке

```bash
npm install
npm run tauri:dev
```

## Сборка desktop

```bash
npm run tauri:build
```

Готовые установщики:

```text
src-tauri/target/release/bundle/
```

## Android

Установите Android Studio, Android SDK, JDK 17 и задайте `ANDROID_HOME`.

```bash
npm run tauri:android:init
npm run tauri:android:dev
npm run tauri:android:build
```

## Иконки

Замените файлы в `src-tauri/icons/` и выполните:

```bash
npm run tauri icon path/to/your-icon.png
```

## Безопасность

В `src-tauri/capabilities/default.json` доступ к файлам временно разрешён для всех путей (`**`) для удобства разработки. Для публичного релиза ограничьте scope выбранными пользователем каталогами.
