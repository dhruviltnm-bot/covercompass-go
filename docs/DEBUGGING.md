# Debugging the Deployed Environment

The single reference for investigating problems in a **running** dev or prod deployment. For
first-time provisioning see `dev-account-setup.md`/`prod-account-setup.md`; for the deploy
mechanics themselves see `app-deployment.md`; for day-to-day Terraform operations see
`runbook.md`. This document assumes all of that is already done and something needs troubleshooting.

Every command below defaults to **dev** (`--profile relentless-dev`, cluster
`relentless-ai-platform-dev`). Swap in `relentless-prod`/`relentless-ai-platform-prod` for prod —
**but note prod does not exist yet** (no separate prod AWS account has been created, see
`prod-account-setup.md`); every prod reference here is forward-looking, for the day it does.

---

## 1. Resource name reference

Keep this open — almost every command below needs one of these names, and getting one wrong
(wrong namespace, wrong cluster name) is the single most common source of confusing "it's not
there" results.

| Thing | Dev value | Notes |
|---|---|---|
| AWS account | `042743438718` | dev only; prod is a separate, not-yet-created account |
| AWS CLI profile | `relentless-dev` | SSO-based, see §2 |
| AWS region | `eu-west-2` (London) | same in both environments |
| EKS cluster name | `relentless-ai-platform-dev` | prod: `relentless-ai-platform-prod` |
| EKS node group | `app` | CPU-only, `t3.small` dev / `t3.medium` prod |
| Kubernetes namespace | `relentless` | **hardcoded contract** — IRSA trust policies are scoped to this exact name, see §9 |
| Helm release name | `relentless-backend` | |
| Kubernetes Deployment/Service/ServiceAccount | `relentless-backend` | from the chart's fullname template |
| Migration Job | `relentless-backend-migrate-<helm-revision>` | one per `helm install`/`upgrade`, never deleted automatically |
| RDS instance identifier | `relentless-ai-platform-dev` | Postgres, `db.t4g.micro` dev / `db.t4g.medium` prod |
| RDS Secrets Manager secret | `relentless-ai-platform-dev-db-credentials` | holds `username`/`password`/`host`/`port`/`dbname`/`database_url` |
| S3 documents bucket | `relentless-ai-platform-documents-dev` | |
| ECR repository | `relentless-ai-platform-backend` | `IMMUTABLE` tags — see §12 |
| Cognito User Pool | via `terraform output cognito_user_pool_id` | no fixed human name, look up the ID |
| Cognito Pre-Token-Generation Lambda | `relentless-ai-platform-dev-cognito-pretoken` | populates `custom:role`/`custom:company_id` claims |
| Backend IAM role (IRSA) | `relentless-ai-platform-dev-backend` | |
| LB Controller IAM role (IRSA) | `relentless-ai-platform-dev-lb-controller` | |
| GitHub Actions IAM role | via `terraform output github_actions_role_arn` | used by `cd.yml`'s OIDC login |
| Redis (ElastiCache) | **off by default** (`enable_redis=false`) | nothing in the app uses it yet — skip Redis debugging unless someone has explicitly enabled it |
| Terraform state bucket | `relentless-ai-platform-tfstate-dev` | separate from every other resource above; see `runbook.md` |

**Public endpoint (dev, HTTP only, no TLS/domain yet):**

```
http://k8s-relentle-relentle-88e21c66a5-128751192.eu-west-2.elb.amazonaws.com
```

This changes if the Ingress/ALB is ever recreated — get the current value with:

```bash
kubectl get ingress -n relentless relentless-backend \
  -o jsonpath='{.status.loadBalancer.ingress[0].hostname}'
```

- Swagger UI: `/docs` · ReDoc: `/redoc` · OpenAPI schema: `/openapi.json` · API: `/api/v1/...`
- Health: `/api/v1/health` (always 200 if the process is up) · `/api/v1/live` (identical) ·
  `/api/v1/ready` (503 if the DB is unreachable — the only readiness dependency currently checked)

---

## 2. Connecting from a local terminal

One-time tools: `aws` CLI v2, `kubectl`, `helm`, `jq`. Every session:

```bash
# 1. Authenticate (SSO — no static keys). Expires after a few hours; re-run if commands
#    suddenly start failing with an auth/expired-token error.
aws sso login --profile relentless-dev
aws sts get-caller-identity --profile relentless-dev   # confirm: account 042743438718

# 2. Point kubectl at the cluster (also printed by `terraform output -raw update_kubeconfig_command`)
aws eks update-kubeconfig --region eu-west-2 --name relentless-ai-platform-dev --profile relentless-dev

# 3. Confirm you're actually looking at the right cluster/context before running anything destructive
kubectl config current-context
kubectl get nodes
```

If `kubectl get nodes`/`get pods` ever throws `the server has asked for the client to provide
credentials`: the IAM identity you're using has never been granted Kubernetes RBAC access — EKS's
access-entry system grants nobody access by default, not even the cluster creator, without
`enable_cluster_creator_admin_permissions = true` (already set in `modules/eks`, but only covers
whoever ran `terraform apply`; a teammate's IAM identity needs its own `aws_eks_access_entry`, see
§9).

`terraform` commands (state inspection, `plan`, outputs) are run from
`infrastructure/terraform/environments/dev/` — see `runbook.md` for the full everyday-command list.

---

## 3. First response — is it actually down?

A fast top-to-bottom triage before digging into any one layer:

```bash
# 1. Is the endpoint reachable at all?
curl -sw '\n%{http_code}\n' http://<alb-host>/api/v1/health
curl -sw '\n%{http_code}\n' http://<alb-host>/api/v1/ready    # also checks the DB

# 2. Are the pods actually running?
kubectl get pods -n relentless -o wide

# 3. Any recent events (crashes, scheduling failures, probe failures)?
kubectl get events -n relentless --sort-by='.lastTimestamp' | tail -30

# 4. Is the node itself healthy?
kubectl get nodes -o wide

# 5. Is the ALB/target group healthy at the AWS layer (see §7)?
kubectl get ingress -n relentless relentless-backend

# 6. Anything look unusual in the last few minutes of app logs?
kubectl logs -n relentless deploy/relentless-backend --tail=100
```

