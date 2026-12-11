# Project Plan

## Project Name

Customer Relationship Management System

## Project Overview

The Customer Relationship Management System is a full-stack web application designed to help small businesses manage customer relationships in one place.

The system allows users to store customer details, track previous interactions, add notes, schedule follow-up reminders and monitor customers through a simple sales/status pipeline.

The project is being built as a portfolio project to demonstrate practical full-stack development skills, including frontend development, backend API design, authentication, relational database design, CRUD operations and dashboard development.

---

## Problem Statement

Small businesses often manage customer information using spreadsheets, paper notes, phone reminders, emails or scattered messages. This can make it difficult to keep track of customer details, previous conversations and follow-up tasks.

As a result, businesses may forget to follow up with potential customers, lose track of leads, miss sales opportunities or provide a less organised customer experience.

---

## Proposed Solution

This project solves the problem by providing a simple CRM platform where users can manage customer information in a centralised system.

Users will be able to:

* Add and manage customer records
* View each customer’s profile
* Record contact history
* Add notes
* Schedule follow-up reminders
* Update customer pipeline/status stages
* View useful dashboard statistics

The aim is to create a lightweight CRM system that is easier to use than complex enterprise CRM platforms, while still providing the core tools a small business needs.

---

## Target Users

The application is aimed at small businesses and individuals who need a simple way to organise customer relationships.

Example users include:

* Freelancers
* Tutors
* Personal trainers
* Small agencies
* Local service businesses
* Sales teams
* Independent consultants
* Small business owners

---

## Core Features

### 1. User Authentication

Users will be able to register and log in securely.

Planned functionality:

* Register account
* Log in
* Log out
* Password hashing
* JWT-based authentication
* Protected routes
* User-specific data access

Each user should only be able to access their own customers, notes, reminders and contact history.

---

### 2. Customer Management

Users will be able to create, view, update and delete customer records.

Customer records may include:

* First name
* Last name
* Email
* Phone number
* Company
* Customer source
* Current status
* Created date
* Updated date

This will form the main CRUD functionality of the application.

---

### 3. Customer Profiles

Each customer will have a dedicated profile page where users can view all information related to that customer.

The customer profile page will include:

* Customer details
* Current pipeline/status stage
* Notes
* Contact history
* Follow-up reminders
* Recent activity

This makes the CRM more useful than a basic customer table.

---

### 4. Notes

Users will be able to add notes to customer profiles.

Example notes:

* “Interested in website redesign.”
* “Prefers email contact.”
* “Asked for pricing details.”
* “Needs follow-up next week.”

Notes will help users keep track of important customer information.

---

### 5. Contact History

Users will be able to record previous interactions with each customer.

Contact history entries may include:

* Contact type
* Date
* Summary
* Outcome

Contact types may include:

* Call
* Email
* Meeting
* Message
* Other

This helps users see what was previously discussed with each customer.

---

### 6. Follow-Up Reminders

Users will be able to schedule follow-up reminders for customers.

Reminder functionality may include:

* Create reminder
* Set due date
* Mark reminder as completed
* View overdue reminders
* View upcoming reminders

This feature helps prevent missed follow-ups and makes the system more useful for real business workflows.

---

### 7. Sales/Status Pipeline

Customers will be assigned a pipeline/status stage.

Planned stages:

* New Lead
* Contacted
* Interested
* Proposal Sent
* Won
* Lost

Users will be able to update a customer’s status as they move through the sales process.

Implemented: stages can be changed from the customer list and profile, and on a drag-and-drop pipeline board (`/pipeline`).

---

### 8. Dashboard

The dashboard will give users a quick overview of their CRM activity.

Planned dashboard statistics:

* Total customers
* Active leads
* Won customers
* Lost customers
* Overdue follow-ups
* Upcoming follow-ups
* Recent activity
* Customers by status

The dashboard will help users understand their customer pipeline without needing to manually inspect every record.

---

### 9. Search and Filtering

Users will be able to search and filter customer records.

Planned functionality:

* Search by customer name
* Filter by status
* Filter by follow-up date
* Sort by recently added
* Sort by next follow-up date

This improves usability when the number of customers increases.

---

## Planned Pages

### Login Page

Allows existing users to log into their account.

Main elements:

* Email field
* Password field
* Login button
* Link to register page

---

### Register Page

Allows new users to create an account.

Main elements:

* Name field
* Business name field
* Email field
* Password field
* Register button

---

### Dashboard Page

Shows an overview of customer and pipeline activity.

Main elements:

* Summary cards
* Recent activity
* Upcoming reminders
* Customers by status chart

---

### Customers Page

Displays all customers in a table.

Main elements:

* Search bar
* Status filter
* Add customer button
* Customer table
* View, edit and delete actions

