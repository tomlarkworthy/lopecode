#!/bin/sh
# dev-tool.sh <bun|node> <path in lopecode-dev> [args]: runs a pre-commit hook's tool from the lopecode-dev
# checkout this repository is a submodule of. An argument that starts with @dev/ is a path in lopecode-dev.
#
# Found from git's common dir (<lopecode-dev>/.git/modules/<repo>), so it also works from a git worktree of
# this repository, wherever the worktree is. Until 2026-12-18 each hook ran `../tools/…` and passed
# (exit 0) when that was missing, so a commit from a worktree outside lopecode-dev skipped every check
# without a word: 7 NEW preflight findings went unseen on Feeling_of_Computing.html that day.
#
# A clone that is not a submodule of lopecode-dev skips the hook, as before, and says so on stderr.
# Inside lopecode-dev a missing tool fails the hook. The same file is in lopecode and lopebooks.
common=$(git rev-parse --path-format=absolute --git-common-dir) || exit 1
case "$common" in
  */.git/modules/*) dev=${common%%/.git/modules/*} ;;
  *) echo "dev-tool: $(basename "$PWD") is not a submodule of lopecode-dev; $2 skipped" >&2; exit 0 ;;
esac
run=$1 tool=$2
shift 2
[ -f "$dev/$tool" ] || { echo "dev-tool: $dev/$tool is missing" >&2; exit 1; }
n=$#
while [ "$n" -gt 0 ]; do
  a=$1
  shift
  case $a in @dev/*) a="$dev/${a#@dev/}" ;; esac
  set -- "$@" "$a"
  n=$((n - 1))
done
exec "$run" "$dev/$tool" "$@"
