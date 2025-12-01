# Scrum Backlog

**Team:** ByteBusters  
**Project:** Campus Marketplace  
**Last Updated:** December 1, 2025

---

## Backlog Overview

| Total Stories | Completed | In Progress | To Do | Blocked |
|--------------|-----------|-------------|-------|---------|
| 10           | 10        | 0           | 0     | 0       |

---

## Product Backlog

### User Stories

#### US-001: User Registration and Authentication
- **Story Points:** 8
- **Priority:** High
- **Status:** Done
- **Sprint:** 1-2
- **Assignee:** Renuka (Frontend), Ekant (Backend)
- **Description:** As a user, I want to register and log in to the platform so that I can access marketplace features.
- **Acceptance Criteria:**
  - [x] User can register with SJSU email (@sjsu.edu or @email.sjsu.edu)
  - [x] User can log in with credentials
  - [x] User session is maintained
  - [x] Invalid credentials are rejected
- **Dependencies:** None
- **Notes:** Completed in Sprint 1-2. Protected routes implemented in Sprint 5 by Renuka.

---

#### US-002: Create Listing
- **Story Points:** 13
- **Priority:** High
- **Status:** Done
- **Sprint:** 2-3
- **Assignee:** Ekant (Backend), Bharath (Frontend)
- **Description:** As a seller, I want to create a listing with photos and details so that I can sell my items.
- **Acceptance Criteria:**
  - [x] User can create a new listing
  - [x] User can upload multiple photos
  - [x] User can set price, category, condition, and description
  - [x] Listing is saved and visible in marketplace
- **Dependencies:** US-001
- **Notes:** Backend completed in Sprint 2-3. Frontend form implemented by Bharath in Sprint 2-3.

---

#### US-003: Browse Marketplace
- **Story Points:** 13
- **Priority:** High
- **Status:** Done
- **Sprint:** 2-3
- **Assignee:** Bharath (Frontend), Ekant (Backend)
- **Description:** As a buyer, I want to browse listings with filters so that I can find items I'm interested in.
- **Acceptance Criteria:**
  - [x] User can view all active listings
  - [x] User can filter by category, price range, and condition
  - [x] User can search listings
  - [x] Listings display with images and key information
- **Dependencies:** US-002
- **Notes:** Marketplace page implemented by Bharath in Sprint 2-3. View tracking and share functionality added in Sprint 6.

---

#### US-004: AI Chatbot Assistant
- **Story Points:** 21
- **Priority:** Medium
- **Status:** Done
- **Sprint:** 3-6
- **Assignee:** Renuka (Primary), Ekant (Backend integration)
- **Description:** As a user, I want to use an AI chatbot to help me find items using natural language.
- **Acceptance Criteria:**
  - [x] Chatbot responds to user queries
  - [x] Chatbot can search listings based on natural language
  - [x] Chatbot provides relevant listing results
  - [x] Chatbot handles errors gracefully
  - [x] 8-state conversation flow implemented
  - [x] Function calling and Gemini integration complete
- **Dependencies:** US-003
- **Notes:** Infrastructure added in Sprint 4. Backend logic improved in Sprint 5. Full 8-state chatbot completed in Sprint 6.

---

#### US-005: Messaging System
- **Story Points:** 21
- **Priority:** High
- **Status:** Done
- **Sprint:** 5-6
- **Assignee:** Ekant (Backend), Bharath (Frontend)
- **Description:** As a user, I want to message sellers/buyers so that I can communicate about listings.
- **Acceptance Criteria:**
  - [x] User can send messages to listing owners
  - [x] User can receive messages
  - [x] Messages are organized by listing/thread
  - [x] Real-time messaging via WebSocket
  - [x] REST-first messaging with throttling
  - [x] WebSocket notifications and ALB configs
- **Dependencies:** US-001, US-002
- **Notes:** Backend planning in Sprint 5. REST messaging and WebSocket implemented in Sprint 6. Frontend UI by Bharath in Sprint 5-6.

---

