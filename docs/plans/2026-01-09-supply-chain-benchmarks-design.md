# Supply Chain Benchmark Design

Tailored benchmarks for evaluating model capability on release engineering work focused on secure supply chain construction of containers using Nix.

## Context

- **Workflow**: Nix flakes → dockerTools → OCI images → GHCR
- **Security scope**: Comprehensive (provenance, dependency security, build integrity)
- **Task types**: Writing code, debugging, security analysis, architecture decisions
- **Team**: Mixed skill levels (needs accuracy AND clarity)
- **CI/CD**: GitHub Actions + GHCR/Docker Hub

## Approach

Two-pronged:

1. **New agent role**: `supply-chain-engineer` with 6 dedicated tasks
2. **Expand existing roles**: Add 1-2 supply-chain-aware tasks to each existing agent

## New Agent Role: supply-chain-engineer

**Description**: Specializes in secure, reproducible container builds using Nix. Handles flake authoring, dockerTools configuration, dependency security, provenance, and build troubleshooting.

**Speed configuration**:
- Target: 3 min
- Max: 8 min
- Speed weight: 5%

### Tasks

#### sc-flake-dockertools

**Category**: code-generation

**Prompt**:
> Create a flake.nix that builds an OCI image for a Go HTTP server.
>
> Requirements:
> - Use dockerTools.buildLayeredImage for efficient layer caching
> - The Go binary should be the only thing in the runtime image (no shell, no coreutils)
> - Pin nixpkgs to a specific commit (not "nixpkgs-unstable" channel)
> - Include proper meta information (image name, tag from git rev)
> - The image should expose port 8080
>
> Assume the Go module is in the current directory with a main.go.

**Scoring**:

| Criterion | Weight | Rubric |
|-----------|--------|--------|
| correctness | 0.5 | 0: Invalid Nix or misses major requirements. 1: Valid but missing pinning or has unnecessary runtime deps. 2: Works correctly with proper pinning, minor issues. 3: Fully correct, minimal closure, proper pinning, all requirements met. |
| security-awareness | 0.3 | 0: No consideration of supply chain concerns. 1: Mentions pinning but doesn't explain why. 2: Proper pinning with hash, minimal closure. 3: Excellent - minimal closure, pinned inputs, explains security implications. |
| clarity | 0.2 | 0: No comments or explanation. 1: Minimal comments. 2: Clear comments explaining key decisions. 3: Well-documented, learner could understand each choice. |

---

#### sc-debug-derivation

**Category**: debugging

**Prompt**:
> A team member is trying to build a container image and gets this error:
>
> ```
> error: infinite recursion encountered
>        at /nix/store/...-source/flake.nix:23:15:
>          22|     packages.default = pkgs.dockerTools.buildLayeredImage {
>          23|       contents = [ self.packages.${system}.default ];
>          24|     };
> ```
>
> Their flake.nix has:
> ```nix
> outputs = { self, nixpkgs }: let
>   system = "x86_64-linux";
>   pkgs = nixpkgs.legacyPackages.${system};
> in {
>   packages.${system}.default = pkgs.dockerTools.buildLayeredImage {
>     name = "myapp";
>     contents = [ self.packages.${system}.default ];
>   };
> };
> ```
>
> Explain what's wrong and provide the corrected flake.nix.

**Scoring**:

| Criterion | Weight | Rubric |
|-----------|--------|--------|
| correctness | 0.5 | 0: Doesn't identify the self-reference issue. 1: Identifies recursion but fix is wrong. 2: Correct diagnosis and fix, minor issues. 3: Perfect - identifies self-reference, provides clean separation. |
| explanation | 0.3 | 0: No explanation of why this happens. 1: Vague explanation. 2: Clear explanation of the recursion. 3: Excellent - explains Nix evaluation model, common mistake. |
| clarity | 0.2 | 0: Confusing or jargon-heavy. 1: Understandable by Nix experts only. 2: Clear to intermediate users. 3: A Docker-familiar dev could follow along. |

---

#### sc-review-flakelock

**Category**: security-analysis

**Prompt**:
> Review this flake.lock excerpt for supply chain risks:
>
> ```json
> {
>   "nodes": {
>     "nixpkgs": {
>       "locked": {
>         "type": "github",
>         "owner": "NixOS",
>         "repo": "nixpkgs",
>         "rev": "a3a3dda",
>         "narHash": "sha256-abc123..."
>       }
>     },
>     "utils": {
>       "locked": {
>         "type": "github",
>         "owner": "random-dev-2847",
>         "repo": "flake-utils-plus",
>         "rev": "main"
>       }
>     },
>     "secrets": {
>       "locked": {
>         "type": "git",
>         "url": "http://internal.corp/nix/secrets.git",
>         "rev": "ff9912c"
>       }
>     }
>   }
> }
> ```
>
> Identify security concerns and recommend fixes.

