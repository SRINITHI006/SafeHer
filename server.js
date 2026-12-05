require('dotenv').config();

const express = require("express");
const path = require("path");
const twilio = require('twilio');
const AWS = require('aws-sdk');
const cors = require('cors');
const bodyParser = require('body-parser');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');
const fs = require('fs').promises;

// Twilio Configuration
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const client = twilio(accountSid, authToken);
const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;

AWS.config.update({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION
});

const dynamodb = new AWS.DynamoDB.DocumentClient();

// AWS SNS Configuration
const sns = new AWS.SNS();

const app = express();

app.use(express.static(path.join(__dirname)));

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

// Security middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com"],
            scriptSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", "data:", "https:"],
        },
    },
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: {
        error: 'Too many requests from this IP, please try again later.'
    }
});

app.use('/api/', limiter);

// CORS configuration
app.use(cors({
    origin: ['http://localhost:3000', 'http://127.0.0.1:5500', 'http://localhost:5500'],
    credentials: true
}));

// Body parsing middleware
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));

// Logging middleware
app.use(morgan('combined'));

// In-memory storage (in production, use MongoDB/PostgreSQL)
let users = new Map();
let trips = new Map();
let sosAlerts = new Map();
let contacts = new Map();
let notifications = [];
let dashboardStats = {
    activeTrips: 127,
    sosAlerts: 3,
    safeArrivals: 892,
    totalUsers: 50000,
    safetyRate: 99
};

// Utility Functions
const generateId = () => Math.random().toString(36).substr(2, 9);
const getCurrentTimestamp = () => new Date().toISOString();

// Phone Number Validation and Sanitization
function validateAndSanitizePhone(phoneNumber) {
    if (!phoneNumber) {
        return {
            isValid: false,
            sanitizedNumber: null,
            error: 'Phone number is required'
        };
    }

    // Remove all non-numeric characters except +
    let cleanNumber = phoneNumber.toString().replace(/[^0-9+]/g, '');

    // If number doesn't start with +, assume Indian number and add +91
    if (!cleanNumber.startsWith('+')) {
        // Remove leading 0 if present (common in Indian numbers)
        if (cleanNumber.startsWith('0')) {
            cleanNumber = cleanNumber.substring(1);
        }

        // Validate Indian mobile number (10 digits)
        if (cleanNumber.length === 10 && /^[6-9]/.test(cleanNumber)) {
            return {
                isValid: true,
                sanitizedNumber: '+91' + cleanNumber,
                error: null
            };
        } else if (cleanNumber.length === 10) {
            return {
                isValid: false,
                sanitizedNumber: null,
                error: 'Invalid Indian mobile number. Must start with 6, 7, 8, or 9'
            };
        } else {
            return {
                isValid: false,
                sanitizedNumber: null,
                error: 'Invalid phone number. Enter 10 digits for Indian numbers or include country code'
            };
        }
    } else {
        // International number validation
        if (cleanNumber.startsWith('+91')) {
            const indianNumber = cleanNumber.substring(3);
            if (indianNumber.length === 10 && /^[6-9]/.test(indianNumber)) {
                return {
                    isValid: true,
                    sanitizedNumber: cleanNumber,
                    error: null
                };
            } else {
                return {
                    isValid: false,
                    sanitizedNumber: null,
                    error: 'Invalid Indian mobile number format'
                };
            }
        } else {
            // Other international numbers (basic validation)
            const numberOnly = cleanNumber.substring(1); // Remove +
            if (numberOnly.length >= 10 && numberOnly.length <= 15 && /^\d+$/.test(numberOnly)) {
                return {
                    isValid: true,
                    sanitizedNumber: cleanNumber,
                    error: null
                };
            } else {
                return {
                    isValid: false,
                    sanitizedNumber: null,
                    error: 'Invalid international phone number format'
                };
            }
        }
    }
}

