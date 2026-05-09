# docs/01-project-overview/business-context.md

# Business Context

## Overview

This project is a backend system for an online Concert Ticket Booking Platform designed to support both customer-facing booking flows and internal operation workflows.

The platform allows users to:

- Browse concerts
- View ticket categories and prices
- Reserve tickets
- Apply promotional vouchers
- Track booking status

Besides customer-facing features, the system also provides internal Operation Dashboard APIs for operators and administrators to:

- Monitor bookings
- Manage and publish concert ticket inventory
- Validate ticket availability
- Manage voucher campaigns
- Handle failed or suspicious bookings
- Update booking status manually when necessary

---

## Business Goal

The startup plans to launch a Flash Sale Campaign for a highly anticipated concert event during launch week.

The system is expected to handle:

- Around 50,000 users
- Peak traffic of approximately 300–500 booking requests per minute
- Multiple ticket categories per concert (VIP, Standard, etc.)
- Limited ticket quantities
- Limited promotional vouchers

The primary business objective is to provide a stable and reliable booking experience while preventing issues commonly caused by flash-sale traffic.

---

## Core Business Challenges

### 1. Overselling Tickets

Concert tickets are limited resources. The system must ensure that ticket quantities are not oversold even when multiple users attempt to reserve tickets concurrently.

### 2. Duplicate Bookings

Users may retry requests because of network instability or slow responses during high traffic periods. The system should prevent duplicate bookings caused by repeated requests.

### 3. Voucher Abuse

Promotional vouchers are limited and should not be abused through repeated claims or concurrent requests.

### 4. Flash Sale Traffic Spikes

The system should remain stable during sudden spikes in booking requests and avoid service degradation.

---

## Product and Engineering Direction

This project prioritizes:

- Correctness of booking operations
- Concurrency handling
- Scalability considerations
- Clear system architecture
- Maintainable code structure
- Well-defined feature scope

The goal of this implementation is not to build a fully production-ready platform, but to demonstrate backend engineering thinking, architecture decisions, and trade-off analysis.

---

## Expected Users

### Customers

Users who browse concerts and create bookings.

### Operators

Internal operation team members who monitor bookings and manage concert inventory.

### Administrators

Users with higher privileges responsible for operational control and voucher management.

---

## Main Business Flow

### Customer Booking Flow

1. User browses available concerts
2. User selects ticket category and quantity
3. User optionally applies a voucher
4. System validates ticket availability
5. System reserves tickets and creates booking
6. User proceeds to a simulated payment flow
7. Booking status is updated based on payment result

### Operation Flow

1. Operator publishes concert ticket inventory
2. Operator monitors booking activities
3. Operator reviews suspicious or failed bookings
4. Operator manually updates booking status when necessary

---

## Engineering Priorities

Based on the business context, the following technical concerns are prioritized in this project:

- Preventing ticket overselling
- Handling concurrent booking requests
- Supporting idempotent booking operations
- Protecting voucher usage integrity
- Providing reliable booking state transitions
- Designing scalable and maintainable architecture