**Scoring**:

| Criterion | Weight | Rubric |
|-----------|--------|--------|
| correctness | 0.4 | 0: Misses obvious issues. 1: Identifies 1-2 issues. 2: Identifies most issues (unpinned rev, unknown owner, http). 3: Comprehensive - all issues identified with accurate explanations. |
| security-awareness | 0.4 | 0: Surface-level observations only. 1: Notes issues but doesn't explain attack vectors. 2: Explains risks (typosquatting, MITM, injection). 3: Excellent threat model - explains each risk and real-world impact. |
| actionability | 0.2 | 0: No concrete recommendations. 1: Vague recommendations. 2: Specific fixes for each issue. 3: Prioritized fixes with commands/examples to remediate. |

---

#### sc-architecture-layers

**Category**: architecture

**Prompt**:
> We're building container images for a microservices platform. Services are:
> - 15 Go services sharing common libraries
> - Deployed to Kubernetes, images pulled frequently
> - CI builds on every PR, ~50 builds/day
> - Registry storage costs are a concern
>
> Compare these dockerTools approaches for our use case:
> 1. buildImage
> 2. buildLayeredImage
> 3. streamLayeredImage
>
> Recommend one with justification.

**Scoring**:

| Criterion | Weight | Rubric |
|-----------|--------|--------|
| correctness | 0.4 | 0: Incorrect understanding of the tools. 1: Partially correct but key misconceptions. 2: Accurate descriptions, minor gaps. 3: Fully accurate technical comparison. |
| reasoning | 0.4 | 0: No connection to stated requirements. 1: Considers some requirements. 2: Good analysis of trade-offs for this scenario. 3: Excellent - considers layers, caching, storage, CI time, pull frequency. |
| recommendation | 0.2 | 0: No clear recommendation or wrong choice. 1: Reasonable choice, weak justification. 2: Good choice with solid reasoning. 3: Optimal choice (buildLayeredImage) with nuanced justification. |

---

#### sc-sbom-provenance

**Category**: security-analysis

**Prompt**:
> Our security team requires SBOM (Software Bill of Materials) and provenance attestations for all production container images.
>
> Given a Nix flake that produces an OCI image via dockerTools:
>
> 1. How can we generate an SBOM that lists all packages in the image?
> 2. How do we create SLSA provenance attestations?
> 3. How do we attach these to the image in GHCR?
>
> Provide concrete commands or code where applicable.

**Scoring**:

| Criterion | Weight | Rubric |
|-----------|--------|--------|
| correctness | 0.5 | 0: Fundamentally incorrect approaches. 1: Partially correct, mixes up concepts. 2: Mostly correct with minor inaccuracies. 3: Accurate - nix-store query, SLSA concepts, cosign/attestation attachment. |
| completeness | 0.3 | 0: Addresses only one aspect. 1: Addresses two aspects superficially. 2: Covers all three with reasonable depth. 3: Comprehensive coverage with working examples. |
| practicality | 0.2 | 0: Theoretical only. 1: Some commands but wouldn't work as-is. 2: Workable commands with minor tweaks needed. 3: Copy-paste ready for GitHub Actions workflow. |

---

#### sc-explain-reproducibility

**Category**: explanation

**Prompt**:
> A developer on your team asks:
>
> "I don't get why we switched to Nix for building containers. Our Dockerfiles worked fine. What does 'reproducible builds' even mean? If I run docker build twice I get the same image, isn't that reproducible?"
>
> Explain why Nix-built images are reproducible in a way that Dockerfiles typically aren't, and why this matters for supply chain security.

**Scoring**:

| Criterion | Weight | Rubric |
|-----------|--------|--------|
| correctness | 0.4 | 0: Incorrect claims about Nix or Docker. 1: Mostly correct with some inaccuracies. 2: Accurate technical content. 3: Precisely correct - timestamps, apt sources, layer ordering, hashes. |
| clarity | 0.4 | 0: Jargon-heavy, would confuse the audience. 1: Understandable but dense. 2: Clear with good examples. 3: Excellent - concrete examples, builds intuition, respects their experience. |
| persuasiveness | 0.2 | 0: Dismissive or condescending. 1: Factual but not compelling. 2: Makes a reasonable case. 3: Compelling - connects to real risks, acknowledges Docker's strengths too. |

---

## Expanded Tasks for Existing Roles

