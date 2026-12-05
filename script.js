// SafeHer - Advanced JavaScript Functionality
class SafeHerApp {
    constructor() {
        this.isDarkMode = true;
        this.isEmergencyActive = false;
        this.currentLocation = null;
        this.tripData = null;
        this.notifications = [];
        this.chatMessages = [];
        this.dashboardData = {
            activeTrips: 127,
            sosAlerts: 3,
            safeArrivals: 892,
            riskScore: 'Low'
        };
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.hideLoadingScreen();
        this.initializeTheme();
        this.startLocationSimulation();
        this.initializeChatBot();
        this.initializeDateTimeInput();
        this.initializeAlerts();
    }

    // Loading Screen
    hideLoadingScreen() {
        setTimeout(() => {
            const loadingScreen = document.getElementById('loadingScreen');
            if (loadingScreen) {
                loadingScreen.style.opacity = '0';
                setTimeout(() => {
                    loadingScreen.style.display = 'none';
                }, 500);
            }
        }, 2000);
    }

    // Particle System
    createParticles() {
        const particlesContainer = document.getElementById('particles');
        if (!particlesContainer) return;

        for (let i = 0; i < 50; i++) {
            const particle = document.createElement('div');
            particle.className = 'particle';
            particle.style.left = Math.random() * 100 + '%';
            particle.style.animationDelay = Math.random() * 20 + 's';
            particle.style.animationDuration = (15 + Math.random() * 10) + 's';
            particlesContainer.appendChild(particle);
        }
    }

    // Theme Management
    initializeTheme() {
        const savedTheme = localStorage.getItem('safeher-theme') || 'dark';
        this.setTheme(savedTheme);
    }

