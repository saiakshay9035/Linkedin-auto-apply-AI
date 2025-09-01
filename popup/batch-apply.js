/**
 * Batch Apply Functionality
 * Handles applying to multiple LinkedIn jobs with confirmation
 */

class BatchApplyManager {
    constructor(popup) {
        this.popup = popup;
        this.isRunning = false;
        this.jobsToApply = [];
        this.appliedJobs = [];
        this.skippedJobs = [];
    }
    
    async startBatchApply() {
        if (!this.popup.resumeData) {
            alert('Please upload your resume first');
            return;
        }
        
        try {
            // Get all LinkedIn job links on current page
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (!tab.url.includes('linkedin.com/jobs')) {
                alert('Please go to LinkedIn Jobs search results page');
                return;
            }
            
            // Get job listings from current page
            const jobListings = await this.getJobListingsFromPage(tab.id);
            
            if (jobListings.length === 0) {
                alert('No job listings found on this page');
                return;
            }
            
            // Show confirmation dialog
            const confirmed = await this.showBatchConfirmation(jobListings);
            if (!confirmed) return;
            
            // Start processing jobs
            this.isRunning = true;
            this.showBatchProgress();
            
            await this.processJobListings(jobListings, tab.id);
            
            this.showBatchResults();
            
        } catch (error) {
            console.error('Batch apply error:', error);
            alert('Batch apply failed: ' + error.message);
        } finally {
            this.isRunning = false;
        }
    }
    
    async getJobListingsFromPage(tabId) {
        return new Promise((resolve) => {
            chrome.tabs.sendMessage(tabId, { action: 'getJobListings' }, (response) => {
                resolve(response?.jobs || []);
            });
        });
    }
    
    async showBatchConfirmation(jobListings) {
        return new Promise((resolve) => {
            const modal = document.createElement('div');
            modal.className = 'batch-confirmation-modal';
            modal.innerHTML = `
                <div class="modal-overlay">
                    <div class="modal-content">
                        <h3>🚀 Batch Apply Confirmation</h3>
                        <p>Found <strong>${jobListings.length}</strong> jobs on this page.</p>
                        <div class="job-preview">
                            ${jobListings.slice(0, 5).map(job => `
                                <div class="job-item">
                                    <strong>${job.title}</strong> at ${job.company}
                                </div>
                            `).join('')}
                            ${jobListings.length > 5 ? `<div class="more-jobs">...and ${jobListings.length - 5} more jobs</div>` : ''}
                        </div>
                        <div class="confirmation-settings">
                            <label>
                                <input type="checkbox" id="autoApplyHigh" checked>
                                Only apply to high matches (70%+)
                            </label>
                            <label>
                                <input type="checkbox" id="showPreview" checked>
                                Show preview before each application
                            </label>
                        </div>
                        <div class="modal-actions">
                            <button id="confirmBatch" class="btn-primary">Start Batch Apply</button>
                            <button id="cancelBatch" class="btn-secondary">Cancel</button>
                        </div>
                    </div>
                </div>
            `;
            
            document.body.appendChild(modal);
            
            document.getElementById('confirmBatch').onclick = () => {
                const settings = {
                    autoApplyHigh: document.getElementById('autoApplyHigh').checked,
                    showPreview: document.getElementById('showPreview').checked
                };
                modal.remove();
                resolve(settings);
            };
            
            document.getElementById('cancelBatch').onclick = () => {
                modal.remove();
                resolve(false);
            };
        });
    }
    