That covers ~90% of "is it up" questions in one pass. The sections below go deep on each layer
once you know roughly where the problem is.

---

## 4. Kubernetes debugging

### Pods

```bash
kubectl get pods -n relentless                       # quick status
kubectl get pods -n relentless -o wide                # + node, pod IP
kubectl describe pod -n relentless <pod-name>          # events, container statuses, exit codes
kubectl logs -n relentless <pod-name>                  # current container's logs
kubectl logs -n relentless <pod-name> --previous       # logs from the crashed instance before a restart
kubectl logs -n relentless deploy/relentless-backend   # logs by Deployment (resolves to the current pod)
kubectl logs -n relentless deploy/relentless-backend -f              # follow/tail live
kubectl logs -n relentless deploy/relentless-backend --since=15m     # only recent lines
kubectl exec -it -n relentless deploy/relentless-backend -- /bin/bash   # shell into the running container
```

Because logs are only stdout captured by the kubelet (see §6 — no log aggregation is wired up
yet), **a pod's logs vanish once the pod is deleted/recreated**. If you're investigating something
that just happened, capture `kubectl logs` output to a file immediately, before doing anything
that might trigger a restart (including a `helm upgrade`).

### Deployments / ReplicaSets / rollouts

```bash
kubectl get deploy -n relentless
kubectl describe deploy -n relentless relentless-backend
kubectl get rs -n relentless                                   # ReplicaSet history
kubectl rollout status -n relentless deploy/relentless-backend  # blocks until rollout finishes/fails
kubectl rollout history -n relentless deploy/relentless-backend
kubectl rollout undo -n relentless deploy/relentless-backend    # roll back to the previous ReplicaSet
```

### Services / Endpoints

```bash
kubectl get svc -n relentless
kubectl describe svc -n relentless relentless-backend
kubectl get endpoints -n relentless relentless-backend   # empty = no pod currently matches the Service's selector/is Ready
```

An empty `endpoints` list with a `Running` pod almost always means the pod is failing its
**readiness probe** (`/api/v1/ready` returning non-200) — Kubernetes removes not-Ready pods from
Service routing, so the Service silently has nowhere to send traffic even though `kubectl get
pods` shows something running.

### Ingress / ALB

```bash
kubectl get ingress -n relentless
kubectl describe ingress -n relentless relentless-backend   # events show ALB provisioning progress/errors
```

`ADDRESS` populates ~1-2 minutes after the ALB finishes provisioning. If it never populates, or
`describe` shows `FailedDeployModel`/`AccessDenied` events, that's the AWS Load Balancer Controller
failing — check its own pod's logs, not this app's:

```bash
kubectl get pods -n kube-system -l app.kubernetes.io/name=aws-load-balancer-controller
kubectl logs -n kube-system -l app.kubernetes.io/name=aws-load-balancer-controller --tail=100
```

A `FailedDeployModel ... AccessDenied` here means the controller's IAM policy is missing an
action — this has happened before (`ec2:GetSecurityGroupsForVpc`,
`elasticloadbalancing:DescribeListenerAttributes` were both missing at one point). Diff
`infrastructure/terraform/modules/irsa_roles/policies/aws_load_balancer_controller_policy.json`
against the upstream `kubernetes-sigs/aws-load-balancer-controller` `docs/install/iam_policy.json`
and re-apply via Terraform — **never edit the IAM policy directly in the AWS Console**, it drifts
from Terraform state the moment you do.

### Jobs (the Alembic migration hook)

```bash
kubectl get jobs -n relentless
kubectl logs -n relentless job/relentless-backend-migrate-<N>   # <N> = the Helm revision number
kubectl describe job -n relentless relentless-backend-migrate-<N>
```

