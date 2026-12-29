#!/usr/bin/env bash
# Prints `same=true` when a commit on main has exactly the files its pull
# request had, and CI passed on that pull request's last commit. Any doubt or
# failed request prints `same=false`, so CI runs in full.
# Usage: GITHUB_REPOSITORY=owner/repo ci-already-tested.sh <commit>
api() { gh api "repos/$GITHUB_REPOSITORY/$1" --jq "$2" 2>/dev/null; }

same=false
if head=$(api "commits/$1/pulls" '[.[] | select(.merged_at)][0].head.sha // empty') && [ -n "$head" ] &&
  tested=$(api "git/commits/$head" .tree.sha) && [ -n "$tested" ] &&
  merged=$(api "git/commits/$1" .tree.sha) && [ "$tested" = "$merged" ] &&
  passed=$(api "actions/workflows/ci.yml/runs?head_sha=$head&event=pull_request&status=success" .total_count) &&
  [ "${passed:-0}" -gt 0 ]; then
  same=true
fi
echo "same=$same"
