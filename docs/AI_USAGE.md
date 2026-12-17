# AI Usage Log

This document records how AI tools were used during development. Entries reflect actual usage. Evidence is retained for each completed activity.

## 1. Code0 development activities

### Activity 1: Repository Structure and Architecture Review
- **Date:** 17 December 2026
- **Task / goal:** Understand the ReserveX repository structure, technology stack, and overall application architecture.
- **Prompt given to Code0:** "Tell me about this repository."
- **What Code0 produced:** CodeZero inspected the working tree, README.md, package.json files, and source directories. It explained the MERN stack, frontend and backend folder structure, database design, authentication flow, and booking concurrency mechanism.
- **What I changed or rejected, and why:** No code changes were requested or made. The response was used for understanding the existing project.
- **How I verified it:** Reviewed the explanation against the repository structure and README.md.
- **Evidence:** `docs/evidence/codezero-activity-1.png`

### Activity 2: Booking Concurrency and Security Review
- **Date:** 17 December 2026
- **Task / goal:** Independently review the booking concurrency implementation and identify potential race conditions, database integrity issues, and weaknesses.
- **Prompt given to Code0:** "Review ReserveX's booking concurrency implementation. Inspect Booking.js, the booking service, database index initialization logic, and concurrency integration tests. Explain how the unique partial multikey index prevents double bookings, how simultaneous requests are handled, how duplicate-key errors are mapped, whether cancellation releases slots, and identify potential issues. Do not modify any files."
- **What Code0 produced:** Inspected the booking model, booking service, server startup logic, and concurrency tests. Confirmed the unique partial multikey index, duplicate-key handling, cancellation behaviour, and database index initialization. Identified potential maintenance improvements involving duplicate-key error handling and booking status enforcement.
- **What I changed or rejected, and why:** No code changes were made. The existing database-level uniqueness mechanism was retained because it already provides atomic protection against concurrent double bookings. The suggested transaction was not considered necessary for the current implementation.
- **How I verified it:** Compared Code0's findings with the source files and the recorded concurrency integration test results.
- **Evidence:** `docs/evidence/codezero-activity-2.png`

### Activity 3: Security Review of ReserveX

- **Task:** Review the application's authentication, authorization, input validation, API security, and AI assistant implementation.
- **Tool:** CodeZero (VS Code extension, connected through OpenRouter).
- **Prompt:** Performed a security review covering password hashing, JWT verification, role-based access, booking ownership, mass assignment, rate limiting, CORS, Helmet, environment variables, and AI assistant permissions.
- **Output:** CodeZero identified potential weaknesses involving JWT lifecycle management, cancellation authorization, booking rate limits, and token storage. It also confirmed several existing protections, including bcrypt password hashing, strict Zod validation, restricted CORS, server-side LLM credentials, and read-only AI tools.
- **Independent verification:** Reviewed the relevant source files and cross-checked the findings. Some findings required qualification: JWT expiration is already handled by `jsonwebtoken`'s default verification behavior, and strict Zod validation protects resource endpoints against the reported mass-assignment issue.
- **Outcome:** The review provided a security checklist and identified areas for further hardening without blindly accepting AI-generated findings.


## 2. Other AI assistance

| Tool | Used for | Notes |
|---|---|---|
| Claude (browser chat, Anthropic) | Generating application source files, debugging based on error logs, and preparing documentation | Files were saved manually, and commands and tests were run locally. |
| CodeZero (via OpenRouter) | Repository exploration and development assistance | Used for repository understanding and code review activities. |
| Groq-hosted LLM (runtime) | Powers the in-app ReserveX AI Assistant | A product feature with read-only tools; cannot directly create or cancel bookings. |

## 3. Verification practices

- Application features were manually tested through the running application and API requests.
- AI-generated code was reviewed and tested rather than accepted solely on the basis of AI claims.
- Booking behaviour was checked for duplicate bookings, overlapping bookings, past bookings, cancellation, and rebooking.
- Secrets and credentials are stored in environment variables and are not committed to the repository.

## 4. Reflection

## 4. Reflection

AI tools were used throughout the development process for exploring the codebase, reviewing implementations, and troubleshooting issues.

Their suggestions were reviewed and tested before being incorporated. This helped identify a few areas for improvement and made the development process more efficient.
