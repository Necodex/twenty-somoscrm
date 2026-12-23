# Button workflows are a Twenty App, not a change to Twenty's code

Twenty only lets a person start a workflow manually if their role can also manage every workflow. We need Button users who can start chosen workflows and nothing more. We build this as a Twenty App in the workspace Custom application, because this fork's goal is to stay close to upstream, and the first attempt (PR #1, `feat/run-workflows-permission`) showed what a core change costs: five weeks after it was written, upstream's rewrite of permissions left it with 19 conflicts and a part that could not be ported.

## Considered Options

- **Port PR #1 into our fork.** Rejected: a large, permanent difference from upstream in code they change often.
- **Get it built upstream.** Not pursued for now. PR #1 stays untouched on its branch as a reference.
