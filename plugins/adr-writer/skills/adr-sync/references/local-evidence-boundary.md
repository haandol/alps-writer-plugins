# Repository-local evidence boundary

Read this file completely when an ADR or its implementation scope involves
infrastructure, deployment, cloud resources, clusters, remote services or IaC
(Infrastructure as Code), or when a verification step might authenticate or
contact a remote system.

`/adr-sync` verifies the repository's implementation of an ADR, not the deployed
environment. Staying repository-local keeps a sync safe to run anywhere and its
verdict reproducible; live-state assurance belongs to a separate operational audit
with its own authorization and safety rules.

## What counts as evidence

Infrastructure evidence is code evidence: IaC source (Terraform, CDK,
CloudFormation, Pulumi); deployment and policy manifests (Kubernetes, Helm, IAM,
network, encryption); repository-local configuration, generated templates,
schemas, and committed plans or snapshots; unit, policy, validation and snapshot
tests; and deterministic output of a command known not to authenticate, read
remote state, resolve provider data or contact a remote service. Verify a required
GSI, multi-zone topology, encryption rule, retention policy or role boundary from
IaC and its tests.

## Live access is out of scope

Live or remote infrastructure stays untouched, including read-only access;
existing credentials, an authenticated shell or a read-only command do not widen
the scope. That covers provider APIs, CLIs and consoles; clusters, remote
databases, queues, object stores, secret managers, SaaS administration and
deployment platforms; logging in, assuming a role, discovering credentials, or
inspecting and refreshing remote state; and any deploy, apply, restart, scale or
other remote change.

A product name does not make a command safe: plan, preview, synth, diff and
validation commands can still read a remote backend, resolve provider data or
authenticate. Run one only when its current configuration and flags establish
that it is local-only; otherwise read source and tests and leave the runtime-only
axis unverified.

## Classification and reporting

- **Repository aligned** — repository source, IaC, configuration and tests
  represent the ADR decision and contract.
- **Repository drift** — repository evidence contradicts or omits them.
- **Runtime state unverified** — only remote access could check the deployed
  environment. This is not ADR drift and does not weaken repository alignment.

IaC alone does not show deployed state, and an observed runtime difference is not
grounds to rewrite an ADR or call code drift. Deployment presence is not a Status
prerequisite, and an unverified runtime claim does not demote an ADR.

In the report, list the repository evidence inspected, state
`Live environment access: not performed — outside adr-sync scope`, record each
runtime-only claim as `[Runtime state unverified]`, and use `In Sync` only for
ADR ↔ repository alignment.
