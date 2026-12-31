# PeopleSphere — Human Resource Management System

PeopleSphere is a human resource management platform designed to organize employee information, recruitment activities, attendance, leave requests, performance, and HR operations in one workspace.

## Features

- Employee dashboard
- Employee directory and profiles
- Recruitment and candidate tracking
- Employee onboarding
- Attendance management
- Leave application and approval
- Department management
- Performance tracking
- Training management
- Payroll record simulation
- Employee document center
- HR reports and summaries
- Search, sorting, and filtering
- Role-based application views
- Profile and account settings

## User Roles

- Administrator
- HR Manager
- Department Manager
- Employee

## Technology Stack

- Python
- Flask
- Flask Blueprints
- HTML5
- CSS3
- JavaScript
- Bootstrap 5
- JSON file-based storage
- Flask Sessions

## Project Structure

```text
PeopleSphere/
├── app.py
├── config.py
├── requirements.txt
├── data/
├── blueprints/
│   ├── auth/
│   ├── dashboard/
│   ├── employees/
│   ├── recruitment/
│   ├── attendance/
│   ├── leave/
│   └── reports/
├── templates/
├── static/
│   ├── css/
│   ├── js/
│   └── assets/
└── README.md
```

## Installation

```bash
git clone YOUR_REPOSITORY_URL
cd PeopleSphere
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Open `http://127.0.0.1:5000/`.

## Storage and Security

Uses local JSON storage, password hashing, and Flask sessions. This is a local demonstration application and should not be used to store real sensitive employee information in production.

No database or external API key is required.

## Design Direction

A professional corporate identity with forest green, warm ivory, muted lime, and charcoal.

## Project Goal

To demonstrate a complete HR workflow management experience through a locally running web application.