#### US-006: Admin Dashboard
- **Story Points:** 21
- **Priority:** High
- **Status:** Done
- **Sprint:** 3-6
- **Assignee:** Venkata Sai (Backend), Bharath (Frontend)
- **Description:** As an admin, I want to manage users, listings, and reports so that I can moderate the platform.
- **Acceptance Criteria:**
  - [x] Admin can view all users
  - [x] Admin can view all listings
  - [x] Admin can view and handle reports
  - [x] Admin can suspend/delete users and listings
  - [x] Admin moderation actions tracked
  - [x] Admin statistics dashboard
- **Dependencies:** US-001, US-002
- **Notes:** Early dashboards in Sprint 3. Major moderation features in Sprint 4. Final improvements in Sprint 6.

---

#### US-007: Reporting System
- **Story Points:** 8
- **Priority:** Medium
- **Status:** Done
- **Sprint:** 3
- **Assignee:** Venkata Sai (Backend), Renuka (Frontend)
- **Description:** As a user, I want to report inappropriate listings so that the platform remains safe.
- **Acceptance Criteria:**
  - [x] User can report a listing
  - [x] User can select reason for report
  - [x] Report is submitted to admin queue
  - [x] User receives confirmation
- **Dependencies:** US-002, US-006
- **Notes:** Backend pipeline completed in Sprint 3. Report form UI by Renuka in Sprint 3.

---

#### US-008: User Profile
- **Story Points:** 8
- **Priority:** Medium
- **Status:** Done
- **Sprint:** 5
- **Assignee:** Renuka
- **Description:** As a user, I want to view and manage my profile so that others can see my listings and contact me.
- **Acceptance Criteria:**
  - [x] User can view their profile
  - [x] User can see their listings
  - [x] User can update profile information
  - [x] Other users can view seller profiles
- **Dependencies:** US-001, US-002
- **Notes:** Seller profile page built in Sprint 5. Profile navigation and session flow enhanced in Sprint 6.

---

#### US-009: Mark Listing as Sold
- **Story Points:** 5
- **Priority:** Medium
- **Status:** Done
- **Sprint:** 2-3
- **Assignee:** Ekant (Backend), Bharath (Frontend)
- **Description:** As a seller, I want to mark my listing as sold so that buyers know it's no longer available.
- **Acceptance Criteria:**
  - [x] Seller can mark listing as sold
  - [x] Listing status updates to SOLD
  - [x] Listing is removed from active marketplace
  - [x] Listing remains visible in seller's profile
- **Dependencies:** US-002
- **Notes:** Implemented as part of listing management features in Sprint 2-3.

---

#### US-010: View Listing Details
- **Story Points:** 5
- **Priority:** High
- **Status:** Done
- **Sprint:** 6
- **Assignee:** Bharath
- **Description:** As a buyer, I want to view detailed information about a listing so that I can make a purchase decision.
- **Acceptance Criteria:**
  - [x] User can view full listing details
  - [x] All photos are displayed
  - [x] Seller information is visible
  - [x] Contact/message option is available
- **Dependencies:** US-002, US-005
- **Notes:** Listing detail page finalized in Sprint 6. View tracking and share functionality added.

---

## Sprint Backlogs

### Sprint 1 Backlog (Sept 8 – Sept 21, 2025)

| Story ID | Title | Points | Priority | Status | Assignee |
|----------|-------|--------|----------|--------|----------|
| Planning | Project foundation and planning | 5 | High | Done | All Team |
| Planning | UML diagrams and architecture | 3 | High | Done | Ekant, Renuka |
| Planning | Documentation and README | 3 | High | Done | Bharath, Venkata Sai |

**Sprint Goal:** Establish project foundation and core architecture

**Sprint Velocity:** 11 points (Planning-focused sprint)

---

### Sprint 2 Backlog (Sept 22 – Oct 5, 2025)

