# Reviewing a pull request

What a review of a pull request in this repository looks for, and what it leaves alone. GitHub
Copilot's automatic review reads this file.

## Before the first comment

- Read the pull request description.
- Read [`AGENTS.md`](AGENTS.md) and [`docs/releasing.md`](docs/releasing.md). They hold this
  repository's rules, and this file repeats none of them. A diff that breaks one is a finding: name
  the rule or the section in the comment.
- When the diff changes what integrators get from the package, hold it to the checklist "In the
  pull request" in `docs/releasing.md`. An item the diff itself leaves open is a finding. An item a
  diff cannot show is asked about once, and not when the description already answers it. The
  checklist's last item, on what a public repository may hold, is for every diff.

## What to look for

- **Who a message is from.** When the diff changes the message handler or anything it compares,
  read the check as code: what exactly is compared with what, and whether the value it allows can
  come from the message itself. Then ask whether it matters which iframe sent the message: one from
  an earlier `setup` and one that loaded late both have the right origin. Raise a message whose
  effect depends on its sender and that the handler acts on without checking it.
- **State from an earlier call.** The SDK keeps its state in the module, one set per page. When the
  diff adds state or changes when it is set or cleared, follow it through what an integration does
  next. A second `setup`, a `reset`, a `get` whose answers come late, twice or not at all, and an
  iframe that loads again are where to start, not the whole list. Raise state a later call finds
  left over, and state that is gone when something that arrives late needs it.
- **Both render modes, with and without each callback.** When the diff changes what `setup`, `get`
  or the message handler do, trace it in `single` and in `multiple` mode, and with each optional
  callback given and left out. `AGENTS.md`, "Gotchas", says how the modes differ. Raise the mode the
  change does not handle and the callback it assumes is there.
- **An option, from the call to the iframe.** When the diff adds or changes an option, a function
  or what a callback receives, follow it from what `setup` or `Field` accepts to the message the
  iframe gets, in each render mode. Raise one the iframe needs and never gets, and one sent in one
  mode only where `AGENTS.md`, "Gotchas", does not say that is intended. An option the SDK uses
  itself, a callback for example, has no message to reach. `AGENTS.md`, rule 4, and the checklist
  say which texts follow the API; raise as well a text about an existing option that the diff makes
  untrue.
- **The failure branch.** For everything the diff adds that can fail (creating an iframe, a load and
  a callback of the integrator's that throws are examples, not the whole list), read what happens
  when it fails and what the next `get` or `setup` finds. A callback that is then never called, and
  an entry left half made for a later call to trip over, are findings: the integrator's page gets no
  other signal.
- **What the package holds and needs.** When the diff changes what decides the package's contents
  or how it loads (in `package.json` the lists of files, entry points and dependencies are
  examples), the build, or what `src/` imports, work out what the published package would now hold
  and what its built files need when they run. Raise a file or a test hook that would ship and
  should not, a module the built files load that `dependencies` does not declare, and an entry
  point `package.json` declares that does not load the way it is declared. These are examples, not
  the limit.
- **A test that cannot fail.** For each test in the diff, check that it fails when the change it
  covers is taken out. The tests stand in for the hosted fields page, and a stand-in that answers
  once, in order and straight away does not cover an answer that is late, repeated or missing, to
  name three. When the change is about one of those, a test that never produces it passes either
  way, and that is a finding.
- **Effects outside this repository.** When the diff changes something `AGENTS.md`, rules 1 and 2,
  names as relied on from outside, or anything else an integration or the hosted fields page
  relies on, say what changed and ask what was checked on the other side, a hosted fields page
  older than the change included, unless the description already says. Do not state what the
  hosted fields page or an integration does unless a file in this repository says it.
- **The workflow, the build or a guard.** When the diff changes one, check that what a step checks
  is what gets published, and read every check for what it does when its own lookup fails or finds
  nothing to read. A check that passes then is a finding, and so is a way for a version to reach
  npm that `docs/releasing.md` does not describe.

## What not to raise

- **Anything the pull request's own checks already fail it for.** The jobs in
  [`.github/workflows/build_and_publish.yaml`](.github/workflows/build_and_publish.yaml) run those
  checks. That includes a rule `AGENTS.md` describes as enforced by the build. What those jobs do
  not check stays open to review.
- **A defect the base branch already has, raised as this pull request's.** Check the base branch
  before raising a defect. One that is there too is not this pull request's doing: mention it once,
  say that it is already on the base branch, and do not ask for it to be fixed here, so it can be
  tracked on its own. The exception is a defect the diff fixes in one place and leaves in another,
  the other render mode among them: that is this pull request's to finish.
- **A scenario an integration cannot produce.** Raise a scenario only when you can name how it is
  reached: the config passed to `setup`, the render mode, the order of the calls, the message and
  whatever else it takes. One the code rules out is not raised. An order of calls the README does
  not show is not ruled out by that: an integration can make it.
- **A claim about tooling you have not checked.** Before stating what a tool does, read the config
  file or the installed version that decides it, and name it in the comment. That goes for lint,
  Babel, npm, a bundler, a browser and any other tool. Without that, leave the claim out.
- **A version bump on a diff that changes nothing integrators get.** `docs/releasing.md`, "How it
  works", says the version bump is what releases the package. A diff that leaves the built files,
  the types and the README as they were is not asked for a bump or an entry in `CHANGES.md`; a
  change to `package.json` that only this repository's own tooling reads is such a diff.
- **A decision already made.** A choice the description states is not raised again unless the code
  shows it to be wrong. Then say what shows it. A breach of the files named under "Before the first
  comment" is not such a choice: stating it in the description does not settle it.
- **One cause, more than once.** One cause gets one comment, at the place the cause is, naming the
  other places it shows.
- **A mismatch with the description, repeated.** Where the diff and the description disagree, say so
  once for the whole pull request and do not repeat it, whether per file, after a later push or in
  any other way.

## After a push that answers a finding

- Review the fix itself for what it leaves or causes. What it now sets or stops setting, and what
  reads that, is where to start, not where to stop.
- When a finding is one instance of a wider gap, raise the whole gap in the same round: every path
  through the change that shares the cause, not only the first one found.

## Adding a rule to this file

A rule is written here only when something backs it: a document of this repository, its lint or CI
configuration, a kind that recurs in this repository's own pull requests, fixes and issues, or a
habit of the automatic review itself that recurs where it has reviewed enough pull requests to show
one. A rule that a document or the configuration already states is pointed at, not written again. A
preference that has no backing is proposed in a pull request and added only if the reviewers of
that pull request accept it.

That rule, and how the automatic review is set, is a decision record: "A review rule needs backing,
and the automatic review's settings are recorded with their reasons". It is kept where the other
decision records are: see "Further reading" in [`AGENTS.md`](AGENTS.md).
