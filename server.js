const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');
const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Google Sheets Setup
const sheets = google.sheets('v4');
const auth = new google.auth.GoogleAuth({
    keyFile: 'credentials.json', // Your Google Sheets service account key
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
});

// Email Setup (using Nodemailer with Gmail)
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER, // Your Gmail address
        pass: process.env.EMAIL_PASS, // Your Gmail app password
    },
});

// Store email in Google Sheets
async function storeEmailInSheets(email, mealPlanData) {
    try {
        const client = await auth.getClient();
        const spreadsheetId = 'YOUR_SPREADSHEET_ID'; // Your Google Sheets ID
        
        const values = [
            [
                new Date().toISOString(),
                email,
                mealPlanData.days.length,
                mealPlanData.days.reduce((sum, day) => sum + parseFloat(day.distance || 0), 0),
                JSON.stringify(mealPlanData)
            ]
        ];

        const resource = {
            values,
        };

        const result = await sheets.spreadsheets.values.append({
            auth: client,
            spreadsheetId,
            range: 'Sheet1!A:E', // Adjust range as needed
            valueInputOption: 'RAW',
            resource,
        });

        console.log('Email stored in Google Sheets:', result.data);
        return result.data;
    } catch (error) {
        console.error('Error storing in Google Sheets:', error);
        throw error;
    }
}

// Generate Excel document (using xlsx library)
function generateExcelDocument(mealPlanData, email) {
    const XLSX = require('xlsx');
    
    // Create workbook
    const wb = XLSX.utils.book_new();
    
    // Trip Summary Sheet
    const summaryData = [
        ['FeatherMeals Meal Plan'],
        ['Email', email],
        ['Date', new Date().toLocaleDateString()],
        [],
        ['Trip Summary'],
        ['Total Days', mealPlanData.days.length],
        ['Total Distance (miles)', mealPlanData.days.reduce((sum, day) => sum + parseFloat(day.distance || 0), 0)],
        ['Total Elevation (ft)', mealPlanData.days.reduce((sum, day) => sum + parseFloat(day.elevation || 0), 0)]
    ];
    
    const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');
    
    // Daily Plans Sheet
    const dailyData = [['Day', 'Distance', 'Elevation', 'Temperature', 'Pack Weight', 'Meals', 'Total Calories']];
    
    mealPlanData.days.forEach((day, index) => {
        const mealsList = day.meals.map(meal => `${meal.name} (${meal.calories} cal, ${meal.weight})`).join('; ');
        const totalCalories = day.meals.reduce((sum, meal) => sum + meal.calories, 0);
        
        dailyData.push([
            `Day ${index + 1}`,
            `${day.distance || 0} miles`,
            `${day.elevation || 0} ft`,
            `${day.temperature || 70}°F`,
            `${day.packWeight || 0} lbs`,
            mealsList,
            totalCalories
        ]);
    });
    
    const dailySheet = XLSX.utils.aoa_to_sheet(dailyData);
    XLSX.utils.book_append_sheet(wb, dailySheet, 'Daily Plans');
    
    // Generate Excel file
    const excelBuffer = XLSX.write(wb, { type: 'buffer' });
    return excelBuffer;
}

// Send email with Excel attachment
async function sendMealPlanEmail(email, mealPlanData) {
    try {
        // Generate Excel document
        const excelBuffer = generateExcelDocument(mealPlanData, email);
        
        // Email content
        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: email,
            subject: 'Your FeatherMeals Meal Plan',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2 style="color: #2d3748;">Your FeatherMeals Meal Plan is Ready!</h2>
                    <p>Hello!</p>
                    <p>Your complete meal plan for your backpacking trip has been generated and is attached as an Excel file.</p>
                    <div style="background: #f7fafc; padding: 1rem; border-radius: 8px; margin: 1rem 0;">
                        <h3 style="color: #2d3748; margin-top: 0;">Your Trip Summary:</h3>
                        <ul style="color: #4a5568;">
                            <li>Total Days: ${mealPlanData.days.length}</li>
                            <li>Total Distance: ${mealPlanData.days.reduce((sum, day) => sum + parseFloat(day.distance || 0), 0)} miles</li>
                            <li>Total Elevation: ${mealPlanData.days.reduce((sum, day) => sum + parseFloat(day.elevation || 0), 0)} ft</li>
                        </ul>
                    </div>
                    <p>The attached Excel file includes:</p>
                    <ul>
                        <li>Detailed daily meal breakdowns</li>
                        <li>Calorie calculations for each day</li>
                        <li>Pack weight estimates</li>
                        <li>Recipe suggestions</li>
                    </ul>
                    <p>For detailed cooking instructions and more recipes, visit our website at <a href="https://feathermeals.com" style="color: #3182ce;">feathermeals.com</a></p>
                    <p style="margin-top: 2rem;">Happy trails!</p>
                    <p style="color: #718096; font-size: 0.9rem;">The FeatherMeals Team</p>
                </div>
            `,
            attachments: [
                {
                    filename: `FeatherMeals_Meal_Plan_${new Date().toISOString().split('T')[0]}.xlsx`,
                    content: excelBuffer,
                    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                }
            ]
        };
        
        const result = await transporter.sendMail(mailOptions);
        console.log('Email sent successfully:', result.messageId);
        return result;
    } catch (error) {
        console.error('Error sending email:', error);
        throw error;
    }
}

// API Routes
app.post('/api/send-meal-plan', async (req, res) => {
    try {
        const { email, mealPlanData } = req.body;
        
        if (!email || !mealPlanData) {
            return res.status(400).json({ error: 'Email and meal plan data are required' });
        }
        
        // Store email in Google Sheets
        await storeEmailInSheets(email, mealPlanData);
        
        // Send email with Excel attachment
        await sendMealPlanEmail(email, mealPlanData);
        
        res.json({ 
            success: true, 
            message: 'Meal plan sent successfully!',
            email: email
        });
        
    } catch (error) {
        console.error('Error in send-meal-plan:', error);
        res.status(500).json({ 
            error: 'Failed to send meal plan',
            details: error.message 
        });
    }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ status: 'Server is running', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
