
cd ~/BzyBees

cat > AGENTS.md <<'EOF'
# BzyBees Project Rules

## Product
Build BzyBees from scratch as a multi-service delivery platform
initially targeting Coimbatore and Tiruppur, India.

Planned services:
- Parcel delivery
- Food delivery
- Grocery delivery
- Civil and construction supplies
- Room shifting

The provisional MVP is Parcel + Food. Confirm business requirements
before implementing service-specific workflows.

## Engineering
- Read docs/PRD.md and relevant skills before starting tasks.
- Inspect the repository before making changes.
- Use a maintainable, modular architecture.
- Prefer TypeScript and strict type checking.
- Build responsive, accessible interfaces.
- Validate inputs on the server.
- Add tests for critical business logic and security.
- Never claim tests passed unless they were actually run.

## Security
- Never commit secrets, credentials, tokens, or .env files.
- Enforce authentication and authorization on the server.
- Never trust client-supplied prices, roles, payment status, or order status.
- Protect customer data and private partner documents.
- Never disable security controls merely to pass tests.

## AI Agent Workflow
- Read relevant files before editing.
- Explain the plan before major changes.
- Make small, reversible changes.
- Separate facts, assumptions, and recommendations.
- Do not invent prices, reviews, customer metrics, or delivery guarantees.
- Ask before destructive operations, paid services, financial actions,
  or production deployment.

## Quality and Git
- Verify changes with appropriate tests and builds.
- Document setup and environment configuration.
- Review git status and diffs before committing.
- Never force-push or rewrite shared history without approval.
- Do not commit node_modules, build output, or secrets.

## Current Stage
This is a greenfield project. Start with planning and foundation.
Do not generate the entire application in one step.
Wait for approval at each major milestone.
EOF

wc -c AGENTS.md
