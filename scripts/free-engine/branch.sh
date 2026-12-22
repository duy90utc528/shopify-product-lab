#!/usr/bin/env bash
# This worktree only ever contains a public, data-only branch. No prior files are executed.
set -euo pipefail
: "${RUNNER_TEMP:?}"
repo=duy90utc528/shopify-product-lab
[[ "$GITHUB_REPOSITORY" == "$repo" ]]
dir="$RUNNER_TEMP/onelab-publication"
branch=onelab-daily
case "${1:-}" in
  prepare)
    mkdir "$dir"
    cd "$dir"
    git init -q -b "$branch"
    git remote add origin "https://github.com/$repo.git"
    # A failed connection must never be treated as an empty history.
    head=$(git ls-remote --heads origin "refs/heads/$branch")
    if [[ -n "$head" ]]; then
      git fetch --quiet --depth=1 --no-tags origin "refs/heads/$branch"
      git update-ref "refs/heads/$branch" FETCH_HEAD
      git read-tree HEAD
      git show HEAD:history.json > history.json
    fi
    ;;
  publish)
    [[ "$GITHUB_REF" == refs/heads/main ]]
    cd "$dir"
    if [[ ! -f latest.json ]]; then
      git show HEAD:history.json | cmp - history.json
      echo "Already published. No changes."
      exit 0
    fi
    git add -- README.md history.json latest.json
    git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
      commit -qm "Publish OneLab research for $(TZ=Asia/Ho_Chi_Minh date +%F)"
    # Supply GitHub's short-lived repository token to this push only.
    auth=$(printf 'x-access-token:%s' "${PUBLISH_TOKEN:?}" | base64 -w0)
    echo "::add-mask::$auth"
    unset PUBLISH_TOKEN
    GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0='http.https://github.com/.extraheader' \
      GIT_CONFIG_VALUE_0="AUTHORIZATION: basic $auth" git push origin "HEAD:refs/heads/$branch"
    ;;
  *) exit 2 ;;
esac
