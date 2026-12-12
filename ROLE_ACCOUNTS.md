# ConnectED — Working Role Accounts

Server: http://localhost:8000 (running)

All accounts below are verified to sign in and load related data through the API.

## 1. Fully connected demo set (recommended)

| Role | Username | Password | Linked data |
|---|---|---|---|
| Super admin | `superadmin` | `SuperAdmin@123` | Every module, every user, full fleet and academics |
| Teacher | `teacher5` | `Teacher@123` | Homeroom of 10 A (the student's class), subjects, timetable, exams, assignments, attendance |
| Student | `student` | `Student@123` | ကျော်ကျော် · 10 A · bus TTU-001 · attendance · timetable · exams · assignments |
| Parent | `parent` | `Parent@123` | ဦးဇော်ဝင်း · children ကျော်ကျော် (10 A) and စုစုလွင် (9 B) · attendance · bus tracking |
| Driver | `driver` | `Driver@123` | ဦးမြင့်ဦး · bus TTU-001 · route, riders, 2 trips, live location |

The chain is complete: the parent's two children are both assigned to the driver's bus, and the teacher is the homeroom teacher of the student's class. The admin can see all of it.

Alternate teacher with full homeroom access: `teacher` / `Teacher@123` (homeroom of 11 A and 9 A).

## 2. Bulk accounts

Every bulk account now has related data:

- 112 students — all have a parent, a class, a bus/route/stop assignment, and 5 days of attendance
- 101 parents — all have at least one child
- 101 teachers — all have classes, subjects and teaching assignments
- 101 drivers — all have a bus, route, at least one rider, two trips and GPS history

Passwords by role: `Admin@123`, `Teacher@123`, `Student@123`, `Parent@123`, `Driver@123`.

Examples:

| Role | Username | Password |
|---|---|---|
| Admin | `admin6` | `Admin@123` |
| Teacher | `teacher6` | `Teacher@123` |
| Student | `student12` | `Student@123` |
| Parent | `parent6` | `Parent@123` |
| Driver | `driver8` | `Driver@123` |

Full list: `BULK_USER_CREDENTIALS.json`.

## 3. Role access

| Function | Admin | Teacher | Student | Parent | Driver |
|---|---|---|---|---|---|
| User management | ✓ | read | — | — | — |
| Classes / subjects / exams / assignments | ✓ | own classes | own class | own children | — |
| Attendance | ✓ | homeroom or own lessons | own | own children | — |
| Timetable | ✓ | own | own class | own children | — |
| Transport / fleet | ✓ | — | own bus | own children's bus | own bus, riders, trips |
| Announcements / messages | ✓ | ✓ | ✓ | ✓ | ✓ |

Teacher daily (class-wide) attendance is homeroom-only by design. `teacher5` is homeroom of 10 A, so it works fully for the demo student; bulk teachers cover subject pages and lesson-based attendance.

The Results page was removed earlier; results data still exists in the database but is no longer shown.