| Story ID | Title | Points | Priority | Status | Assignee |
|----------|-------|--------|----------|--------|----------|
| US-001 | User Registration and Authentication | 8 | High | Done | Renuka, Ekant |
| US-002 | Create Listing (Backend) | 8 | High | Done | Ekant |
| US-003 | Browse Marketplace (Backend) | 5 | High | Done | Ekant |
| Planning | Schema design and API planning | 3 | High | Done | All Team |

**Sprint Goal:** Complete core system design and begin implementation

**Sprint Velocity:** 24 points

---

### Sprint 3 Backlog (Oct 6 – Oct 19, 2025)

| Story ID | Title | Points | Priority | Status | Assignee |
|----------|-------|--------|----------|--------|----------|
| US-002 | Create Listing (Frontend) | 5 | High | Done | Bharath |
| US-003 | Browse Marketplace (Frontend) | 8 | High | Done | Bharath |
| US-007 | Reporting System | 8 | Medium | Done | Venkata Sai, Renuka |
| US-006 | Admin Dashboard (Initial) | 8 | High | Done | Bharath, Venkata Sai |
| US-004 | AI Chatbot Assistant (Planning) | 5 | Medium | Done | Renuka |

**Sprint Goal:** Implement reporting and admin features

**Sprint Velocity:** 34 points

---

### Sprint 4 Backlog (Oct 20 – Nov 2, 2025)

| Story ID | Title | Points | Priority | Status | Assignee |
|----------|-------|--------|----------|--------|----------|
| US-004 | AI Chatbot Assistant (Infrastructure) | 8 | Medium | Done | Renuka |
| US-006 | Admin Dashboard (Moderation) | 8 | High | Done | Venkata Sai |
| US-006 | Admin Dashboard (UI Improvements) | 5 | High | Done | Bharath |
| DEV-001 | Docker and CI setup | 5 | High | Done | Renuka |

**Sprint Goal:** Complete chatbot infrastructure and advance admin features

**Sprint Velocity:** 26 points

---

### Sprint 5 Backlog (Nov 3 – Nov 16, 2025)

| Story ID | Title | Points | Priority | Status | Assignee |
|----------|-------|--------|----------|--------|----------|
| US-001 | Protected Routes & Auth Polish | 5 | High | Done | Renuka |
| US-004 | AI Chatbot Assistant (Backend Logic) | 5 | Medium | Done | Ekant |
| US-004 | AI Chatbot Assistant (UI) | 5 | Medium | Done | Renuka |
| US-005 | Messaging System (Backend Planning) | 8 | High | Done | Ekant |
| US-008 | User Profile | 8 | Medium | Done | Renuka |
| US-006 | Admin Dashboard (Improvements) | 5 | High | Done | Venkata Sai, Bharath |
| DEV-002 | CI/CD Workflows | 5 | High | Done | Venkata Sai |

**Sprint Goal:** Implement messaging and complete authentication flows

**Sprint Velocity:** 41 points

---

### Sprint 6 Backlog (Nov 17 – Dec 1, 2025)

| Story ID | Title | Points | Priority | Status | Assignee |
|----------|-------|--------|----------|--------|----------|
| US-005 | Messaging System (REST + WebSocket) | 13 | High | Done | Ekant |
| US-005 | Messaging System (Frontend UI) | 5 | High | Done | Bharath |
| US-004 | AI Chatbot Assistant (8-state) | 5 | Medium | Done | Renuka |
| US-006 | Admin Dashboard (Final) | 5 | High | Done | Venkata Sai |
| US-010 | View Listing Details | 5 | High | Done | Bharath |
| US-003 | View Tracking & Share | 3 | Medium | Done | Bharath |
| DEV-004 | ALB Configuration | 5 | High | Done | Ekant |

**Sprint Goal:** Final integration, polish, and prepare for deployment

**Sprint Velocity:** 41 points

---

## Technical Tasks

### Backend Tasks

