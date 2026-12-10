# Аудит настроек статического тестирования

Дата: 10.12.2026. Проверяемый коммит: `a282680b4d23fa67e50bd9868cec98e1d1cb49ef`.
Метод: ручное ревью конфигурации без запуска приложения и линтеров.

## Результаты

- `.github/workflows/static-checks.yml`: Ruff, TypeScript и ESLint подключены; push и pull_request ограничены main (для PR — целевая ветка).
- `frontend/eslint.config.js`: включены рекомендуемые правила JS, TypeScript, React Hooks и React Refresh.
- `frontend/tsconfig.app.json`, `frontend/tsconfig.node.json`: strict, noUnusedLocals, noUnusedParameters и noEmit включены.
- `frontend/package.json`: ESLint и TypeScript указаны в devDependencies.
- `backend/requirements.txt` и workflow: Bandit не указан.

## Замечания

| ID | Файл | Наблюдение | Рекомендация |
|---|---|---|---|
| ST-D01 | .github/workflows/static-checks.yml | Push в testing/static-analysis не запускает проверки | Добавить testing/** в список веток push |
| ST-D02 | .github/workflows/static-checks.yml | pip install ruff без версии | Зафиксировать проверенную версию Ruff |
| ST-D03 | .github/workflows/static-checks.yml | Название шага E9/F, команда без --select | Уточнить название; команда без --select не означает все правила Ruff |
| ST-D04 | testing/static/checklist.md | ST-06 не содержит исключения src/components/ui/**, используемого CI | Согласовать команды и явно указать область анализа |

ST-D01 — ограничение текущего процесса, ST-D02 — риск воспроизводимости, ST-D03 и ST-D04 — несогласованность документации и конфигурации. Это не подтверждённые дефекты поведения приложения.

ST-09: ручное ревью выполнено, выявлены замечания. Фактические результаты Ruff, TypeScript, ESLint и Bandit пока не получены. Наличие иных конфигураций Ruff не подтверждено: проверенные пути pyproject.toml и ruff.toml в корне и backend отсутствуют; скрытые конфигурации не проверены.