---

### Add/Edit Customer Page

Allows users to create or update customer details.

Main elements:

* Customer form
* Status dropdown
* Source dropdown
* Save button
* Cancel button

---

### Customer Detail Page

Shows all information related to a single customer.

Main elements:

* Customer information
* Notes section
* Contact history section
* Reminders section
* Status update option

---

### Pipeline Page

Shows customers grouped by status stage.

Pipeline stages:

* New Lead
* Contacted
* Interested
* Proposal Sent
* Won
* Lost

---

### Reminders Page

Shows follow-up reminders.

Main sections:

* Overdue
* Due today
* Upcoming
* Completed

---

## Tech Stack

| Area           | Technology                      |
| -------------- | ------------------------------- |
| Frontend       | React, JavaScript, Tailwind CSS |
| Backend        | Node.js, Express.js             |
| Database       | PostgreSQL                      |
| ORM            | Prisma                          |
| Authentication | JWT, bcrypt                     |
| Charts         | Recharts                        |
| API Style      | REST API                        |
| Tools          | GitHub, VS Code, npm            |

---

## Planned Database Models

### User

Stores account information.

Planned fields:

* id
* name
* businessName
* email
* passwordHash
* createdAt
* updatedAt

---

### Customer

Stores customer information.

Planned fields:

* id
* userId
* firstName
* lastName
* email
* phone
* company
* status
* source
* createdAt
* updatedAt

---

### Note

Stores notes linked to a customer.

Planned fields:

* id
* userId
* customerId
* content
* createdAt
* updatedAt

---

### ContactHistory

Stores customer interactions.

Planned fields:

* id
* userId
* customerId
* type
* summary
* outcome
* contactDate
* createdAt

---

### Reminder

Stores follow-up tasks.

Planned fields:

* id
* userId
* customerId
* title
* dueDate
* completed
* createdAt
* updatedAt

---

## Planned API Routes

> All routes are served under `/api/v1` (e.g. `/api/v1/auth/login`); the `/api` paths below are the
> original plan. The up-to-date reference is the generated documentation at `/api/v1/docs`.

### Authentication (implemented)

| Method | Route                                | Purpose                                        |
| ------ | ------------------------------------ | ---------------------------------------------- |
| POST   | `/api/v1/auth/register`              | Register a new user (and log in)               |
| POST   | `/api/v1/auth/login`                 | Log in a user                                  |
| POST   | `/api/v1/auth/refresh`               | Rotate the refresh token, get a new access one |
| POST   | `/api/v1/auth/logout`                | Log out of this session                        |
| POST   | `/api/v1/auth/logout-all`            | Log out of every session                       |
| GET    | `/api/v1/auth/me`                    | Get current user details                       |
| PATCH  | `/api/v1/auth/me`                    | Update name, business name or time zone        |
| POST   | `/api/v1/auth/password`              | Change password (signs out other sessions)     |
| GET    | `/api/v1/auth/sessions`              | List active sessions                           |
| DELETE | `/api/v1/auth/sessions/:sessionId`   | Log out a specific session                     |

---

### Customers (implemented)

| Method | Route                              | Purpose                                                       |
| ------ | ---------------------------------- | ------------------------------------------------------------- |
| GET    | `/api/v1/customers`                | List with search, status/source/email filters, sorting, paging |
| GET    | `/api/v1/customers/:id`            | Get one customer                                              |
| POST   | `/api/v1/customers`                | Create a new customer (warns on duplicate email)              |
| PATCH  | `/api/v1/customers/:id`            | Update a customer (partial; was PUT in the original plan)     |
| DELETE | `/api/v1/customers/:id`            | Move a customer to the trash (soft delete)                    |
| POST   | `/api/v1/customers/:id/restore`    | Restore a customer from the trash                             |

---

### Notes (implemented)

| Method | Route                                 | Purpose                                                      |
| ------ | ------------------------------------- | ------------------------------------------------------------ |
| GET    | `/api/v1/customers/:customerId/notes` | A customer's notes, newest first (cursor paging)             |
| POST   | `/api/v1/customers/:customerId/notes` | Add a note to a customer                                     |
| GET    | `/api/v1/notes/:id`                   | Get one note (not in the original plan)                      |
| PATCH  | `/api/v1/notes/:id`                   | Update a note's content (was PUT in the original plan)       |
| DELETE | `/api/v1/notes/:id`                   | Delete a note (soft delete)                                  |

---

### Contact History

Implemented:

