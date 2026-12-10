🏋️ AMF THE GYM — Pusad

Full-stack website for AMF THE GYM (आंफ द जिम), Vasantrao Naik Chowk, Pusad, Maharashtra

Show Image Show Image Show Image Show Image Show Image

📌 About

A modern, mobile-first website for a local gym in Pusad, built to help new members discover the gym, check plans and timings, and enquire instantly through WhatsApp or an online form. The owner manages enquiries, members, pricing and timings from a secure admin panel — no code changes needed.

✨ Features
🌐 Website
Bold, responsive dark design with lime accent
Membership plans loaded live from the database
Morning & evening batch timings with a live Open Now / Closed badge
BMI calculator
Enquiry form saved directly to the database
One-tap Call and WhatsApp buttons, plus a floating WhatsApp chat button
Plan-specific WhatsApp messages from each pricing card
Embedded Google Map with directions
English / मराठी language toggle
Local SEO tags
🔐 Admin Panel (/admin)
Secure login (bcrypt + sessions)
Dashboard: new enquiries, active members, memberships expiring soon
Manage enquiries — search, filter, mark as Contacted / Joined
Manage members — auto-calculated end dates, expiry highlights
Edit plan prices and gym timings (updates the site instantly)
💪 Membership Plans
Plan	Price	Per Month
Monthly	₹600	₹600
Quarterly	₹1,500	₹500
Yearly	₹4,000	~₹333
⏰ Timings
Batch	Time
Morning	5:00 AM – 10:00 AM
Evening	5:00 PM – 10:00 PM
📸 Screenshots
Home	Membership
Home	Membership
Enquiry	Admin Dashboard
Enquiry	Admin

Add your screenshots to a screenshots/ folder with the names above.

🛠️ Tech Stack
Layer	Technology
Frontend	HTML, Tailwind CSS, Vanilla JavaScript
Backend	Node.js, Express.js
Database	MySQL (mysql2)
Auth	bcrypt, express-session
Config	dotenv
📁 Project Structure
amf-gym-website/
├── public/            # Website + admin pages, CSS, JS
│   ├── index.html
│   ├── admin/
│   └── js/
├── routes/            # API routes
├── db/                # Database connection
├── server.js          # Express server
├── schema.sql         # Database tables + seed data
├── seed-admin.js      # Creates the first admin user
├── .env.example
└── README.md
🚀 Getting Started
Prerequisites
Node.js (v18+)
MySQL (v8+)
Installation
bash
# 1. Clone the repository
git clone https://github.com/sarthyambal/amf-gym-website.git
cd amf-gym-website

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env
# then edit .env with your MySQL credentials and admin password

# 4. Create the database and tables
mysql -u root -p < schema.sql

# 5. Create the admin account
node seed-admin.js

# 6. Start the server
node server.js

Open http://localhost:3000 for the website and http://localhost:3000/admin for the admin panel.

Environment Variables
env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=amf_gym
SESSION_SECRET=your_secret_key
ADMIN_USERNAME=admin
ADMIN_PASSWORD=your_admin_password
🔌 API Endpoints
Method	Endpoint	Description
GET	/api/health	Server & database status
GET	/api/plans	Membership plans
GET	/api/settings	Timings & contact info
POST	/api/enquiry	Submit an enquiry

Admin routes are protected and require login.

📍 Location

AMF THE GYM Vasantrao Naik Chowk, Pusad, Maharashtra 445204 Plus code: WH3F+W3 Pusad

👨‍💻 Developer

Sarth Yambal B.Tech Information Technology — Walchand Institute of Technology, Solapur
