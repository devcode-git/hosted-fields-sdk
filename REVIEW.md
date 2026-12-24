# Reviewing a pull request

What a review of a pull request in this repository reads before its first comment, and what it
leaves alone. GitHub Copilot's automatic review reads this file.

## Before the first comment

- Read the pull request description.
- Read [`AGENTS.md`](AGENTS.md) and [`docs/releasing.md`](docs/releasing.md), the checklist "In the
  pull request" included. They hold this repository's rules, and this file repeats none of them. A
  diff that breaks one is a finding: name the rule or the section in the comment.

## What not to raise

- **Anything the pull request's own checks already fail it for.** The jobs in
  [`.github/workflows/build_and_publish.yaml`](.github/workflows/build_and_publish.yaml) run those
  checks. That includes a rule `AGENTS.md` describes as enforced by the build. What those jobs do
  not check stays open to review.

## Adding a rule to this file

A rule is written here only when something backs it: a document of this repository, its lint or CI
configuration, or a kind that recurs in its pull requests. A rule that a document or the
configuration already states is pointed at, not written again. A preference that has no backing is
proposed in a pull request and added only if the reviewers of that pull request accept it.

That rule, and how the automatic review is set, is a decision record: "A review rule needs backing,
and the automatic review's settings are recorded with their reasons". It is kept where the other
decision records are: see "Further reading" in [`AGENTS.md`](AGENTS.md).
