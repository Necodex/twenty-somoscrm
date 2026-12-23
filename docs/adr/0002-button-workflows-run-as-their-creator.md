# A button workflow runs with its creator's permissions, not the presser's

Twenty refuses manual workflow runs to anyone without the Workflows permission, so the App starts button workflows through an app event instead. An app-event run acts as the workflow's creator (or the app for app-owned workflows), never as the person who pressed the button. We accept this: the Workflow manager who exposes a workflow as a button vouches for what it does, and the Button user only chooses when it runs and with which inputs.

## Consequences

- The presser is passed in the event data, so the workflow can record or use who pressed.
- Before sending the event, the App reads every record the button acts on with the presser's own access and refuses if any is unreadable. Otherwise a Button user could make the workflow act on records they cannot see.