| Method | Route                                        | Purpose                                                   |
| ------ | -------------------------------------------- | --------------------------------------------------------- |
| GET    | `/api/v1/customers/:customerId/contact-history` | A customer's timeline (type/date filters, cursor paging) |
| POST   | `/api/v1/customers/:customerId/contact-history` | Record an interaction                                  |
| GET    | `/api/v1/contact-history`                    | Activity feed across all customers                        |
| GET    | `/api/v1/contact-history/:id`                | Get one interaction                                       |
| PATCH  | `/api/v1/contact-history/:id`                | Update an interaction (not in the original plan)          |
| DELETE | `/api/v1/contact-history/:id`                | Delete an interaction (soft delete)                       |

---

### Reminders (implemented)

| Method | Route                                     | Purpose                                                              |
| ------ | ----------------------------------------- | -------------------------------------------------------------------- |
| GET    | `/api/v1/reminders`                       | Reminders by view (open, overdue, today, upcoming, completed, all), optionally for one customer; cursor paging |
| GET    | `/api/v1/reminders/counts`                | Counts per view (not in the original plan)                           |
| POST   | `/api/v1/customers/:customerId/reminders` | Create a reminder                                                    |
| GET    | `/api/v1/reminders/:id`                   | Get one reminder (not in the original plan)                          |
| PATCH  | `/api/v1/reminders/:id`                   | Update, complete or reopen a reminder (was PUT in the original plan) |
| DELETE | `/api/v1/reminders/:id`                   | Delete a reminder (soft delete)                                      |

---

### Dashboard

Implemented as three endpoints (originally planned as a single `/api/dashboard/stats`), so each
dashboard section loads independently:

| Method | Route                                 | Purpose                                                       |
| ------ | ------------------------------------- | ------------------------------------------------------------- |
| GET    | `/api/v1/dashboard/customers`         | Totals, win rate, new customers, status and source breakdowns |
| GET    | `/api/v1/dashboard/contact-history`   | Interaction trends, types, most contacted, needs follow-up    |
| GET    | `/api/v1/dashboard/activity`          | Recent interactions and new customers                         |

Reminder metrics (overdue and upcoming follow-ups) will be added with the reminders feature.

---

## Development Stages

### Stage 1: Project Setup

* Create GitHub repository
* Add README file
* Create project folder structure
* Add project plan
* Set up `.gitignore`

---

### Stage 2: Frontend Setup

* Create React application
* Install Tailwind CSS
* Set up routing
* Create reusable layout components
* Create placeholder pages

---

### Stage 3: Backend Setup

* Create Express server
* Set up middleware
* Configure environment variables
* Create basic API route structure
* Test backend server locally

---

### Stage 4: Database Setup

* Set up PostgreSQL database
* Install Prisma
* Create Prisma schema
* Add database models
* Run migrations
* Test database connection

---

### Stage 5: Authentication

* Build register endpoint
* Build login endpoint
* Hash passwords with bcrypt
* Generate JWT tokens
* Protect private routes
* Connect frontend login/register forms to backend

---

### Stage 6: Customer Management

* Build customer CRUD endpoints
* Build customer table
* Add customer creation form
* Add edit and delete functionality
* Add search and filtering

---

### Stage 7: Customer Profiles

* Build customer detail page
* Display customer information
* Add notes section
* Add contact history section
* Add reminders section

---

### Stage 8: Reminders and Pipeline

* Build reminder functionality
* Show overdue and upcoming reminders
* Add status update functionality
* Create pipeline page grouped by status

---

### Stage 9: Dashboard

* Build dashboard API endpoint
* Calculate CRM statistics
* Display summary cards
* Add basic charts
* Show recent activity and reminders

---

### Stage 10: Testing, Polish and Deployment

* Test frontend forms
* Test backend API routes
* Add error handling
* Add loading states
* Improve responsive design
* Add demo data
* Deploy frontend
* Deploy backend
* Update README with live demo link

---

## MVP Scope

The first completed version of the project should include:

* User registration and login
* Protected routes
* Customer CRUD
* Customer profiles
* Notes
* Contact history
* Follow-up reminders
* Sales/status pipeline
* Dashboard summary cards
* Search and filtering

---

## Future Improvements

After the MVP is complete, possible improvements include:

* Email reminder notifications
* Calendar view
* CSV import and export
* Advanced analytics
* Role-based access for teams
* Dark mode
* AI-generated follow-up suggestions
* Demo account for recruiters
* Automated backend tests

---

## Success Criteria

The project will be considered successful if it:

* Allows users to register and log in securely
* Allows users to manage their own customer records
* Supports notes, contact history and reminders
* Provides a useful dashboard overview
* Shows customers across a clear sales/status pipeline
* Uses a relational database with well-structured models
* Is deployed and accessible through a live demo link
* Has a clean GitHub repository with a clear README
* Demonstrates practical full-stack development skills suitable for a junior software engineering role