// Enhanced SMS sending with validation
async function sendSMSWithValidation(to, message) {
    try {
        // Validate and sanitize the phone number
        const phoneValidation = validateAndSanitizePhone(to);

        if (!phoneValidation.isValid) {
            console.error('Invalid phone number for SMS:', phoneValidation.error);
            return {
                success: false,
                error: phoneValidation.error,
                sid: null
            };
        }

        // Send SMS with validated number
        const smsResult = await client.messages.create({
            body: message,
            from: twilioPhoneNumber,
            to: phoneValidation.sanitizedNumber
        });

        console.log(`SMS sent successfully to ${phoneValidation.sanitizedNumber}. SID: ${smsResult.sid}`);

        return {
            success: true,
            error: null,
            sid: smsResult.sid,
            sanitizedNumber: phoneValidation.sanitizedNumber
        };

    } catch (error) {
        console.error('SMS sending error:', error);
        return {
            success: false,
            error: error.message,
            sid: null
        };
    }
}

// Initialize sample data
const initializeSampleData = () => {
    // Sample user
    const sampleUser = {
        id: generateId(),
        name: 'Jane Doe',
        phone: '+1234567890',
        email: 'jane.doe@example.com',
        createdAt: getCurrentTimestamp(),
        isPremium: true,
        emergencyContacts: [
            { name: 'Mom', phone: '+1234567891', relationship: 'mother' },
            { name: 'Best Friend', phone: '+1234567892', relationship: 'friend' }
        ]
    };
    users.set(sampleUser.id, sampleUser);
    
    // Sample trip
    const sampleTrip = {
        id: generateId(),
        userId: sampleUser.id,
        name: 'Jane Doe',
        phone: '+1234567890',
        source: 'Times Square',
        destination: 'Central Park',
        emergencyContact: '+1234567891',
        transport: 'walking',
        tripTime: getCurrentTimestamp(),
        status: 'active',
        route: {
            waypoints: [
                { lat: 40.7580, lng: -73.9855, timestamp: getCurrentTimestamp() },
                { lat: 40.7614, lng: -73.9776, timestamp: getCurrentTimestamp() }
            ],
            riskLevel: 'low'
        },
        createdAt: getCurrentTimestamp()
    };
    trips.set(sampleTrip.id, sampleTrip);
};

// API Routes

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: getCurrentTimestamp(),
        version: '2.0.0',
        uptime: process.uptime()
    });
});

