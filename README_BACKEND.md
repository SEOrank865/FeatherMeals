# FeatherMeals Backend Setup Guide

## Prerequisites
- Node.js installed on your system
- Google Cloud account for Google Sheets API
- Gmail account for sending emails

## Step 1: Install Dependencies
```bash
cd /home/spencer/CascadeProjects/hiking-meal-planning
npm install
```

## Step 2: Google Sheets Setup

### Create Google Sheets API Service Account
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable Google Sheets API
4. Go to "Credentials" > "Create Credentials" > "Service Account"
5. Download the JSON key file and save as `credentials.json`

### Create Google Sheet
1. Create a new Google Sheet
2. Set up columns: Timestamp, Email, Days, Distance, MealPlanData
3. Share the sheet with your service account email (from credentials.json)
4. Copy the spreadsheet ID from the URL (between `/d/` and `/edit`)

### Update .env file
```
SPREADSHEET_ID=your-spreadsheet-id-here
```

## Step 3: Gmail Setup

### Enable Gmail App Password
1. Go to your Google Account settings
2. Enable 2-factor authentication
3. Go to "App passwords" in security settings
4. Generate a new app password for this application
5. Copy the 16-character password

### Update .env file
```
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-16-character-app-password
```

## Step 4: Start the Backend Server
```bash
# Development mode (with auto-restart)
npm run dev

# Production mode
npm start
```

The server will start on `http://localhost:3001`

## Step 5: Test the Backend
```bash
# Test health endpoint
curl http://localhost:3001/api/health

# Test meal plan endpoint
curl -X POST http://localhost:3001/api/send-meal-plan \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","mealPlanData":{"days":[{"distance":10,"meals":[{"name":"Test Meal","calories":500}]}]}}'
```

## Step 6: Update Frontend (if needed)
The frontend is already configured to call `http://localhost:3001/api/send-meal-plan`

## File Structure
```
hiking-meal-planning/
  server.js              # Main backend server
  package.json           # Dependencies
  .env                   # Environment variables
  credentials.json       # Google Sheets service account key
  meal-planning.html     # Frontend (already updated)
```

## Troubleshooting

### Common Issues:
1. **Google Sheets API Error**: Make sure service account has editor access to the sheet
2. **Email Not Sending**: Check Gmail app password and 2FA settings
3. **CORS Error**: Backend handles CORS, but check if server is running
4. **Port Already in Use**: Change PORT in .env file

### Debug Mode:
Add console.log statements in server.js to debug API calls

## Production Deployment
For production deployment, consider:
- Using environment variables for security
- Setting up a proper domain and SSL
- Using a production email service (SendGrid, AWS SES)
- Implementing rate limiting and error handling
