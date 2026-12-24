# SomosCRM

Our fork of Twenty, the CRM our team runs. These are the terms for what we build on top of Twenty.

## Language

**Workflow manager**:
A person whose role has Twenty's Workflows permission, and so can build, edit and inspect workflows.
_Avoid_: Workflow admin, workflow editor

**Button user**:
A person allowed to start specific workflows from their buttons, and nothing more: they see neither the workflows nor their runs.
_Avoid_: Run-only user, workflow runner, runner

**Workflow button**:
A Workflow manager's offer to let Button users start one workflow on records of one object.
_Avoid_: Workflow trigger, action, command

**Connected**:
Said of a Workflow button that at least one active workflow listens to. Only connected Workflow buttons are offered to Button users.
_Avoid_: Linked, wired, live

**Button press**:
One attempt by a Button user to start a Workflow button on one record, whether it started or was refused, kept as a lasting record of who tried, when, and with what outcome.
_Avoid_: Run, execution, click
