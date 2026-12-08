@block @block_le_dashboard @block_le_dashboard_crossdb
Feature: Dates show in the user's profile time zone, with the device's time only as a note
  In order to read the deadline the university holds me to
  As a student whose device is in another time zone than my profile
  I need the date in my profile time zone, labelled with that zone, and my device's time in the note

  # Pierre, 2026-12-07: "All users, rely on profile timezone, rather than server time. Students: Flip the
  # tooltip/displayed time. When device time and profile time mismatch, displayed time gets 'UTC (London)' (or
  # appropriate timezone names to marker), tooltip time becomes the device time. Staff: displayed time is profile
  # time."
  #
  # Today (beta23, local-time.feature and consistent-dates.feature): Moodle draws every date in the user's profile
  # time zone, then amd/src/localtime.js swaps it for the device's time, in every view, with a globe note giving the
  # profile time, and recounts "Due in N days" in the device's zone.
  #
  # Supersedes the 2026-10-09 rule (device time on the row, profile time in the note). Scope and defaults:
  # scopes/profile-time-zone.feature (approved 2026-12-08, label "GMT/BST (London)").

  Background:
    Given the following "courses" exist:
      | fullname | shortname |
      | Module 1 | M1        |
    And the following "users" exist:
      | username | firstname | lastname | timezone      |
      | student1 | Sam       | Student  | Europe/London |
      | teacher1 | Tia       | Teacher  | Europe/London |
    And the following "course enrolments" exist:
      | user     | course | role           |
      | student1 | M1     | student        |
      | teacher1 | M1     | editingteacher |
      | teacher1 | M1     | moduleconvenor |
    And the My assessments block is configured with summative tag "summative" and formative tag "formative"
    And the My assessments block treats "moduleconvenor" as a module convenor role
    And a summative "assign" "A1" in "M1" is due "14 October 2026 13:30" in "Europe/London"
    And the My assessments index is up to date

  @javascript
  Scenario: Same zone on device and profile: nothing added
    Given my browser's time zone is "Europe/London"
    When I log in as "student1" and view my dashboard
    Then the "Due" date of "A1" should read "14 Oct 2026, 13:30"
    And "A1" should not have a time zone label
    And "A1" should not have a time zone icon

  @javascript
  Scenario: A student on another zone sees profile time, labelled, with the device's time in the note
    Given my browser's time zone is "America/New_York"
    When I log in as "student1" and view my dashboard
    Then the "Due" date of "A1" should read "14 Oct 2026, 13:30"
    And the "Due" date of "A1" should have the time zone label "BST (London)"
    And the time zone icon of "A1" should be "earth-americas"
    When I click on the time zone icon of "A1"
    Then the time zone note of "A1" should say "Your device's time (America/New_York): 14 Oct 2026, 08:30"

  @javascript
  Scenario: The device's time crosses midnight in the note, not on the row
    Given a summative "assign" "A2" in "M1" is due "14 October 2026 23:30" in "Europe/London"
    And the My assessments index is up to date
    And my browser's time zone is "Asia/Tokyo"
    When I log in as "student1" and view my dashboard
    Then the "Due" date of "A2" should read "14 Oct 2026, 23:30"
    When I click on the time zone icon of "A2"
    Then the time zone note of "A2" should say "Your device's time (Asia/Tokyo): 15 Oct 2026, 07:30"

  @javascript
  Scenario: The profile zone is the one shown, whatever the server's
    Given the user "student1" has the time zone "Asia/Shanghai"
    And my browser's time zone is "Europe/London"
    When I log in as "student1" and view my dashboard
    Then the "Due" date of "A1" should read "14 Oct 2026, 20:30"
    And the "Due" date of "A1" should have the time zone label "GMT+8 (Shanghai)"
    When I click on the time zone icon of "A1"
    Then the time zone note of "A1" should say "Your device's time (Europe/London): 14 Oct 2026, 13:30"

  @javascript
  Scenario: A profile set to the device's zone shows no label
    Given the user "student1" has the time zone "America/New_York"
    And my browser's time zone is "America/New_York"
    When I log in as "student1" and view my dashboard
    Then the "Due" date of "A1" should read "14 Oct 2026, 08:30"
    And "A1" should not have a time zone label
    And "A1" should not have a time zone icon

  @javascript
  Scenario: Day counts follow the profile zone, not the device's
    Given it is now "Mon 12 October 2026 09:00" in "Europe/London"
    And a summative "assign" "A3" in "M1" is due "14 October 2026 00:30" in "Europe/London"
    And the My assessments index is up to date
    And my browser's time zone is "America/New_York"
    When I log in as "student1" and view my dashboard
    Then "A3" should show "Due in 2 days"

  @javascript
  Scenario: Staff see profile time with no label or icon
    Given it is now "Mon 12 October 2026 09:00" in "Europe/London"
    And my browser's time zone is "America/New_York"
    When I log in as "teacher1" and view the "Convenor view"
    Then the "Submission deadline" date of "A1" should read "14 Oct 2026, 13:30"
    And "A1" should not have a time zone label
    And "A1" should not have a time zone icon

  @javascript
  Scenario: Dates stay in profile time after Refresh
    Given my browser's time zone is "America/New_York"
    When I log in as "student1" and view my dashboard
    And I press "Refresh" in the "My assessments" block
    Then the "Due" date of "A1" should read "14 Oct 2026, 13:30"
    And the "Due" date of "A1" should have the time zone label "BST (London)"
