# Spec Delta

## Purpose
Define how stocktake periods are shown and filtered by month and year and how recount reasons are collected, so warehouse staff and the owner can read plans by calendar period without extra input.

## ADDED Requirements

### Requirement: Period label in month/year
The system SHALL display a plan period due date as "Tháng MM/YYYY" using the Asia/Ho_Chi_Minh calendar wherever the plan list, a plan's slip table or a slip overview shows a period due date, next to the existing full date.

#### Scenario: Due date near month boundary
- **WHEN** a period is due at 2026-11-30T20:00:00Z
- **THEN** the label reads "Tháng 12/2026"

#### Scenario: No due date
- **WHEN** a plan has no next due date
- **THEN** no period label is shown

### Requirement: Month/year filter on plans
The plan list SHALL offer a month/year filter; with it set, only plans whose next due date falls in that month are listed, and pagination reflects the filtered set.

#### Scenario: Filter applied
- **WHEN** the user picks 11/2026
- **THEN** only plans with next due date in November 2026 are listed and an active-filter tag "Kỳ: Tháng 11/2026" can be removed

#### Scenario: No match
- **WHEN** no plan matches
- **THEN** the empty state offers clearing the filter

### Requirement: Recount without typed reason
The count screen SHALL NOT require the warehouse staff to type a reason when recounting or correcting a counted line; it SHALL record a default reason.

#### Scenario: Owner-requested recount
- **WHEN** staff enters a new quantity for a line the owner sent back
- **THEN** the saved count carries the owner's note, or the default "Đếm lại theo yêu cầu của chủ cửa hàng"

#### Scenario: Staff corrects own count
- **WHEN** staff changes an already counted line without an owner request
- **THEN** the saved count carries the default reason "Thủ kho sửa số đếm" and no extra input appears