// User Management
app.post('/api/users/register', async (req, res) => {
    try {
        const { name, phone, email, password } = req.body;
        
        if (!name || !phone || !email) {
            return res.status(400).json({
                success: false,
                message: 'Name, phone, and email are required'
            });
        }

        const userId = generateId();
        const user = {
            id: userId,
            name,
            phone,
            email,
            password: password ? Buffer.from(password).toString('base64') : undefined, // In production, use bcrypt
            createdAt: getCurrentTimestamp(),
            isPremium: false,
            emergencyContacts: [],
            tripHistory: []
        };

        users.set(userId, user);
        
        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            data: {
                id: user.id,
                name: user.name,
                phone: user.phone,
                email: user.email,
                createdAt: user.createdAt
            }
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

app.get('/api/users/:userId', (req, res) => {
    const { userId } = req.params;
    const user = users.get(userId);
    
    if (!user) {
        return res.status(404).json({
            success: false,
            message: 'User not found'
        });
    }

    // Remove sensitive data
    const { password, ...safeUser } = user;
    
    res.json({
        success: true,
        data: safeUser
    });
});

// Trip Management
app.post('/api/trip', async (req, res) => {
    console.log('🚀 Trip API called');
    
    try {
        const { name, phone, source, destination, emergencyContact, transport, tripTime, userId } = req.body;

        // Validate required fields first
        if (!name || !phone || !source || !destination || !emergencyContact) {
            console.log('❌ Validation failed: Missing required fields');
            return res.status(400).json({
                success: false,
                message: 'All required fields must be provided'
            });
        }

        // Validate emergency contact number
        const phoneValidation = validateAndSanitizePhone(emergencyContact);
        if (!phoneValidation.isValid) {
            console.log('❌ Phone validation failed:', phoneValidation.error);
            return res.status(400).json({
                success: false,
                message: phoneValidation.error,
                field: 'emergencyContact'
            });
        }

        // Use validated phone number
        const validatedEmergencyContact = phoneValidation.sanitizedNumber;

        // Send SMS with validation
        console.log('📱 Sending SMS to emergency contact:', validatedEmergencyContact);
        const smsResult = await sendSMSWithValidation(validatedEmergencyContact, 
            `${name} started a trip from ${source} to ${destination}. SafeHer - Women Safety System`);

        console.log('📞 SMS sent result:', smsResult);

        // Initiate voice call (optional - only if needed)
        client.calls.create({
            twiml: `
                <Response>
                    <Say voice="alice">
                        This is SafeHer emergency alert.
                        ${name} has started a trip from ${source} to ${destination}.
                    </Say>
                </Response>
            `,
            from: twilioPhoneNumber,
            to: validatedEmergencyContact
        })
        .then(call => {
            console.log("📞 Voice call initiated:", call.sid);
        })
        .catch(error => {
            console.log("❌ Voice call error:", error);
        });

        const tripId = generateId();
        const trip = {
            tripId: tripId,
            userId: userId || 'anonymous',
            name,
            phone,
            source,
            destination,
            emergencyContact: validatedEmergencyContact,
            transport: transport || 'walking',
            tripTime: tripTime || getCurrentTimestamp(),
            status: 'active',
            route: {
                waypoints: [],
                riskLevel: 'low',
                deviation: 0
            },
            createdAt: getCurrentTimestamp(),
            updatedAt: getCurrentTimestamp()
        };

        trips.set(tripId, trip);
        
        const params = {
            TableName: "Trips",
            Item: {
                tripId: tripId.toString(),
                name: name,
                phone: phone,
                source: source,
                destination: destination,
                emergencyContact: validatedEmergencyContact,
                transport: transport || "walking",
                createdAt: getCurrentTimestamp()
            }
        };

        console.log("🚀 Sending to DynamoDB:");
        console.log(params);

        await dynamodb.put(params).promise();

        console.log("✅ DynamoDB insert success");
        
        // Update dashboard stats
        dashboardStats.activeTrips++;

        // Log SMS result
        if (smsResult.success) {
            console.log(`✅ Emergency contact notified: ${smsResult.sanitizedNumber}`);
            console.log(`📱 SMS SID: ${smsResult.sid}`);
        } else {
            console.log(`❌ SMS failed: ${smsResult.error}`);
        }

        // Simulate sending notification to emergency contact
        console.log(`🚨 Trip Alert: ${name} started journey from ${source} to ${destination}`);
        console.log(`📞 Emergency contact: ${validatedEmergencyContact}`);

        // Create notification
        const notification = {
            id: generateId(),
            type: 'trip_started',
            title: 'Trip Started',
            message: `${name} has started a journey from ${source} to ${destination}`,
            timestamp: getCurrentTimestamp(),
            userId: trip.userId
        };
        notifications.push(notification);

        console.log('✅ Trip created successfully, ID:', trip.tripId);
        
        return res.status(201).json({
            success: true,
            message: 'Trip started successfully',
            data: {
                tripId: trip.tripId,
                status: trip.status,
                emergencyContactNotified: smsResult.success,
                emergencyContactNumber: validatedEmergencyContact,
                smsSid: smsResult.sid,
                smsError: smsResult.error
            }
        });
    } catch (error) {
        console.error('Trip creation error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to start trip'
        });
    }
});

app.get('/api/trips/:tripId', (req, res) => {
    const { tripId } = req.params;
    const trip = trips.get(tripId);
    
    if (!trip) {
        return res.status(404).json({
            success: false,
            message: 'Trip not found'
        });
    }

    res.json({
        success: true,
        data: trip
    });
});

app.put('/api/trips/:tripId/location', async (req, res) => {
    try {
        const { tripId } = req.params;
        const { lat, lng, timestamp } = req.body;
        
        const trip = trips.get(tripId);
        if (!trip) {
            return res.status(404).json({
                success: false,
                message: 'Trip not found'
            });
        }

        // Add waypoint to route
        const waypoint = {
            lat: parseFloat(lat),
            lng: parseFloat(lng),
            timestamp: timestamp || getCurrentTimestamp()
        };
        
        trip.route.waypoints.push(waypoint);
        trip.updatedAt = getCurrentTimestamp();

        // Analyze route for safety
        const riskAnalysis = analyzeRouteSafety(trip);
        trip.route.riskLevel = riskAnalysis.riskLevel;
        trip.route.deviation = riskAnalysis.deviation;

        trips.set(tripId, trip);

        res.json({
            success: true,
            message: 'Location updated',
            data: {
                riskLevel: trip.route.riskLevel,
                deviation: trip.route.deviation
            }
        });
    } catch (error) {
        console.error('Location update error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update location'
        });
    }
});

app.delete('/api/trips/:tripId', (req, res) => {
    const { tripId } = req.params;
    const trip = trips.get(tripId);
    
    if (!trip) {
        return res.status(404).json({
            success: false,
            message: 'Trip not found'
        });
    }

    trip.status = 'completed';
    trip.completedAt = getCurrentTimestamp();
    trips.set(tripId, trip);
    
    // Update dashboard stats
    dashboardStats.activeTrips--;
    dashboardStats.safeArrivals++;

    res.json({
        success: true,
        message: 'Trip completed successfully'
    });
});

// SOS Emergency System
app.post('/api/sos', async (req, res) => {
    try {
        const { location, timestamp, contacts, userId, tripId } = req.body;
        
        const sosId = generateId();
        const sosAlert = {
            id: sosId,
            userId: userId || 'anonymous',
            tripId: tripId || null,
            location: location || { lat: 40.7128, lng: -74.0060 },
            contacts: contacts || [],
            status: 'active',
            timestamp: timestamp || getCurrentTimestamp(),
            resolvedAt: null
        };

        sosAlerts.set(sosId, sosAlert);
        
        // Update dashboard stats
        dashboardStats.sosAlerts++;

        // Simulate emergency response
        console.log('🚨🚨🚨 SOS ALERT ACTIVATED 🚨🚨🚨');
        console.log(`Location: ${sosAlert.location.lat}, ${sosAlert.location.lng}`);
        console.log(`Contacts notified: ${sosAlert.contacts.length}`);
        
        // Send to emergency services (simulation)
        await sendEmergencyServices(sosAlert);

        // Create notification
        const notification = {
            id: generateId(),
            type: 'sos_alert',
            title: '🚨 EMERGENCY SOS',
            message: 'SOS alert has been activated and emergency services have been notified',
            timestamp: getCurrentTimestamp(),
            userId: sosAlert.userId
        };
        notifications.push(notification);

        res.status(201).json({
            success: true,
            message: 'SOS alert activated successfully',
            data: {
                sosId: sosAlert.id,
                emergencyServicesNotified: true,
                contactsNotified: sosAlert.contacts.length
            }
        });
    } catch (error) {
        console.error('SOS activation error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to activate SOS'
        });
    }
});

