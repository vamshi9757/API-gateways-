# Student Fee Management System

A web-based student fee portal with role-based access control for students and campus administrators.

## Features

- **Role-Based Access Control**:
  - **Student Portal**: Students log in with their Roll Number and password. They can view their total fee, paid fee, pending balance, due date, and payment history. Students cannot access administrative controls or view other students' records.
  - **Admin Portal**: Administrators can access the full student directory, review individual student profiles and payment histories, record payments, update validated student and fee details, and view defaulters and collection summaries.
- **App Welcome Animation & Custom Logo**:
  - Animated full-screen splash screen on initial page load featuring a 3D bouncing emblem, pulsing neon aura rings, shimmering brand title, and loading progress bar before transitioning smoothly into the login screen.
  - Login and dashboards use a coordinated navy, indigo, and teal palette with subtle perspective depth and hover motion.
  - Distinct modern SVG emblem combining an academic graduation cap with a golden Rupee (`₹`) symbol.
- **Automated Fee Update Notifications**:
  - Whenever an admin modifies or edits any student's fee amounts, an instant notification is dispatched specifically to that student informing them of their new Total Fee, Amount Paid, and Remaining Balance.
  - Live notification bell (`🔔`) with unread badge counter in the top navbar.
- **Seamless Fee Payment Engine**:
  - Student and admin payment forms show only the exact outstanding balance; the server rejects payments that do not match the balance or attempt to pay a cleared account.
- **Bulk Student Enrollment & Auto-Generated Credentials**:
  - Admin can enroll one student or enter any positive whole-number batch size; larger batches may take longer to process.
  - Generates student login IDs (Roll Numbers) and unique passwords, with an exportable credentials CSV and a limited on-screen preview for large batches.
  - Automatically exports a downloadable "Credentials Slip (CSV)" for the admin to distribute to students.
  - Enrolled students can immediately log in using their assigned credentials.
- **Online Self-Payment Simulation**: Students can pay only their exact outstanding balance through the dashboard; the amount is preset and cannot be changed. The balance and clearly labeled demo receipt update only after the server confirms the payment record was saved; no real money is transferred.
- **Official No-Dues Clearance Certificate**: Students who have 100% cleared their fees can view, verify, and print their digitally certified official "No-Dues Certificate" for examination hall tickets and semester registration.
- **Notification & Fee Alert Center**: Interactive notification bell with unread alert badges, overdue reminders, and clearance notices.
- **Automated Defaulter Notices**: Admin can broadcast fee notices to all defaulters with one click or send custom alerts to individual students.
- **CSV / Spreadsheet Export**: Admin can export the student fee directory and financial records directly into a CSV spreadsheet.
- **Department & Academic Program Filters**: Filter records by branch/course (`B.Tech CSE`, `B.Tech IT`, `B.Tech ECE`, `B.Tech AI & DS`) alongside fee status.
- **Fee Settlement Progress Bar**: Visual progress tracking showing percentage paid and detailed breakdown (Tuition vs. Other Institutional charges).
- **AI Voice & Chat Assistant**:
  - Floating bottom-right assistant accessible across all screens.
  - **Voice & Text Input**: Ask questions by typing or speaking through the microphone (`🎙️`).
  - **Voice Readout (TTS)**: Assistant speaks responses aloud with speech synthesis, with a toggleable mute button (`🔊`/`🔇`).
  - **Role-Aware Context**:
    - **For Students**: Answers queries on pending balance, amount paid, due dates, fee breakdown, triggers No-Dues Certificate generation, and can directly open the payment gateway on voice command ("Pay my fee").
    - **For Admin**: Refreshes live student balances and payment history; answers collection, course/year, and defaulter reports; can open payment, enrollment, and edit forms; can delete a student only after confirmation; and supports CSV exports and tab switching.
- **Defaulters Tracking**: Live filter of students with unpaid or overdue balances.
- **Receipt Generation**: Printable payment receipts with receipt number, payment mode, and timestamp.
- **Zero External Dependencies**: Built with Python standard library and SQLite3. No `pip install` or external packages required.

---

## Getting Started

### 1. Start the Server
Run the application from the project root:
```bash
python3 app.py
```

### 2. Access the Web Portal
Open your browser and navigate to:
```
http://localhost:8080
```

---

## Pre-Configured Accounts

### Administrator Account
- **Username:** `admin`
- **Password:** `admin@123`
- **Privileges:** Full administrative rights (enroll students, collect fees, update records, delete profiles, view defaulters ledger).

### Sample Student Accounts
| Roll Number | Password | Name | Total Fee | Paid | Pending | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `21B81A0501` | `student123` | Aarav Sharma | ₹85,000 | ₹50,000 | ₹35,000 | Partial |
| `21B81A0502` | `student123` | Priya Patel | ₹85,000 | ₹85,000 | ₹0 | Cleared |
| `21B81A0503` | `student123` | Rohan Verma | ₹78,000 | ₹20,000 | ₹58,000 | Partial |
| `21B81A0504` | `student123` | Sneha Reddy | ₹92,000 | ₹0 | ₹92,000 | Unpaid |

---

## Project Structure

```
├── app.py            # HTTP request router and REST API endpoints
├── database.py       # SQLite database initialization, schema, and sample data
├── fees.db           # Persistent SQLite database
├── static/
│   ├── index.html    # Unified web interface (Auth, Student View, Admin View)
│   ├── css/
│   │   └── style.css # Responsive styles and printable receipt layout
│   └── js/
│       └── app.js    # Client-side state, API calls, and view rendering
└── README.md
```
