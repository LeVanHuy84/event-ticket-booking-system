# Module Design

## Modular Monolith Organization

The NestJS codebase should be organized by feature modules rather than by technical layer alone. Each module owns its own controllers, services, repositories, and internal models. Shared code should be limited to cross-cutting concerns such as validation helpers, database primitives, and infrastructure adapters.

The dependency direction should stay one-way:

- API layer depends on feature modules
- Feature modules depend on shared infrastructure only when necessary
- High-level modules should not depend on lower-level implementation details from sibling modules
- Booking logic should not reach into voucher internals through database shortcuts

The goal is to avoid circular dependencies and keep each module independently understandable.

## Concert Module

### Responsibilities

- Manage concert definitions
- Manage ticket categories and published ticket inventory
- Expose concert browsing data for customers
- Support operator publishing workflows

### Main Entities

- Concert
- TicketCategory
- PublishedTicketInventory

### Key Services

- ConcertService
- TicketInventoryService
- ConcertPublicationService

### Internal Dependencies

- PostgreSQL for concert and ticket inventory persistence

### Exposed Interfaces

- Browse concert list
- Read concert detail with ticket categories and availability
- Publish ticket inventory

## Booking Module

### Responsibilities

- Create bookings
- Enforce booking state transitions
- Reserve ticket inventory
- Coordinate voucher validation
- Schedule reservation timeout handling
- Expose booking status queries

### Main Entities

- Booking
- BookingItem
- BookingStatusHistory

### Key Services

- BookingService
- BookingCreationService
- BookingInventoryReservationService
- BookingExpirationService
- BookingStatusService

### Internal Dependencies

- Concert Module for ticket inventory checks
- Voucher Module for voucher validation and usage registration
- Payment Simulation Module for pending payment state handling
- Redis for idempotency and reservation coordination
- BullMQ for delayed reservation timeout jobs

### Exposed Interfaces

- Create booking
- Track booking status
- Confirm booking payment state
- Cancel or expire booking through controlled workflow

## Voucher Module

### Responsibilities

- Manage voucher campaigns
- Validate voucher eligibility
- Enforce usage quota and per-user usage rules
- Prevent duplicate voucher claims under concurrency

### Main Entities

- VoucherCampaign
- VoucherUsage
- VoucherConstraint

### Key Services

- VoucherService
- VoucherValidationService
- VoucherUsageService

### Internal Dependencies

- PostgreSQL for durable campaign and usage records
- Redis for fast duplicate-prevention checks when needed

### Exposed Interfaces

- Validate voucher for a booking request
- Reserve voucher usage
- Release or mark voucher usage based on booking outcome
- Read voucher campaign status for operators

## Payment Simulation Module

### Responsibilities

- Simulate a payment waiting state
- Record payment-related state transitions
- Provide a controlled abstraction for payment completion in this scoped system

### Main Entities

- PaymentSession

### Key Services

- PaymentSimulationService
- PaymentStateService

### Internal Dependencies

- PostgreSQL for payment state persistence
- Booking Module for booking linkage

### Exposed Interfaces

- Start payment waiting state
- Mark payment as completed or timed out in the simulation flow
- Read payment status for booking detail views

## Operator Responsibilities

Operator and admin workflows are distributed across existing modules:

- **Booking Module**: Manual booking status updates with audit trails. Operators can update booking status through controlled application logic that respects state transition rules.
- **Concert Module**: Publish ticket inventory and inspect current inventory state.
- **Voucher Module**: Inspect voucher campaign status and usage records.

Operator actions do not require a separate module. Instead, they invoke the same services and workflows that customer requests use, subject to authorization and audit logging at the API layer.

## Dependency Rules

The safest structure is:

- Booking Module can depend on Concert, Voucher, Payment Simulation, Redis, and BullMQ
- Voucher Module should not depend on Booking internals except through a narrow interface when necessary
- Concert Module should own ticket inventory publication and availability reads
- All modules should expose read interfaces for operator inspection

If a rule would create a circular dependency, the rule should move into a service interface or a shared application contract instead of importing the sibling module directly.

## Maintainability Considerations

This structure makes it easier to:

- Test booking logic in isolation
- Evolve voucher rules without breaking ticket inventory logic
- Implement operator workflows by composing existing module interfaces
- Extract modules later if the architecture ever needs to split

The key maintainability rule is that the booking workflow should remain easy to read from one entry point without jumping across unrelated code paths. Operator actions follow the same correctness guarantees as customer requests.
