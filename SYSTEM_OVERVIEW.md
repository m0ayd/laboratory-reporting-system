# Laboratory Reporting System - Current State Overview

## 1. System Overview

### Purpose of the System
The Laboratory Reporting System is a desktop application designed for medical laboratories to create, manage, and print patient test reports. It provides a streamlined workflow for entering test results, generating professional A4-formatted reports with Arabic language support, and maintaining an archive of all reports.

### Who Uses It
- Laboratory technicians who enter test results
- Laboratory administrators who manage settings and pricing
- Medical staff who need to view or reprint reports

### What Problems It Currently Solves
- Standardized test report generation with consistent formatting
- Automatic abnormal value detection and highlighting based on reference ranges
- Arabic language support for patient names and lab information
- Digital archive of all reports with search functionality
- Test price tracking and basic revenue reporting
- Backup and restore functionality for data protection
- Auto-incrementing lab codes for unique report identification

---

## 2. Existing Modules

### 2.1 Report Dashboard Module
**Main Functions:**
- Create new patient reports
- Select tests from predefined templates
- Enter patient information (name, sex, age, referred by)
- Input test results with real-time validation
- Live A4 preview of the report
- Save and print reports

**Inputs:**
- Patient information (name in Arabic, sex, age, age unit, referring doctor)
- Test date
- Test results (numeric or text values)
- Lab code (auto-generated or manual)

**Outputs:**
- Saved report in database
- Printed A4 report with lab header, patient info, test results, and footer
- Transaction records in finance module (on print/save)

### 2.2 Archive Module
**Main Functions:**
- Search and filter saved reports
- View report details
- Edit existing reports
- Reprint reports
- Delete reports

**Inputs:**
- Search filters: patient name, lab code, date range

**Outputs:**
- List of matching reports
- Report details for viewing/editing
- Reprinted reports

### 2.3 Finance Module
**Main Functions:**
- PIN-protected access (default PIN: 1234, admin override: admin123)
- View financial dashboard with revenue summaries
- Manage test prices
- Track transactions with missing prices
- Export financial reports to Excel
- Print financial reports

**Inputs:**
- PIN for authentication
- Date filter (today, last 7 days, last 30 days, custom range)
- Test prices
- Transaction price corrections

**Outputs:**
- Total revenue summary
- Transaction count
- Transaction history list
- Excel export file
- Printed financial report

### 2.4 Settings Module
**Main Functions:**
- Lab logo management (upload, remove)
- Lab settings configuration (name, address, phone, email, specialist info)
- Test template management (view, edit, delete, reload)
- Backup and restore operations
- Application updates management

**Inputs:**
- Logo image file
- Lab configuration values
- Template modifications
- Backup files

**Outputs:**
- Updated settings
- Backup files (.json format)
- Restored data

---

## 3. Sales / Revenue Handling (Current State)

### How Tests or Services Are Registered
- When a report is saved or printed for the first time, transactions are automatically created in the finance database
- Each test in a report creates a separate transaction record
- Transactions are linked to the report via reportId

### How Prices Are Handled
- Test prices are stored in a dedicated `test_prices` table
- Default prices are loaded on first installation (65 predefined tests)
- Prices can be manually edited, added, or deleted in the Price Management section
- If a test has no configured price, the transaction is flagged as "missing price"
- Missing prices can be corrected inline in the transaction history

### How Daily Income Is Calculated
- Revenue is calculated by summing all transaction prices within the selected date range
- Supported date filters: Today, Last 7 Days, Last 30 Days, Custom Range
- Total revenue and transaction count are displayed on the dashboard

### Payment Methods Currently Recorded
- Not currently supported
- All transactions are recorded without payment method distinction
- No cash/card/credit differentiation exists

---

## 4. Expense Handling (Current State)

### How Expenses Are Recorded
- Not currently supported
- The system has no expense tracking functionality

### What Types of Expenses Are Currently Supported
- None

### What Is Missing or Not Tracked Yet
- Operating expenses (rent, utilities, salaries)
- Supply/consumable costs
- Equipment maintenance costs
- Any form of expense categorization
- Profit/loss calculations
- Net income reporting

---

## 5. Users & Permissions

### Existing User Roles
The system does not have a formal user management system. Instead, it uses PIN-based access control for sensitive areas:

1. **General User (No PIN Required)**
   - Can access: Report Dashboard, Archive, basic Settings (logo, lab settings, backup)
   