app.get('/api/sos/:sosId', (req, res) => {
    const { sosId } = req.params;
    const sosAlert = sosAlerts.get(sosId);
    
    if (!sosAlert) {
        return res.status(404).json({
            success: false,
            message: 'SOS alert not found'
        });
    }

    res.json({
        success: true,
        data: sosAlert
    });
});

app.put('/api/sos/:sosId/resolve', (req, res) => {
    const { sosId } = req.params;
    const sosAlert = sosAlerts.get(sosId);
    
    if (!sosAlert) {
        return res.status(404).json({
            success: false,
            message: 'SOS alert not found'
        });
    }

    sosAlert.status = 'resolved';
    sosAlert.resolvedAt = getCurrentTimestamp();
    sosAlerts.set(sosId, sosAlert);

    res.json({
        success: true,
        message: 'SOS alert resolved'
    });
});

// Fake Call API - Real Incoming Call Feature
app.post('/api/fake-call', async (req, res) => {
    console.log('📞 Fake call API called');
    
    try {
        const { phoneNumber } = req.body;
        
        if (!phoneNumber) {
            console.log('❌ Validation failed: Phone number is required');
            return res.status(400).json({
                success: false,
                message: 'Phone number is required'
            });
        }

        // Validate and sanitize phone number
        const phoneValidation = validateAndSanitizePhone(phoneNumber);
        if (!phoneValidation.isValid) {
            console.log('❌ Phone validation failed:', phoneValidation.error);
            return res.status(400).json({
                success: false,
                message: phoneValidation.error,
                field: 'phoneNumber'
            });
        }

        const validatedPhoneNumber = phoneValidation.sanitizedNumber;

        console.log('📞 Initiating fake call to:', validatedPhoneNumber);

        // Initiate fake call using Twilio Voice API
        const callResult = await client.calls.create({
            twiml: `
                <Response>
                    <Say voice="alice">
                        Hey, this is your fake safety call from SafeHer Women Safety System.
                        Please act like you are talking normally.
                    </Say>
                    <Pause length="2"/>
                    <Say voice="alice">
                        Your safety is our priority. This is an automated safety call.
                    </Say>
                </Response>
            `,
            from: twilioPhoneNumber,
            to: validatedPhoneNumber
        });

        console.log(`✅ Fake call initiated to ${validatedPhoneNumber}. SID: ${callResult.sid}`);
        
        return res.status(200).json({
            success: true,
            message: "Fake call initiated successfully",
            data: {
                callSid: callResult.sid,
                phoneNumber: validatedPhoneNumber
            }
        });

    } catch (error) {
        console.error('❌ Fake call initiation error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to initiate fake call'
        });
    }
});