    async processJobListings(jobListings, tabId) {
        let processed = 0;
        
        for (const jobListing of jobListings) {
            try {
                // Navigate to job page
                await this.navigateToJob(jobListing.url, tabId);
                
                // Wait for page to load
                await this.sleep(2000);
                
                // Get detailed job info
                const jobDetails = await this.getJobDetails(tabId);
                
                // Calculate match score
                const matchScore = await this.popup.calculateMatchScore(this.popup.resumeData, jobDetails);
                
                // Update progress
                processed++;
                this.updateBatchProgress(processed, jobListings.length, jobDetails.title);
                
                // Check if should apply
                const shouldApply = matchScore >= 0.7; // 70% threshold
                
                if (shouldApply) {
                    // Generate cover letter
                    const coverLetter = await this.popup.generateCoverLetter(
                        this.popup.resumeData, 
                        jobDetails
                    );
                    
                    // Show preview if enabled
                    const confirmed = await this.showApplicationPreview(jobDetails, matchScore, coverLetter);
                    
                    if (confirmed) {
                        // Apply to job
                        const success = await this.applyToJob(tabId, coverLetter);
                        
                        if (success) {\n                            this.appliedJobs.push({ ...jobDetails, matchScore, coverLetter });\n                        } else {\n                            this.skippedJobs.push({ ...jobDetails, reason: 'Application failed' });\n                        }\n                    } else {\n                        this.skippedJobs.push({ ...jobDetails, reason: 'User skipped' });\n                    }\n                } else {\n                    this.skippedJobs.push({ ...jobDetails, reason: `Low match (${Math.round(matchScore * 100)}%)` });\n                }\n                \n                // Add delay between applications\n                await this.sleep(3000);\n                \n            } catch (error) {\n                console.error('Error processing job:', error);\n                this.skippedJobs.push({ ...jobListing, reason: 'Processing error' });\n            }\n        }\n    }\n    \n    async showApplicationPreview(jobDetails, matchScore, coverLetter) {\n        return new Promise((resolve) => {\n            const modal = document.createElement('div');\n            modal.className = 'application-preview-modal';\n            modal.innerHTML = `\n                <div class=\"modal-overlay\">\n                    <div class=\"modal-content\">\n                        <h3>📋 Application Preview</h3>\n                        <div class=\"job-summary\">\n                            <h4>${jobDetails.title}</h4>\n                            <p>${jobDetails.company} • ${jobDetails.location}</p>\n                            <div class=\"match-score\">Match Score: ${Math.round(matchScore * 100)}%</div>\n                        </div>\n                        <div class=\"cover-letter-preview\">\n                            <h5>Cover Letter:</h5>\n                            <div class=\"letter-text\">${coverLetter}</div>\n                        </div>\n                        <div class=\"modal-actions\">\n                            <button id=\"applyNow\" class=\"btn-success\">Apply Now</button>\n                            <button id=\"skipJob\" class=\"btn-secondary\">Skip This Job</button>\n                            <button id=\"stopBatch\" class=\"btn-danger\">Stop Batch Apply</button>\n                        </div>\n                    </div>\n                </div>\n            `;\n            \n            document.body.appendChild(modal);\n            \n            document.getElementById('applyNow').onclick = () => {\n                modal.remove();\n                resolve(true);\n            };\n            \n            document.getElementById('skipJob').onclick = () => {\n                modal.remove();\n                resolve(false);\n            };\n            \n            document.getElementById('stopBatch').onclick = () => {\n                modal.remove();\n                this.isRunning = false;\n                resolve(false);\n            };\n        });\n    }\n    \n    async navigateToJob(jobUrl, tabId) {\n        await chrome.tabs.update(tabId, { url: jobUrl });\n    }\n    \n    async getJobDetails(tabId) {\n        return new Promise((resolve) => {\n            chrome.tabs.sendMessage(tabId, { action: 'getJobInfo' }, (response) => {\n                resolve(response?.job || {});\n            });\n        });\n    }\n    \n    async applyToJob(tabId, coverLetter) {\n        return new Promise((resolve) => {\n            chrome.tabs.sendMessage(tabId, { \n                action: 'applyToJob',\n                coverLetter: coverLetter\n            }, (response) => {\n                resolve(response?.success || false);\n            });\n        });\n    }\n    \n    showBatchProgress() {\n        const progressDiv = document.getElementById('batchProgress');\n        progressDiv.style.display = 'block';\n        progressDiv.innerHTML = `\n            <div class=\"progress-header\">\n                <h4>🚀 Batch Apply in Progress</h4>\n                <button id=\"stopBatch\" class=\"btn-danger-small\">Stop</button>\n            </div>\n            <div class=\"progress-bar\">\n                <div class=\"progress-fill\" id=\"progressFill\"></div>\n            </div>\n            <div class=\"progress-text\" id=\"progressText\">Starting...</div>\n            <div class=\"progress-stats\" id=\"progressStats\">\n                Applied: <span id=\"appliedCount\">0</span> | \n                Skipped: <span id=\"skippedCount\">0</span>\n            </div>\n        `;\n        \n        document.getElementById('stopBatch').onclick = () => {\n            this.isRunning = false;\n        };\n    }\n    \n    updateBatchProgress(processed, total, currentJob) {\n        const progress = (processed / total) * 100;\n        document.getElementById('progressFill').style.width = `${progress}%`;\n        document.getElementById('progressText').textContent = `Processing: ${currentJob}`;\n        document.getElementById('appliedCount').textContent = this.appliedJobs.length;\n        document.getElementById('skippedCount').textContent = this.skippedJobs.length;\n    }\n    \n    showBatchResults() {\n        const modal = document.createElement('div');\n        modal.className = 'batch-results-modal';\n        modal.innerHTML = `\n            <div class=\"modal-overlay\">\n                <div class=\"modal-content\">\n                    <h3>🎉 Batch Apply Complete!</h3>\n                    <div class=\"results-summary\">\n                        <div class=\"result-stat\">\n                            <span class=\"number\">${this.appliedJobs.length}</span>\n                            <span class=\"label\">Applications Submitted</span>\n                        </div>\n                        <div class=\"result-stat\">\n                            <span class=\"number\">${this.skippedJobs.length}</span>\n                            <span class=\"label\">Jobs Skipped</span>\n                        </div>\n                    </div>\n                    \n                    ${this.appliedJobs.length > 0 ? `\n                        <div class=\"applied-jobs\">\n                            <h4>✅ Applied Jobs:</h4>\n                            ${this.appliedJobs.map(job => `\n                                <div class=\"job-result\">\n                                    <strong>${job.title}</strong> at ${job.company}\n                                    <span class=\"match-score\">${Math.round(job.matchScore * 100)}% match</span>\n                                </div>\n                            `).join('')}\n                        </div>\n                    ` : ''}\n                    \n                    <div class=\"modal-actions\">\n                        <button id=\"closeResults\" class=\"btn-primary\">Close</button>\n                        <button id=\"exportResults\" class=\"btn-secondary\">Export Results</button>\n                    </div>\n                </div>\n            </div>\n        `;\n        \n        document.body.appendChild(modal);\n        \n        document.getElementById('closeResults').onclick = () => {\n            modal.remove();\n        };\n        \n        document.getElementById('exportResults').onclick = () => {\n            this.exportResults();\n        };\n    }\n    \n    exportResults() {\n        const results = {\n            applied: this.appliedJobs,\n            skipped: this.skippedJobs,\n            timestamp: new Date().toISOString()\n        };\n        \n        const blob = new Blob([JSON.stringify(results, null, 2)], { type: 'application/json' });\n        const url = URL.createObjectURL(blob);\n        const a = document.createElement('a');\n        a.href = url;\n        a.download = `batch-apply-results-${new Date().toISOString().split('T')[0]}.json`;\n        a.click();\n    }\n    \n    sleep(ms) {\n        return new Promise(resolve => setTimeout(resolve, ms));\n    }\n}"}