# KAN-9 ticket snapshot

- **Key:** KAN-9
- **Summary:** Title: Add Todo Priority Update and Overdue Todos APIs
- **Type:** Epic
- **Priority:** Medium
- **Labels:** none
- **Snapshot taken:** 2026-12-26 (ticket last updated 2026-12-26 09:28:30 UTC)

## Description (verbatim)

# Title: Add Todo Overdue Todos API

## User Story

As a user, I want to retrieve overdue todos so that I can track pending tasks whose due dates have passed.

## Description

Extend the existing Todo application by adding a `GET /todos/overdue` API to retrieve all todos whose due dates are earlier than today's UTC date and whose status is not DONE. Todos without due dates and completed todos must be excluded. The API should return todos in creation order with the correct total count, follow existing response and error conventions, and include automated tests without affecting existing functionality.

## Acceptance criteria (verbatim)

The ticket has no acceptance-criteria field and no acceptance-criteria section in the description. AC1..AC6 in proposal.md are derived from the description sentences above.

## Q&A from comments

- Comment 10007 (edited 2026-12-26) no longer holds questions or answers. It says the priority-update content was removed and that the remaining open point was whether a todo due **today** counts as overdue. The rewritten description answers it: only due dates "earlier than today's UTC date" are overdue, so a todo due today is not.