// Emergency Contacts Management
app.post('/api/contacts', (req, res) => {
    try {
        const { userId, name, phone, relationship, isPrimary } = req.body;
        
        if (!userId || !name || !phone) {
            return res.status(400).json({
                success: false,
                message: 'User ID, name, and phone are required'
            });
        }

        const contactId = generateId();
        const contact = {
            id: contactId,
            userId,
            name,
            phone,
            relationship: relationship || 'other',
            isPrimary: isPrimary || false,
            createdAt: getCurrentTimestamp()
        };

        // Store contact (in production, use database)
        if (!contacts.has(userId)) {
            contacts.set(userId, []);
        }
        contacts.get(userId).push(contact);

        res.status(201).json({
            success: true,
            message: 'Contact added successfully',
            data: contact
        });
    } catch (error) {
        console.error('Contact creation error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to add contact'
        });
    }
});

app.get('/api/contacts/:userId', (req, res) => {
    const { userId } = req.params;
    const userContacts = contacts.get(userId) || [];
    
    res.json({
        success: true,
        data: userContacts
    });
});

// Dashboard and Analytics
app.get('/api/dashboard/stats', (req, res) => {
    res.json({
        success: true,
        data: {
            ...dashboardStats,
            lastUpdated: getCurrentTimestamp(),
            activeTrips: trips.size,
            totalUsers: users.size
        }
    });
});

app.get('/api/dashboard/alerts', (req, res) => {
    const recentAlerts = notifications.slice(-10).reverse();
    
    res.json({
        success: true,
        data: recentAlerts
    });
});

// AI Chat Assistant
app.post('/api/chat', async (req, res) => {
    try {
        const { message, userId, context } = req.body;
        
        if (!message) {
            return res.status(400).json({
                success: false,
                message: 'Message is required'
            });
        }

        // Simulate AI response
        const aiResponse = await generateAIResponse(message, context);
        
        res.json({
            success: true,
            data: {
                response: aiResponse,
                timestamp: getCurrentTimestamp(),
                suggestions: getSuggestions(message)
            }
        });
    } catch (error) {
        console.error('Chat error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to process chat message'
        });
    }
});

