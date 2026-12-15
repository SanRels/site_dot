# Общие проверки и частное состояние одной копии приложения.
fail() { printf 'Dev Academy: %s\n' "$*" >&2; exit 1; }
[[ "$(uname -s)" == Linux ]] || fail 'Для этого способа запуска нужен Linux.'
((EUID != 0)) || fail 'Запускайте приложение от обычного пользователя без sudo.'
need() { command -v "$1" >/dev/null || fail "Не найдена команда $1. Установите пакет $2 и повторите запуск."; }
need node nodejs
need sha256sum coreutils
need flock util-linux
node -e 'const [major,minor]=process.versions.node.split(".").map(Number); process.exit(major < 24 || (major === 24 && minor < 14) ? 1 : 0)' ||
  fail 'Нужен Node.js 24.14 или новее. Проверьте node -v.'
root="$(pwd -P)"
umask 077
state="${XDG_STATE_HOME:-}"
[[ "$state" == /* ]] || state="$HOME/.local/state"
state="$state/dev-academy"
mkdir -p -- "$state" || fail 'Проверьте доступ к каталогу XDG_STATE_HOME.'
[[ -d "$state" && ! -L "$state" && -O "$state" && "$(stat -c '%a' "$state")" == 700 ]] ||
  fail "Каталог $state должен принадлежать вам и иметь права 700."
key="$(printf '%s' "$root" | sha256sum | cut -d' ' -f1)"
export ACADEMY_CONTROL="$state/$key.json"
export NEXT_TELEMETRY_DISABLED=1
lock() {
  exec 9>"$state/$key.lock"
  flock -n 9
}