A stuck/failed migration Job blocks `helm install`/`upgrade` from ever creating or updating the
Deployment (it's a pre-install/pre-upgrade hook — see §12). If its pod is `ImagePullBackOff`, fix
that first (§4 Pods / §12), then `helm uninstall -n relentless relentless-backend` and re-run
`helm install` — a failed release blocks a retry under the same name.

### Events (cluster-wide, most recent first)

```bash
kubectl get events -n relentless --sort-by='.lastTimestamp'
kubectl get events -A --sort-by='.lastTimestamp' | tail -50   # across every namespace, e.g. to see kube-system/controller issues
```

### Config / Secrets (as Kubernetes objects — not the source of truth, see §11)

```bash
kubectl get configmap -n relentless relentless-backend-config -o yaml
kubectl get secret -n relentless relentless-backend-secret -o yaml   # values are base64, not encrypted — decode with `| base64 -d`
kubectl get sa -n relentless relentless-backend -o yaml               # confirm eks.amazonaws.com/role-arn is set and correct — see §9
```

### Common pod-state issues (specific to this app)

| Symptom | Cause | Fix |
|---|---|---|
| `ImagePullBackOff`, event says `no match for platform in manifest` | Image was built on an Apple Silicon/arm64 host without `--platform linux/amd64` — the node group is amd64-only | Rebuild with `docker buildx build --platform linux/amd64 ...`, push a **new** tag (see §12, tags are immutable) |
| `ImagePullBackOff`, image otherwise looks fine | `values-secrets.yaml`'s `image.repository` wrong/missing, or the `image.tag` you passed was never actually pushed | `aws ecr describe-images --repository-name relentless-ai-platform-backend --profile relentless-dev` to confirm what's actually in ECR |
| Pod `Running`, `/api/v1/ready` → 500/503 | Usually a stale/wrong `DATABASE_URL`, or the migration Job hasn't finished yet | `kubectl logs -n relentless deploy/relentless-backend`; re-run `scripts/generate-helm-secrets.sh` if the DB secret rotated |
| Pod `Running` but Service has no Endpoints | Readiness probe failing (see Services above) | Check the same DB-connectivity causes as the row above |
| `helm upgrade` "succeeds" but the running pod's behaviour didn't change | A ConfigMap/Secret-only change with no image tag change didn't trigger a pod restart | Should self-heal — the chart's `checksum/config`/`checksum/secret` pod-template annotations force a rollout on any values change (fixed 2026-07-28); if you're on an older chart revision without this, `kubectl rollout restart -n relentless deploy/relentless-backend` |
| AWS SDK calls from inside the pod fail with `AccessDenied` (S3, Bedrock, SES, Cognito, Secrets Manager) | Almost always the namespace/ServiceAccount-name IRSA mismatch — see §9 | `kubectl get sa -n relentless relentless-backend -o yaml`, confirm `eks.amazonaws.com/role-arn` matches `terraform output -raw backend_irsa_role_arn` exactly |
| `helm install` fails with `cluster unreachable` / DNS lookup failure | Stale local kubeconfig, usually after an EKS cluster destroy/recreate (new endpoint) | Re-run `aws eks update-kubeconfig ...` (§2) |

---

## 5. Application-level debugging

### Health/readiness semantics

- `GET /api/v1/health` and `/api/v1/live` — always `200` if the process is up. No dependency
  checks. Used for Kubernetes' liveness probe (`initialDelaySeconds: 10`, `periodSeconds: 15`).
- `GET /api/v1/ready` — `200` only if the database is reachable (`check_database_connection()`),
  otherwise `503`. Used for the readiness probe (`initialDelaySeconds: 5`, `periodSeconds: 10`).
  **Redis is deliberately not checked here** — nothing in the app uses Redis yet, so it isn't a
  readiness dependency (would otherwise mark pods unready for a resource nothing depends on).

These are the *only* unauthenticated routes in the API — everything else needs a bearer token.

### Reading logs

Logs are structured (`structlog`), rendered as JSON in `dev`/`prod` (`LOG_FORMAT=json`, for
CloudWatch-style querying) and human-readable console output locally. Every log line carries a
`request_id` (from `RequestContextMiddleware`) for correlating a single request's log lines:

```bash
kubectl logs -n relentless deploy/relentless-backend --tail=200 | jq -r 'select(.request_id == "<id>")'
kubectl logs -n relentless deploy/relentless-backend -f | jq .          # pretty-print live JSON logs
```

**Known gap, worth knowing about explicitly**: there is currently no log aggregation layer
(Fluent Bit/Container Insights/CloudWatch Logs) wired into the EKS cluster, and EKS control-plane
logging (`cluster_enabled_log_types`) is not enabled either. `kubectl logs` is the *only* place
application logs exist, and they're lost the moment a pod is deleted/restarted. If you need to
investigate something after the fact, or need real production observability, adding a Fluent
Bit/Fluent Bit-for-CloudWatch DaemonSet (or the EKS "Container Insights" add-on) is the natural
next step — not yet built, see `PROGRESS.md`/`app-deployment.md`'s "What's next".

### Minting a token to exercise the API directly

```bash
# Local (JWT_VERIFIER=local only) — not valid against the real deployed API
make token ROLE=super_admin

# Against the real deployed dev API (Cognito-backed) — see testing-dev-environment.md in full
curl -X POST http://<alb-host>/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "<super-admin-email>", "password": "<password>"}'
```

### Exec'ing into a live pod (e.g. to run a one-off script)

The bootstrap script for creating the first Super Admin (no API path exists for that — every
user-creation endpoint requires an already-authenticated admin) runs this way, using the pod's own
IRSA-derived AWS access (no VPN/VPC access needed from a laptop):

```bash
kubectl exec -n relentless deploy/relentless-backend -- \
  python -m app.scripts.bootstrap_super_admin \
  --email you@example.com --password 'StrongPassw0rd!' --full-name "Your Name"
```

Safe to re-run (no-op if the email already exists) — but it does **not** currently backfill a
`cognito_sub`-less row from an earlier failed attempt; delete both the `users` row and the Cognito
user with that email and re-run if that happens.

### Application-layer troubleshooting table

| Symptom | Likely cause |
|---|---|
| `POST /auth/login` → 401 | Wrong password, or the user was never actually provisioned in Cognito — check `aws cognito-idp admin-get-user --user-pool-id <pool-id> --username <email> --profile relentless-dev` |
| Login succeeds (200) but `GET /me`/other authenticated calls → 404/401 | The user's `users.cognito_sub` doesn't match the token's `sub` — a real bug existed here (fixed 2026-07-28, see `PROGRESS.md` "Cognito Identity-Resolution Bug") where rows created before the fix have no linked `cognito_sub`. Delete and recreate the user (both the `users` row and the Cognito user), or re-invite. |
| `GET /me` → 401 "User account is not active" | `users.status != active` — re-checked fresh against the DB on every request (not cached at token-issue time), so a deactivation takes effect on the very next call |
| Any endpoint → 403 | Wrong role for that endpoint — check required roles in `docs/architecture/openapi-phase1.yaml` or the router's `require_role(...)` dependency |
| Real Cognito login fails with "Authentication token is missing required claims" | `custom:role`/`custom:company_id` weren't set at user-creation time — this exact bug existed and was fixed 2026-07-28; if it recurs, check `CognitoAuthProvider.provision_user`'s `UserAttributes` |
| `POST /companies` doesn't send an invitation email | Expected in Phase 1 — no email provider path is wired to that flow yet; the raw `admin_invitation_token` comes back directly in the API response instead |
| SES `send_email` fails with `MessageRejected` | SES sandbox mode — both sender AND recipient must be verified until AWS grants production access (Console → SES → Account dashboard → "Request production access") |
| Bedrock `InvokeModel` fails with `AccessDeniedException` | Model access not granted in the Bedrock console (separate from IAM) — Console → Bedrock → Model access |
| AI review always returns a stub/placeholder response for the self-hosted provider | Expected — `SELF_HOSTED_AI_ENDPOINT` is unset (no self-hosted inference server is deployed yet), so `SelfHostedProviderClient` deterministically stubs its response |

---

## 6. Database debugging

RDS is **not publicly reachable** (`publicly_accessible = false`) — its security group only
allows inbound Postgres from the EKS node security group. There is no bastion host or VPN;
reaching the database from a laptop requires either `kubectl exec` into a pod already inside the
cluster/VPC, or a temporary `kubectl port-forward`-style tunnel (see below).

### Is RDS itself healthy?

```bash
aws rds describe-db-instances --db-instance-identifier relentless-ai-platform-dev \
  --profile relentless-dev --query "DBInstances[0].DBInstanceStatus"   # expect: "available"

aws rds describe-db-instances --db-instance-identifier relentless-ai-platform-dev \
  --profile relentless-dev --query "DBInstances[0].{Endpoint:Endpoint.Address,Port:Endpoint.Port,MultiAZ:MultiAZ,Storage:AllocatedStorage}"
```

### Getting the current connection string

Never hand-type it — read it from Secrets Manager (this is exactly what
`scripts/generate-helm-secrets.sh` and `cd.yml` both do):

```bash
DB_SECRET_ARN=$(cd infrastructure/terraform/environments/dev && terraform output -raw db_secret_arn)
aws secretsmanager get-secret-value --secret-id "$DB_SECRET_ARN" --profile relentless-dev \
  --query SecretString --output text | jq .
# → { "username", "password", "host", "port", "dbname", "database_url" }
```

### Connecting to Postgres directly

From inside the cluster (has network access; no local Postgres client needed if you exec into the
app pod, which already has `asyncpg`/the app installed, but not necessarily a `psql` binary — the
runtime image is `python:3.11-slim` and doesn't include `postgresql-client`):

```bash
# Easiest: run a throwaway pod in the same namespace with a psql client, connect using
# host/port/user/password from the Secrets Manager JSON above
kubectl run -n relentless psql-debug --rm -it --restart=Never --image=postgres:16-alpine -- \
  psql "postgresql://<username>:<password>@<host>:5432/<dbname>"
```

Or from a laptop, tunnel through a pod already in the cluster:

```bash
kubectl port-forward -n relentless deploy/relentless-backend 5433:5432   # only if the pod's network policy/namespace allows same-node egress — usually simpler to use the throwaway pod above instead, since the app pod itself isn't a proxy to RDS
```

(In practice, the `kubectl run` throwaway-pod approach above is simpler and more reliable than
trying to tunnel via the app pod, since the app pod isn't listening on the Postgres port itself.)

### Checking migration state

```bash
# From inside a pod/psql session
SELECT version_num FROM alembic_version;

# Compare against what the codebase expects
cd backend && poetry run alembic current       # requires DATABASE_URL pointed at the same DB
cd backend && poetry run alembic history        # full chain of revisions
```

The Helm chart's migration Job (`alembic upgrade head`) re-runs on every `helm install`/`upgrade`
as a pre-install/pre-upgrade hook — it's a no-op if the DB is already current. If a deploy's
migration step failed, `kubectl logs -n relentless job/relentless-backend-migrate-<N>` shows
exactly which revision failed and why (same failure modes as running `alembic upgrade head`
locally — see `docs/development/LOCAL_TESTING.md`).

### Rotating the DB password

See `runbook.md` §"Rotating the database password" for the full Terraform-side procedure
(`terraform taint module.rds.random_password.master && terraform apply`). After rotating, you
**must** also re-run `scripts/generate-helm-secrets.sh dev relentless-dev` and `helm upgrade` (or
wait for the next `cd.yml` run) — a rotated Secrets Manager value does not propagate to already-
running pods on its own; only a fresh `helm upgrade` (which regenerates the Kubernetes Secret and
triggers a rollout via the checksum annotation, see §12) picks it up.

### Common connection errors

| Symptom | Cause |
|---|---|
| Connection times out (no rejection) | Security group issue — you're connecting from somewhere that isn't the EKS node security group (e.g. directly from a laptop over the internet); use the `kubectl run` approach above instead |
| `password authentication failed` | Stale credential — someone rotated the password via Terraform but `values-secrets.yaml`/the running pod's Secret weren't regenerated; re-run `generate-helm-secrets.sh` + `helm upgrade` |
| `database "..." does not exist` | Wrong `dbname` — double check you copied the full JSON blob from Secrets Manager, not a stale/partial value |
| `/api/v1/ready` returns 503 with logs showing a DB connection error, but RDS itself shows `available` | Usually the migration Job hasn't completed yet on a fresh install, or `DATABASE_URL`'s host/port is stale after an RDS failover (Multi-AZ, prod only) — re-check the Secrets Manager value and re-`helm upgrade` if it changed |

---

## 7. Background workers, queues, and scheduled jobs

**There is no separate worker process, task queue, or scheduler in this deployment.** Per
`CLAUDE.md`'s Phase 1/2 scope, all asynchronous work (AI Orchestration's `run_ai_analysis`,
Notification's email dispatch) runs via **FastAPI `BackgroundTasks`** — in-process, inside the
same pod and same Python process that serves HTTP requests, not a Postgres-backed job queue (that's
explicitly Phase 2) and not Celery/SQS/Redis-backed anything. Debugging "background work" is
therefore identical to debugging the main app pod (§4/§5) — there is no separate deployment,
namespace, or log stream to look at.

Things worth knowing when something async seems stuck or inconsistent:

- **No retry/backoff mechanism** beyond what `AI Orchestration`'s own `POST /ai-reviews/{id}/retry`
  endpoint provides manually. A `BackgroundTasks`-scheduled coroutine that raises is not retried —
  check the app pod's logs for the exception, not a separate worker's.
- **A real timing/race issue was found and fixed** in `scripts/smoke_test.py`: over a real socket
  (unlike FastAPI's in-process ASGI test client, which blocks until background tasks finish before
  returning the response), there's a genuine short window between "response received" and "the
  background task has actually committed its DB writes." If you're testing a flow that depends on
  a background task's result (e.g. an AI review appearing right after upload), **poll briefly**
  rather than assuming it's instant — see `smoke_test.py`'s `_poll_ai_reviews`/`_poll_notifications`
  for the pattern.
- **The one Kubernetes Job in this deployment is the Alembic migration hook** (§4/§6) — it is not
  a recurring/scheduled job, it runs once per Helm install/upgrade and then sits `Completed`
  (deliberately not auto-deleted — `hook-delete-policy: before-hook-creation` only cleans up a
  *stale* Job from a previous failed attempt, right before a new one is created).
- **The self-hosted AI inference server does not exist yet** — `SelfHostedProviderClient` returns
  a deterministic stub whenever `SELF_HOSTED_AI_ENDPOINT` is unset (always true today). If AI
  Orchestration output looks suspiciously canned/repetitive, check which provider was actually
  routed to (`ai_reviews.provider` / the routing decision's `classification_snapshot`) before
  assuming Bedrock itself is broken.
- If Phase 2's real job queue is ever built, this section needs a rewrite — check `PROGRESS.md`'s
  "Current Phase"/§12 before assuming this description is still accurate.

---

## 8. EKS cluster / node troubleshooting

```bash
kubectl get nodes -o wide                                   # expect: 1 node (dev) / 2+ (prod), all Ready
kubectl describe node <node-name>                            # capacity, allocatable, conditions, recent events
kubectl top nodes                                             # requires metrics-server — not installed by this repo's Terraform; expect an error unless someone's added it separately
kubectl get pods -A -o wide --field-selector spec.nodeName=<node-name>   # everything scheduled on one node
```

```bash
# AWS-side view of the node group (EC2 Auto Scaling Group underneath it)
aws eks describe-nodegroup --cluster-name relentless-ai-platform-dev --nodegroup-name app \
  --profile relentless-dev --query "nodegroup.{Status:status,Desired:scalingConfig.desiredSize,Health:health}"

# EKS cluster status itself
aws eks describe-cluster --name relentless-ai-platform-dev --profile relentless-dev \
  --query "cluster.{Status:status,Version:version,Endpoint:endpoint}"
```

| Symptom | Cause |
|---|---|
| `kubectl get nodes` shows nothing / times out | kubeconfig stale or cluster genuinely unreachable — re-run `aws eks update-kubeconfig` (§2); if that also fails, check `aws eks describe-cluster` status |
| Node `NotReady` | Check `kubectl describe node` conditions/events first; underlying EC2 instance issue is visible via `aws ec2 describe-instance-status` using the node's instance ID (`kubectl get node -o wide` shows the internal IP, cross-reference in EC2 console) |
| Pod stuck `Pending`, event says insufficient CPU/memory | Node group is undersized for current load — dev's single `t3.small` has limited headroom; check `kubectl describe node` "Allocated resources", consider bumping `node_desired_size`/`node_instance_type` in `terraform.tfvars` (see `runbook.md` "Changing an existing resource's size") |
| Pod stuck `Pending`, event mentions taints/affinity | Unlikely in this setup — no custom taints are applied by this repo's Terraform; check for a manually-applied taint (`kubectl describe node` "Taints") |
| `terraform apply` hangs ~10-15 min on the EKS cluster/node group | Normal — EKS control planes take that long to provision; not a hang unless it exceeds ~20 minutes |

Node instance types and counts differ by environment — see `environments.md`'s full dev-vs-prod
table (`t3.small`/min 1/max 2/desired 1 dev vs. `t3.medium`/min 2/max 4/desired 2 prod).

---

## 9. IRSA / IAM troubleshooting (the namespace/ServiceAccount contract)

This is the single most common "why does AWS say AccessDenied" root cause in this stack, so it
gets its own section. IRSA (IAM Roles for Service Accounts) lets the backend pod assume a real IAM
role with no static AWS keys — but the entire mechanism hinges on an **exact string match**
between the Kubernetes ServiceAccount and the IAM role's trust policy:

```
system:serviceaccount:<namespace>:<service-account-name>
```

For this repo that's always `system:serviceaccount:relentless:relentless-backend` — set in
`modules/irsa_roles`'s trust policy (Terraform side) and must match
`serviceAccount.name: relentless-backend` (chart `values.yaml`) **and** the Helm release being
installed with `-n relentless` (CLI flag, not a values field — see `values.yaml`'s own comment on
why namespace is deliberately not a chart value).

Get either side wrong and **the pod starts up fine** — IRSA failures only surface the first time
the app actually calls an AWS API (S3 upload, Bedrock invoke, SES send, Cognito admin call,
Secrets Manager read), as a generic `AccessDenied`-style error with no hint that the ServiceAccount
is the actual cause.

```bash
# Confirm the ServiceAccount's role-arn annotation
kubectl get sa -n relentless relentless-backend -o jsonpath='{.metadata.annotations.eks\.amazonaws\.com/role-arn}'

# Compare against the Terraform-side truth
cd infrastructure/terraform/environments/dev && terraform output -raw backend_irsa_role_arn

# Inspect the IAM role's trust policy directly
aws iam get-role --role-name relentless-ai-platform-dev-backend --profile relentless-dev \
  --query 'Role.AssumeRolePolicyDocument' | jq .

# Inspect what permissions the role actually grants
aws iam list-role-policies --role-name relentless-ai-platform-dev-backend --profile relentless-dev
aws iam get-role-policy --role-name relentless-ai-platform-dev-backend \
  --policy-name relentless-ai-platform-dev-backend --profile relentless-dev --query 'PolicyDocument' | jq .
```

To confirm a pod is actually assuming the role correctly (not just annotated correctly), exec in
and check the injected env vars/token, or just try an AWS call:

```bash
kubectl exec -n relentless deploy/relentless-backend -- env | grep AWS_ROLE_ARN
kubectl exec -n relentless deploy/relentless-backend -- python -c \
  "import boto3; print(boto3.client('sts').get_caller_identity())"
```

The `sts.get_caller_identity()` output's `Arn` should show the assumed role
(`.../relentless-ai-platform-dev-backend/...`), not the node's own instance role — if it shows the
node's role instead, the ServiceAccount annotation isn't being picked up (check the EKS Pod
Identity webhook is running: `kubectl get pods -n kube-system -l app=pod-identity-webhook` or
similar, though this is provisioned automatically by `enable_irsa = true` and rarely breaks on its
own).

The GitHub Actions role has an analogous, separate gotcha: `eks:DescribeCluster` IAM permission
alone lets `aws eks update-kubeconfig` succeed, but grants **zero** Kubernetes RBAC — a dedicated
`aws_eks_access_entry` + `aws_eks_access_policy_association` (in `environments/dev/main.tf`,
scoped to the `relentless` namespace, `AmazonEKSEditPolicy`) is what actually lets `cd.yml`'s
`helm upgrade` succeed at the Kubernetes layer. If a new CI role or teammate IAM identity ever
needs `kubectl`/`helm` access and only gets IAM-level `Unauthorized` errors, this access-entry step
is almost certainly the missing piece — see `modules/eks`'s
`enable_cluster_creator_admin_permissions` comment for the same root issue applied to human
operators instead of CI.

---

## 10. Debugging from the AWS Console

Everything above has a Console equivalent — useful when you don't have local AWS CLI access set
up, or want a visual view of state. All of these are in the `042743438718` account,
`eu-west-2` (London) region unless noted:

| What | Where in the Console |
|---|---|
| EKS cluster / node group / add-ons | EKS → Clusters → `relentless-ai-platform-dev` |
| Kubernetes workloads (pods/logs/events) | EKS Console's own "Resources" tab can show pods/deployments read-only (requires the viewing IAM principal to also have Kubernetes RBAC access, same access-entry mechanism as §9) — otherwise `kubectl` remains the primary tool, the Console is not a full substitute |
| Load Balancers (ALB) | EC2 → Load Balancers — find by the DNS name from `kubectl get ingress`, or filter by tag `elbv2.k8s.aws/cluster: relentless-ai-platform-dev` |
| Target Groups + health checks | EC2 → Target Groups — select the ALB's target group, "Targets" tab shows per-pod-IP health check status/reason (mirrors `alb.ingress.kubernetes.io/healthcheck-path` = `/api/v1/ready`) |
| VPC / subnets / route tables / NAT gateways | VPC → Your VPCs — named `relentless-ai-platform-dev`; check subnet tags (`kubernetes.io/role/elb` etc.) if the LB Controller can't find a subnet |
| Security groups | EC2 → Security Groups — named `relentless-ai-platform-dev-rds`/`-redis`, plus EKS's own node security group |
| RDS instance | RDS → Databases → `relentless-ai-platform-dev` — status, metrics (CPU/connections/storage), automated backups, "Modify" for in-place changes (prefer doing this via Terraform instead, to avoid drift) |
| ElastiCache (Redis) | ElastiCache → Redis clusters — **only relevant if `enable_redis=true`**, off by default |
| S3 documents bucket | S3 → `relentless-ai-platform-documents-dev` |
| ECR repository | ECR → Repositories → `relentless-ai-platform-backend` — image list, tags, vulnerability scan results (`scan_on_push` is enabled) |
| Cognito User Pool | Cognito → User pools — find the ID via `terraform output cognito_user_pool_id`; Users tab, App integration tab (client ID/secret), and the Pre-Token-Generation Lambda trigger under "User pool properties" |
| Cognito Pre-Token-Generation Lambda | Lambda → Functions → `relentless-ai-platform-dev-cognito-pretoken` — its own CloudWatch Logs group is the one piece of this stack that *does* have log aggregation already (Lambda auto-creates `/aws/lambda/<function-name>`) |
| SES sending identity | SES → Identities — verification status, sandbox/production access request |
| Bedrock model access | Bedrock → Model access — per-model approval, separate from any IAM policy |
| Secrets Manager | Secrets Manager → Secrets → `relentless-ai-platform-dev-db-credentials` — "Retrieve secret value" to view (never edit directly here; it's Terraform-managed, edits would drift) |
| IAM roles | IAM → Roles → search `relentless-ai-platform-dev` — backend, lb-controller, github-actions roles all show up here; "Trust relationships" tab is the IRSA `sub` condition from §9 |
| CloudWatch Logs | **Only the Cognito Lambda has a log group today** (see above) — no application/EKS log group exists yet, see §5's "known gap" |
| CloudWatch Dashboards/Alarms | **None configured yet** — see §13 |
| GitHub OIDC provider | IAM → Identity providers — `token.actions.githubusercontent.com`, used by `cd.yml`'s `configure-aws-credentials` step |
| Terraform state | S3 → `relentless-ai-platform-tfstate-dev` — inspect only, never edit directly; use `terraform state show`/`terraform import` etc. |

---

## 11. Updating secrets or configuration values safely

**Never** `kubectl edit configmap`/`kubectl edit secret` directly, and **never** edit a Secrets
Manager value or IAM policy directly in the Console. Both drift silently from Terraform/Helm state
the moment you do, and the next `terraform apply`/`helm upgrade` either fights your manual change
or (worse) looks like a no-op while the running state has actually diverged.

### Changing a non-secret config value (e.g. `BEDROCK_MODEL_ID`, CORS origins)

1. Edit `infrastructure/helm/relentless-backend/values.yaml` (or pass `--set env.xxx=...` for a
   one-off), commit if it's a permanent change.
2. `helm upgrade -n relentless relentless-backend infrastructure/helm/relentless-backend -f
   infrastructure/helm/relentless-backend/values-secrets.yaml --set image.tag=<current-sha>`.
3. The chart's `checksum/config` pod-template annotation (§4) forces a rollout automatically —
   confirm with `kubectl rollout status -n relentless deploy/relentless-backend`.

### Changing an actual secret (the DB connection string)

1. Rotate at the source (Terraform, Secrets Manager) — see `runbook.md`'s "Rotating the database
   password", or if it's some other AWS-side secret, whatever its own Terraform module manages.
2. Regenerate the Helm values file from the new Terraform outputs — **never hand-type a secret
   value**: `scripts/generate-helm-secrets.sh dev relentless-dev`.
3. `helm upgrade` (same command as above) — again, the checksum annotation handles the rollout.
4. Verify: `kubectl exec -n relentless deploy/relentless-backend -- env | grep -c DATABASE_URL`
   won't show the value (it's a Secret, correctly not echoed by `env` filters like this, but
   confirms the var exists) — better, just confirm `/api/v1/ready` returns 200 post-rollout.

### Changing an AWS-level setting (new IAM permission, new Cognito attribute, RDS sizing, etc.)

Always through Terraform, always `terraform plan` first, always applied deliberately (this is
explicitly **not** part of what `cd.yml` automates — see `app-deployment.md`'s automation-scope
table). Follow `runbook.md`'s "Changing an existing resource's size" for the `~` vs `-/+` plan-
output distinction, especially before touching anything RDS/Redis-related (a `-/+` there means
data loss risk).

### A GitHub Actions repository Variable needs to change (e.g. after a Terraform apply changes an ARN)

Settings → Secrets and variables → Actions → **Variables** tab (not Secrets — none of these are
sensitive, see `app-deployment.md`'s table for the full list: `AWS_ROLE_ARN`,
`ECR_REPOSITORY_URL`, `BACKEND_IRSA_ROLE_ARN`, `COGNITO_USER_POOL_ID`, `COGNITO_APP_CLIENT_ID`,
`S3_DOCUMENTS_BUCKET`, `SES_SENDER_EMAIL`, `DB_SECRET_ARN`). Update the value, no code change or
redeploy needed — the next `cd.yml` run picks it up automatically.

---

## 12. Deploying code changes and verifying success

### Automated path (the normal one — merge to `main`)

`cd.yml` runs automatically on every push to `main` (or manual `workflow_dispatch`): builds
`linux/amd64`, SHA-tagged, pushes to ECR, `helm upgrade --install`s to `relentless` with
`ingress.enabled=true`, then blocks on `kubectl rollout status ... --timeout=120s` as its own
smoke check. Watch it live:

```bash
gh run list --workflow=cd.yml --limit 5
gh run watch <run-id>          # or just watch in the Actions tab
```

If the workflow itself succeeds, the rollout is already verified server-side (that's what its
final step does) — but it's still worth an independent check:

```bash
kubectl get deploy -n relentless relentless-backend -o jsonpath='{.spec.template.spec.containers[0].image}'
# confirm the tag matches the commit SHA that triggered the run

curl http://<alb-host>/api/v1/health
curl http://<alb-host>/api/v1/ready
```

**What `cd.yml` does NOT do** (see `app-deployment.md`'s full automation-scope table): it never
runs `terraform plan`/`apply` — a Terraform-level change (new IAM policy, new module, a new EKS
access entry) always needs a manual `terraform apply` first, same as any Terraform change made
during initial provisioning. It also only targets dev — there's no prod job yet.

### Manual path (one-off/emergency redeploys, or before CD existed)

```bash
cd backend
ECR_URL=$(cd ../infrastructure/terraform/environments/dev && terraform output -raw ecr_repository_url)
SHA=$(git rev-parse --short HEAD)
docker buildx build --platform linux/amd64 -t "${ECR_URL}:${SHA}" --push .
cd ..
helm upgrade -n relentless relentless-backend infrastructure/helm/relentless-backend \
  -f infrastructure/helm/relentless-backend/values-secrets.yaml \
  --set image.tag="${SHA}" \
  --timeout 5m
kubectl rollout status -n relentless deploy/relentless-backend --timeout=120s
```

Two easy-to-hit gotchas, both already documented in `app-deployment.md`:

- **ECR tags are immutable** — re-pushing the same tag (including re-running with an unchanged git
  SHA) fails with `image tag '...' already exists ... cannot be overwritten`. If nothing changed
  code-wise, skip the build/push and just re-run `helm upgrade` with the existing tag.
- **zsh variable-colon parsing** — always brace `${ECR_URL}:${SHA}`, never `$ECR_URL:$SHA` (the
  unbraced form is parsed as a history-modifier and silently mangles the tag).

### Rolling back

```bash
# Kubernetes-level rollback (fast, but the OLD image must still be pullable from ECR —
# tag-immutability means it always will be, nothing ever gets overwritten)
kubectl rollout undo -n relentless deploy/relentless-backend
kubectl rollout status -n relentless deploy/relentless-backend

# Or, explicitly redeploy a known-good previous SHA via Helm
helm upgrade -n relentless relentless-backend infrastructure/helm/relentless-backend \
  -f infrastructure/helm/relentless-backend/values-secrets.yaml \
  --set image.tag="<previous-good-sha>" --timeout 5m
```

**Database migrations do not automatically roll back** — `kubectl rollout undo`/an older image tag
does not undo an Alembic migration that already ran. If the bad deploy included a schema change,
rolling the app back without also handling the migration can leave the old code pointed at a newer
schema. Check `alembic history`/`alembic current` (§6) before assuming a rollback alone fixes
things.

---

## 13. Health checks, monitoring, and current observability gaps

**Honest current state**: this deployment has no dashboards, alarms, or aggregated logging today.
Everything in this document is "pull," not "push" — you have to go looking, nothing proactively
tells you something's wrong. Worth stating plainly so it isn't mistaken for an oversight in this
guide specifically:

| Capability | Status |
|---|---|
| Liveness/readiness probes | ✅ Configured (`/api/v1/live`, `/api/v1/ready`), Kubernetes acts on them (restarts/removes-from-Service) |
| Application logs | ⚠️ `kubectl logs` only — no aggregation, lost on pod restart (§5) |
| EKS control-plane logs (`cluster_enabled_log_types`) | ❌ Not enabled |
| Metrics (`kubectl top`, CPU/memory) | ❌ No `metrics-server` installed |
| CloudWatch dashboards/alarms | ❌ None configured |
| Uptime/synthetic monitoring of the public endpoint | ❌ None |
| Docker image `HEALTHCHECK` | ✅ Present in the Dockerfile itself (`curl`-equivalent against `/api/v1/health` every 30s) — informational at the Docker layer only, not what Kubernetes actually acts on (that's the liveness/readiness probes above) |
| ECR vulnerability scanning | ✅ `scan_on_push = true` — check ECR Console's per-image "Scan results" tab |
| RDS automated backups | ✅ `backup_retention_period` (see `environments.md` for dev/prod values), point-in-time recovery available via the standard RDS restore flow |

**Recommended next steps if/when real production monitoring is needed** (not built, flagging for
awareness — do not build ahead of being asked, per `CLAUDE.md` §12): a Fluent Bit DaemonSet (or the
EKS "Container Insights" managed add-on) shipping pod logs + metrics to CloudWatch; a CloudWatch
Alarm on RDS `FreeStorageSpace`/`CPUUtilization` and on the ALB target group's unhealthy-host count;
`cluster_enabled_log_types = ["api", "audit", "authenticator"]` on the EKS module for control-plane
visibility; a synthetic canary (CloudWatch Synthetics or a scheduled GitHub Action) hitting
`/api/v1/ready` from outside the VPC.

### What "fully healthy" looks like, end to end

```bash
kubectl get nodes                                        # 1+ node, Ready
kubectl get pods -n relentless                            # relentless-backend-xxx  1/1  Running
kubectl get jobs -n relentless                             # migrate job(s), Completed
kubectl get ingress -n relentless relentless-backend       # ADDRESS populated
curl -s http://<alb-host>/api/v1/health   # {"status":"ok"}
curl -s http://<alb-host>/api/v1/ready    # {"status":"ok","database":"reachable"}
```

If all six of those are true and someone's still reporting a problem, it's very likely an
application-logic/authorization issue (§5's table), not an infrastructure one.

---

## 14. Recommended troubleshooting workflow

A decision path for "something's wrong" reports, roughly ordered by how often each cause actually
turns out to be it in this codebase's history so far:

1. **Confirm the report** — hit `/api/v1/health` and `/api/v1/ready` yourself (§3) before
   investigating anything. A surprising number of "the API is down" reports are actually "I have
   the wrong/stale ALB hostname" (§1) or a 401/403 being misread as an outage (§5).
2. **Check pods and recent events** (§4) — `kubectl get pods -n relentless`, `kubectl get events`.
   Anything not `Running`/`1/1` narrows it immediately (ImagePullBackOff → image/build issue;
   CrashLoopBackOff → check logs for a startup exception; Pending → node capacity, §8).
3. **Check the app's own logs** (§5) for the specific request/error — remember they're ephemeral,
   grab them before doing anything that restarts the pod.
4. **If it's an AWS API call failing (`AccessDenied`, timeouts to RDS/S3/etc.)** — go straight to
   §9 (IRSA) or §6 (DB security group) rather than assuming the AWS service itself is down; in
   this stack's history so far, every such failure has been a permissions/network-boundary
   misconfiguration, never an actual AWS outage.
5. **If it's a public-endpoint-only problem** (pods look healthy, DB looks healthy, but the ALB
   URL doesn't respond) — check the Ingress/Target Group health (§4/§10); this is where a readiness
   probe silently failing shows up as "the pod is Running but traffic never reaches it."
6. **If nothing above explains it and a recent deploy is the prime suspect** — `kubectl rollout
   history`, compare the current image tag against what was last known-good, and consider `kubectl
   rollout undo` (§12) while you investigate further, rather than debugging live under continued
   user impact.
7. **Write down what you found** — if it's a new failure mode not already in this document's
   tables, add it here (and to `PROGRESS.md` if it's a real bug fix) so the next person doesn't
   re-derive it from scratch.

---

## 15. Quick command index

Everything above, flattened into one block for copy-paste convenience:

```bash
# --- Auth / connect ---
aws sso login --profile relentless-dev
aws eks update-kubeconfig --region eu-west-2 --name relentless-ai-platform-dev --profile relentless-dev

# --- Triage ---
kubectl get pods -n relentless -o wide
kubectl get events -n relentless --sort-by='.lastTimestamp'
kubectl get nodes -o wide
kubectl get ingress -n relentless relentless-backend
curl -sw '\n%{http_code}\n' http://<alb-host>/api/v1/ready

# --- Logs ---
kubectl logs -n relentless deploy/relentless-backend --tail=200
kubectl logs -n relentless deploy/relentless-backend -f
kubectl logs -n relentless deploy/relentless-backend --previous
kubectl logs -n relentless job/relentless-backend-migrate-<N>

# --- Deep dive ---
kubectl describe pod -n relentless <pod-name>
kubectl exec -it -n relentless deploy/relentless-backend -- /bin/bash
kubectl get sa -n relentless relentless-backend -o yaml
kubectl get endpoints -n relentless relentless-backend

# --- Rollouts ---
kubectl rollout status -n relentless deploy/relentless-backend
kubectl rollout history -n relentless deploy/relentless-backend
kubectl rollout undo -n relentless deploy/relentless-backend

# --- AWS-side ---
aws rds describe-db-instances --db-instance-identifier relentless-ai-platform-dev --profile relentless-dev
aws ecr describe-images --repository-name relentless-ai-platform-backend --profile relentless-dev
aws iam get-role --role-name relentless-ai-platform-dev-backend --profile relentless-dev
aws secretsmanager get-secret-value --secret-id <db_secret_arn> --profile relentless-dev

# --- Terraform (from infrastructure/terraform/environments/dev/) ---
terraform output
terraform plan
```

---

*Update this document whenever a new real failure mode is discovered and fixed — it should stay a
living reflection of what actually breaks in this stack, not a generic Kubernetes tutorial. See
`CLAUDE.md`'s workflow §6 for when to also update `PROGRESS.md`.*
