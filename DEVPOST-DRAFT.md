# Kased Devpost draft

## Project description

Kased helps software teams answer whether a particular build is ready to release. Inside Jira, a release manager can see an audit verdict, its tested revision, and the findings still blocking the release. Developers can open a linked Jira issue to read the evidence and see whether a later run verified their fix.

A Jira issue can be closed before the fix has been tested. Kased keeps the blocker visible until a complete later audit explicitly verifies it on a different build. Teams can also see the original result and coverage in the release history.

## How we built it

Kased uses Forge to provide a Jira project page, an issue evidence panel, permission checks, and storage. The project page connects imported QA evidence to Jira versions and work items. Audit history is tracked per release, and findings use stable fingerprints so repeated audits can refer to the same issue.

The original Kase repository provides the release gate, policy parser, and their tests, which we copied into this project. The Forge interface, report import, Jira linking, release history, and demo fixtures were built for Codegeist. The integrated workflow reads Kase's recorded verdict from imported reports.

## Judge walkthrough

1. Install the app in Jira and create a software project with a release version.
2. Open Kased releases, select a version and import the checkout-before fixture. Open a Jira issue from the blocker.
3. Open the issue's Kased evidence panel. If it isn't shown, click **View app actions** (the app button below the issue title) and choose **Kased evidence**. Close the issue in Jira and confirm the release blocker remains visible.
4. Import the checkout-after fixture into the same version. Open the same Jira issue and confirm that the later build shows verified evidence.

The fixture generator runs two small QA tests against before and after implementations. These fixtures demonstrate the product workflow using example projects.

## Submission assets still to add

- Category — Apps for Software Teams
- Production Forge installation link tested on a second Jira site
- Public YouTube demo under five minutes
- Final setup and permission instructions
- Screenshots and judge test materials
- Optional bonus write-up once the qualifying feature is tested
