#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
usage() { printf '%s\n' 'Использование: ./start.sh [--open | --no-open | --doctor | --install-shortcut | --restore <снимок.sqlite>]' 'Для изменения первого порта: ACADEMY_PORT=3030 ./start.sh'; }
mode="${1:-}"
recovery=""
if [[ "$mode" == --restore && $# == 2 && -n "$2" ]]; then
  recovery="$2"; mode=--open
elif (($# > 1)); then usage; exit 2
fi
# До local-common.sh: не создаём каталог XDG, блокировку, базу или кэш.
if [[ "$mode" == --doctor ]]; then
  unset NODE_OPTIONS NODE_PATH NODE_COMPILE_CACHE NODE_DEBUG NODE_USE_ENV_PROXY
  if ! command -v node >/dev/null || ! node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>24||(a===24&&b>=14)?0:1)' 2>/dev/null; then
    printf '%s\n' 'Блокер запуска: нужен Node.js 24.14 или новее. В Arch/Omarchy проверьте пакеты nodejs и npm (10+).' >&2
    exit 1
  fi
  exec node scripts/doctor.mjs
fi
case "$mode" in ""|--open|--no-open|--install-shortcut) ;; --help|-h) usage; exit 0 ;; *) usage >&2; exit 2 ;; esac
source scripts/local-common.sh
if [[ "$mode" == --install-shortcut ]]; then
  exec node scripts/local-control.mjs shortcut
fi

if ! lock; then
  [[ -z "$recovery" ]] || fail 'Остановите приложение перед восстановлением: ./stop.sh'
  exec node scripts/local-control.mjs existing "$mode"
fi
# Состояние могло остаться от аварийно завершённого запуска.
node scripts/local-control.mjs prepare
if [[ -n "$recovery" ]]; then
  recovered="$(node scripts/preflight.mjs restore "$recovery")" || fail 'Не удалось восстановить резервную копию.'
  [[ -f "$recovered" ]] || fail 'Не найден восстановленный файл.'
  export ACADEMY_DB_PATH="$recovered"
  printf '%s\n' 'Создана отдельная база. Исходная база не заменена.' "$recovered" 'Обычный запуск откроет исходную базу. Для повторного запуска с этой копией:'
  printf 'ACADEMY_DB_PATH=%q ./start.sh\n' "$recovered"
fi
need npm npm
need find findutils
need xargs findutils
npm_version="$(npm --version)"
[[ "$npm_version" =~ ^([0-9]+)\. ]] && (( BASH_REMATCH[1] >= 10 )) ||
  fail 'Нужен npm 10 или новее. Проверьте npm --version.'
port="${ACADEMY_PORT:-3000}"
[[ "$port" =~ ^[0-9]{1,5}$ ]] && (( 10#$port >= 1024 && 10#$port <= 65535 )) ||
  fail 'Укажите ACADEMY_PORT в диапазоне 1024–65535.'
export ACADEMY_PORT="$((10#$port))"
pkg_hash="$(sha256sum package-lock.json | cut -d' ' -f1)"
if [[ ! -x node_modules/.bin/next || ! -f node_modules/.academy-lock || "$(<node_modules/.academy-lock)" != "$pkg_hash" ]]; then
  printf '%s\n' 'Устанавливаю зависимости из lock-файла. При первой установке нужен интернет.'
  npm ci --include=dev --no-fund --no-audit ||
    fail 'Установка не удалась. Проверьте подключение, доступ к реестру npm и свободное место.'
  printf '%s\n' "$pkg_hash" > node_modules/.academy-lock
fi
fingerprint="$({ find src public -type f -print0; printf '%s\0' package.json package-lock.json next.config.mjs tsconfig.json postcss.config.mjs; } | sort -z | xargs -0 sha256sum | sha256sum | cut -d' ' -f1)"
if [[ ! -s .next/BUILD_ID || ! -f .next/.academy-source || "$(<.next/.academy-source)" != "$fingerprint" ]]; then
  printf '%s\n' 'Собираю эту версию Dev Academy. Базу и резервные копии не удаляю.'
  npm run build || fail 'Сборка не удалась. Проверьте ошибки выше и свободное место; не удаляйте каталог данных.'
  printf '%s\n' "$fingerprint" > .next/.academy-source
fi
node scripts/preflight.mjs migrate
exec node scripts/local-control.mjs serve "$mode"