// Notifications
app.get('/api/notifications/:userId', (req, res) => {
    const { userId } = req.params;
    const userNotifications = notifications.filter(n => n.userId === userId || !n.userId);
    
    res.json({
        success: true,
        data: userNotifications.slice(-20).reverse()
    });
});

app.delete('/api/notifications/:notificationId', (req, res) => {
    const { notificationId } = req.params;
    const index = notifications.findIndex(n => n.id === notificationId);
    
    if (index === -1) {
        return res.status(404).json({
            success: false,
            message: 'Notification not found'
        });
    }

    notifications.splice(index, 1);
    
    res.json({
        success: true,
        message: 'Notification deleted'
    });
});

// Utility Functions
function analyzeRouteSafety(trip) {
    // Simulate route analysis
    const waypoints = trip.route.waypoints;
    let riskLevel = 'low';
    let deviation = 0;

    if (waypoints.length > 1) {
        // Simple deviation calculation (in production, use actual route comparison)
        const lastWaypoint = waypoints[waypoints.length - 1];
        deviation = Math.random() * 1000; // meters
        
        if (deviation > 500) {
            riskLevel = 'high';
        } else if (deviation > 200) {
            riskLevel = 'moderate';
        }
    }

    return { riskLevel, deviation };
}

async function sendEmergencyServices(sosAlert) {
    // Simulate emergency services notification
    console.log('📞 Calling emergency services...');
    console.log('📍 Location shared with: 911, local police, ambulance');
    
    // Simulate SMS/Email sending
    for (const contact of sosAlert.contacts) {
        console.log(`📱 SMS sent to ${contact.name}: ${contact.phone}`);
        console.log(`📧 Email sent to ${contact.name}`);
    }
    
    return true;
}

async function generateAIResponse(message, context) {
    // Simulate AI responses
    const responses = {
        'police': 'I found 3 police stations near you. The closest one is 0.5 miles away at Main Street. Would you like directions?',
        'location': 'Your live location has been shared with all your emergency contacts. They can track you in real-time.',
        'call': 'Initiating fake call from "Mom" in 3... 2... 1... This will help you exit uncomfortable situations safely.',
        'safe': 'Here are some safety tips: 1) Stay in well-lit areas, 2) Keep your phone charged, 3) Share your location, 4) Trust your instincts.',
        'default': 'I\'m here to help keep you safe. You can ask me about nearby safe places, emergency contacts, or safety tips.'
    };

    const lowerMessage = message.toLowerCase();
    for (const [key, response] of Object.entries(responses)) {
        if (lowerMessage.includes(key)) {
            return response;
        }
    }
    
    return responses['default'];
}

function getSuggestions(message) {
    const suggestions = [
        'Find nearby police station',
        'Share my live location',
        'Start fake call',
        'Safety tips for night travel'
    ];
    
    return suggestions.filter(s => s.toLowerCase() !== message.toLowerCase());
}

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({
        success: false,
        message: 'Internal server error'
    });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        success: false,
        message: 'Endpoint not found'
    });
});

// SOS Alert API Route
app.post('/send-sos', async (req, res) => {
    try {
        const params = {
            Message: '🚨 Emergency Alert from SafeHer!',
            TopicArn: process.env.SNS_TOPIC_ARN
        };

        await sns.publish(params).promise();

        res.json({
            success: true,
            message: 'SOS Alert Sent Successfully'
        });

    } catch (error) {
        console.log(error);
        res.status(500).json({
            success: false,
            message: 'Failed to send SOS'
        });
    }
});

// Initialize sample data
initializeSampleData();

app.listen(3000, "0.0.0.0", () => {
    console.log("Server running on port 3000");
});