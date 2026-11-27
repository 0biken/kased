# Kased Codegeist checklist

**Category** Apps for Software Teams  
**Target submission** December 20, 2026  
**Official deadline** December 22, 2026 at 9 p.m. Lagos time. [Codegeist rules](https://codegeist2026.devpost.com/rules)

## Foundation · Nov 27–30

- [x] Prepare copies of the standalone Kase gate engine, policy parser and tests with source provenance.
- [x] Add the Kased Forge manifest, project release page and issue evidence panel.
- [x] Install dependencies and generate the lockfile.
- [ ] Register on Devpost, register Kased in Forge, lint, deploy and install on a development Jira site.
- [ ] Open both modules on the development site and confirm their user permissions, project context and issue context.

## Release workflow · Dec 1–11

- [x] Implement validated imports, release history, project and version scoping, and explicit verification.
- [x] Implement Jira create or link actions and a durable reservation to avoid duplicate create requests.
- [x] Prepare two reproducible QA examples and a converter for Kase reports with reviewed evidence.
- [ ] Verify Jira create, link, permissions, duplicate request handling, and recovery after a lost response on the installed app.
- [ ] Exercise the full judge flow on Jira. The closed issue and a partial audit leave a blocker unresolved. A later completed verification run clears it on the same issue.
- [ ] Add read-only Forge Remote only if a hosted Kase API is ready. Verify signed Forge invocation and installation-to-project authorization. Keep the tested import route for the judges.

## Judging and submission · Dec 12–20

- [ ] Create the production sharing link and install from it on a second Jira site. Publish exact setup steps with required Jira permissions and issue type.
- [ ] Observe a new user installing Kased, locating release evidence, and finding the verification result. Record task time and fix the issues they encounter.
- [ ] Record a public YouTube demo under five minutes. Show a blocked build, one Jira issue with evidence, and the verified result on a later build. Explain how the Forge app uses Jira versions and work items.
- [x] Draft the English Devpost description and judge walkthrough in DEVPOST-DRAFT.md.
- [ ] Assemble the final Devpost entry. Include description, category, Forge explanation, Kase reuse disclosure, installation link, setup steps and demo link.
- [ ] Consider a read-only Rovo evidence agent after the fresh-site install passes. Add a bonus write-up only for the implemented and tested integration.
- [ ] Open the install and video links independently. Submit and save the confirmation.

Judges weigh implementation, design, impact, innovation and presentation equally. Retain the second-site walkthrough, user test observations, and a trace from the failed QA result to the later verified build. [Judging criteria](https://codegeist2026.devpost.com/)
