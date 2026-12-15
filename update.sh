#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
source scripts/local-common.sh
need git git
usage() { printf '%s\n' 'Проверка обновлений: ./update.sh' 'Применить проверенную версию: ./update.sh --apply <полный SHA из проверки>'; }
if (($# > 0)) && [[ "$1" == '--help' ]]; then usage; exit 0; fi
if (($# != 0)) && { (($# != 2)) || [[ "$1" != --apply || ! "$2" =~ ^[0-9a-f]{40}$ ]]; }; then
  usage >&2; exit 2
fi
lock || fail 'Завершите работу командой ./stop.sh и повторите обновление.'
[[ "$(git rev-parse --show-toplevel 2>/dev/null || true)" == "$root" ]] ||
  fail 'Нужен клон SanRels/site_dot. Для ZIP скачайте новую версию в другую папку.'
branch="$(git symbolic-ref --quiet --short HEAD || true)"
case "$branch" in
  feature/dev-academy-complete|main) ;;
  *) fail 'Неизвестная ветка или отдельный коммит. Рабочие файлы не изменены.' ;;
esac
remote="$(git remote get-url --all origin 2>/dev/null || true)"
case "$remote" in
  https://github.com/SanRels/site_dot|https://github.com/SanRels/site_dot.git|git@github.com:SanRels/site_dot.git) ;;
  *) fail 'Источник origin не соответствует GitHub SanRels/site_dot. Проверьте адрес репозитория.' ;;
esac
ref="refs/remotes/origin/$branch"
[[ "$(git rev-parse --symbolic-full-name '@{upstream}' 2>/dev/null || true)" == "$ref" ]] ||
  fail 'Ветка должна отслеживать одноимённую ветку origin. Используйте обычный клон проекта.'
clean() {
  local changes
  changes="$(git status --porcelain --untracked-files=all)" || fail 'Не удалось прочитать состояние Git.'
  [[ -z "$changes" ]] || fail 'Есть локальные изменения или новые файлы. Сохраните их отдельно перед обновлением.'
}
clean
if (($# == 0)); then
  printf '%s\n' "Проверяю обновления в origin/$branch."
  git fetch --no-tags --no-recurse-submodules origin "refs/heads/$branch:$ref" ||
    fail 'Не удалось получить обновление. Проверьте доступ к GitHub. Рабочие файлы не изменены.'
fi
latest="$(git rev-parse --verify "$ref^{commit}")" || fail 'Сначала выполните ./update.sh.'
old="$(git rev-parse HEAD)"
[[ "$#" == 0 || "$latest" == "${2:-}" ]] || fail 'Ссылка на обновление изменилась. Выполните проверку заново.'
if [[ "$latest" == "$old" ]]; then printf '%s\n' 'Уже установлена последняя проверенная версия.'; exit 0; fi
git merge-base --is-ancestor "$old" "$latest" || fail 'История изменилась. Автоматическое слияние запрещено.'
if (($# == 0)); then
  git diff --stat "$old" "$latest"
  printf '%s\n' "Проверьте изменения: https://github.com/SanRels/site_dot/compare/$old...$latest" \
    "Если доверяете этой версии, выполните: ./update.sh --apply $latest"
  exit 0
fi
node scripts/preflight.mjs update
clean
[[ "$(git rev-parse HEAD)" == "$old" && "$(git symbolic-ref --short HEAD)" == "$branch" ]] || fail 'Текущая версия изменилась. Повторите проверку.'
git merge --no-overwrite-ignore --ff-only --no-edit "$latest" ||
  fail 'Не удалось применить версию. Проверьте состояние Git; пользовательские данные не удалялись.'
printf '%s\n' "Было: $old. Установлено: $latest." 'Для запуска проверенной версии выполните ./start.sh.'
