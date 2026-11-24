# Spec Delta

## Purpose
Keep a stocktake slip's scope limited to the locations that need counting, so the count screen lists only relevant lines.

## ADDED Requirements

### Requirement: Area quick-pick selects stocked locations only
The area quick-pick of the stocktake form SHALL add only locations that have stock rows and are not locked by another slip; the count of each quick-pick button SHALL equal the number of locations it would add.

#### Scenario: Area with one stocked location
- **WHEN** the area has locations DM01 (stocked) and DM02 to DM06 (no stock) and the user presses its quick-pick
- **THEN** only DM01 is added to "Vị trí kiểm kho" and the button reads the count 1

#### Scenario: Area without stocked locations
- **WHEN** no location of an area holds stock
- **THEN** its quick-pick button is disabled and the locations remain selectable by hand

#### Scenario: Stock data unavailable
- **WHEN** the options response carries no stock-by-location data
- **THEN** the quick-pick behaves as before and adds every unlocked location of the area

#### Scenario: Manual choice
- **WHEN** the user selects an empty location by hand
- **THEN** it is accepted into the scope

### Requirement: New plans name bins only
The plan create form SHALL NOT offer the "Khu vực kiểm" field; the plan edit form SHALL show it only when the plan already stores area codes, so saving never drops stored areas silently. Without the field the location validation message SHALL read "Chọn ít nhất một vị trí".

#### Scenario: Create a plan for one bin
- **WHEN** the user creates a plan and selects only DM01-CUSTODY-05
- **THEN** no area field is shown, the request carries no `areaCodes`, and slips generated from the plan contain only that bin

#### Scenario: Edit a plan that stores an area
- **WHEN** the user opens the edit form of a plan whose scope has `areaCodes`
- **THEN** the field shows the stored areas and they are resent on save unless the user removes them

#### Scenario: Edit a plan without areas
- **WHEN** the plan stores no area codes
- **THEN** the edit form shows no area field
