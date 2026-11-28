#!/bin/sh
# Instala o hook de pre-commit do gitleaks em .git/hooks.
# Não usa core.hooksPath para não desligar os hooks do Graphify, que também ficam em .git/hooks.
set -e
RAIZ="$(git rev-parse --show-toplevel)"
cp "$RAIZ/scripts/hooks/pre-commit" "$RAIZ/.git/hooks/pre-commit"
chmod +x "$RAIZ/.git/hooks/pre-commit"
echo "pre-commit do gitleaks instalado."
