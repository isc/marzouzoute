#!/usr/bin/env bash
# Publie HEAD à la racine de gh-pages : la racine devient la copie exacte du dépôt, si
# bien qu'un fichier retiré de main quitte aussi le site. Seul previews/ est repris de
# gh-pages, tel quel : il appartient à preview.yml et preview-cleanup.yml.
#
#   publier.sh             publie
#   publier.sh --a-blanc   prépare le commit et montre ce qu'il changerait, sans pousser
#
# Le commit se fabrique dans un index à part, sans toucher à la copie de travail.
set -euo pipefail

blanc=${1:-}
hors_site=(.github .gitignore .prettierrc README.md)
sha=$(git rev-parse HEAD)
export GIT_AUTHOR_NAME='github-actions[bot]' GIT_COMMITTER_NAME='github-actions[bot]'
export GIT_AUTHOR_EMAIL='github-actions[bot]@users.noreply.github.com'
export GIT_COMMITTER_EMAIL=$GIT_AUTHOR_EMAIL
index=$(mktemp -d)
trap 'rm -rf "$index"' EXIT
export GIT_INDEX_FILE=$index/index

fichier() { # fichier <chemin> : l'ajoute, avec l'entrée standard pour contenu
  git update-index --add --cacheinfo "100644,$(git hash-object -w --stdin),$1"
}

# Écrit $commit, sur la tête actuelle de gh-pages ($base).
preparer() {
  # La CI a un clone superficiel ; un clone complet, lui, doit le rester.
  local un_seul=()
  [ "$(git rev-parse --is-shallow-repository)" = true ] && un_seul=(--depth=1)
  git fetch --quiet ${un_seul[@]+"${un_seul[@]}"} origin gh-pages
  base=$(git rev-parse FETCH_HEAD)
  git read-tree "$sha"
  git rm -r -f --cached --quiet --ignore-unmatch -- "${hors_site[@]}"
  # Témoin du commit publié, lu par la dernière étape de deploy.yml.
  echo "$sha" | fichier .deploy-sha
  # Sans lui, GitHub Pages passe le site à Jekyll.
  fichier .nojekyll </dev/null
  if git rev-parse --quiet --verify "$base:previews" >/dev/null; then
    git read-tree --prefix=previews/ "$base:previews"
  fi
  commit=$(git commit-tree "$(git write-tree)" -p "$base" -m "deploy: main @ $sha")
}

if [ "$blanc" = --a-blanc ]; then
  preparer
  git diff --stat "$base" "$commit"
  echo "À blanc : $commit, rien n'est poussé"
  exit 0
fi

# La file de deploy.yml sérialise les écritures sur gh-pages, mais rien n'interdit un
# push venu d'ailleurs : on repart alors de la nouvelle tête.
for i in 1 2 3; do
  preparer
  if git push origin "$commit:refs/heads/gh-pages"; then exit 0; fi
  echo "Push refusé (tentative $i)"
  sleep 5
done
echo "::error::Impossible de publier sur gh-pages après 3 tentatives"
exit 1