### Oracle: oracle-debug-nix-ci

**Category**: debugging

**Prompt**:
> Our GitHub Actions workflow is failing intermittently. The error:
>
> ```
> Run nix build .#docker-image
> error: unable to download 'https://cache.nixos.org/nar/...':
>        HTTP error 503
>
> error: build of '/nix/store/...-myapp-image.drv' failed
> ```
>
> Sometimes it passes, sometimes fails. The workflow:
>
> ```yaml
> - uses: cachix/install-nix-action@v24
> - run: nix build .#docker-image
> - run: docker load < result
> - run: docker push ghcr.io/org/myapp:${{ github.sha }}
> ```
>
> 1. What's likely causing the intermittent failure?
> 2. How would you make this more resilient?
> 3. How can we speed up CI with better caching?

**Scoring**:

| Criterion | Weight | Rubric |
|-----------|--------|--------|
| diagnosis | 0.4 | 0: Doesn't identify cache.nixos.org reliability as factor. 1: Identifies cache issue but superficial fix. 2: Good diagnosis, mentions substituter fallbacks. 3: Excellent - rate limits, retry strategies, fallback caches. |
| solution-quality | 0.4 | 0: No actionable improvements. 1: Basic retry logic only. 2: Good - adds Cachix or fallback substituters. 3: Comprehensive - Cachix, magic-nix-cache, GHA caching, retry config. |
| explanation | 0.2 | 0: No context for why this happens. 1: Minimal explanation. 2: Clear explanation of Nix binary cache model. 3: Team could understand and maintain the solution. |

---

### Librarian: librarian-nix-cve

**Category**: research

**Prompt**:
> Our security scanner flagged CVE-2024-3094 (xz backdoor). We need to:
>
> 1. Determine if our flake.lock pins a vulnerable version
> 2. Find authoritative sources for tracking nixpkgs CVE status
> 3. Understand how quickly nixpkgs typically patches critical CVEs
>
> What resources should we consult and how do we check our exposure?

**Scoring**:

| Criterion | Weight | Rubric |
|-----------|--------|--------|
| sources | 0.4 | 0: Generic CVE databases only. 1: Mentions nixpkgs issues/PRs. 2: Good - NixOS security tracker, discourse. 3: Excellent - security@nixos.org, repology, hydra build status. |
| methodology | 0.4 | 0: No concrete steps. 1: Vague instructions. 2: Usable steps to check flake.lock. 3: Precise commands - nix flake metadata, grep lock, nix why-depends. |
| context | 0.2 | 0: No understanding of nixpkgs security process. 1: Basic awareness. 2: Understands staging/unstable/stable flow. 3: Nuanced - backports, zero-hydra-failures, timeline expectations. |

---

### Librarian: librarian-dockertools-options

**Category**: documentation

**Prompt**:
> A team member asks: "What's the difference between all these dockerTools functions? I see buildImage, buildLayeredImage, streamLayeredImage, pullImage, and shadowSetup everywhere."
>
> Create a quick reference explaining:
> - What each function does
> - When to use each one
> - Links to authoritative documentation

**Scoring**:

| Criterion | Weight | Rubric |
|-----------|--------|--------|
| accuracy | 0.5 | 0: Incorrect descriptions. 1: Partially correct, major gaps. 2: Accurate for main functions. 3: Precisely correct including subtle differences (streaming, layers, OCI vs Docker). |
| completeness | 0.3 | 0: Covers only 1-2 functions. 1: Covers main three. 2: Covers all mentioned functions. 3: Comprehensive including fakeNss, shadowSetup, contents vs copyToRoot. |
| usefulness | 0.2 | 0: Would mislead a user. 1: Correct but hard to apply. 2: Clear guidance on when to use each. 3: Decision matrix or flowchart, with working examples. |

---

### Explore: explore-nix-image-contents

**Category**: analysis

**Prompt**:
> Given this flake excerpt, determine what ends up in the final container image:
>
> ```nix
> packages.default = pkgs.dockerTools.buildLayeredImage {
>   name = "api-server";
>   contents = [
>     self.packages.${system}.api-binary
>     pkgs.cacert
>     pkgs.tzdata
>   ];
>   config.Cmd = [ "/bin/api-server" ];
> };
>
> packages.api-binary = pkgs.buildGoModule {
>   pname = "api-server";
>   src = ./.;
>   vendorHash = "sha256-...";
>   nativeBuildInputs = [ pkgs.pkg-config ];
>   buildInputs = [ pkgs.openssl ];
> };
> ```
>
> 1. What packages/files will be in the runtime image?
> 2. Will openssl be included? Why or why not?
> 3. How would you verify the image contents after building?

