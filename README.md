# Сафлор — HR-консультант

Ответы идут через **gemini-3.5-flash-lite** строго по базе. Основной источник базы — **Google Drive**: регламенты в `.docx` (или Google Docs), график смен и сотрудники в `.xlsx` (или Google Sheets). После сохранения файла в Drive следующий вопрос к боту подтягивает новую версию.

Локальные файлы в `data/kb` остаются запасным вариантом, пока Drive не настроен.

## Google Cloud Console

1. Откройте [https://console.cloud.google.com/](https://console.cloud.google.com/) и выберите проект (или создайте новый).
2. Включите **Google Drive API**: [библиотека API](https://console.cloud.google.com/apis/library/drive.googleapis.com) → Enable.
3. **IAM и администрирование → Сервисные аккаунты → Создать**. Имя любое, роль не обязательна.
4. Откройте аккаунт → **Ключи → Добавить ключ → JSON**. Сохраните файл в корень проекта как `google-service-account.json`.
5. В Drive создайте папку, например «Сафлор HR». Из URL скопируйте id: `https://drive.google.com/drive/folders/ВОТ_ЭТОТ_ID`.
6. Откройте доступ к папке на email сервисного аккаунта (`...@....iam.gserviceaccount.com`) с правом **Читатель**.
7. Загрузите в папку шаблоны из `data/templates/` (сначала `npm run templates`):
   - `reglament-ru.docx`, `otpusk-ru.docx`, `bolnichny-ru.docx`, `zarplata-ru.docx`, `dress-code-ru.docx`, `instrukciya-otpusk-ru.docx`, `instrukciya-spravka-ru.docx`, `price-tkani-ru.docx`, `price-forma-ru.docx` и те же имена с `-uz` / `-en`;
   - `sotrudniki-i-grafik.xlsx` — листы `schedule` (график отделов) и `staff` (ФИО, должность, отдел, зона ответственности, контакты).
8. В `.env.local`:

```
GEMINI_API_KEY=...
GOOGLE_DRIVE_FOLDER_ID=id_папки
GOOGLE_APPLICATION_CREDENTIALS=./google-service-account.json
```

9. `npm run index` — первый проход. Дальше бот сам сверяет `modifiedTime` в Drive перед ответом.

Можно держать файлы как «Google Документ» / «Google Таблица»: бот выгружает их как docx/xlsx. Язык файла берётся из имени (`-ru`, `-uz`, `-en`).

## Запуск

1. `.env.local` с ключами Gemini и Drive.
2. `npm install`
3. `npm run templates` — собрать docx/xlsx для загрузки в Drive.
4. `npm run index`
5. `npm run dev`

Интерфейс: русский, узбекский, английский. Светлая и тёмная тема.
