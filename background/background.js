/**
 * AutoApply AI - Background Script
 * Handles extension lifecycle, storage, and communication between components
 */

class AutoApplyBackground {
    constructor() {
        this.init();
    }
    
    init() {
        console.log('AutoApply AI: Background script loaded');
        
        // Set up event listeners
        this.setupInstallListener();
        this.setupMessageListener();
        this.setupTabListener();
        this.setupAlarmListener();
        
        // Initialize storage
        this.initializeStorage();
    }
    
    setupInstallListener() {
        chrome.runtime.onInstalled.addListener((details) => {
            if (details.reason === 'install') {
                this.handleFirstInstall();
            } else if (details.reason === 'update') {
                this.handleUpdate(details.previousVersion);
            }
        });
    }
    
    setupMessageListener() {
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            switch (request.action) {
                case 'openPopup':
                    this.openPopup();
                    break;
                    
                case 'saveJobApplication':
                    this.saveJobApplication(request.data)
                        .then(result => sendResponse({ success: true, result }))
                        .catch(error => sendResponse({ success: false, error: error.message }));
                    return true;
                    
                case 'getApplicationHistory':
                    this.getApplicationHistory()
                        .then(history => sendResponse({ success: true, history }))
                        .catch(error => sendResponse({ success: false, error: error.message }));
                    return true;
                    
                case 'updateStats':
                    this.updateStats(request.stats)
                        .then(result => sendResponse({ success: true, result }))
                        .catch(error => sendResponse({ success: false, error: error.message }));
                    return true;
                    
                default:
                    sendResponse({ error: 'Unknown action' });
            }
        });
    }
    
    setupTabListener() {
        // Listen for tab updates to detect LinkedIn job pages
        chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
            if (changeInfo.status === 'complete' && 
                tab.url && 
                tab.url.includes('linkedin.com/jobs/')) {
                
                // Inject content script if not already injected
                this.ensureContentScriptInjected(tabId);
            }
        });
    }
    
    setupAlarmListener() {
        // Set up periodic tasks
        chrome.alarms.onAlarm.addListener((alarm) => {
            switch (alarm.name) {
                case 'dailyStatsReset':
                    this.resetDailyStats();
                    break;
                case 'cleanupOldData':
                    this.cleanupOldData();
                    break;
            }
        });
        
        // Create alarms
        chrome.alarms.create('dailyStatsReset', { 
            when: this.getNextMidnight(),
            periodInMinutes: 24 * 60 
        });
        
        chrome.alarms.create('cleanupOldData', { 
            periodInMinutes: 7 * 24 * 60 // Weekly
        });
    }
    
    async handleFirstInstall() {
        console.log('AutoApply AI: First install detected');
        
        // Set default settings
        await chrome.storage.local.set({
            settings: {
                autoApplyThreshold: 80,
                customizeCoverLetters: true,
                enableNotifications: true,
                batchApplyDelay: 2000,
                maxApplicationsPerDay: 50
            },
            stats: {
                applied: 0,
                matched: 0,
                totalScore: 0,
                installDate: new Date().toISOString()
            }
        });
        
        // Open welcome page
        chrome.tabs.create({
            url: chrome.runtime.getURL('popup/welcome.html')
        });
    }
    
    async handleUpdate(previousVersion) {
        console.log(`AutoApply AI: Updated from ${previousVersion}`);
        
        // Handle version-specific updates
        const currentVersion = chrome.runtime.getManifest().version;
        
        // Migration logic can go here
        if (this.compareVersions(previousVersion, '1.0.0') < 0) {
            // Migrate from pre-1.0.0
            await this.migrateToV1();
        }
    }
    
    async initializeStorage() {
        // Ensure required storage keys exist
        const result = await chrome.storage.local.get(['settings', 'stats', 'applicationHistory']);
        
        if (!result.settings) {
            await chrome.storage.local.set({
                settings: {
                    autoApplyThreshold: 80,
                    customizeCoverLetters: true,
                    enableNotifications: true,
                    batchApplyDelay: 2000,
                    maxApplicationsPerDay: 50
                }
            });
        }
        
        if (!result.stats) {
            await chrome.storage.local.set({
                stats: {
                    applied: 0,
                    matched: 0,
                    totalScore: 0,
                    installDate: new Date().toISOString()
                }
            });
        }
        
        if (!result.applicationHistory) {
            await chrome.storage.local.set({
                applicationHistory: []
            });
        }
    }
    
    async ensureContentScriptInjected(tabId) {
        try {
            // Check if content script is already injected
            const response = await chrome.tabs.sendMessage(tabId, { action: 'ping' });
            if (response && response.pong) {
                return; // Already injected
            }
        } catch (error) {
            // Content script not injected, inject it
            try {
                await chrome.scripting.executeScript({
                    target: { tabId: tabId },
                    files: ['content/content.js']
                });
                
                await chrome.scripting.insertCSS({
                    target: { tabId: tabId },
                    files: ['content/styles.css']
                });
                
                console.log('AutoApply AI: Content script injected into tab', tabId);
            } catch (injectionError) {
                console.error('Failed to inject content script:', injectionError);
            }
        }
    }
    
    openPopup() {
        // This will open the extension popup
        chrome.action.openPopup();
    }
    
    async saveJobApplication(applicationData) {
        try {
            const result = await chrome.storage.local.get(['applicationHistory']);
            const history = result.applicationHistory || [];
            
            const application = {
                ...applicationData,
                id: this.generateId(),
                timestamp: new Date().toISOString(),
                status: 'applied'
            };
            
            history.unshift(application); // Add to beginning
            
            // Keep only last 1000 applications
            if (history.length > 1000) {
                history.splice(1000);
            }
            
            await chrome.storage.local.set({ applicationHistory: history });
            
            // Update stats
            await this.incrementStat('applied');
            
            // Show notification if enabled
            const settings = await this.getSettings();
            if (settings.enableNotifications) {
                this.showNotification('Application Submitted', 
                    `Applied to ${application.jobTitle} at ${application.company}`);
            }
            
            return application;
            
        } catch (error) {
            console.error('Error saving job application:', error);
            throw error;
        }
    }
    
    async getApplicationHistory(limit = 100) {
        try {
            const result = await chrome.storage.local.get(['applicationHistory']);
            const history = result.applicationHistory || [];
            
            return history.slice(0, limit);
            
        } catch (error) {
            console.error('Error getting application history:', error);
            throw error;
        }
    }
    
    async updateStats(newStats) {
        try {
            const result = await chrome.storage.local.get(['stats']);
            const currentStats = result.stats || {};
            
            const updatedStats = {
                ...currentStats,
                ...newStats,
                lastUpdated: new Date().toISOString()
            };
            
            await chrome.storage.local.set({ stats: updatedStats });
            
            return updatedStats;
            
        } catch (error) {
            console.error('Error updating stats:', error);
            throw error;
        }
    }
    
    async incrementStat(statName, increment = 1) {
        try {
            const result = await chrome.storage.local.get(['stats']);
            const stats = result.stats || {};
            
            stats[statName] = (stats[statName] || 0) + increment;
            stats.lastUpdated = new Date().toISOString();
            
            await chrome.storage.local.set({ stats });
            
            return stats;
            
        } catch (error) {
            console.error('Error incrementing stat:', error);
            throw error;
        }
    }
    
    async getSettings() {
        try {
            const result = await chrome.storage.local.get(['settings']);
            return result.settings || {};
        } catch (error) {
            console.error('Error getting settings:', error);
            return {};
        }
    }
    
    async resetDailyStats() {
        try {
            const result = await chrome.storage.local.get(['stats']);
            const stats = result.stats || {};
            
            // Reset daily counters but keep cumulative data
            stats.dailyApplied = 0;
            stats.dailyMatched = 0;
            stats.lastReset = new Date().toISOString();
            
            await chrome.storage.local.set({ stats });
            
            console.log('AutoApply AI: Daily stats reset');
            
        } catch (error) {
            console.error('Error resetting daily stats:', error);
        }
    }
    
    async cleanupOldData() {
        try {
            const result = await chrome.storage.local.get(['applicationHistory']);
            const history = result.applicationHistory || [];
            
            // Remove applications older than 90 days
            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - 90);
            
            const filteredHistory = history.filter(app => 
                new Date(app.timestamp) > cutoffDate
            );
            
            if (filteredHistory.length !== history.length) {
                await chrome.storage.local.set({ applicationHistory: filteredHistory });
                console.log(`AutoApply AI: Cleaned up ${history.length - filteredHistory.length} old applications`);
            }
            
        } catch (error) {
            console.error('Error cleaning up old data:', error);
        }
    }
    
    showNotification(title, message) {
        chrome.notifications.create({
            type: 'basic',
            iconUrl: 'icons/icon48.png',
            title: title,
            message: message
        });
    }
    
    // Utility methods
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }
    
    getNextMidnight() {
        const now = new Date();
        const midnight = new Date(now);
        midnight.setHours(24, 0, 0, 0);
        return midnight.getTime();
    }
    
    compareVersions(version1, version2) {
        const v1parts = version1.split('.').map(Number);
        const v2parts = version2.split('.').map(Number);
        
        for (let i = 0; i < Math.max(v1parts.length, v2parts.length); i++) {
            const v1part = v1parts[i] || 0;
            const v2part = v2parts[i] || 0;
            
            if (v1part < v2part) return -1;
            if (v1part > v2part) return 1;
        }
        
        return 0;
    }
    
    async migrateToV1() {
        // Migration logic for version 1.0.0
        console.log('AutoApply AI: Migrating to v1.0.0');
        
        // Add any necessary data migrations here
    }
}

// Initialize background script
new AutoApplyBackground();