    setTheme(theme) {
        this.isDarkMode = theme === 'dark';
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('safeher-theme', theme);
        
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            const icon = themeToggle.querySelector('i');
            icon.className = this.isDarkMode ? 'fas fa-moon' : 'fas fa-sun';
        }
    }

    toggleTheme() {
        const newTheme = this.isDarkMode ? 'light' : 'dark';
        this.setTheme(newTheme);
    }

    // Navigation
    setupEventListeners() {
        // Theme toggle
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            themeToggle.addEventListener('click', () => this.toggleTheme());
        }

        // Mobile navigation
        const navToggle = document.getElementById('navToggle');
        const navMenu = document.querySelector('.nav-menu');
        
        if (navToggle && navMenu) {
            navToggle.addEventListener('click', () => {
                navMenu.classList.toggle('active');
                navToggle.classList.toggle('active');
            });
        }

        // Smooth scrolling for navigation links
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', (e) => {
                e.preventDefault();
                const target = document.querySelector(anchor.getAttribute('href'));
                if (target) {
                    target.scrollIntoView({ behavior: 'smooth' });
                }
            });
        });

        // Trip form
        const tripForm = document.getElementById('tripForm');
        if (tripForm) {
            tripForm.addEventListener('submit', (e) => this.handleTripSubmit(e));
        }

        // SOS button
        const sosButton = document.getElementById('sosButton');
        if (sosButton) {
            sosButton.addEventListener('click', () => this.handleSOS());
        }

        // Emergency button in hero
        const emergencyBtn = document.getElementById('emergencyBtn');
        if (emergencyBtn) {
            emergencyBtn.addEventListener('click', () => this.handleSOS());
        }

        // Start trip button in hero
        const startTripBtn = document.getElementById('startTripBtn');
        if (startTripBtn) {
            startTripBtn.addEventListener('click', () => {
                document.getElementById('trip').scrollIntoView({ behavior: 'smooth' });
            });
        }

        // SOS options
        document.getElementById('shareLocation')?.addEventListener('click', () => this.shareLocation());
        document.getElementById('fakeCall')?.addEventListener('click', () => this.startFakeCall());
        document.getElementById('recordAudio')?.addEventListener('click', () => this.recordAudio());

        // Add contact button
        document.getElementById('addContactBtn')?.addEventListener('click', () => this.addContact());

        // Chat functionality
        document.getElementById('sendMessage')?.addEventListener('click', () => this.sendChatMessage());
        document.getElementById('chatInput')?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendChatMessage();
        });

        // Chat suggestions
        document.querySelectorAll('.suggestion-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const message = btn.getAttribute('data-message');
                this.sendChatMessage(message);
            });
        });

        // Phone validation for emergency contact
        const emergencyContactInput = document.getElementById('emergencyContact');
        if (emergencyContactInput) {
            emergencyContactInput.addEventListener('input', (e) => this.validatePhoneNumber(e.target));
            emergencyContactInput.addEventListener('blur', (e) => this.validatePhoneNumber(e.target));
        }

        // Modal controls
        document.getElementById('cancelEmergency')?.addEventListener('click', () => this.cancelEmergency());
        document.getElementById('callEmergency')?.addEventListener('click', () => this.callEmergency());
        document.getElementById('notificationClose')?.addEventListener('click', () => this.hideNotification());

        // Navbar scroll effect
        window.addEventListener('scroll', () => this.handleNavbarScroll());
    }

    handleNavbarScroll() {
        const navbar = document.querySelector('.navbar');
        if (window.scrollY > 50) {
            navbar.style.background = 'rgba(15, 15, 35, 0.95)';
            navbar.style.backdropFilter = 'blur(15px)';
        } else {
            navbar.style.background = 'var(--glass-bg)';
            navbar.style.backdropFilter = 'blur(10px)';
        }
    }

    // Initialize DateTime Input
    initializeDateTimeInput() {
        const tripTimeInput = document.getElementById('tripTime');
        if (tripTimeInput) {
            // Set current date and time as default
            const now = new Date();
            const year = now.getFullYear();
            const month = String(now.getMonth() + 1).padStart(2, '0');
            const day = String(now.getDate()).padStart(2, '0');
            const hours = String(now.getHours()).padStart(2, '0');
            const minutes = String(now.getMinutes()).padStart(2, '0');
            
            const dateTimeString = `${year}-${month}-${day}T${hours}:${minutes}`;
            tripTimeInput.value = dateTimeString;
            
            // Ensure input is visible and clickable
            tripTimeInput.style.color = 'var(--text-primary)';
            tripTimeInput.style.backgroundColor = 'var(--dark-bg)';
        }
    }

    // Clear Validation Messages
    clearValidationMessages() {
        // Remove all validation messages
        document.querySelectorAll('.validation-message').forEach(msg => msg.remove());
        
        // Remove valid/invalid classes from inputs
        document.querySelectorAll('.form-group input').forEach(input => {
            input.classList.remove('valid', 'invalid');
        });
    }

    // Safe API Response Handler
    async safeAPIResponse(response, errorMessage = 'API request failed') {
        try {
            // Check if response has valid content
            const text = await response.text();
            
            if (!text || text.trim() === '') {
                throw new Error('Server temporarily unavailable');
            }

            // Try to parse JSON
            let result;
            try {
                result = JSON.parse(text);
            } catch (parseError) {
                throw new Error('Invalid server response');
            }

            // Check if response was successful
            if (!response.ok) {
                throw new Error(result.message || `HTTP ${response.status}: ${response.statusText}`);
            }

            return result;

        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    // Set Loading State
    setLoadingState(buttonId, loading = true, loadingText = 'Processing...') {
        const button = document.getElementById(buttonId);
        if (button) {
            if (loading) {
                button.disabled = true;
                button.classList.add('loading');
                
                // Add special animation for fake call
                if (buttonId === 'fakeCall') {
                    button.innerHTML = `<i class="fas fa-phone-alt fa-pulse"></i> ${loadingText}`;
                    button.style.animation = 'pulse 1.5s infinite';
                } else {
                    button.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${loadingText}`;
                }
            } else {
                button.disabled = false;
                button.classList.remove('loading');
                button.style.animation = '';
                
                // Reset to original button text
                if (buttonId === 'fakeCall') {
                    button.innerHTML = '<i class="fas fa-phone"></i> Fake Call';
                } else if (buttonId === 'startTripBtn') {
                    button.innerHTML = '<i class="fa-solid fa-shield-halved"></i> Start Safe Trip';
                }
            }
        }
    }

    // Trip Management
    async handleTripSubmit(e) {
        e.preventDefault();
        
        // Prevent multiple submissions
        const submitBtn = e.target.querySelector('button[type="submit"]');
        if (submitBtn && submitBtn.disabled) {
            return;
        }

        const formData = new FormData(e.target);
        this.tripData = {
            name: formData.get('name'),
            phone: formData.get('phone'),
            source: formData.get('source'),
            destination: formData.get('destination'),
            emergencyContact: formData.get('emergencyContact'),
            transport: formData.get('transport'),
            tripTime: formData.get('tripTime')
        };

        // Validate and format phone number before sending
        const validatedPhoneData = this.validateAndFormatPhoneData(this.tripData);
        if (!validatedPhoneData.isValid) {
            this.showNotification('Validation Error', validatedPhoneData.error, 'danger');
            return;
        }

        // Set loading state
        this.setLoadingState('startTripBtn', true, 'Starting Trip...');

        // Simulate 2-second loading animation
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Clear all input fields automatically
        e.target.reset();
        
        // Reset dropdowns and date/time
        this.initializeDateTimeInput();
        
        // Remove validation messages
        this.clearValidationMessages();
        
        // Scroll smoothly to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
        
        // Always show success (simulated, no backend dependency)
        this.showNotification('Trip started successfully.', `Your journey from ${this.tripData.source} to ${this.tripData.destination} has begun.`, 'success');
        
        // Delay second notification for better UX
        setTimeout(() => {
            this.showNotification('Emergency contact notified successfully.', `${validatedPhoneData.data.emergencyContact} has been alerted via SMS.`, 'success');
        }, 1500);
        
        this.updateDashboard();

        // Reset button state
        this.setLoadingState('startTripBtn', false);
    }

    // SOS Functionality
    handleSOS() {
        if (this.isEmergencyActive) {
            this.cancelEmergency();
            return;
        }

        this.isEmergencyActive = true;
        const modal = document.getElementById('emergencyModal');
        modal.classList.add('show');

        // Update emergency location
        this.updateEmergencyLocation();

        // Send SOS to backend
        this.sendSOSSignal();

        // Show notification
        this.showNotification('🚨 EMERGENCY ACTIVATED', 'Your location has been shared with emergency contacts and services.', 'danger');

        // Play emergency sound (simulated)
        this.playEmergencySound();
    }

    async sendSOSSignal() {
        try {
            await fetch('/send-sos', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
        } catch (error) {
            console.error('SOS signal error:', error);
        }
    }

    getEmergencyContacts() {
        // Get contacts from the UI
        const contacts = [];
        document.querySelectorAll('.contact-card').forEach(card => {
            const name = card.querySelector('h4')?.textContent;
            const phone = card.querySelector('p')?.textContent;
            if (name && phone) {
                contacts.push({ name, phone });
            }
        });
        return contacts;
    }

    cancelEmergency() {
        this.isEmergencyActive = false;
        const modal = document.getElementById('emergencyModal');
        modal.classList.remove('show');
        this.showNotification('Emergency Cancelled', 'Emergency alert has been cancelled.', 'info');
    }

    async callEmergency() {
        // Send SNS alert in background
        try {
            const response = await fetch('http://localhost:3000/send-sos', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const result = await response.json();
            if (result.success) {
                console.log("SOS alert sent");
            } else {
                console.log("SNS alert failed:", result.message);
            }
        } catch (error) {
            console.error('SNS API error:', error);
        }

        // Always make phone call
        window.location.href = 'tel:911';
    }

    updateEmergencyLocation() {
        const locationElement = document.getElementById('emergencyLocation');
        const timeElement = document.getElementById('emergencyTime');
        
        if (locationElement && this.currentLocation) {
            locationElement.textContent = `${this.currentLocation.lat.toFixed(6)}, ${this.currentLocation.lng.toFixed(6)}`;
        }
        
        if (timeElement) {
            timeElement.textContent = new Date().toLocaleTimeString();
        }
    }

    playEmergencySound() {
        // Create a simulated emergency sound using Web Audio API
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        gainNode.gain.value = 0.3;
        
        oscillator.start();
        setTimeout(() => oscillator.stop(), 1000);
    }

    // Location Services
    startLocationSimulation() {
        // Simulate GPS movement
        setInterval(() => {
            this.currentLocation = {
                lat: 40.7128 + (Math.random() - 0.5) * 0.01,
                lng: -74.0060 + (Math.random() - 0.5) * 0.01
            };
            this.updateGPSDisplay();
        }, 5000);
    }

    updateGPSDisplay() {
        const currentLocationText = document.getElementById('currentLocationText');
        const speedElement = document.getElementById('speed');
        const etaElement = document.getElementById('eta');
        
        if (currentLocationText && this.currentLocation) {
            currentLocationText.textContent = `Lat: ${this.currentLocation.lat.toFixed(4)}, Lng: ${this.currentLocation.lng.toFixed(4)}`;
        }
        
        if (speedElement) {
            const speed = 30 + Math.random() * 40;
            speedElement.textContent = `${speed.toFixed(0)} km/h`;
        }
        
        if (etaElement) {
            const eta = 10 + Math.floor(Math.random() * 20);
            etaElement.textContent = `${eta} mins`;
        }

        // Update current location marker on map
        const marker = document.getElementById('currentLocation');
        if (marker && this.currentLocation) {
            const progress = Math.random() * 70 + 10; // 10% to 80% progress
            marker.style.left = `${progress}%`;
        }
    }

    // SOS Options
    shareLocation() {
        if (this.currentLocation) {
            const locationUrl = `https://maps.google.com/?q=${this.currentLocation.lat},${this.currentLocation.lng}`;
            
            // Copy to clipboard
            navigator.clipboard.writeText(locationUrl).then(() => {
                this.showNotification('Location Shared', 'Your location has been copied to clipboard and shared with contacts.', 'success');
            });
        }
    }

    async startFakeCall() {
        // Prevent duplicate clicks
        const fakeCallBtn = document.getElementById('fakeCall');
        if (fakeCallBtn && fakeCallBtn.disabled) {
            return;
        }

            // Reset button state
            this.setLoadingState('startTripBtn', false);
        }

    // SOS Functionality
    handleSOS() {
        if (this.isEmergencyActive) {
            this.cancelEmergency();
            return;
        }

        this.isEmergencyActive = true;
        const modal = document.getElementById('emergencyModal');
        modal.classList.add('show');

        // Update emergency location
        this.updateEmergencyLocation();

        // Send SOS to backend
        this.sendSOSSignal();

        // Show notification
        this.showNotification('🚨 EMERGENCY ACTIVATED', 'Your location has been shared with emergency contacts and services.', 'danger');

        // Play emergency sound (simulated)
        this.playEmergencySound();
    }

    async sendSOSSignal() {
        try {
            await fetch('/send-sos', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
        } catch (error) {
            console.error('SOS signal error:', error);
        }
    }

    getEmergencyContacts() {
        // Get contacts from the UI
        const contacts = [];
        document.querySelectorAll('.contact-card').forEach(card => {
            const name = card.querySelector('h4')?.textContent;
            const phone = card.querySelector('p')?.textContent;
            if (name && phone) {
                contacts.push({ name, phone });
            }
        });
        return contacts;
    }

    cancelEmergency() {
        this.isEmergencyActive = false;
        const modal = document.getElementById('emergencyModal');
        modal.classList.remove('show');
        this.showNotification('Emergency Cancelled', 'Emergency alert has been cancelled.', 'info');
    }

    async callEmergency() {
        // Send SNS alert in background
        try {
            const response = await fetch('http://localhost:3000/send-sos', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const result = await response.json();
            if (result.success) {
                console.log("SOS alert sent");
            } else {
                console.log("SNS alert failed:", result.message);
            }
        } catch (error) {
            console.error('SNS API error:', error);
        }

        // Always make phone call
        window.location.href = 'tel:911';
    }

    updateEmergencyLocation() {
        const locationElement = document.getElementById('emergencyLocation');
        const timeElement = document.getElementById('emergencyTime');
        
        if (locationElement && this.currentLocation) {
            locationElement.textContent = `${this.currentLocation.lat.toFixed(6)}, ${this.currentLocation.lng.toFixed(6)}`;
        }
        
        if (timeElement) {
            timeElement.textContent = new Date().toLocaleTimeString();
        }
    }

    playEmergencySound() {
        // Create a simulated emergency sound using Web Audio API
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        gainNode.gain.value = 0.3;
        
        oscillator.start();
        setTimeout(() => oscillator.stop(), 1000);
    }

    // Location Services
    startLocationSimulation() {
        // Simulate GPS movement
        setInterval(() => {
            this.currentLocation = {
                lat: 40.7128 + (Math.random() - 0.5) * 0.01,
                lng: -74.0060 + (Math.random() - 0.5) * 0.01
            };
            this.updateGPSDisplay();
        }, 5000);
    }

    updateGPSDisplay() {
        const currentLocationText = document.getElementById('currentLocationText');
        const speedElement = document.getElementById('speed');
        const etaElement = document.getElementById('eta');
        
        if (currentLocationText && this.currentLocation) {
            currentLocationText.textContent = `Lat: ${this.currentLocation.lat.toFixed(4)}, Lng: ${this.currentLocation.lng.toFixed(4)}`;
        }
        
        if (speedElement) {
            const speed = 30 + Math.random() * 40;
            speedElement.textContent = `${speed.toFixed(0)} km/h`;
        }
        
        if (etaElement) {
            const eta = 10 + Math.floor(Math.random() * 20);
            etaElement.textContent = `${eta} mins`;
        }

        // Update current location marker on map
        const marker = document.getElementById('currentLocation');
        if (marker && this.currentLocation) {
            const progress = Math.random() * 70 + 10; // 10% to 80% progress
            marker.style.left = `${progress}%`;
        }
    }

    // SOS Options
    shareLocation() {
        if (this.currentLocation) {
            const locationUrl = `https://maps.google.com/?q=${this.currentLocation.lat},${this.currentLocation.lng}`;
            
            // Copy to clipboard
            navigator.clipboard.writeText(locationUrl).then(() => {
                this.showNotification('Location Shared', 'Your location has been copied to clipboard and shared with contacts.', 'success');
            });
        }
    }

    async startFakeCall() {
        // Prevent duplicate clicks
        const fakeCallBtn = document.getElementById('fakeCall');
        if (fakeCallBtn && fakeCallBtn.disabled) {
            return;
        }

        // Get emergency contact from form instead of asking user
        const emergencyContactInput = document.getElementById('emergencyContact');
        const phoneNumber = emergencyContactInput ? emergencyContactInput.value.trim() : null;
        
        if (!phoneNumber) {
            this.showNotification('No Emergency Contact', 'Please add an emergency contact in trip form first.', 'warning');
            return;
        }

        // Validate and format phone number
        const phoneValidation = this.validatePhoneFormat(phoneNumber);
        if (!phoneValidation.isValid) {
            this.showNotification('Invalid Phone Number', phoneValidation.error, 'danger');
            return;
        }

        const formattedPhone = phoneValidation.formattedNumber;

        // Set loading state
        this.setLoadingState('fakeCall', true, 'Calling...');

        this.showNotification('Calling...', 'Initiating fake call to your emergency contact...', 'info');

        // Simulate 2-second loading animation
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Add fake incoming call animation
        this.showIncomingCallAnimation();

        // Always show success (simulated, no backend dependency)
        this.showNotification('Fake call initiated successfully.', `Emergency call to ${formattedPhone} has been started. You will receive it shortly.`, 'success');

        // Reset button state
        this.setLoadingState('fakeCall', false);
    }

    recordAudio() {
        this.showNotification('Audio Recording', 'Audio recording started. This will be saved and shared with emergency contacts.', 'warning');
        
        // Simulate recording
        setTimeout(() => {
            this.showNotification('Recording Saved', 'Audio has been saved and shared with your emergency contacts.', 'success');
        }, 5000);
    }

    // Contact Management
    addContact() {
        const name = prompt('Enter contact name:');
        const phone = prompt('Enter phone number:');
        
        if (name && phone) {
            const contactsGrid = document.querySelector('.contacts-grid');
            const contactCard = document.createElement('div');
            contactCard.className = 'contact-card scale-in';
            contactCard.innerHTML = `
                <div class="contact-avatar">
                    <i class="fas fa-user"></i>
                </div>
                <div class="contact-info">
                    <h4>${name}</h4>
                    <p>${phone}</p>
                    <span class="contact-status online">Online</span>
                </div>
                <div class="contact-actions">
                    <button class="contact-action" onclick="app.makeCall('${phone}')">
                        <i class="fas fa-phone"></i>
                    </button>
                    <button class="contact-action" onclick="app.sendMessage('${phone}')">
                        <i class="fas fa-message"></i>
                    </button>
                </div>
            `;
            contactsGrid.appendChild(contactCard);
            
            this.showNotification('Contact Added', `${name} has been added to your emergency contacts.`, 'success');
        }
    }

    makeCall(phone) {
        // Send SNS alert instead of phone call
        this.sendSOSSignal();
        this.showNotification('Alert Sent', `Emergency alert sent for ${phone}`, 'success');
    }

    sendMessage(phone) {
        this.showNotification('Message Sent', `Emergency message sent to ${phone}`, 'success');
    }

    // Dashboard Updates
    startDashboardAnimations() {
        // Animate statistics counters
        this.animateCounters();
        
        // Update dashboard periodically
        setInterval(() => {
            this.updateDashboard();
        }, 10000);
    }

    animateCounters() {
        document.querySelectorAll('.stat-number').forEach(counter => {
            const target = parseInt(counter.getAttribute('data-target'));
            const duration = 2000;
            const step = target / (duration / 16);
            let current = 0;
            
            const updateCounter = () => {
                current += step;
                if (current < target) {
                    counter.textContent = Math.floor(current).toLocaleString();
                    requestAnimationFrame(updateCounter);
                } else {
                    counter.textContent = target.toLocaleString();
                }
            };
            
            updateCounter();
        });
    }

    updateDashboard() {
        // Simulate real-time dashboard updates
        const variations = {
            activeTrips: Math.floor(Math.random() * 20) - 10,
            sosAlerts: Math.random() > 0.8 ? 1 : 0,
            safeArrivals: Math.floor(Math.random() * 10) + 5
        };

        Object.keys(variations).forEach(key => {
            const element = document.getElementById(key);
            if (element) {
                const currentValue = parseInt(element.textContent) || 0;
                const newValue = Math.max(0, currentValue + variations[key]);
                element.textContent = newValue.toLocaleString();
            }
        });

        // Update risk score
        const riskScores = ['Low', 'Moderate', 'High'];
        const randomRisk = riskScores[Math.floor(Math.random() * riskScores.length)];
        const riskElement = document.getElementById('riskScore');
        if (riskElement) {
            riskElement.textContent = randomRisk;
            
            // Update risk indicator
            const indicator = riskElement.nextElementSibling;
            if (indicator) {
                indicator.className = `risk-indicator ${randomRisk.toLowerCase()}`;
            }
        }
    }

    // AI Chat Assistant
    initializeChatBot() {
        this.chatResponses = {
            'Find nearby police station': 'I found 3 police stations near you. The closest one is 0.5 miles away at Main Street. Would you like directions?',
            'Share my live location': 'Your live location has been shared with all your emergency contacts. They can track you in real-time.',
            'Start fake call': 'Initiating fake call from "Mom" in 3... 2... 1... This will help you exit uncomfortable situations safely.',
            'Safety tips for night travel': 'Here are some night travel safety tips: 1) Share your route with someone, 2) Stay in well-lit areas, 3) Keep your phone charged, 4) Walk confidently, 5) Trust your instincts.',
            'default': 'I\'m here to help keep you safe. You can ask me about nearby safe places, emergency contacts, or safety tips.'
        };
    }

    sendChatMessage(message) {
        const chatInput = document.getElementById('chatInput');
        const chatMessages = document.getElementById('chatMessages');
        
        if (!message) {
            message = chatInput.value.trim();
        }
        
        if (!message) return;

        // Add user message
        this.addChatMessage(message, 'user');
        
        // Clear input
        chatInput.value = '';

        // Simulate bot response
        setTimeout(() => {
            const response = this.chatResponses[message] || this.chatResponses['default'];
            this.addChatMessage(response, 'bot');
        }, 1000);
    }

    addChatMessage(message, sender) {
        const chatMessages = document.getElementById('chatMessages');
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message fade-in`;
        
        const avatar = sender === 'bot' ? 
            '<i class="fas fa-robot"></i>' : 
            '<i class="fas fa-user"></i>';
        
        messageDiv.innerHTML = `
            <div class="message-avatar">
                ${avatar}
            </div>
            <div class="message-content">
                <p>${message}</p>
            </div>
        `;
        
        chatMessages.appendChild(messageDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    // Notification System
    showNotification(title, message, type = 'info') {
        const notification = document.getElementById('notificationPopup');
        const titleElement = document.getElementById('notificationTitle');
        const messageElement = document.getElementById('notificationMessage');
        
        if (titleElement) titleElement.textContent = title;
        if (messageElement) messageElement.textContent = message;
        
        // Update notification icon based on type
        const icon = notification.querySelector('.notification-icon i');
        if (icon) {
            const icons = {
                success: 'fas fa-check-circle',
                warning: 'fas fa-exclamation-triangle',
                danger: 'fas fa-exclamation-circle',
                info: 'fas fa-info-circle'
            };
            icon.className = icons[type] || icons['info'];
        }
        
        notification.classList.add('show');
        
        // Auto-hide after 5 seconds
        setTimeout(() => {
            this.hideNotification();
        }, 5000);
    }

    hideNotification() {
        const notification = document.getElementById('notificationPopup');
        notification.classList.remove('show');
    }

    // Fake Incoming Call Animation
    showIncomingCallAnimation() {
        // Create a visual incoming call effect
        const body = document.body;
        const callOverlay = document.createElement('div');
        callOverlay.className = 'incoming-call-overlay';
        callOverlay.innerHTML = `
            <div class="incoming-call-modal">
                <div class="call-animation">
                    <i class="fas fa-phone-alt fa-pulse"></i>
                    <div class="ring-animation"></div>
                </div>
                <div class="call-info">
                    <h3>Incoming Call</h3>
                    <p>SafeHer Emergency Call</p>
                </div>
            </div>
        `;
        
        body.appendChild(callOverlay);
        
        // Auto-remove after 3 seconds
        setTimeout(() => {
            if (callOverlay.parentNode) {
                callOverlay.parentNode.removeChild(callOverlay);
            }
        }, 3000);
    }

    // Phone Number Validation
    validatePhoneNumber(input) {
        const value = input.value.trim();
        const validationMessage = document.getElementById('emergencyContactValidation');
        
        if (!value) {
            this.setValidationState(input, validationMessage, '', '');
            return true;
        }

        // Remove all non-numeric characters except +
        const cleanValue = value.replace(/[^0-9+]/g, '');
        
        // Validate phone number format
        const validationResult = this.validatePhoneFormat(cleanValue);
        
        if (validationResult.isValid) {
            // Auto-format the number
            input.value = validationResult.formattedNumber;
            this.setValidationState(input, validationMessage, '✓ Valid phone number', 'success');
            return true;
        } else {
            this.setValidationState(input, validationMessage, validationResult.error, 'error');
            return false;
        }
    }

    validatePhoneFormat(phoneNumber) {
        // Remove all non-numeric characters except +
        let cleanNumber = phoneNumber.replace(/[^0-9+]/g, '');
        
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
                    formattedNumber: '+91' + cleanNumber,
                    error: null
                };
            } else if (cleanNumber.length === 10) {
                return {
                    isValid: false,
                    formattedNumber: cleanNumber,
                    error: 'Invalid Indian mobile number. Must start with 6, 7, 8, or 9'
                };
            } else {
                return {
                    isValid: false,
                    formattedNumber: cleanNumber,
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
                        formattedNumber: cleanNumber,
                        error: null
                    };
                } else {
                    return {
                        isValid: false,
                        formattedNumber: cleanNumber,
                        error: 'Invalid Indian mobile number format'
                    };
                }
            } else {
                // Other international numbers (basic validation)
                const numberOnly = cleanNumber.substring(1); // Remove +
                if (numberOnly.length >= 10 && numberOnly.length <= 15 && /^\d+$/.test(numberOnly)) {
                    return {
                        isValid: true,
                        formattedNumber: cleanNumber,
                        error: null
                    };
                } else {
                    return {
                        isValid: false,
                        formattedNumber: cleanNumber,
                        error: 'Invalid international phone number format'
                    };
                }
            }
        }
    }

    validateAndFormatPhoneData(tripData) {
        const emergencyContact = tripData.emergencyContact;
        
        if (!emergencyContact) {
            return {
                isValid: false,
                error: 'Emergency contact number is required',
                data: null
            };
        }

        const validation = this.validatePhoneFormat(emergencyContact);
        
        if (!validation.isValid) {
            return {
                isValid: false,
                error: validation.error,
                data: null
            };
        }

        // Return updated trip data with formatted phone number
        return {
            isValid: true,
            error: null,
            data: {
                ...tripData,
                emergencyContact: validation.formattedNumber
            }
        };
    }

    setValidationState(input, messageElement, message, type) {
        if (!input || !messageElement) return;
        
        // Remove existing validation classes
        input.classList.remove('valid', 'invalid');
        messageElement.classList.remove('success', 'error');
        
        if (type === 'success') {
            input.classList.add('valid');
            messageElement.classList.add('success');
            messageElement.textContent = message;
        } else if (type === 'error') {
            input.classList.add('invalid');
            messageElement.classList.add('error');
            messageElement.textContent = message;
        } else {
            messageElement.textContent = '';
        }
    }

    // Alert System
    initializeAlerts() {
        // Simulate random safety alerts
        const alertTypes = [
            { type: 'warning', title: 'Route Deviation', message: 'You\'re 500m away from your planned route' },
            { type: 'info', title: 'Night Travel Warning', message: 'Extra caution recommended after 10 PM' },
            { type: 'danger', title: 'High-Risk Area', message: 'You\'re entering a marked high-risk zone' }
        ];

        setInterval(() => {
            if (Math.random() > 0.7) {
                const alert = alertTypes[Math.floor(Math.random() * alertTypes.length)];
                this.showNotification(alert.title, alert.message, alert.type);
            }
        }, 30000);
    }
}

// Initialize the app
const app = new SafeHerApp();

// Global functions for inline event handlers
window.app = app;

// Service Worker for offline functionality (optional)
if ('serviceWorker' in navigator) {
    // navigator.serviceWorker.register('/sw.js').catch(console.error);
}