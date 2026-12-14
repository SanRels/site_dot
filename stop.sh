#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
if (($#)); then echo 'Использование: ./stop.sh' >&2; exit 2; fi
source scripts/local-common.sh
if lock; then
  printf '%s\n' 'Работающий сервер в этой папке не найден.'
  exit 0
fi
exec node scripts/local-control.mjs stop
