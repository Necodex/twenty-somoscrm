# Workflow buttons

A Twenty App that lets Button users start chosen workflows without the Workflows permission. Terms are defined in the repo's `GLOSSARY.md`; decisions are in `docs/adr/`.

- A Workflow manager creates a **Workflow button** in the Twenty UI: a name, an optional description, the object it appears on (Person, Opportunity or Task) and whether it is active.
- Admins give roles the **Use workflow buttons** permission. Roles with full settings access count as having it.
- On any record page, or with records selected in a table, the pinned **Run workflow** command opens the side panel with the active, connected Workflow buttons for that object. A Button user picks one, confirms, and sees "<button> started" or why the press was refused.
- A press on several records sends one event per record, so each listening workflow runs once per record. A record named twice counts once. A press on more than 50 records is refused. So is a press naming any record the Button user cannot read: a button never reaches further than the person pressing it.
- A request naming more than 500 record ids is not a press: the route rejects it with a 400 and saves nothing, so nobody can flood Button presses. Between 51 and 500 records the press is refused as over the cap and saved, one Button press per record.
- Every press, started or refused, is saved as a **Button press**: the Workflow button, the record, who pressed, when, the outcome and the refusal reason. Only the app can create, edit or delete Button presses, whatever a person's role.

## Connecting a workflow to a Workflow button

1. Open the Workflow button and copy its id from the record URL.
2. In a visual-editor workflow, choose the **Workflow button pressed** trigger and add a filter: `workflowButtonId` is the id you copied.
3. Activate the workflow.

A Workflow button is **connected** while at least one active workflow listens to it this way. Only connected buttons are offered to Button users, and a press on a button that is not connected is refused and saved with the reason "Not connected". Both checks read the workflows live, using the Custom application's role; Button users never get the Workflows permission. The button's **Connection** field shows "Connected" or "Not connected" so Workflow managers can spot unfinished setups. It is updated whenever a Button user opens the list of Workflow buttons, so it can lag behind until then.

The trigger gives the workflow steps three values: `workflowButtonId`, `recordId` (the record the button was pressed on) and `presserWorkspaceMemberId` (who pressed it). Every active workflow listening to the same button runs on each press.

**Private workflows are not supported as listeners.** The app cannot see workflows marked private, so a private workflow never makes a button connected: if only private workflows listen to a button, the button is not offered and presses are refused. A private workflow listening to a button that another, non-private workflow connects still runs on every press.

**What "started" means.** The side panel says "started" once the app has sent the Workflow button pressed event. Twenty does not report whether a workflow run began, so a run that fails shows in the workflow's run history, not to the Button user.

## Workflow managers vouch for connected workflows

A workflow started from a Workflow button runs with its creator's permissions, not the permissions of the person who pressed the button. A Workflow manager who connects a workflow to a Workflow button vouches for what that workflow does for every Button user.

## Install and deploy

The app installs as the workspace **Custom application**, the app that holds everything built in the Twenty UI. Requires Node 24.5 or later and Yarn 4.

```bash
cd workflow-buttons
yarn install
yarn twenty auth login --url https://<your-twenty-host> --name <remote>
```

The Custom application's id is different in every workspace, so the build reads it from `WORKFLOW_BUTTONS_APPLICATION_ID` and fails when it is missing. Read it with any admin session or API key:

```graphql
# POST https://<your-twenty-host>/metadata
query { currentWorkspace { workspaceCustomApplication { universalIdentifier } } }
```

Then check the plan and apply:

```bash
export WORKFLOW_BUTTONS_APPLICATION_ID=<universalIdentifier>
yarn twenty app plan --remote <remote>    # expect additions and changes, 0 to destroy
yarn twenty app apply --remote <remote>
```

- **Never pass `--prune`.** It deletes everything in the Custom application that is not in this folder, including all workflows, objects and views built in the UI.
- Production is deployed by hand with the commands above, never from CI.
- Applying replaces the Custom application's name and its package list. Workflow Code steps built in the UI use that list, so `package.json` carries the Custom application's default dependencies and `frontComponentSharedDependencies`. When upgrading Twenty, compare them with `packages/twenty-server/src/engine/core-modules/application/application-package/constants/workspace-custom-application-dependencies/package.json` and copy any change.
- The Custom application cannot be uninstalled. To remove a piece of this app, delete it in the UI.

## Admin setup

A Twenty App cannot set object permissions on roles, and the default Member role can read and edit every object. After installing, an admin sets this up in **Settings > Roles** (see ADR 0003):

1. **Use workflow buttons is off for every role after install.** Turn it on for each role whose people should use Workflow buttons. Roles with full settings access already have it.
2. **Limit Workflow button edits to Workflow managers.** For every role without the Workflows permission, open its object permissions and set **Workflow buttons** to read only: no create, edit or delete. Button users still need to read them.
3. **Hide Button presses from everyone but Workflow managers and admins.** For every role without the Workflows permission, set **Button presses** to no access. Presses are still saved for those roles.

If step 2 is skipped, any Member can rename, deactivate or retarget Workflow buttons. They still cannot connect workflows, which needs the Workflows permission. If step 3 is skipped, any Member can read who pressed what. Nobody can fake or erase a Button press either way, except a Workflow manager through a workflow Code step, which runs as the Custom application.

## Development

```bash
yarn typecheck
yarn lint
yarn test:unit
yarn test          # integration tests against a test workspace
```

The integration tests apply the app to the workspace at `TWENTY_API_URL` (default `http://localhost:2021`, the instance started by `yarn twenty local start --test`) as its Custom application, then call the deployed routes as the seeded users. They use the local `twenty` CLI unless `TWENTY_CLI` points elsewhere. The Custom application cannot be uninstalled, so tests delete the records, workflows and roles they create. Never point them at a workspace you care about.
