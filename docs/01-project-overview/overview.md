# RESPONSIBILITIES & REQUIREMENTS

## 1. Business Context

A startup is preparing to launch an online Concert Ticket Booking Platform.

The platform allows users to:

- Browse concerts
- View ticket categories and prices
- Reserve tickets
- Apply promotional vouchers
- Track booking status

To support daily operations, the startup also needs an internal Operation Dashboard for operators and administrators.

The Operation Dashboard helps the operation team:

- Monitor bookings
- Manage / publish new concerts’ tickets
- Validate ticket availability
- Manage voucher campaigns
- Handle failed or suspicious bookings
- Update booking status manually when necessary

---

## 2. Business Expectation

To attract users during launch week, the startup will run a Flash Sale Campaign for a highly anticipated concert event.

### Expected Traffic

- Around 50,000 users
- Peak traffic approximately 300–500 booking requests per minute

### Each Concert Event Has

- Limited ticket quantity
- Multiple ticket categories (VIP, Standard, etc.)
- Limited promotional vouchers

### The Startup Is Concerned About

- Overselling tickets
- Duplicate bookings caused by retries
- Users abusing promotional vouchers
- System instability during flash sale traffic spikes

---

## 3. Requirement

You are hired as a Software Engineer to help design and implement a simple backend system for both:

- Customer-facing booking workflows
- Internal operation workflows

### Your Job Is To

- Design an architecture for this Concert Ticket Booking Platform
- Setup & implement the codebase that reflects the architecture
- Provide Backend APIs for both:
  - Customer-facing booking workflows
  - Internal operation workflows

---

# Deliverables

You should send back to us:

## 1. Documents

Documents related to System / Database Design, including your analytics & explanation about your design.

---

## 2. Codebase

Including:

- Source code
- Coding guideline & convention
  - How to code a new API
  - How to run unit tests
- How to setup & run your codebase locally
- API documents
  - Example: Swagger
- API testing collections
  - Example: Postman
  - It should work with the local setup

---

## 3. Assumptions & Scope Documentation

Documents describing:

- Your assumptions
- What you have done
- What you have not done
- Feature scope & limitations

### Example

- You assume that ticket bookings will have 4 states:
  - Received
  - Waiting for payment
  - Payment completed
  - Cancelled

- Therefore, you implement APIs that support changing booking status within these states.

- Your system supports operators creating vouchers, but does not support:
  - Updating voucher information
  - Deleting vouchers

- You may even choose not to implement create/update/delete voucher APIs and instead:
  - Seed voucher data manually
  - Ensure customers can apply vouchers during booking

---

# Expectations

You are NOT expected to build a production-ready system.

Instead, we want to understand:

- How you think about backend design
- How you structure your code
- How you reason about possible issues and workflows in the system

The examples above are meant to emphasize that:

- You should define a reasonable feature scope
- Prioritize features carefully
- Deliver the greatest business value within the assignment timeframe

Please take your time to think carefully about what should be prioritized first.
