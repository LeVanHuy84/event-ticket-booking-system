# docs/01-project-overview/project-scope.md

# Project Scope

## Scope Definition

This project focuses on designing and implementing a backend system for a Concert Ticket Booking Platform.

The implementation prioritizes core booking workflows, flash-sale handling strategies, and operational management APIs.

The system is intentionally scoped to demonstrate backend architecture and engineering decisions within the assignment timeframe.

## API Scope

The implementation focuses on a small but complete backend API surface for the assignment.

### Customer API Scope

- Browse concerts
- View ticket categories, prices, and availability
- Create booking requests
- Apply promotional vouchers during booking
- View booking details and booking status

### Operation API Scope

- Create and publish concert ticket inventory
- View booking records and booking statuses
- Validate ticket availability
- Create voucher campaigns
- Review failed or suspicious bookings
- Manually update booking statuses when operational handling is required

The API contract and example payloads should be documented in Swagger, and the implementation should stay aligned with this scope.

---

# Supported Features

## 1. Customer APIs

### Browse Concerts

Customers can:

- View available concerts
- View ticket categories
- View ticket prices
- View ticket availability

### Create Booking

Customers can:

- Select ticket category
- Reserve ticket quantity
- Apply promotional voucher
- Create booking requests

### Track Booking Status

Customers can:

- View booking details
- Track booking status transitions

Supported booking statuses:

- RECEIVED
- PENDING_PAYMENT
- PAID
- CANCELLED

Expired bookings are automatically transitioned to CANCELLED after timeout (e.g., 15 minutes) rather than exposed as a separate public status.

---

## 2. Operation APIs

Operators and administrators can:

- Create and publish concert ticket inventory
- View booking records and booking statuses
- Validate ticket availability
- Create and manage promotional voucher campaigns
- Review failed or suspicious bookings
- Manually update booking statuses when operational handling is required

Current operational scope intentionally focuses on essential management workflows only.

The current implementation supports:

- Creating concerts
- Publishing ticket inventory
- Creating voucher campaigns with a fixed-scope lifecycle
- Viewing booking information
- Updating booking statuses manually

The following management features are intentionally excluded from scope:

- Updating concert information after publication
- Deleting concerts
- Updating voucher configurations
- Deleting vouchers
- Advanced reporting and analytics

---

## 3. Voucher Handling

The system supports:

- Voucher validation
- Voucher quantity limitation
- Per-user usage limitation
- Voucher usage tracking

Supported voucher type:

- Fixed amount discount

---

## 4. Flash Sale Protection

The system includes strategies for:

- Preventing ticket overselling
- Handling concurrent booking requests
- Preventing duplicate bookings
- Limiting voucher abuse
- Smoothing traffic spikes using asynchronous processing
- Considering idempotency keys or request deduplication strategies for retry-safe booking operations

---

# Out of Scope

The following features are intentionally not implemented in this project.

## Payment Gateway Integration

The system does not integrate with real payment providers.

Payment processing is simulated to focus on booking flow architecture.

---

## Seat-Level Reservation

The system manages ticket quantities by ticket category only.

Individual seat selection and seat-map reservation are not supported.

---

## Refund Workflow

Refund processing and refund policies are not implemented.

---

## Notification System

Email, SMS, and push notifications are not implemented.

---

## Authentication Providers

Third-party authentication providers such as Google or Facebook Login are not implemented.

---

## Multi-Region Deployment

The system is designed for a single-region deployment environment.

---

## Advanced Fraud Detection

Only basic suspicious booking handling is considered.

Advanced fraud detection systems are outside the project scope.

---

## Real-Time Analytics Dashboard

The project does not include real-time business analytics or reporting dashboards.

---

# Technical Scope

## Architecture Style

The project uses a modular monolith architecture.

Modules are separated by business domain to support maintainability and future scalability.

Current planned modules:

- Concert Module
- Booking Module
- Voucher Module
- Operation Module
- Payment Simulation Module

---

## Infrastructure Components

The project may include:

- PostgreSQL for transactional data
- Redis for caching and concurrency handling
- BullMQ for asynchronous job processing

---

# Prioritization Strategy

The implementation prioritizes:

1. Booking correctness
2. Concurrency handling
3. Clear architecture structure
4. Data consistency
5. Maintainable code organization

Feature completeness is considered secondary to engineering quality and design reasoning.

## Engineering Deliverables

The project also includes:

- API documentation using Swagger
- Postman collection for API testing
- Local setup and run instructions
- Coding conventions and project structure guidelines
- How to add a new API
- How to run unit tests