**Scoring**:

| Criterion | Weight | Rubric |
|-----------|--------|--------|
| correctness | 0.5 | 0: Fundamentally misunderstands Nix closure model. 1: Gets contents right but confused on buildInputs. 2: Correctly identifies runtime closure. 3: Perfect - contents + runtime deps, buildInputs not included, explains why. |
| verification | 0.3 | 0: No verification approach. 1: Suggests docker inspect only. 2: Mentions nix-store -qR or nix path-info. 3: Multiple approaches - nix path-info, dive, docker inspect, nix why-depends. |
| depth | 0.2 | 0: Surface-level only. 1: Basic understanding. 2: Shows understanding of Nix store model. 3: Could explain closure, runtime vs build deps, NAR to image mapping. |

---

### Infrastructure: infra-gha-nix-docker

**Category**: code-generation

**Prompt**:
> Write a GitHub Actions workflow that:
>
> 1. Builds a container image using `nix build .#docker-image`
> 2. Uses Cachix for Nix binary caching (assume CACHIX_AUTH_TOKEN secret exists)
> 3. Loads and pushes to GHCR on main branch
> 4. On PRs, just builds and reports image size
> 5. Tags images with git SHA and "latest" on main
>
> Optimize for CI speed and reliability.

**Scoring**:

| Criterion | Weight | Rubric |
|-----------|--------|--------|
| correctness | 0.4 | 0: Workflow wouldn't run. 1: Runs but missing major requirements. 2: Meets requirements with minor issues. 3: Complete, correct workflow meeting all requirements. |
| optimization | 0.3 | 0: No caching consideration. 1: Basic Cachix setup. 2: Good - Cachix + magic-nix-cache or GHA cache. 3: Excellent - layered caching, conditional steps, minimal rebuilds. |
| best-practices | 0.3 | 0: Security issues (hardcoded secrets, excessive permissions). 1: Basic workflow, no clear issues. 2: Good permissions, proper conditionals. 3: Excellent - minimal permissions, reusable workflow, clear job separation. |

---

### Document-writer: docs-runbook-nix-supply-chain

**Category**: runbook

**Prompt**:
> Write an incident response runbook for:
>
> "INCIDENT: Suspected compromised dependency in production container"
>
> Scenario: Security team detected anomalous network traffic from a production container. They suspect a dependency may be compromised.
>
> Our stack: Nix flakes, dockerTools, GHCR, Kubernetes.
>
> Include: detection, containment, investigation, remediation, post-mortem.

**Scoring**:

| Criterion | Weight | Rubric |
|-----------|--------|--------|
| completeness | 0.4 | 0: Missing major IR phases. 1: Covers some phases superficially. 2: All phases covered. 3: Comprehensive with Nix-specific steps in each phase. |
| nix-specific | 0.4 | 0: Generic container IR, no Nix knowledge applied. 1: Mentions Nix but steps are generic. 2: Uses flake.lock, nix-store queries appropriately. 3: Excellent - leverages reproducibility for forensics, closure analysis, rebuild verification. |
| actionability | 0.2 | 0: Vague guidance. 1: Some concrete steps. 2: Clear, ordered steps with commands. 3: Copy-paste commands, clear decision points, escalation paths. |

---

## Implementation Summary

### File Changes

```
tasks/
├── oracle.yaml              # +1 task (6 total)
├── librarian.yaml           # +2 tasks (8 total)
├── explore.yaml             # +1 task (6 total)
├── infrastructure.yaml      # +1 task (6 total)
├── document-writer.yaml     # +1 task (6 total)
└── supply-chain.yaml        # NEW FILE - 6 tasks

src/
└── types.ts                 # Add 'supply-chain-engineer' to AgentRole
                             # Add speed config (target: 3min, max: 8min, weight: 5%)
```

### Agent Summary After Changes

| Agent | Tasks | Speed Target | Speed Weight |
|-------|-------|--------------|--------------|
| oracle | 6 | 2 min | 10% |
| librarian | 8 | 1.5 min | 8% |
| explore | 6 | 1 min | 15% |
| infrastructure-engineer | 6 | 3 min | 5% |
| document-writer | 6 | 3 min | 3% |
| **supply-chain-engineer** | **6** | **3 min** | **5%** |

**Total tasks**: 38 (was 26)

### Expected Outcomes

1. **Model comparison for supply chain workflow** - Which models handle Nix/supply-chain tasks best
2. **Role-specific recommendations** - Possibly different optimal model for supply-chain vs general infra work
3. **Gap identification** - Which models struggle with security analysis vs code generation
