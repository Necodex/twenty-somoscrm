# Object permissions for button objects are admin setup, not enforced by the App

Only Workflow managers should edit Workflow buttons, and Button users should not read Button presses. A Twenty App cannot set object permissions on roles, and Twenty's default Member role can read and edit every object. So restricting both objects is done by an admin in role settings, following the App's README. If an admin skips it, any Member can rename, deactivate or retarget Workflow buttons and read Button presses. We accept that: Members still cannot connect workflows (that needs the Workflows permission), and the App alone writes Button presses, which it declares itself.

## Considered Options

- **Hide buttons last edited by someone without the Workflows permission.** Rejected: an extra rule that needs the App to read other people's roles, which was not verified, and it only limits the damage.
- **Manage Workflow buttons only through an App screen whose routes check the Workflows permission.** Rejected: it drops creating buttons in the normal Twenty UI and adds a screen to build and maintain. Button press reads would still need admin setup.
