#!/usr/bin/env bash
# Sanity checks before deploying. Run from filed/ directory.

set -e

red() { printf "\033[31m%s\033[0m\n" "$1"; }
green() { printf "\033[32m%s\033[0m\n" "$1"; }
yellow() { printf "\033[33m%s\033[0m\n" "$1"; }

echo "Filed — pre-deploy checks"
echo "---"

# .env.local must NOT be tracked by git.
if git ls-files --error-unmatch .env.local 2>/dev/null; then
  red "FAIL: .env.local is tracked by git. Run: git rm --cached .env.local"
  exit 1
else
  green "OK: .env.local is not tracked."
fi

# Convex generated files must not be tracked.
if git ls-files --error-unmatch convex/_generated 2>/dev/null | head -1 | grep -q .; then
  yellow "WARN: convex/_generated is tracked. Vercel will regenerate; consider ignoring."
fi

# Typecheck.
if npx tsc --noEmit; then
  green "OK: typecheck passes."
else
  red "FAIL: typecheck."
  exit 1
fi

# Build.
if npm run build > /dev/null 2>&1; then
  green "OK: production build succeeds."
else
  red "FAIL: production build. Run \`npm run build\` to see errors."
  exit 1
fi

echo "---"
green "All checks passed. Ready for: npx vercel --prod"
