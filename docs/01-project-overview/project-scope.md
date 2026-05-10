# Project Scope

## Scope Definition

This project focuses on designing and implementing a backend system for a Concert Ticket Booking Platform.

The implementation prioritizes core booking workflows, inventory consistency, concurrency handling, and operational management APIs.

The system is intentionally scoped to demonstrate backend architecture, transactional correctness, and engineering decisions within the assignment timeframe.

---

# API Scope

The implementation focuses on a small but complete backend API surface for the assignment.

## Customer API Scope

Customers can:

- Browse published concerts
- View ticket categories, prices, and ticket availability
- Create booking requests
- Apply promotional vouchers during booking
- View booking details and booking status
- Cancel unpaid bookings
- Complete simulated payment for pending bookings

Supported customer APIs include:

- `GET /concerts`
- `GET /concerts/:id`
- `POST /bookings`
- `GET /bookings/:bookingCode`
- `POST /bookings/:bookingCode/cancel`
- `POST /bookings/:bookingCode/pay`

---

## Operation API Scope

Operators and administrators can:

- Authenticate with lightweight JWT-based authentication
- Create and publish concerts
- Create concert ticket categories and inventory
- View booking records and booking statuses
- Validate ticket availability
- Create voucher campaigns
- Review failed or suspicious bookings
- Manually update booking statuses when operational handling is required

Supported operation APIs include:

- `POST /auth/login`
- `POST /operations/concerts`
- `POST /operations/concerts/:id/categories`
- `POST /operations/concerts/:id/publish`
- `GET /operations/bookings`
- `GET /operations/bookings/:bookingCode`
- `PATCH /operations/bookings/:bookingCode/status`
- `POST /operations/vouchers`
- `GET /operations/vouchers`

The API contract and example payloads should be documented in Swagger and remain aligned with this scope.

---

# Supported Features

## 1. Customer Booking Workflows

### Browse Concerts

Customers can:

- View published concerts
- View ticket categories
- View ticket prices
- View ticket availability

### Create Booking

Customers can:

- Select ticket category
- Reserve ticket quantity
- Apply promotional vouchers
- Create booking requests
- Retry booking safely using idempotency keys

### Booking Lifecycle

Customers can:

- View booking details
- Track booking status transitions
- Cancel unpaid bookings
- Complete simulated payment

Supported booking statuses:

- RECEIVED
- PENDING_PAYMENT
- PAID
- CANCELLED

Expired unpaid bookings are automatically transitioned to `CANCELLED` after timeout rather than exposed as a separate public status.

---

## 2. Operation Workflows

Operators and administrators can:

- Create concerts
- Publish ticket inventory
- Create voucher campaigns
- View booking information
- Review suspicious or failed bookings
- Update booking statuses manually

Current operational scope intentionally focuses on essential management workflows only.

The following management features are intentionally excluded from scope:

- Updating concert information after publication
- Deleting concerts
- Updating voucher configurations
- Deleting vouchers
- Advanced reporting and analytics
- Refund processing tools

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

## 4. Payment Session Handling

The system does not integrate with real payment providers.

Instead, a lightweight payment session workflow is modeled within the booking lifecycle to simulate pending and completed payment states.

This allows the system to demonstrate:

- Pending payment flows
- Payment timeout behavior
- Booking expiration handling
- Booking state transitions

No external payment gateway integration is included.

---

## 5. Flash Sale Protection

The system includes strategies for:

- Preventing ticket overselling
- Handling concurrent booking requests
- Preventing duplicate bookings
- Limiting voucher abuse
- Smoothing traffic spikes using asynchronous processing
- Supporting retry-safe booking creation with idempotency keys

Concurrency handling may include:

- Database row locking
- Transaction boundaries
- Redis coordination
- Background expiration jobs

---

# Out of Scope

The following features are intentionally excluded from this project.

## Real Payment Gateway Integration

The system does not integrate with Stripe, PayPal, VNPay, or other real payment providers.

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

## Third-Party Authentication Providers

OAuth providers such as Google Login or Facebook Login are not implemented.

Only lightweight JWT-based authentication is included for operator workflows.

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

Current modules include:

- Auth Module
- Concert Module
- Booking Module
- Voucher Module

Payment session handling is currently included inside the Booking Module for simplicity, but it could be extracted into a dedicated Payment Module in a larger system.

---

## Infrastructure Components

The project may include:

- PostgreSQL for transactional data
- Redis for caching and concurrency coordination
- BullMQ for asynchronous job processing

PostgreSQL is treated as the durable source of truth, while Redis is used as a coordination and optimization layer.

---

# API Conventions

## Authentication

- Public concert browsing APIs are accessible without authentication
- Operator APIs require JWT bearer authentication
- Customer booking ownership may optionally use lightweight bearer authentication

The project intentionally excludes refresh-token flows and advanced identity management.

---

## Idempotency

Booking creation supports optional idempotency keys.

Repeated booking requests using the same idempotency key should return the same booking result instead of creating duplicate bookings.

---

## Pagination

List endpoints support pagination using:

- `page`
- `limit`

Paginated responses include metadata such as:

- `page`
- `limit`
- `totalItems`
- `totalPages`

---

# Prioritization Strategy

The implementation prioritizes:

1. Booking correctness
2. Inventory consistency
3. Concurrency handling
4. Data consistency
5. Clear architecture structure
6. Maintainable code organization

Feature completeness is considered secondary to engineering quality and design reasoning.

---

# Engineering Deliverables

The project also includes:

- Swagger API documentation
- Postman collection for API testing
- Local setup and run instructions
- Coding conventions and project structure guidelines
- Documentation for adding new APIs
- Unit testing support