| Task ID | Description | Story ID | Points | Status | Assignee | Sprint |
|---------|-------------|----------|--------|--------|----------|--------|
| BE-001 | Set up Spring Boot project structure | US-001 | 3 | Done | Ekant | Sprint 1 |
| BE-002 | Implement User entity and repository | US-001 | 5 | Done | Ekant | Sprint 1 |
| BE-003 | Implement authentication service | US-001 | 5 | Done | Team | Sprint 1-2 |
| BE-004 | Implement Listing entity and repository | US-002 | 5 | Done | Ekant | Sprint 2 |
| BE-005 | Implement Listing service and controller | US-002 | 8 | Done | Ekant | Sprint 2-3 |
| BE-006 | Implement Report entity and service | US-007 | 5 | Done | Venkata Sai | Sprint 3 |
| BE-007 | Implement Report controller | US-007 | 3 | Done | Venkata Sai | Sprint 3 |
| BE-008 | Implement Chatbot service | US-004 | 8 | Done | Renuka | Sprint 3-4 |
| BE-009 | Implement Message entity and service | US-005 | 8 | Done | Ekant | Sprint 5 |
| BE-010 | Implement WebSocket messaging | US-005 | 5 | Done | Ekant | Sprint 6 |
| BE-011 | Implement Admin endpoints | US-006 | 8 | Done | Venkata Sai | Sprint 3-6 |

### Frontend Tasks

| Task ID | Description | Story ID | Points | Status | Assignee | Sprint |
|---------|-------------|----------|--------|--------|----------|--------|
| FE-001 | Set up React project structure | US-001 | 3 | Done | Bharath | Sprint 1 |
| FE-002 | Implement Login/Signup pages | US-001 | 5 | Done | Renuka | Sprint 1-2 |
| FE-003 | Implement Marketplace page | US-003 | 8 | Done | Bharath | Sprint 2-3 |
| FE-004 | Implement Listing creation form | US-002 | 8 | Done | Bharath | Sprint 2-3 |
| FE-005 | Implement Admin dashboard | US-006 | 8 | Done | Bharath | Sprint 3-4 |
| FE-006 | Implement Report form | US-007 | 5 | Done | Renuka | Sprint 3 |
| FE-007 | Implement Chatbot UI | US-004 | 8 | Done | Renuka | Sprint 4-5 |
| FE-008 | Implement Messaging UI | US-005 | 8 | Done | Bharath | Sprint 5-6 |
| FE-009 | Implement User Profile page | US-008 | 5 | Done | Renuka | Sprint 5 |
| FE-010 | Implement Listing detail page | US-010 | 5 | Done | Bharath | Sprint 6 |

### DevOps/Infrastructure Tasks

| Task ID | Description | Story ID | Points | Status | Assignee | Sprint |
|---------|-------------|----------|--------|--------|----------|--------|
| DEV-001 | Set up Docker and docker-compose | - | 5 | Done | Renuka | Sprint 4 |
| DEV-002 | Set up CI/CD workflows | - | 5 | Done | Venkata Sai | Sprint 5 |
| DEV-003 | AWS infrastructure setup | - | 8 | Done | Ekant | Sprint 5-6 |
| DEV-004 | ALB configuration | - | 5 | Done | Ekant | Sprint 6 |

---

## Backlog Refinement Notes

### [Date] - Backlog Refinement Session
- [Notes from refinement session]
- [Stories added/removed/updated]
- [Priority changes]

---

## Definition of Done

A user story is considered "Done" when:
- [ ] All acceptance criteria are met
- [ ] Code is reviewed and merged
- [ ] Unit tests are written and passing
- [ ] Integration tests are passing
- [ ] Documentation is updated
- [ ] No critical bugs exist
- [ ] Feature is deployed to staging/test environment

---

## Notes

- **Backlog Tool:** Markdown-based backlog maintained in repository
- **Google Sheet:** [Optional: Add Google Sheets link if used for tracking]
- **Updates:** This backlog is maintained weekly and updated after each sprint planning session.
- **Total Project Velocity:** 177 points across 6 sprints
- **Average Sprint Velocity:** ~30 points per sprint (excluding Sprint 1 planning sprint)

