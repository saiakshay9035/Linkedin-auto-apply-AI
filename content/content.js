/**
 * AutoApply AI - Content Script
 * Runs on LinkedIn job pages and handles job extraction and application automation
 */

class LinkedInJobAssistant {
    constructor() {
        this.currentJob = null;
        this.isProcessing = false;
        this.observer = null;
        
        this.init();
    }
    
    init() {
        console.log('AutoApply AI: LinkedIn Job Assistant loaded');
        
        // Wait for page to load
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.start());
        } else {
            this.start();
        }
    }
    
    start() {
        // Add button immediately
        this.addAutoApplyButton();
        
        // Extract job info with delay for page loading
        setTimeout(() => {
            this.extractJobInfo();
        }, 2000);
        
        this.setupPageObserver();
        this.setupMessageListener();
        
        // Keep trying to add button and extract info
        setInterval(() => {
            if (!document.querySelector('.autoapply-ai-button')) {
                this.addAutoApplyButton();
            }
            if (!this.currentJob || this.currentJob.title === 'Job Title Not Found') {
                this.extractJobInfo();
            }
        }, 3000);
    }
    
    extractJobInfo() {
        try {
            const job = {
                title: this.getJobTitle(),
                company: this.getCompany(),
                location: this.getLocation(),
                description: this.getJobDescription(),
                requirements: this.getRequirements(),
                salary: this.getSalary(),
                url: window.location.href,
                extractedAt: new Date().toISOString()
            };
            
            // Only update if we got meaningful data
            if (job.title !== 'Job Title Not Found' && job.description.length > 50) {
                this.currentJob = job;
                console.log('✅ Extracted job info:', {
                    title: job.title,
                    company: job.company,
                    descriptionLength: job.description.length,
                    url: job.url
                });
            } else {
                console.log('⚠️ Job data incomplete, retrying...');
                // Retry after delay
                setTimeout(() => this.extractJobInfo(), 2000);
            }
            
        } catch (error) {
            console.error('Error extracting job info:', error);
        }
    }
    
    getJobTitle() {
        // More specific LinkedIn selectors
        const selectors = [
            'h1.t-24.t-bold.inline',
            '.job-details-jobs-unified-top-card__job-title h1',
            '.jobs-unified-top-card__job-title h1', 
            'h1.job-details-jobs-unified-top-card__job-title',
            'h1.jobs-unified-top-card__job-title',
            '.jobs-search__job-details--container h1',
            'h1[data-test-id="job-title"]'
        ];
        
        for (const selector of selectors) {
            const elements = document.querySelectorAll(selector);
            for (const element of elements) {
                if (element && element.textContent.trim().length > 5) {
                    const title = element.textContent.trim();
                    // Filter out non-job titles
                    if (!title.includes('LinkedIn') && !title.includes('Profile') && title.length < 100) {
                        console.log('✅ Found job title:', title);
                        return title;
                    }
                }
            }
        }
        
        // Try page title as fallback
        const pageTitle = document.title;
        if (pageTitle && pageTitle.includes(' - ') && !pageTitle.includes('LinkedIn')) {
            const title = pageTitle.split(' - ')[0].trim();
            if (title.length > 5 && title.length < 100) {
                console.log('✅ Found title from page:', title);
                return title;
            }
        }
        
        return 'Job Title Not Found';
    }
    
    getCompany() {
        const selectors = [
            '.job-details-jobs-unified-top-card__company-name a',
            '.jobs-unified-top-card__company-name a', 
            '.job-details-jobs-unified-top-card__company-name',
            '.jobs-unified-top-card__company-name',
            '.jobs-search__job-details--container .jobs-unified-top-card__company-name',
            'a[data-control-name="job_details_topcard_company_url"]',
            '.job-details-jobs-unified-top-card__primary-description-container .jobs-unified-top-card__company-name'
        ];
        
        for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent.trim().length > 0) {
                const company = element.textContent.trim();
                console.log('Found company:', company);
                return company;
            }
        }
        
        return 'Company Not Found';
    }
    
    getLocation() {
        const selectors = [
            '.job-details-jobs-unified-top-card__primary-description-container .tvm__text',
            '.jobs-unified-top-card__bullet',
            '.jobs-top-card__bullet',
            '.job-details-jobs-unified-top-card__primary-description'
        ];
        
        for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent.includes(',')) {
                return element.textContent.trim();
            }
        }
        
        return 'Location Not Found';
    }
    
    getJobDescription() {
        // Wait for description to load
        const selectors = [
            '.jobs-description-content__text',
            '.jobs-box__html-content',
            '.jobs-description__text', 
            '.job-details-jobs-unified-top-card__job-description',
            '.jobs-description-content',
            '.jobs-description',
            'div[data-job-id] .jobs-description-content__text'
        ];
        
        for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (element) {
                const description = element.textContent.trim();
                if (description.length > 100) {
                    console.log(`✅ Found job description (${description.length} chars):`, description.substring(0, 200) + '...');
                    return description;
                }
            }
        }
        
        // Fallback: look for any description-like content
        const descriptionKeywords = ['responsibilities', 'requirements', 'qualifications', 'experience', 'skills'];
        const allParagraphs = document.querySelectorAll('p, div');
        
        for (const para of allParagraphs) {
            const text = para.textContent.trim().toLowerCase();
            if (text.length > 200 && descriptionKeywords.some(keyword => text.includes(keyword))) {
                console.log('✅ Found description via fallback:', text.substring(0, 200) + '...');
                return para.textContent.trim();
            }
        }
        
        console.log('❌ Job description not found');
        return 'Job description not available';
    }
    
    getRequirements() {
        const description = this.getJobDescription().toLowerCase();
        const requirementKeywords = [
            'requirements', 'qualifications', 'skills', 'experience',
            'must have', 'required', 'essential', 'minimum'
        ];
        
        // Extract requirements section
        for (const keyword of requirementKeywords) {
            const index = description.indexOf(keyword);
            if (index !== -1) {
                const section = description.substring(index, index + 500);
                return section;
            }
        }
        
        return 'Requirements not specified';
    }
    
    getSalary() {
        const selectors = [
            '.job-details-jobs-unified-top-card__job-insight--highlight',
            '.jobs-unified-top-card__job-insight',
            '.job-details-jobs-unified-top-card__job-insight'
        ];
        
        for (const selector of selectors) {
            const elements = document.querySelectorAll(selector);
            for (const element of elements) {
                const text = element.textContent;
                if (text.includes('$') || text.includes('salary') || text.includes('pay')) {
                    return text.trim();
                }
            }
        }
        
        return 'Salary not specified';
    }
    
    addAutoApplyButton() {
        // Remove existing button if present
        const existingButton = document.querySelector('.autoapply-ai-button');
        if (existingButton) {
            return; // Button already exists
        }
        
        // Try multiple locations to add the button
        const possibleContainers = [
            '.jobs-apply-button',
            '.jobs-s-apply', 
            '.jobs-apply-form',
            '.job-details-jobs-unified-top-card__primary-description',
            '.jobs-unified-top-card__primary-description',
            '.job-details-jobs-unified-top-card',
            '.jobs-search__job-details--container'
        ];
        
        let buttonAdded = false;
        
        for (const selector of possibleContainers) {
            const container = document.querySelector(selector);
            if (container && !buttonAdded) {
                const autoApplyButton = document.createElement('div');
                autoApplyButton.className = 'autoapply-ai-button';
                autoApplyButton.innerHTML = `
                    <span class="autoapply-icon">🤖</span>
                    <span>AutoApply AI</span>
                `;
                
                autoApplyButton.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    this.showAutoApplyModal();
                });
                
                // Add to container
                container.appendChild(autoApplyButton);
                buttonAdded = true;
                console.log('AutoApply button added to:', selector);
                break;
            }
        }
        
        // If no container found, add to body as floating button
        if (!buttonAdded) {
            const floatingButton = document.createElement('div');
            floatingButton.className = 'autoapply-ai-button autoapply-floating';
            floatingButton.innerHTML = `
                <span class="autoapply-icon">🤖</span>
                <span>AutoApply AI</span>
            `;
            
            floatingButton.addEventListener('click', (e) => {
                e.preventDefault();
                this.showAutoApplyModal();
            });
            
            document.body.appendChild(floatingButton);
            console.log('AutoApply floating button added');
        }
    }
    
    showAutoApplyModal() {
        // Create modal overlay
        const modal = document.createElement('div');
        modal.className = 'autoapply-modal-overlay';
        modal.innerHTML = `
            <div class="autoapply-modal">
                <div class="autoapply-modal-header">
                    <h3>🤖 AutoApply AI</h3>
                    <button class="autoapply-close">&times;</button>
                </div>
                <div class="autoapply-modal-body">
                    <div class="job-summary">
                        <h4>${this.currentJob.title}</h4>
                        <p>${this.currentJob.company} • ${this.currentJob.location}</p>
                    </div>
                    <div class="autoapply-actions">
                        <button id="quickAnalyze" class="autoapply-btn primary">
                            🔍 Quick Analysis
                        </button>
                        <button id="openExtension" class="autoapply-btn secondary">
                            📱 Open Extension
                        </button>
                    </div>
                    <div class="autoapply-tip">
                        💡 Upload your resume in the extension for personalized job matching
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Bind events
        modal.querySelector('.autoapply-close').addEventListener('click', () => {
            modal.remove();
        });
        
        modal.querySelector('#quickAnalyze').addEventListener('click', () => {
            this.performQuickAnalysis();
            modal.remove();
        });
        
        modal.querySelector('#openExtension').addEventListener('click', () => {
            // This will trigger the extension popup
            chrome.runtime.sendMessage({ action: 'openPopup' });
            modal.remove();
        });
        
        // Close on overlay click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }
    
    performQuickAnalysis() {
        // Show quick analysis without resume
        const analysisDiv = document.createElement('div');
        analysisDiv.className = 'autoapply-quick-analysis';
        analysisDiv.innerHTML = `
            <div class="analysis-card">
                <h4>🎯 Quick Job Analysis</h4>
                <div class="analysis-item">
                    <span class="label">Job Level:</span>
                    <span class="value">${this.analyzeJobLevel()}</span>
                </div>
                <div class="analysis-item">
                    <span class="label">Key Skills:</span>
                    <span class="value">${this.extractKeySkills().join(', ')}</span>
                </div>
                <div class="analysis-item">
                    <span class="label">Experience Required:</span>
                    <span class="value">${this.extractExperienceRequirement()}</span>
                </div>
                <div class="analysis-tip">
                    💡 Upload your resume for personalized matching and cover letter generation
                </div>
                <button class="close-analysis">Close</button>
            </div>
        `;
        
        document.body.appendChild(analysisDiv);
        
        analysisDiv.querySelector('.close-analysis').addEventListener('click', () => {
            analysisDiv.remove();
        });
        
        // Auto-remove after 10 seconds
        setTimeout(() => {
            if (analysisDiv.parentNode) {
                analysisDiv.remove();
            }
        }, 10000);
    }
    
    analyzeJobLevel() {
        const title = this.currentJob.title.toLowerCase();
        if (title.includes('senior') || title.includes('lead') || title.includes('principal')) {
            return 'Senior Level';
        } else if (title.includes('junior') || title.includes('entry') || title.includes('associate')) {
            return 'Entry Level';
        } else if (title.includes('manager') || title.includes('director')) {
            return 'Management';
        }
        return 'Mid Level';
    }
    
    extractKeySkills() {
        const description = this.currentJob.description.toLowerCase();
        const commonSkills = [
            'python', 'javascript', 'react', 'node.js', 'sql', 'aws', 'docker',
            'product management', 'data analysis', 'machine learning', 'marketing',
            'leadership', 'agile', 'scrum', 'analytics', 'strategy', 'java', 'c++',
            'project management', 'communication', 'teamwork'
        ];
        
        return commonSkills.filter(skill => description.includes(skill)).slice(0, 5);
    }
    
    extractExperienceRequirement() {
        const description = this.currentJob.description.toLowerCase();
        const experiencePatterns = [
            /(\d+)\+?\s*years?\s*of?\s*experience/,
            /(\d+)\+?\s*years?\s*experience/,
            /(\d+)\+?\s*yrs?\s*experience/
        ];
        
        for (const pattern of experiencePatterns) {
            const match = description.match(pattern);
            if (match) {
                return `${match[1]}+ years`;
            }
        }
        
        return 'Not specified';
    }
    
    setupPageObserver() {
        let lastUrl = window.location.href;
        
        // Watch for URL changes (LinkedIn navigation)
        this.observer = new MutationObserver(() => {
            const currentUrl = window.location.href;
            
            // If URL changed, extract new job info
            if (currentUrl !== lastUrl) {
                console.log('🔄 URL changed, extracting new job info...');
                lastUrl = currentUrl;
                
                // Clear old job data
                this.currentJob = null;
                
                // Extract new job info after delay
                setTimeout(() => {
                    this.extractJobInfo();
                    this.addAutoApplyButton();
                }, 2000);
            }
            
            // Re-add button if missing
            if (!document.querySelector('.autoapply-ai-button')) {
                this.addAutoApplyButton();
            }
        });
        
        this.observer.observe(document.body, {
            childList: true,
            subtree: true
        });
        
        // Also monitor URL changes directly
        setInterval(() => {
            const currentUrl = window.location.href;
            if (currentUrl !== lastUrl && currentUrl.includes('/jobs/view/')) {
                console.log('🔄 New job detected via interval check');
                lastUrl = currentUrl;
                this.currentJob = null;
                setTimeout(() => this.extractJobInfo(), 1000);
            }
        }, 2000);
    }
    
    setupMessageListener() {
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            switch (request.action) {
                case 'getJobInfo':
                    sendResponse({ job: this.currentJob });
                    break;
                    
                case 'scanAllJobs':
                    this.scanAllJobsOnPage()
                        .then(jobs => sendResponse({ success: true, jobs: jobs }))
                        .catch(error => sendResponse({ success: false, error: error.message }));
                    return true;
                    
                case 'applyToJob':
                    this.applyToJob(request.coverLetter)
                        .then(result => sendResponse({ success: result }))
                        .catch(error => sendResponse({ success: false, error: error.message }));
                    return true;
                    
                default:
                    sendResponse({ error: 'Unknown action' });
            }
        });
    }
    
    async scanAllJobsOnPage() {
        try {
            // Load the LinkedIn job scraper
            if (!window.LinkedInJobScraper) {
                await this.loadScript(chrome.runtime.getURL('content/linkedin-scraper.js'));
            }
            
            const scraper = new LinkedInJobScraper();
            const jobs = await scraper.scanAllJobsOnPage();
            
            console.log(`🔍 Scanned ${jobs.length} jobs from LinkedIn page`);
            return jobs;
            
        } catch (error) {
            console.error('Error scanning jobs:', error);
            return [];
        }
    }
    
    loadScript(src) {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = src;
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
        });
    }
    
    async applyToJob(coverLetter) {
        try {
            // Find and click the apply button
            const applyButton = document.querySelector('.jobs-apply-button button') ||
                              document.querySelector('.jobs-s-apply button') ||
                              document.querySelector('button[aria-label*="Apply"]');
            
            if (!applyButton) {
                throw new Error('Apply button not found');
            }
            
            // Click apply button
            applyButton.click();
            
            // Wait for application form to load
            await this.waitForElement('.jobs-easy-apply-modal', 5000);
            
            // Fill out the application form
            await this.fillApplicationForm(coverLetter);
            
            return true;
            
        } catch (error) {
            console.error('Error applying to job:', error);
            return false;
        }
    }
    
    async fillApplicationForm(coverLetter) {
        // Wait a bit for form to fully load
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Look for cover letter text area
        const coverLetterTextarea = document.querySelector('textarea[name*="coverLetter"]') ||
                                   document.querySelector('textarea[placeholder*="cover letter"]') ||
                                   document.querySelector('.jobs-easy-apply-form-section textarea');
        
        if (coverLetterTextarea && coverLetter) {
            coverLetterTextarea.value = coverLetter;
            coverLetterTextarea.dispatchEvent(new Event('input', { bubbles: true }));
        }
        
        // Look for submit button and click it
        const submitButton = document.querySelector('button[aria-label*="Submit"]') ||
                           document.querySelector('button[type="submit"]') ||
                           document.querySelector('.jobs-easy-apply-form-actions button[data-control-name="continue_unify"]');
        
        if (submitButton && !submitButton.disabled) {
            // Add a small delay before submitting
            setTimeout(() => {
                submitButton.click();
            }, 1000);
        }
    }
    
    async startBatchApply(settings) {
        // This would implement batch application logic
        // For now, just return success
        console.log('Starting batch apply with settings:', settings);
        return true;
    }
    
    waitForElement(selector, timeout = 5000) {
        return new Promise((resolve, reject) => {
            const element = document.querySelector(selector);
            if (element) {
                resolve(element);
                return;
            }
            
            const observer = new MutationObserver((mutations) => {
                const element = document.querySelector(selector);
                if (element) {
                    observer.disconnect();
                    resolve(element);
                }
            });
            
            observer.observe(document.body, {
                childList: true,
                subtree: true
            });
            
            setTimeout(() => {
                observer.disconnect();
                reject(new Error(`Element ${selector} not found within ${timeout}ms`));
            }, timeout);
        });
    }
}

// Initialize the LinkedIn Job Assistant
if (window.location.hostname === 'www.linkedin.com' && 
    window.location.pathname.includes('/jobs/')) {
    new LinkedInJobAssistant();
}