2. **Finance Access (PIN Protected)**
   - Default PIN: `1234`
   - Admin Override: `admin123`
   - Can access: Finance Dashboard, Price Management, Finance Settings
   
3. **Template Editor Access (PIN Protected)**
   - Default PIN: `1234`
   - Can access: Test template editing

### What Each Role Can and Cannot Do

**General User:**
- Can: Create reports, view/edit/delete reports, print reports, manage logo, update lab settings, backup/restore data
- Cannot: Access finance module, edit test templates

**Finance Access:**
- Can: View revenue reports, manage test prices, export financial data, change finance PIN
- Cannot: Modify test templates (requires separate PIN entry)

**Template Editor Access:**
- Can: View, edit, delete, and reload test templates
- Cannot: Access finance module without separate authentication

---

## 6. Data & Records

### What Data Is Stored

**Reports Table:**
- Report ID (UUID)
- Lab Code (unique integer)
- Patient Information (JSON: name, sex, age, ageUnit, referredBy)
- Test Date
- Print Date
- Created/Updated timestamps
- Tests (JSON array of test results)

**Templates Table:**
- Template ID
- Name (English)
- Name Arabic
- Category
- Is Complex flag
- Fields (JSON array with reference ranges, units, formulas)
- Created/Updated timestamps

**Settings Table (Single Row):**
- Lab Name (Arabic)
- Lab Name (English)
- Specialist Info
- Address
- Phone
- Email
- Logo Path
- Lab Code Counter
- GitHub Repo URL
- Last Backup Date
- Category Order

**Transactions Table:**
- Transaction ID
- Report ID (foreign key)
- Lab Code
- Patient Name
- Test Name
- Test Price
- Has Missing Price flag
- DateTime
- Created timestamp

**Test Prices Table:**
- Price ID
- Test Name (unique)
- Price
- Created/Updated timestamps

**Finance Settings Table (Single Row):**
- PIN Hash (SHA-256)
- Admin Override Hash (SHA-256)
- Created/Updated timestamps

### What Data Is Not Stored
- User accounts or login credentials
- Audit logs of who made changes
- Payment method information
- Expense records
- Inventory/supply data
- Patient contact information
- Patient medical history
- Test result images or attachments
- Multiple lab/branch data

### Manual or Trust-Based Processes Currently Used
- PIN codes are shared among users (no individual accountability)
- No audit trail for report modifications
- No verification of who printed or edited a report
- Price corrections are not logged with user attribution
- Backup responsibility is manual (user must remember to backup)

---

## 7. Reports & Outputs

### Available Reports

**Patient Test Reports:**
- A4 formatted lab report with header, patient info, test results, footer
- Abnormal values highlighted in red with directional arrows (↑/↓)
- Multi-page support for complex tests
- Arabic font support (Noto Sans Arabic embedded)

**Financial Reports:**
- Revenue summary (total revenue, transaction count)
- Transaction history list with date, lab code, patient, test, price
- Missing price warnings

### Time Ranges Supported
- Today
- Last 7 Days
- Last 30 Days
- Custom date range (start and end date)

### Export Formats
- **Patient Reports:** Print only (no PDF/Excel export)
- **Financial Reports:** 
  - Excel (.xlsx) export
  - Print to paper
- **Backup:** JSON file format

---

## 8. Limitations (Current System Only)

### User Management
- No individual user accounts
- No login/logout functionality
- No audit trail of user actions
- Shared PIN codes provide no accountability
- No role-based access control beyond PIN protection

### Financial Tracking
- No expense tracking capability
- No profit/loss calculation
- No payment method recording
- No invoice generation
- No accounts receivable tracking
- No tax calculation or reporting

### Data Management
- Single-lab only (no multi-branch support)
- No patient database (patient info is per-report only)
- No test result history per patient
- No data export for patient reports (print only)
- No cloud backup option

### Reporting
- Limited financial reporting (revenue only)
- No customizable report templates
- No statistical analysis of test results
- No trend analysis over time
- No test volume reporting by category

### Integration
- No integration with lab equipment
- No HL7/FHIR support
- No external system connectivity
- No SMS/email notification capability

### Security
- PIN stored as SHA-256 hash (no salting)
- No session timeout
- No failed login attempt limiting
- No data encryption at rest
- No network security (local application only)

### Operational
- No appointment/scheduling system
- No sample tracking
- No quality control module
- No reagent/inventory management
- No equipment maintenance tracking

---

*Document generated: January 6, 2026*
*System Version: 1.0.0*
