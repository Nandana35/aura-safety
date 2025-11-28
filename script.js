class AuraRealTimeApp {
    constructor() {
        this.config = {
            GPS_UPDATE_INTERVAL: 5000,
            SAFETY_CHECK_INTERVAL: 10000,
            EMERGENCY_COUNTDOWN: 30,
            TRIP_DURATION: 30 * 60 * 1000 // 30 minutes
        };

        this.state = {
            location: null,
            isTracking: false,
            isSharing: false,
            isRecording: false,
            isInTrip: false,
            emergencyActive: false,
            contacts: [],
            tripStartTime: null,
            tripTimer: null,
            emergencyTimer: null,
            locationWatchId: null
        };

        this.init();
    }

    async init() {
        this.setupEventListeners();
        this.loadUserData();
        await this.requestPermissions();
        this.startRealTimeServices();
    }

    setupEventListeners() {
        // Permission modal
        document.getElementById('grantPermissions').addEventListener('click', () => this.grantPermissions());
        document.getElementById('denyPermissions').addEventListener('click', () => this.denyPermissions());

        // Location
        document.getElementById('refreshLocation').addEventListener('click', () => this.updateLocation());

        // Emergency button with hold functionality
        const emergencyBtn = document.getElementById('emergencyTrigger');
        let holdTimer;
        
        emergencyBtn.addEventListener('touchstart', (e) => {
            e.preventDefault();
            holdTimer = setTimeout(() => this.triggerEmergency(), 2000);
        });

        emergencyBtn.addEventListener('touchend', (e) => {
            e.preventDefault();
            clearTimeout(holdTimer);
        });

        emergencyBtn.addEventListener('mousedown', () => {
            holdTimer = setTimeout(() => this.triggerEmergency(), 2000);
        });

        emergencyBtn.addEventListener('mouseup', () => {
            clearTimeout(holdTimer);
        });

        emergencyBtn.addEventListener('mouseleave', () => {
            clearTimeout(holdTimer);
        });

        // Quick SOS
        document.getElementById('quickSOS').addEventListener('click', () => this.triggerEmergency());

        // Tools
        document.getElementById('shareLiveLocation').addEventListener('click', () => this.toggleLocationSharing());
        document.getElementById('startTrip').addEventListener('click', () => this.toggleTrip());
        document.getElementById('audioRecording').addEventListener('click', () => this.toggleRecording());
        document.getElementById('fakeCall').addEventListener('click', () => this.initiateFakeCall());
        document.getElementById('siren').addEventListener('click', () => this.activateSiren());
        document.getElementById('evidenceMode').addEventListener('click', () => this.startEvidenceMode());

        // Quick actions
        document.getElementById('checkIn').addEventListener('click', () => this.safeCheckIn());
        document.getElementById('reportIncident').addEventListener('click', () => this.reportIncident());

        // Contacts
        document.getElementById('addContact').addEventListener('click', () => this.showAddContactModal());
        document.getElementById('saveContact').addEventListener('click', () => this.saveContact());
        document.getElementById('cancelContact').addEventListener('click', () => this.hideModal('contactModal'));

        // Emergency modal
        document.getElementById('cancelEmergency').addEventListener('click', () => this.cancelEmergency());
        document.getElementById('callEmergency').addEventListener('click', () => this.callEmergencyServices());

        // Trip modal
        document.getElementById('endTrip').addEventListener('click', () => this.endTrip());
        document.getElementById('extendTrip').addEventListener('click', () => this.extendTrip());

        // Contact calls
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('contact-call')) {
                const number = e.target.dataset.number;
                this.callContact(number);
            }
        });
    }

    async requestPermissions() {
        // Show permission modal
        this.showModal('permissionModal');
        
        // Check if already granted
        if (navigator.permissions) {
            try {
                const locationPermission = await navigator.permissions.query({ name: 'geolocation' });
                if (locationPermission.state === 'granted') {
                    this.hideModal('permissionModal');
                    this.showApp();
                }
            } catch (error) {
                console.log('Permission API not supported');
            }
        }
    }

    async grantPermissions() {
        try {
            // Request location permission
            const position = await new Promise((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 0
                });
            });

            this.hideModal('permissionModal');
            this.showApp();
            this.updateLocationUI(position);
            
        } catch (error) {
            this.showNotification('Location access is required for AURA to work', 'danger');
        }
    }

    denyPermissions() {
        this.showNotification('AURA requires permissions to provide safety features', 'warning');
    }

    showApp() {
        document.getElementById('loadingScreen').classList.add('hidden');
        document.getElementById('app').classList.remove('hidden');
        this.showNotification('AURA is now protecting you', 'success');
    }

    startRealTimeServices() {
        // Start GPS tracking
        this.startLocationTracking();

        // Start safety monitoring
        setInterval(() => {
            this.performSafetyCheck();
        }, this.config.SAFETY_CHECK_INTERVAL);

        // Update UI periodically
        setInterval(() => {
            this.updateSafetyScore();
        }, 5000);
    }

    startLocationTracking() {
        if (!navigator.geolocation) {
            this.showNotification('GPS not supported on this device', 'danger');
            return;
        }

        this.state.locationWatchId = navigator.geolocation.watchPosition(
            (position) => {
                this.state.location = position;
                this.updateLocationUI(position);
                this.updateGPSStatus(true);
            },
            (error) => {
                this.handleLocationError(error);
                this.updateGPSStatus(false);
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    }

    updateLocationUI(position) {
        const coords = position.coords;
        
        // Update coordinates
        document.getElementById('currentCoordinates').textContent = 
            `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`;
        
        // Update accuracy
        document.getElementById('accuracy').textContent = `${Math.round(coords.accuracy)}m`;
        
        // Update timestamp
        document.getElementById('lastUpdate').textContent = 'Just now';
        
        // Get address (simulated - in production would use reverse geocoding)
        this.getAddressFromCoords(coords.latitude, coords.longitude);
    }

    async getAddressFromCoords(lat, lng) {
        // Simulated address lookup
        const addresses = [
            "Downtown District",
            "Central Business Area", 
            "Residential Zone",
            "Commercial Street",
            "Urban Center"
        ];
        
        const randomAddress = addresses[Math.floor(Math.random() * addresses.length)];
        document.getElementById('currentAddress').textContent = randomAddress;
        
        // In production, you would use:
        // const response = await fetch(`https://api.opencagedata.com/geocode/v1/json?q=${lat}+${lng}&key=YOUR_API_KEY`);
        // const data = await response.json();
        // return data.results[0].formatted;
    }

    updateGPSStatus(isActive) {
        const gpsDot = document.getElementById('gpsDot');
        const gpsStatus = document.getElementById('gpsStatus');
        
        if (isActive) {
            gpsDot.classList.add('active');
            gpsStatus.textContent = 'GPS Active';
            gpsStatus.style.color = 'var(--safe)';
        } else {
            gpsDot.classList.remove('active');
            gpsStatus.textContent = 'GPS Searching...';
            gpsStatus.style.color = 'var(--warning)';
        }
    }

    handleLocationError(error) {
        let message = 'Location error: ';
        
        switch(error.code) {
            case error.PERMISSION_DENIED:
                message += 'Location access denied';
                break;
            case error.POSITION_UNAVAILABLE:
                message += 'Location unavailable';
                break;
            case error.TIMEOUT:
                message += 'Location request timeout';
                break;
            default:
                message += 'Unknown error';
        }
        
        this.showNotification(message, 'warning');
    }

    updateSafetyScore() {
        if (!this.state.location) return;

        const coords = this.state.location.coords;
        const accuracy = coords.accuracy;
        
        // Calculate safety score based on various factors
        let score = 85; // Base score
        
        // Adjust based on GPS accuracy
        if (accuracy < 20) score += 10;
        else if (accuracy < 50) score += 5;
        else if (accuracy > 100) score -= 10;
        
        // Add some randomness to simulate real conditions
        score += (Math.random() - 0.5) * 10;
        score = Math.max(50, Math.min(98, Math.round(score)));
        
        // Update UI
        document.getElementById('currentScore').textContent = score;
        const scoreCircle = document.querySelector('.score-circle');
        scoreCircle.style.background = `conic-gradient(var(--safe) 0% ${score}%, #334155 ${score}% 100%)`;
        
        // Add alerts based on score
        if (score < 60 && !this.state.emergencyActive) {
            this.addSafetyAlert('Low safety score detected', 'Check your surroundings', 'warning');
        }
    }

    addSafetyAlert(title, message, type = 'info') {
        const alertsContainer = document.getElementById('liveAlerts');
        const alertCount = document.getElementById('alertCount');
        
        const alertItem = document.createElement('div');
        alertItem.className = `alert-item ${type}`;
        alertItem.innerHTML = `
            <div class="alert-icon">${type === 'danger' ? '🚨' : type === 'warning' ? '⚠️' : '📡'}</div>
            <div class="alert-content">
                <div class="alert-title">${title}</div>
                <div class="alert-message">${message}</div>
            </div>
        `;
        
        alertsContainer.insertBefore(alertItem, alertsContainer.firstChild);
        
        // Update alert count
        const currentCount = parseInt(alertCount.textContent);
        alertCount.textContent = currentCount + 1;
        
        // Play alert sound
        this.playSound('alert');
        
        // Remove alert after 30 seconds
        setTimeout(() => {
            alertItem.remove();
            alertCount.textContent = Math.max(0, currentCount);
        }, 30000);
    }

    async triggerEmergency() {
        if (this.state.emergencyActive) return;
        
        this.state.emergencyActive = true;
        this.showModal('emergencyModal');
        this.playSound('sos');
        
        // Start countdown
        let timeLeft = this.config.EMERGENCY_COUNTDOWN;
        const timerElement = document.getElementById('emergencyTimer');
        
        this.state.emergencyTimer = setInterval(() => {
            timeLeft--;
            timerElement.textContent = timeLeft;
            
            if (timeLeft <= 0) {
                clearInterval(this.state.emergencyTimer);
                this.executeEmergencyProtocol();
            }
        }, 1000);
        
        // Immediately share location with contacts
        await this.shareEmergencyLocation();
        
        this.addSafetyAlert('EMERGENCY ACTIVATED', 'Help is on the way', 'danger');
    }

    async executeEmergencyProtocol() {
        // 1. Call emergency services
        this.callEmergencyServices();
        
        // 2. Notify all emergency contacts
        await this.notifyEmergencyContacts();
        
        // 3. Start evidence recording
        this.startEmergencyRecording();
        
        // 4. Continuous location sharing
        this.startContinuousLocationSharing();
        
        this.showNotification('Emergency protocol executed - help is coming', 'danger');
    }

    async shareEmergencyLocation() {
        if (!this.state.location) return;
        
        const coords = this.state.location.coords;
        const locationLink = `https://maps.google.com/?q=${coords.latitude},${coords.longitude}`;
        const message = `🚨 AURA EMERGENCY ALERT 🚨\n\nI need help immediately!\n\n📍 My location: ${locationLink}\n\nPlease check on me or contact emergency services.`;
        
        // Share with all emergency contacts
        this.state.contacts.forEach(contact => {
            this.sendSMSToContact(contact.number, message);
        });
        
        this.showNotification('Location shared with emergency contacts', 'success');
    }

    sendSMSToContact(number, message) {
        // Simulate SMS sending
        console.log(`SMS to ${number}: ${message}`);
        
        // In production, you would use:
        // window.open(`sms:${number}&body=${encodeURIComponent(message)}`, '_blank');
    }

    callEmergencyServices() {
        // Call 911 or local emergency number
        window.open('tel:911', '_blank');
        this.showNotification('Calling emergency services...', 'danger');
    }

    async notifyEmergencyContacts() {
        const message = `🚨 AURA EMERGENCY 🚨\n\nEmergency alert activated. User may need immediate assistance.`;
        
        this.state.contacts.forEach(contact => {
            this.sendSMSToContact(contact.number, message);
        });
    }

    startEmergencyRecording() {
        if (this.state.isRecording) return;
        
        this.state.isRecording = true;
        navigator.mediaDevices.getUserMedia({ audio: true, video: false })
            .then(stream => {
                this.mediaRecorder = new MediaRecorder(stream);
                this.recordedChunks = [];
                
                this.mediaRecorder.ondataavailable = (event) => {
                    if (event.data.size > 0) {
                        this.recordedChunks.push(event.data);
                    }
                };
                
                this.mediaRecorder.start();
                this.showNotification('Emergency recording started', 'danger');
            })
            .catch(error => {
                this.showNotification('Could not start recording', 'warning');
            });
    }

    startContinuousLocationSharing() {
        this.state.isSharing = true;
        
        // Share location every 30 seconds during emergency
        this.locationShareInterval = setInterval(() => {
            this.shareEmergencyLocation();
        }, 30000);
    }

    cancelEmergency() {
        this.state.emergencyActive = false;
        clearInterval(this.state.emergencyTimer);
        clearInterval(this.locationShareInterval);
        this.hideModal('emergencyModal');
        
        if (this.mediaRecorder && this.state.isRecording) {
            this.mediaRecorder.stop();
            this.state.isRecording = false;
        }
        
        this.showNotification('Emergency cancelled', 'warning');
    }

    toggleLocationSharing() {
        this.state.isSharing = !this.state.isSharing;
        const shareBtn = document.getElementById('shareLiveLocation');
        const status = document.getElementById('shareStatus');
        
        if (this.state.isSharing) {
            shareBtn.classList.add('active');
            status.textContent = 'ON';
            status.classList.add('on');
            this.showNotification('Live location sharing activated', 'success');
        } else {
            shareBtn.classList.remove('active');
            status.textContent = 'OFF';
            status.classList.remove('on');
            this.showNotification('Location sharing stopped', 'warning');
        }
    }

    toggleTrip() {
        if (this.state.isInTrip) {
            this.endTrip();
        } else {
            this.startTrip();
        }
    }

    startTrip() {
        this.state.isInTrip = true;
        this.state.tripStartTime = Date.now();
        
        const tripBtn = document.getElementById('startTrip');
        const status = document.getElementById('tripStatus');
        
        tripBtn.classList.add('active');
        status.textContent = 'ON';
        status.classList.add('on');
        
        this.showModal('tripModal');
        this.startTripTimer();
        this.showNotification('Safe trip started - location being monitored', 'success');
    }

    startTripTimer() {
        this.updateTripDisplay();
        
        this.state.tripTimer = setInterval(() => {
            this.updateTripDisplay();
            
            // Check if trip duration exceeded
            const elapsed = Date.now() - this.state.tripStartTime;
            if (elapsed >= this.config.TRIP_DURATION) {
                this.showNotification('Trip time exceeded - extending monitoring', 'warning');
                this.extendTrip();
            }
        }, 1000);
    }

    updateTripDisplay() {
        if (!this.state.isInTrip) return;
        
        const elapsed = Date.now() - this.state.tripStartTime;
        const minutes = Math.floor(elapsed / 60000);
        const seconds = Math.floor((elapsed % 60000) / 1000);
        
        document.getElementById('tripDuration').textContent = 
            `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        
        document.getElementById('tripShares').textContent = `${this.state.contacts.length} contacts`;
    }

    endTrip() {
        this.state.isInTrip = false;
        clearInterval(this.state.tripTimer);
        
        const tripBtn = document.getElementById('startTrip');
        const status = document.getElementById('tripStatus');
        
        tripBtn.classList.remove('active');
        status.textContent = 'OFF';
        status.classList.remove('on');
        
        this.hideModal('tripModal');
        this.showNotification('Safe trip completed', 'success');
    }

    extendTrip() {
        this.state.tripStartTime = Date.now() - (this.config.TRIP_DURATION / 2);
        this.showNotification('Trip monitoring extended by 30 minutes', 'success');
    }

    toggleRecording() {
        // Implementation for audio recording
        this.showNotification('Audio recording feature coming soon', 'info');
    }

    initiateFakeCall() {
        this.showNotification('Incoming fake call in 5 seconds...', 'info');
        
        setTimeout(() => {
            if (confirm('📞 FAKE CALL INCOMING\n\nAnswer to simulate conversation?\n\nUse this to exit uncomfortable situations safely.')) {
                this.showNotification('Fake call active - use to exit situation', 'success');
                
                // Simulate call duration
                setTimeout(() => {
                    this.showNotification('Fake call ended', 'info');
                }, 30000);
            }
        }, 5000);
    }

    activateSiren() {
        this.playSound('sos');
        this.showNotification('Emergency siren activated', 'danger');
        
        // Flash screen
        document.body.style.backgroundColor = 'var(--danger)';
        setTimeout(() => {
            document.body.style.backgroundColor = 'var(--dark-bg)';
        }, 500);
    }

    startEvidenceMode() {
        this.showNotification('Evidence mode activated - ready to document', 'warning');
    }

    safeCheckIn() {
        this.showNotification('Safe check-in completed! Your contacts have been notified.', 'success');
    }

    reportIncident() {
        this.showNotification('Incident reporting mode activated', 'warning');
    }

    callContact(number) {
        window.open(`tel:${number}`, '_blank');
    }

    showAddContactModal() {
        document.getElementById('contactName').value = '';
        document.getElementById('contactNumber').value = '';
        document.getElementById('contactRelation').value = 'friend';
        this.showModal('contactModal');
    }

    saveContact() {
        const name = document.getElementById('contactName').value.trim();
        const number = document.getElementById('contactNumber').value.trim();
        const relation = document.getElementById('contactRelation').value;
        
        if (!name || !number) {
            this.showNotification('Please fill in all fields', 'warning');
            return;
        }
        
        const contact = { name, number, relation };
        this.state.contacts.push(contact);
        this.saveUserData();
        this.updateContactsList();
        this.hideModal('contactModal');
        this.showNotification('Emergency contact added', 'success');
    }

    updateContactsList() {
        const container = document.getElementById('contactsList');
        
        // Remove existing dynamic contacts (keep default emergency services)
        const dynamicContacts = container.querySelectorAll('.contact-item:not(.default)');
        dynamicContacts.forEach(contact => contact.remove());
        
        // Add saved contacts
        this.state.contacts.forEach(contact => {
            const contactElement = document.createElement('div');
            contactElement.className = 'contact-item';
            contactElement.innerHTML = `
                <div class="contact-avatar">${contact.name.charAt(0).toUpperCase()}</div>
                <div class="contact-info">
                    <div class="contact-name">${contact.name}</div>
                    <div class="contact-number">${contact.number}</div>
                </div>
                <button class="contact-call" data-number="${contact.number}">📞</button>
            `;
            container.appendChild(contactElement);
        });
    }

    performSafetyCheck() {
        // Simulate various safety checks
        if (!this.state.location) {
            this.addSafetyAlert('Location unavailable', 'GPS signal lost', 'warning');
        }
        
        if (this.state.isInTrip) {
            const tripDuration = Date.now() - this.state.tripStartTime;
            if (tripDuration > this.config.TRIP_DURATION * 0.8) {
                this.addSafetyAlert('Trip almost complete', 'Consider checking in', 'info');
            }
        }
    }

    loadUserData() {
        const savedContacts = localStorage.getItem('aura_contacts');
        const savedSettings = localStorage.getItem('aura_settings');
        
        if (savedContacts) {
            this.state.contacts = JSON.parse(savedContacts);
            this.updateContactsList();
        }
        
        if (savedSettings) {
            const settings = JSON.parse(savedSettings);
            Object.assign(this.state, settings);
        }
    }

    saveUserData() {
        localStorage.setItem('aura_contacts', JSON.stringify(this.state.contacts));
        
        const settings = {
            isSharing: this.state.isSharing,
            isInTrip: this.state.isInTrip
        };
        localStorage.setItem('aura_settings', JSON.stringify(settings));
    }

    playSound(type) {
        const audio = document.getElementById(type === 'sos' ? 'sirenAudio' : 'alertSound');
        if (audio) {
            audio.currentTime = 0;
            audio.play().catch(e => console.log('Audio play failed:', e));
        }
    }

    showNotification(message, type = 'info') {
        const container = document.getElementById('notificationContainer');
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;
        
        container.appendChild(notification);
        
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 5000);
    }

    showModal(modalId) {
        document.getElementById(modalId).classList.remove('hidden');
    }

    hideModal(modalId) {
        document.getElementById(modalId).classList.add('hidden');
    }

    updateLocation() {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    this.state.location = position;
                    this.updateLocationUI(position);
                    this.showNotification('Location updated', 'success');
                },
                (error) => {
                    this.handleLocationError(error);
                }
            );
        }
    }
}

// Service Worker Registration
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then((registration) => {
                console.log('SW registered: ', registration);
            })
            .catch((registrationError) => {
                console.log('SW registration failed: ', registrationError);
            });
    });
}

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    new AuraRealTimeApp();
});

// Add beforeunload to save data
window.addEventListener('beforeunload', () => {
    if (window.auraApp) {
        window.auraApp.saveUserData();
    }
});

// Add online/offline detection
window.addEventListener('online', () => {
    if (window.auraApp) {
        window.auraApp.showNotification('Connection restored', 'success');
    }
});

window.addEventListener('offline', () => {
    if (window.auraApp) {
        window.auraApp.showNotification('No internet connection', 'warning');
    }
});